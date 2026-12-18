<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class CvAtsAnalyzer
{
    public function __construct(
        private readonly SkillGapAnalyzer $skillGapAnalyzer,
        private readonly AffindaResumeParser $resumeParser,
        private readonly LocalResumeParser $localResumeParser
    ) {
    }

    public function analyze(User $user, bool $forceRefresh = false): array
    {
        $user->loadMissing('competences');

        if (blank($user->cv_path)) {
            return $this->emptyState('Ajoutez un CV PDF pour lancer une analyse ATS reelle.');
        }

        $marketSkills = collect($this->skillGapAnalyzer->analyze($user)['market_skills'] ?? [])
            ->take(8)
            ->values();

        $parsedDocument = $this->parseResume($user, $forceRefresh);
        $documentPayload = is_array($parsedDocument['payload'] ?? null)
            ? $parsedDocument['payload']
            : [];
        $documentData = is_array(data_get($documentPayload, 'data'))
            ? data_get($documentPayload, 'data')
            : [];
        $documentMeta = is_array(data_get($documentPayload, 'meta'))
            ? data_get($documentPayload, 'meta')
            : [];

        $parsedSkills = $this->extractParsedSkills($documentData);
        $parsedSkillKeys = collect($parsedSkills)
            ->map(fn (string $skill): string => $this->normalizeText($skill))
            ->filter()
            ->unique()
            ->values();
        $rawText = $this->normalizeText($this->firstString($documentData, 'raw_text', 'rawText'));

        $matchedKeywords = $marketSkills
            ->filter(fn (array $skill): bool => $this->hasMarketSkill($skill, $parsedSkillKeys, $rawText))
            ->pluck('name')
            ->values()
            ->all();

        $missingKeywords = $marketSkills
            ->filter(fn (array $skill): bool => ! $this->hasMarketSkill($skill, $parsedSkillKeys, $rawText))
            ->pluck('name')
            ->values()
            ->all();

        $checks = [
            $this->parseQualityCheck($documentData, $documentMeta),
            $this->contactCheck($documentData),
            $this->summaryCheck($documentData),
            $this->experienceCheck($documentData),
            $this->educationCheck($documentData),
            $this->skillsCheck($parsedSkills),
            $this->marketAlignmentCheck($marketSkills, $matchedKeywords),
            $this->linksCheck($documentData),
        ];

        $score = min(100, (int) collect($checks)->sum('score'));

        return [
            'score' => $score,
            'grade' => $this->gradeFor($score),
            'summary' => $this->summaryFor($score, $matchedKeywords, $missingKeywords, $parsedSkills),
            'checks' => $checks,
            'matched_keywords' => $matchedKeywords,
            'missing_keywords' => $missingKeywords,
            'tips' => $this->buildTips($checks, $missingKeywords, $parsedSkills),
            'provider' => (string) ($parsedDocument['provider'] ?? 'ATS Parser'),
            'provider_version' => (string) ($parsedDocument['provider_version'] ?? 'live'),
            'live' => (bool) ($parsedDocument['live'] ?? true),
            'analyzed_at' => $parsedDocument['analyzed_at'] ?? now()->toIso8601String(),
            'parsed_skills' => array_slice($parsedSkills, 0, 12),
            'years_experience' => $this->yearsExperience($documentData),
            'confidence' => $this->confidenceScore($documentData, $documentMeta),
        ];
    }

    private function parseResume(User $user, bool $forceRefresh): array
    {
        if ($this->resumeParser->isConfigured()) {
            try {
                return $this->resumeParser->parse($user, $forceRefresh);
            } catch (\RuntimeException) {
                return $this->localResumeParser->parse($user, true);
            }
        }

        return $this->localResumeParser->parse($user, $forceRefresh);
    }

    private function parseQualityCheck(array $documentData, array $documentMeta): array
    {
        $rawTextLength = Str::length($this->firstString($documentData, 'raw_text', 'rawText'));
        $resumeProbability = $this->resumeProbability($documentData);
        $ocrConfidence = $this->ocrConfidence($documentMeta);

        $score = 0;

        if ($rawTextLength >= 500) {
            $score += 5;
        } elseif ($rawTextLength >= 150) {
            $score += 3;
        }

        if ($resumeProbability >= 90) {
            $score += 5;
        } elseif ($resumeProbability >= 70) {
            $score += 3;
        } elseif ($resumeProbability > 0) {
            $score += 2;
        }

        if ($ocrConfidence >= 90) {
            $score += 5;
        } elseif ($ocrConfidence >= 75) {
            $score += 3;
        } elseif ($ocrConfidence > 0) {
            $score += 2;
        }

        if ($score === 0 && $rawTextLength > 0) {
            $score = 5;
        }

        $status = $score >= 11 ? 'good' : ($score > 0 ? 'partial' : 'missing');

        $detail = $score > 0
            ? "Lecture reussie : probabilite CV {$resumeProbability}% · confiance OCR {$ocrConfidence}%."
            : ($rawTextLength === 0 ? 'Le PDF est vide ou illisible (format image, scanné, ou Canva exporté en image). Les systèmes ATS ne peuvent pas le lire.' : 'Le parser ATS n a pas pu extraire assez de contenu exploitable.');

        return [
            'key' => 'parse_quality',
            'label' => 'Lecture ATS',
            'score' => $score,
            'max_score' => 15,
            'status' => $status,
            'detail' => $detail,
        ];
    }

    private function contactCheck(array $documentData): array
    {
        $fields = [
            'nom' => filled($this->firstString($documentData, 'name.raw', 'name.first')),
            'email' => count($this->firstArray($documentData, 'emails')) > 0,
            'telephone' => count($this->firstArray($documentData, 'phone_numbers', 'phoneNumbers')) > 0,
            'adresse' => filled($this->firstString($documentData, 'location.formatted', 'location.raw_input', 'location.rawInput')),
        ];

        $filledCount = collect($fields)->filter()->count();
        $missing = collect($fields)
            ->filter(fn (bool $value): bool => ! $value)
            ->keys()
            ->values()
            ->all();

        $score = min(15, $filledCount * 4);
        $status = $filledCount >= 3 ? 'good' : ($filledCount >= 1 ? 'partial' : 'missing');

        return [
            'key' => 'contact',
            'label' => 'Coordonnees extraites',
            'score' => $score,
            'max_score' => 15,
            'status' => $status,
            'detail' => $missing === []
                ? 'Le CV contient les coordonnees principales attendues par un ATS.'
                : 'Elements manquants dans le CV : '.implode(', ', $missing).'.',
        ];
    }

    private function summaryCheck(array $documentData): array
    {
        $summary = trim($this->firstString($documentData, 'summary', 'objective'));
        $length = Str::length($summary);

        $score = $length >= 120
            ? 10
            : ($length >= 50 ? 6 : 0);

        $status = $score >= 10 ? 'good' : ($score > 0 ? 'partial' : 'missing');

        return [
            'key' => 'summary',
            'label' => 'Resume CV',
            'score' => $score,
            'max_score' => 10,
            'status' => $status,
            'detail' => $score > 0
                ? 'Le CV contient un resume ou objectif lisible par le parser.'
                : 'Ajoutez un court resume professionnel au debut du CV.',
        ];
    }

    private function experienceCheck(array $documentData): array
    {
        $yearsExperience = $this->yearsExperience($documentData);
        $workExperience = $this->firstArray($documentData, 'work_experience', 'workExperience');
        $workCount = count($workExperience);

        $score = $workCount >= 2 || $yearsExperience >= 2
            ? 10
            : (($workCount >= 1 || $yearsExperience > 0) ? 7 : 0);

        $status = $score >= 7 ? 'good' : 'missing';

        return [
            'key' => 'experience',
            'label' => 'Experience detectee',
            'score' => $score,
            'max_score' => 10,
            'status' => $status,
            'detail' => $score > 0
                ? "Le parser a detecte {$workCount} experience(s) pour {$yearsExperience} an(s) environ."
                : 'Aucune experience claire n a ete detectee dans le CV.',
        ];
    }

    private function educationCheck(array $documentData): array
    {
        $educationCount = count($this->firstArray($documentData, 'education'));
        $score = $educationCount > 0 ? 10 : 0;

        return [
            'key' => 'education',
            'label' => 'Formation',
            'score' => $score,
            'max_score' => 10,
            'status' => $score > 0 ? 'good' : 'missing',
            'detail' => $score > 0
                ? "Le parser a reconnu {$educationCount} formation(s)."
                : 'Ajoutez votre formation de maniere plus explicite dans le CV.',
        ];
    }

    private function skillsCheck(array $parsedSkills): array
    {
        $skillsCount = count($parsedSkills);
        $score = $skillsCount >= 8
            ? 15
            : ($skillsCount >= 4 ? 10 : ($skillsCount >= 1 ? 5 : 0));

        $status = $score >= 10 ? 'good' : ($score > 0 ? 'partial' : 'missing');

        return [
            'key' => 'skills',
            'label' => 'Competences detectees',
            'score' => $score,
            'max_score' => 15,
            'status' => $status,
            'detail' => $skillsCount > 0
                ? "{$skillsCount} competence(s) ont ete extraites automatiquement du CV."
                : 'Le parser n a pas trouve de competences clairement identifiables.',
        ];
    }

    private function marketAlignmentCheck(Collection $marketSkills, array $matchedKeywords): array
    {
        if ($marketSkills->isEmpty()) {
            return [
                'key' => 'market_alignment',
                'label' => 'Alignement marche',
                'score' => 10,
                'max_score' => 15,
                'status' => 'partial',
                'detail' => 'Aucune offre publiee a comparer pour le moment.',
            ];
        }

        $matchedCount = count($matchedKeywords);
        $score = $matchedCount >= 4
            ? 15
            : ($matchedCount >= 2 ? 10 : ($matchedCount === 1 ? 5 : 0));
        $status = $score >= 10 ? 'good' : ($score > 0 ? 'partial' : 'missing');

        return [
            'key' => 'market_alignment',
            'label' => 'Mots-cles marche',
            'score' => $score,
            'max_score' => 15,
            'status' => $status,
            'detail' => $matchedCount > 0
                ? 'Mots-cles demandes deja detectes : '.implode(', ', $matchedKeywords).'.'
                : 'Le CV ne reprend pas encore les mots-cles les plus demandes dans les offres.',
        ];
    }

    private function linksCheck(array $documentData): array
    {
        $websites = collect($this->firstArray($documentData, 'websites'))
            ->filter(fn ($value): bool => is_string($value) && trim($value) !== '')
            ->count();
        $linkedin = filled($this->firstString($documentData, 'linkedin')) ? 1 : 0;
        $linksCount = $websites + $linkedin;

        $score = $linksCount >= 2
            ? 10
            : ($linksCount === 1 ? 5 : 0);
        $status = $score === 10 ? 'good' : ($score > 0 ? 'partial' : 'missing');

        return [
            'key' => 'links',
            'label' => 'Liens detectes',
            'score' => $score,
            'max_score' => 10,
            'status' => $status,
            'detail' => $linksCount > 0
                ? "{$linksCount} lien(s) professionnel(s) ont ete detectes dans le CV."
                : 'Ajoutez LinkedIn, GitHub ou portfolio directement dans le CV.',
        ];
    }

    private function buildTips(array $checks, array $missingKeywords, array $parsedSkills): array
    {
        $tips = collect($checks)
            ->filter(fn (array $check): bool => $check['score'] < $check['max_score'])
            ->map(fn (array $check): string => $check['detail'])
            ->values();

        if ($missingKeywords !== []) {
            $tips->push('Ajoutez ou reformulez ces mots-cles dans le CV : '.implode(', ', array_slice($missingKeywords, 0, 3)).'.');
        }

        if ($parsedSkills === []) {
            $tips->push('Structurez une vraie section "Competences" pour aider le parser ATS.');
        }

        return $tips
            ->unique()
            ->take(4)
            ->all();
    }

    private function summaryFor(int $score, array $matchedKeywords, array $missingKeywords, array $parsedSkills): string
    {
        if ($score >= 85) {
            return 'Votre CV est bien structure et remonte deja de bons signaux ATS.';
        }

        if ($score >= 70) {
            return $missingKeywords !== []
                ? 'Votre CV est solide. Ajoutez surtout '.implode(', ', array_slice($missingKeywords, 0, 2)).' pour mieux coller aux offres.'
                : 'Votre CV est bien interprete par le parser ATS. Quelques ajustements peuvent encore l ameliorer.';
        }

        if ($score >= 55) {
            return 'Le CV est lisible par le parser ATS, mais plusieurs champs restent trop faibles ou manquants.';
        }

        return $parsedSkills !== []
            ? 'Le parser a reconnu une partie du CV, mais la structure et les mots-cles doivent etre renforces.'
            : 'Le CV doit etre restructure pour qu une API ATS puisse en extraire correctement les informations.';
    }

    private function gradeFor(int $score): string
    {
        return match (true) {
            $score >= 85 => 'Excellent',
            $score >= 70 => 'Bon',
            $score >= 55 => 'Moyen',
            default => 'A renforcer',
        };
    }

    private function extractParsedSkills(array $documentData): array
    {
        return collect($this->firstArray($documentData, 'skills'))
            ->map(function ($skill): string {
                if (is_array($skill)) {
                    return trim((string) ($skill['name'] ?? $skill['label'] ?? ''));
                }

                return is_string($skill) ? trim($skill) : '';
            })
            ->filter()
            ->unique(fn (string $value): string => $this->normalizeText($value))
            ->values()
            ->all();
    }

    private function hasMarketSkill(array $skill, Collection $parsedSkillKeys, string $rawText): bool
    {
        $needles = array_filter([
            $this->normalizeText((string) ($skill['key'] ?? '')),
            $this->normalizeText((string) ($skill['name'] ?? '')),
        ]);

        foreach ($needles as $needle) {
            if ($parsedSkillKeys->contains($needle)) {
                return true;
            }

            $asText = str_replace('-', ' ', $needle);

            if ($asText !== '' && str_contains($rawText, $asText)) {
                return true;
            }
        }

        return false;
    }

    private function yearsExperience(array $documentData): int
    {
        $value = $this->firstValue($documentData, 'total_years_experience', 'totalYearsExperience');

        if (is_numeric($value)) {
            return (int) round((float) $value);
        }

        return 0;
    }

    private function resumeProbability(array $documentData): int
    {
        $value = $this->firstValue($documentData, 'is_resume_probability', 'isResumeProbability');

        if (is_numeric($value)) {
            return (int) round((float) $value);
        }

        return 0;
    }

    private function ocrConfidence(array $documentMeta): int
    {
        $value = $this->firstValue($documentMeta, 'ocr_confidence', 'ocrConfidence');

        if (! is_numeric($value)) {
            return 0;
        }

        $number = (float) $value;

        if ($number <= 1) {
            return (int) round($number * 100);
        }

        return (int) round($number);
    }

    private function confidenceScore(array $documentData, array $documentMeta): ?int
    {
        $values = array_filter([
            $this->resumeProbability($documentData),
            $this->ocrConfidence($documentMeta),
        ], fn (int $value): bool => $value > 0);

        if ($values === []) {
            return null;
        }

        return (int) round(array_sum($values) / count($values));
    }

    private function firstArray(array $payload, string ...$paths): array
    {
        foreach ($paths as $path) {
            $value = data_get($payload, $path);

            if (is_array($value)) {
                return $value;
            }
        }

        return [];
    }

    private function firstString(array $payload, string ...$paths): string
    {
        foreach ($paths as $path) {
            $value = data_get($payload, $path);

            if (is_string($value) && trim($value) !== '') {
                return trim($value);
            }
        }

        return '';
    }

    private function firstValue(array $payload, string ...$paths): mixed
    {
        foreach ($paths as $path) {
            $value = data_get($payload, $path);

            if ($value !== null && $value !== '' && $value !== []) {
                return $value;
            }
        }

        return null;
    }

    private function normalizeText(string $value): string
    {
        return Str::of($value)
            ->ascii()
            ->lower()
            ->replace(['/', '-', '_'], ' ')
            ->replaceMatches('/[^a-z0-9\\s]+/', ' ')
            ->squish()
            ->value();
    }

    private function emptyState(string $summary): array
    {
        return [
            'score' => 0,
            'grade' => 'En attente',
            'summary' => $summary,
            'checks' => [],
            'matched_keywords' => [],
            'missing_keywords' => [],
            'tips' => [],
            'provider' => 'ATS Parser',
            'provider_version' => '',
            'live' => false,
            'analyzed_at' => null,
            'parsed_skills' => [],
            'years_experience' => 0,
            'confidence' => null,
        ];
    }
}
