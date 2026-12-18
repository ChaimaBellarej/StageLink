<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class BrevoEmailService
{
    public function isConfigured(): bool
    {
        return filled(config('services.brevo.api_key'))
            && filled(config('services.brevo.sender_email'))
            && filled(config('services.brevo.sender_name'));
    }

    public function sendPasswordResetCode(User $user, string $code, int $expiresInMinutes): void
    {
        $this->ensureConfigured();

        $htmlContent = view('emails.password-reset-code', [
            'user' => $user,
            'code' => $code,
            'expiresInMinutes' => $expiresInMinutes,
        ])->render();

        $textContent = implode("\n", [
            'Bonjour '.trim((string) $user->name).',',
            '',
            'Votre code de reinitialisation StageLink est : '.$code,
            'Ce code expire dans '.$expiresInMinutes.' minutes.',
            '',
            'Si vous n avez pas demande cette reinitialisation, ignorez simplement cet email.',
        ]);

        $response = Http::withHeaders([
            'api-key' => (string) config('services.brevo.api_key'),
            'accept' => 'application/json',
        ])
            ->contentType('application/json')
            ->timeout(15)
            ->connectTimeout(8)
            ->post($this->baseUrl().'/smtp/email', [
                'sender' => [
                    'email' => (string) config('services.brevo.sender_email'),
                    'name' => (string) config('services.brevo.sender_name'),
                ],
                'to' => [[
                    'email' => $user->email,
                    'name' => $user->name,
                ]],
                'subject' => 'Code de reinitialisation StageLink',
                'htmlContent' => $htmlContent,
                'textContent' => $textContent,
            ]);

        if (! $response->successful()) {
            throw new RuntimeException($this->errorMessageFromResponse($response));
        }
    }

    private function baseUrl(): string
    {
        return rtrim((string) config('services.brevo.base_url', 'https://api.brevo.com/v3'), '/');
    }

    private function ensureConfigured(): void
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Brevo n est pas configure pour l envoi des emails.');
        }
    }

    private function errorMessageFromResponse(Response $response): string
    {
        $payload = $response->json();

        if (is_array($payload)) {
            foreach (['message', 'code', 'error.message'] as $path) {
                $value = data_get($payload, $path);

                if (filled($value)) {
                    return 'Echec de l envoi Brevo : '.(string) $value;
                }
            }
        }

        return 'Echec de l envoi Brevo : HTTP '.$response->status().'.';
    }
}
