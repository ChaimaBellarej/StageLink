<?php

namespace App\Services;

use App\Models\User;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Smalot\PdfParser\Parser;
use Throwable;

class LocalResumeParser
{
    private const SKILL_KEYWORDS = [
        'angular' => 'Angular',
        'laravel' => 'Laravel',
        'php' => 'PHP',
        'javascript' => 'JavaScript',
        'typescript' => 'TypeScript',
        'html' => 'HTML',
        'css' => 'CSS',
        'mysql' => 'MySQL',
        'sql' => 'SQL',
        'postgresql' => 'PostgreSQL',
        'git' => 'Git',
        'github' => 'GitHub',
        'docker' => 'Docker',
        'linux' => 'Linux',
        'python' => 'Python',
        'java' => 'Java',
        'spring' => 'Spring',
        'react' => 'React',
        'vue' => 'Vue.js',
        'node' => 'Node.js',
        'nodejs' => 'Node.js',
        'rest' => 'API REST',
        'api' => 'API',
        'figma' => 'Figma',
        'scrum' => 'Scrum',
        'agile' => 'Agile',
        'mongodb' => 'MongoDB',
        'redis' => 'Redis',
        'c' => 'C',
        'c++' => 'C++',
        'c#' => 'C#',
        'bootstrap' => 'Bootstrap',
        'tailwind' => 'Tailwind',
        'kubernetes' => 'Kubernetes',
    ];

    public function parse(User $user, bool $forceRefresh = false): array
    {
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
        $resolver = fn (): array => $this->parseFile($absolutePath, $user);

        if ($forceRefresh) {
            try {
                Cache::forget($cacheKey);
            } catch (Throwable) {
            }

            return $resolver();
        }

        return $this->remember($cacheKey, $resolver);
    }

    private function parseFile(string $absolutePath, User $user): array
    {
        try {
            $parser = new Parser();
            $pdf = $parser->parseFile($absolutePath);
            $rawText = trim((string) $pdf->getText());
        } catch (Throwable) {
            throw new RuntimeException('Impossible de lire le PDF du CV.');
        }

        $lines = $this->extractLines($rawText);
        $normalizedText = $this->normalizeText($rawText);

        $emails = $this->extractEmails($rawText);
        $phones = $this->extractPhones($rawText);
        $websites = $this->extractWebsites($rawText);
        $name = $this->extractName($lines, $emails, $phones, $websites, $user);
        $linkedin = collect($websites)
            ->first(fn (string $url): bool => str_contains(Str::lower($url), 'linkedin.com'));

        $skills = $this->extractSkills($normalizedText);
        $summary = $this->extractSummary($lines);
        $experience = $this->extractExperienceEntries($lines);
        $education = $this->extractEducationEntries($lines);
        $yearsExperience = $this->estimateYearsExperience($experience, $rawText);
        $location = $this->extractLocation($lines, $user);
        $resumeProbability = $this->resumeProbability($emails, $phones, $skills, $summary, $experience, $education, $rawText);
        $ocrConfidence = $this->ocrConfidence($rawText);

        return [
            'provider' => 'Local PDF Parser',
            'provider_version' => 'smalot/pdfparser',
            'live' => true,
            'analyzed_at' => now()->toIso8601String(),
            'payload' => [
                'data' => [
                    'raw_text' => $rawText,
                    'name' => [
                        'raw' => $name,
                        'first' => Str::of($name)->before(' ')->value(),
                    ],
                    'emails' => $emails,
                    'phone_numbers' => $phones,
                    'websites' => $websites,
                    'linkedin' => $linkedin,
                    'location' => [
                        'formatted' => $location,
                    ],
                    'summary' => $summary,
                    'skills' => array_map(
                        fn (string $skill): array => ['name' => $skill],
                        $skills
                    ),
                    'work_experience' => array_map(
                        fn (string $entry): array => ['raw_text' => $entry],
                        $experience
                    ),
                    'education' => array_map(
                        fn (string $entry): array => ['raw_text' => $entry],
                        $education
                    ),
                    'total_years_experience' => $yearsExperience,
                    'is_resume_probability' => $resumeProbability,
                ],
                'meta' => [
                    'ocr_confidence' => $ocrConfidence,
                ],
            ],
        ];
    }

