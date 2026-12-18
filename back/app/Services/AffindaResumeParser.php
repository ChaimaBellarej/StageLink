<?php

namespace App\Services;

use App\Models\User;
use Closure;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class AffindaResumeParser
{
    public function isConfigured(): bool
    {
        return filled(config('services.affinda.api_key'));
    }

    public function parse(User $user, bool $forceRefresh = false): array
    {
        $this->ensureConfigured();

        $disk = Storage::disk('public');
        $cvPath = (string) $user->cv_path;

        if ($cvPath === '') {
            throw new RuntimeException('Ajoutez d abord un CV PDF avant de lancer l analyse ATS.');
        }

        if (! $disk->exists($cvPath)) {
            throw new RuntimeException('Le CV enregistre est introuvable dans le stockage.');
        }

        $absolutePath = $disk->path($cvPath);
        $cacheKey = $this->cacheKeyFor($user, $cvPath, $disk->lastModified($cvPath));

        $resolver = fn (): array => $this->uploadDocument($absolutePath, $user);

        if ($forceRefresh) {
            try {
                Cache::forget($cacheKey);
            } catch (Throwable) {
            }

            return $resolver();
        }

        return $this->remember($cacheKey, $resolver);
    }

    private function uploadDocument(string $absolutePath, User $user): array
    {
        $useDocumentsApi = $this->shouldUseDocumentsApi();
        try {
            $response = $useDocumentsApi
                ? $this->uploadUsingDocumentsApi($absolutePath, $user)
                : $this->uploadUsingResumeApi($absolutePath, $user);
        } catch (Throwable $exception) {
            throw new RuntimeException('Impossible de contacter l API ATS pour le moment.');
        }

        if (! $response->successful()) {
            throw new RuntimeException($this->errorMessageFromResponse($response));
        }

        $payload = $response->json();

        if (! is_array($payload)) {
            throw new RuntimeException('La reponse du provider ATS est invalide.');
        }

        $errorDetail = data_get($payload, 'error.error_detail')
            ?? data_get($payload, 'error.errorDetail')
            ?? data_get($payload, 'meta.error_detail')
            ?? data_get($payload, 'meta.errorDetail');

        if (filled($errorDetail)) {
            throw new RuntimeException('Analyse ATS echouee : '.$errorDetail);
        }

        return [
            'provider' => 'Affinda API',
            'provider_version' => $useDocumentsApi ? 'v3-documents' : 'v2-resumes',
            'live' => true,
            'analyzed_at' => now()->toIso8601String(),
            'payload' => $payload,
        ];
    }

    private function uploadUsingDocumentsApi(string $absolutePath, User $user): Response
    {
        $body = [
            'wait' => 'true',
            'language' => config('services.affinda.language', 'fr'),
            'rejectDuplicates' => 'false',
            'compact' => 'false',
            'deleteAfterParse' => 'true',
            'useOcr' => 'true',
            'fileName' => basename($absolutePath),
            'customIdentifier' => $this->customIdentifier($user),
        ];

        if (filled(config('services.affinda.workspace'))) {
            $body['workspace'] = config('services.affinda.workspace');
        }

        if (filled(config('services.affinda.collection'))) {
            $body['collection'] = config('services.affinda.collection');
        }

        if (filled(config('services.affinda.document_type'))) {
            $body['documentType'] = config('services.affinda.document_type');
        }

        $regionBias = $this->regionBiasPayload();

        if ($regionBias !== null) {
            $body['regionBias'] = $regionBias;
        }

        return Http::withToken((string) config('services.affinda.api_key'))
            ->timeout(20)
            ->connectTimeout(8)
            ->acceptJson()
            ->attach('file', fopen($absolutePath, 'r'), basename($absolutePath))
            ->post($this->baseUrl().'/v3/documents?snake_case=true', $body);
    }

    private function uploadUsingResumeApi(string $absolutePath, User $user): Response
    {
        $body = [
            'wait' => 'true',
            'language' => config('services.affinda.language', 'fr'),
            'rejectDuplicates' => 'false',
            'fileName' => basename($absolutePath),
            'customIdentifier' => $this->customIdentifier($user),
        ];

        $regionBias = $this->regionBiasPayload();

        if ($regionBias !== null) {
            $body['regionBias'] = $regionBias;
        }

        return Http::withToken((string) config('services.affinda.api_key'))
            ->timeout(20)
            ->connectTimeout(8)
            ->acceptJson()
            ->attach('file', fopen($absolutePath, 'r'), basename($absolutePath))
            ->post($this->baseUrl().'/v2/resumes', $body);
    }

    private function shouldUseDocumentsApi(): bool
    {
        return (bool) config('services.affinda.use_v3_documents', false)
            || filled(config('services.affinda.workspace'))
            || filled(config('services.affinda.collection'))
            || filled(config('services.affinda.document_type'));
    }

    private function baseUrl(): string
    {
        return rtrim((string) config('services.affinda.base_url', 'https://api.affinda.com'), '/');
    }

    private function customIdentifier(User $user): string
    {
        return 'stagelink-user-'.$user->id.'-'.Str::uuid();
    }

    private function regionBiasPayload(): ?string
    {
        $country = trim((string) config('services.affinda.region_bias_country', ''));

        if ($country === '') {
            return null;
        }

        $json = json_encode(['country' => $country]);

        return is_string($json) ? $json : null;
    }

    private function cacheKeyFor(User $user, string $cvPath, int $lastModified): string
    {
        return 'cv-ats-affinda:'.$user->id.':'.sha1($cvPath.'|'.$lastModified);
    }

    private function remember(string $cacheKey, Closure $resolver): array
    {
        try {
            return Cache::remember(
                $cacheKey,
                now()->addMinutes(max((int) config('services.affinda.cache_ttl_minutes', 360), 5)),
                $resolver
            );
        } catch (Throwable) {
            return $resolver();
        }
    }

    private function ensureConfigured(): void
    {
        if (! filled(config('services.affinda.api_key'))) {
            throw new RuntimeException('Le module ATS n est pas configure. Ajoutez AFFINDA_API_KEY dans le fichier .env du backend.');
        }
    }

    private function errorMessageFromResponse(Response $response): string
    {
        $payload = $response->json();

        if (is_array($payload)) {
            foreach ([
                'error.error_detail',
                'error.errorDetail',
                'detail',
                'message',
            ] as $path) {
                $value = data_get($payload, $path);

                if (filled($value)) {
                    return (string) $value;
                }
            }
        }

        return 'Le provider ATS a retourne HTTP '.$response->status().'.';
    }
}