    private function extractLines(string $rawText): array
    {
        return collect(preg_split("/\\r\\n|\\r|\\n/u", $rawText) ?: [])
            ->map(fn (string $line): string => trim(preg_replace('/\\s+/u', ' ', $line) ?? $line))
            ->filter()
            ->values()
            ->all();
    }

    private function extractEmails(string $rawText): array
    {
        preg_match_all('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', $rawText, $matches);

        return collect($matches[0] ?? [])
            ->map(fn (string $value): string => Str::lower(trim($value)))
            ->unique()
            ->values()
            ->all();
    }

    private function extractPhones(string $rawText): array
    {
        preg_match_all('/(?:\+?\d[\d\s().-]{7,}\d)/', $rawText, $matches);

        return collect($matches[0] ?? [])
            ->map(fn (string $value): string => trim($value))
            ->filter(function (string $value): bool {
                $digits = preg_replace('/\D/', '', $value) ?? '';

                return strlen($digits) >= 8;
            })
            ->unique()
            ->values()
            ->all();
    }

    private function extractWebsites(string $rawText): array
    {
        preg_match_all('~(?:https?://|www\.)[^\s<>()]+~i', $rawText, $matches);

        return collect($matches[0] ?? [])
            ->map(function (string $value): string {
                $cleaned = rtrim(trim($value), '.,;)');

                if (! str_starts_with(Str::lower($cleaned), 'http')) {
                    $cleaned = 'https://'.$cleaned;
                }

                return $cleaned;
            })
            ->unique()
            ->values()
            ->all();
    }

    private function extractSkills(string $normalizedText): array
    {
        $skills = [];

        foreach (self::SKILL_KEYWORDS as $needle => $label) {
            $pattern = '/(?<![a-z0-9])'.preg_quote($needle, '/').'(?![a-z0-9])/';

            if (preg_match($pattern, $normalizedText) === 1) {
                $skills[] = $label;
            }
        }

        return array_values(array_unique($skills));
    }

    private function extractSummary(array $lines): string
    {
        $summaryLines = [];

        foreach ($lines as $line) {
            $normalized = $this->normalizeText($line);

            if ($this->isSectionHeading($normalized)) {
                break;
            }

            if ($this->isLikelyContactLine($line)) {
                continue;
            }

            $summaryLines[] = $line;

            if (Str::length(implode(' ', $summaryLines)) >= 320) {
                break;
            }
        }

        return trim(implode(' ', array_slice($summaryLines, 0, 4)));
    }

    private function extractName(array $lines, array $emails, array $phones, array $websites, User $user): string
    {
        foreach (array_slice($lines, 0, 5) as $line) {
            if ($line === '') {
                continue;
            }

            if ($this->isLikelyContactLine($line)) {
                continue;
            }

            if (collect($emails)->contains(fn (string $value): bool => str_contains($line, $value))) {
                continue;
            }

            if (collect($phones)->contains(fn (string $value): bool => str_contains($line, $value))) {
                continue;
            }

            if (collect($websites)->contains(fn (string $value): bool => str_contains($line, $value))) {
                continue;
            }

            if (str_word_count($line) <= 4 && ! $this->isSectionHeading($this->normalizeText($line))) {
                return trim($line);
            }
        }

        return (string) $user->name;
    }

    private function extractExperienceEntries(array $lines): array
    {
        return collect($lines)
            ->filter(function (string $line): bool {
                $normalized = $this->normalizeText($line);

                return preg_match('/\b(20\d{2}|19\d{2})\b/', $line) === 1
                    && preg_match('/\b(stage|internship|experience|developpeur|developer|ingenieur|engineer|project|projet|alternance|emploi)\b/', $normalized) === 1;
            })
            ->take(6)
            ->values()
            ->all();
    }

    private function extractEducationEntries(array $lines): array
    {
        return collect($lines)
            ->filter(function (string $line): bool {
                $normalized = $this->normalizeText($line);

                return preg_match('/\b(formation|education|universite|university|master|licence|bachelor|ecole|school|ingenieur|engineer)\b/', $normalized) === 1;
            })
            ->take(6)
            ->values()
            ->all();
    }

    private function estimateYearsExperience(array $experienceEntries, string $rawText): int
    {
        $years = [];

        preg_match_all('/\b(20\d{2}|19\d{2})\b/', $rawText, $matches);

        foreach ($matches[1] ?? [] as $year) {
            $years[] = (int) $year;
        }

        $years = array_values(array_unique(array_filter($years, fn (int $year): bool => $year <= (int) now()->format('Y'))));

        if (count($years) >= 2) {
            return max(0, min((int) now()->format('Y') - min($years), max($years) - min($years)));
        }

        if (count($experienceEntries) >= 2) {
            return 2;
        }

        if (count($experienceEntries) === 1) {
            return 1;
        }

        return 0;
    }

    private function extractLocation(array $lines, User $user): string
    {
        foreach (array_slice($lines, 0, 8) as $line) {
            if ($this->isLikelyContactLine($line)) {
                continue;
            }

            if (preg_match('/\b(france|tunisie|paris|tunis|marseille|lyon|sfax|sousse|monastir|nabeul|lille|nice)\b/i', $line) === 1) {
                return trim($line);
            }
        }

        return (string) ($user->city ?? '');
    }

    private function resumeProbability(
        array $emails,
        array $phones,
        array $skills,
        string $summary,
        array $experience,
        array $education,
        string $rawText
    ): int {
        $score = 0;

        if ($emails !== []) {
            $score += 20;
        }

        if ($phones !== []) {
            $score += 15;
        }

        if ($skills !== []) {
            $score += min(20, count($skills) * 3);
        }

        if ($summary !== '') {
            $score += 10;
        }

        if ($experience !== []) {
            $score += 15;
        }

        if ($education !== []) {
            $score += 10;
        }

        if (Str::length($rawText) >= 700) {
            $score += 10;
        }

        return min(100, $score);
    }

    private function ocrConfidence(string $rawText): int
    {
        $length = max(Str::length($rawText), 1);
        $printable = preg_match_all('/[A-Za-z0-9@\s.,;:()\-+\/]/u', $rawText);

        if (! is_int($printable)) {
            return 60;
        }

        return max(45, min(98, (int) round(($printable / $length) * 100)));
    }

    private function isLikelyContactLine(string $line): bool
    {
        return preg_match('/@|https?:\/\/|www\.|\+?\d[\d\s().-]{7,}\d/i', $line) === 1;
    }

    private function isSectionHeading(string $normalized): bool
    {
        return in_array($normalized, [
            'experience',
            'experiences',
            'experience professionnelle',
            'experiences professionnelles',
            'education',
            'formation',
            'formations',
            'competences',
            'skills',
            'projects',
            'projets',
            'certifications',
            'langues',
            'languages',
        ], true);
    }

    private function normalizeText(string $value): string
    {
        return Str::of($value)
            ->ascii()
            ->lower()
            ->replace(['/', '-', '_'], ' ')
            ->replaceMatches('/[^a-z0-9\s#+.]+/', ' ')
            ->squish()
            ->value();
    }

    private function cacheKeyFor(User $user, string $cvPath, int $lastModified): string
    {
        return 'cv-ats-local:'.$user->id.':'.sha1($cvPath.'|'.$lastModified);
    }

    private function remember(string $cacheKey, Closure $resolver): array
    {
        try {
            return Cache::remember($cacheKey, now()->addMinutes(180), $resolver);
        } catch (Throwable) {
            return $resolver();
        }
    }
}
