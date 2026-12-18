<?php

namespace App\Services;

use App\Models\Offre;
use App\Models\User;
use App\Support\PublicMedia;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class SkillGapAnalyzer
{
    private const MATCH_THRESHOLD = 60;

    private const SKILL_RULES = [
        [
            'key' => 'angular',
            'label' => 'Angular',
            'target_level' => 75,
            'aliases' => ['angular'],
            'patterns' => ['/\\bangular\\b/'],
        ],
        [
            'key' => 'laravel',
            'label' => 'Laravel',
            'target_level' => 75,
            'aliases' => ['laravel'],
            'patterns' => ['/\\blaravel\\b/'],
        ],
        [
            'key' => 'php',
            'label' => 'PHP',
            'target_level' => 70,
            'aliases' => ['php'],
            'patterns' => ['/\\bphp\\b/'],
        ],
        [
            'key' => 'javascript',
            'label' => 'JavaScript',
            'target_level' => 70,
            'aliases' => ['javascript'],
            'patterns' => ['/\\bjavascript\\b/'],
        ],
        [
            'key' => 'typescript',
            'label' => 'TypeScript',
            'target_level' => 70,
            'aliases' => ['typescript', 'type script'],
            'patterns' => ['/\\btypescript\\b/', '/\\btype script\\b/'],
        ],
        [
            'key' => 'html-css',
            'label' => 'HTML/CSS',
            'target_level' => 60,
            'aliases' => ['html', 'css', 'html css'],
            'patterns' => ['/\\bhtml\\b/', '/\\bcss\\b/', '/\\bhtml css\\b/'],
        ],
        [
            'key' => 'sql',
            'label' => 'SQL',
            'target_level' => 65,
            'aliases' => ['sql', 'mysql', 'postgresql', 'database', 'base de donnees'],
            'patterns' => ['/\\bsql\\b/', '/\\bmysql\\b/', '/\\bpostgresql\\b/', '/\\bpostgres\\b/', '/\\bdatabase\\b/', '/\\bbase de donnees\\b/', '/\\bbdd\\b/'],
        ],
        [
            'key' => 'git',
            'label' => 'Git',
            'target_level' => 60,
            'aliases' => ['git', 'github', 'gitlab'],
            'patterns' => ['/\\bgit\\b/', '/\\bgithub\\b/', '/\\bgitlab\\b/'],
        ],
        [
            'key' => 'api-rest',
            'label' => 'API REST',
            'target_level' => 65,
            'aliases' => ['api rest', 'api', 'rest'],
            'patterns' => ['/\\bapi rest\\b/', '/\\brest\\b/', '/\\bapi\\b/', '/\\bweb services?\\b/'],
        ],
        [
            'key' => 'docker',
            'label' => 'Docker',
            'target_level' => 70,
            'aliases' => ['docker', 'conteneur'],
            'patterns' => ['/\\bdocker\\b/', '/\\bconteneurs?\\b/'],
        ],
        [
            'key' => 'linux',
            'label' => 'Linux',
            'target_level' => 60,
            'aliases' => ['linux', 'ubuntu'],
            'patterns' => ['/\\blinux\\b/', '/\\bubuntu\\b/'],
        ],
        [
            'key' => 'python',
            'label' => 'Python',
            'target_level' => 65,
            'aliases' => ['python', 'django', 'flask'],
            'patterns' => ['/\\bpython\\b/', '/\\bdjango\\b/', '/\\bflask\\b/'],
        ],
        [
            'key' => 'java',
            'label' => 'Java',
            'target_level' => 65,
            'aliases' => ['java', 'spring'],
            'patterns' => ['/\\bjava\\b/', '/\\bspring\\b/'],
        ],
        [
            'key' => 'react',
            'label' => 'React',
            'target_level' => 70,
            'aliases' => ['react'],
            'patterns' => ['/\\breact\\b/'],
        ],
        [
            'key' => 'vue',
            'label' => 'Vue.js',
            'target_level' => 65,
            'aliases' => ['vue', 'vuejs'],
            'patterns' => ['/\\bvue\\b/', '/\\bvuejs\\b/'],
        ],
        [
            'key' => 'nodejs',
            'label' => 'Node.js',
            'target_level' => 65,
            'aliases' => ['nodejs', 'node js', 'node'],
            'patterns' => ['/\\bnodejs\\b/', '/\\bnode js\\b/', '/\\bnode\\b/'],
        ],
        [
            'key' => 'figma',
            'label' => 'Figma',
            'target_level' => 55,
            'aliases' => ['figma', 'ui ux'],
            'patterns' => ['/\\bfigma\\b/', '/\\bui ux\\b/', '/\\bux\\b/'],
        ],
        [
            'key' => 'communication',
            'label' => 'Communication',
            'target_level' => 55,
            'aliases' => ['communication', 'teamwork', 'travail en equipe'],
            'patterns' => ['/\\bcommunication\\b/', '/\\bteamwork\\b/', '/\\btravail en equipe\\b/'],
        ],
        [
            'key' => 'analyse',
            'label' => 'Analyse',
            'target_level' => 55,
            'aliases' => ['analyse', 'problem solving', 'resolution de problemes'],
            'patterns' => ['/\\banalyse\\b/', '/\\bproblem solving\\b/', '/\\bresolution de problemes\\b/'],
        ],
        [
            'key' => 'scrum',
            'label' => 'Scrum',
            'target_level' => 55,
            'aliases' => ['scrum', 'agile'],
            'patterns' => ['/\\bscrum\\b/', '/\\bagile\\b/'],
        ],
    ];

    public function analyze(User $user): array
    {
        $user->loadMissing(['competences', 'candidatures']);

        $studentSkills = $this->collectStudentSkills($user);
        $offers = Offre::query()
            ->with('entreprise:id,name,email')
            ->publishedActive()
            ->latest()
            ->get();

        $appliedOfferIds = $user->candidatures
            ->pluck('offre_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $offerMatches = $offers
            ->map(fn (Offre $offre) => $this->buildOfferMatch($offre, $studentSkills, $appliedOfferIds))
            ->values();

        $marketSkills = $this->buildMarketSkills($offerMatches);
        $missingSkills = $this->buildMissingSkills($offerMatches, $studentSkills, $offers->count());
        $recommendations = $this->buildRecommendations($missingSkills);
        $masteredSkills = collect($studentSkills)
            ->sortByDesc('level')
            ->values()
            ->take(8)
            ->all();

        return [
            'user' => $this->userPayload($user),
            'summary' => $this->buildSummary($studentSkills, $offerMatches, $marketSkills, $missingSkills),
            'mastered_skills' => $masteredSkills,
            'missing_skills' => $missingSkills,
            'recommendations' => $recommendations,
            'offer_matches' => $offerMatches
                ->sortByDesc('score')
                ->values()
                ->take(8)
                ->all(),
            'market_skills' => $marketSkills,
            'note' => 'Analyse basee sur vos competences enregistrees et les mots-cles detectes dans les offres publiees.',
        ];
    }

    private function buildSummary(array $studentSkills, Collection $offerMatches, array $marketSkills, array $missingSkills): array
    {
        $averageLevel = count($studentSkills) > 0
            ? (int) round(collect($studentSkills)->avg('level') ?? 0)
            : 0;

        $marketWeight = 0;
        $coveredWeight = 0;

        foreach (array_slice($marketSkills, 0, 8) as $skill) {
            $marketWeight += $skill['offres_count'];

            if (isset($studentSkills[$skill['key']])) {
                $coveredWeight += $skill['offres_count'];
            }
        }

        $coverageScore = $marketWeight > 0
            ? (int) round(($coveredWeight / $marketWeight) * 100)
            : 0;

        $profileScore = (int) min(100, round(($averageLevel * 0.55) + ($coverageScore * 0.45)));
        $matchingScore = $offerMatches->count() > 0
            ? (int) round($offerMatches->avg('score') ?? 0)
            : 0;
        $matchingOffers = $offerMatches->where('score', '>=', self::MATCH_THRESHOLD)->count();

        return [
            'profile_score' => $profileScore,
            'matching_score' => $matchingScore,
            'competences_total' => count($studentSkills),
            'matching_offres' => $matchingOffers,
            'offres_bloquees' => max($offerMatches->count() - $matchingOffers, 0),
            'competences_manquantes_total' => count($missingSkills),
        ];
    }

    private function buildRecommendations(array $missingSkills): array
    {
        return collect($missingSkills)
            ->take(4)
            ->map(function (array $skill): array {
                return [
                    'skill' => $skill['name'],
                    'priority' => $skill['priority'],
                    'unlocks_offres' => $skill['unlocks_offres'],
                    'current_level' => $skill['current_level'],
                    'target_level' => $skill['target_level'],
                    'action' => $skill['current_level'] > 0
                        ? "Renforcer {$skill['name']} jusqu'a {$skill['target_level']}%"
                        : "Ajouter {$skill['name']} a votre profil",
                ];
            })
            ->values()
            ->all();
    }

    private function buildMarketSkills(Collection $offerMatches): array
    {
        $stats = [];
        $offerCount = max($offerMatches->count(), 1);

        foreach ($offerMatches as $offerMatch) {
            foreach ($offerMatch['required_skill_details'] as $skill) {
                $key = $skill['key'];

                if (! isset($stats[$key])) {
                    $stats[$key] = [
                        'key' => $key,
                        'name' => $skill['name'],
                        'offres_count' => 0,
                        'share' => 0,
                    ];
                }

                $stats[$key]['offres_count']++;
            }
        }

        foreach ($stats as $key => $stat) {
            $stats[$key]['share'] = (int) round(($stat['offres_count'] / $offerCount) * 100);
        }

        return collect($stats)
            ->sortByDesc('offres_count')
            ->values()
            ->take(8)
            ->all();
    }

    private function buildMissingSkills(Collection $offerMatches, array $studentSkills, int $offerCount): array
    {
        $stats = [];

        foreach ($offerMatches as $offerMatch) {
            foreach ($offerMatch['required_skill_details'] as $skill) {
                $currentLevel = $studentSkills[$skill['key']]['level'] ?? 0;

                if ($currentLevel >= $skill['match_level']) {
                    continue;
                }

                if (! isset($stats[$skill['key']])) {
                    $stats[$skill['key']] = [
                        'key' => $skill['key'],
                        'name' => $skill['name'],
                        'current_level' => $currentLevel,
                        'target_level' => $skill['target_level'],
                        'gap' => max($skill['target_level'] - $currentLevel, 0),
                        'offres_count' => 0,
                        'unlocks_offres' => 0,
                        'priority' => 'low',
                    ];
                }

                $stats[$skill['key']]['offres_count']++;
                $stats[$skill['key']]['unlocks_offres']++;
                $stats[$skill['key']]['target_level'] = max($stats[$skill['key']]['target_level'], $skill['target_level']);
                $stats[$skill['key']]['gap'] = max($stats[$skill['key']]['gap'], max($skill['target_level'] - $currentLevel, 0));
            }
        }

        foreach ($stats as $key => $skill) {
            $isVeryDemanded = $offerCount > 0 && ($skill['offres_count'] / $offerCount) >= 0.35;
            $isHighImpact = $skill['unlocks_offres'] >= 3;

            $stats[$key]['priority'] = $isHighImpact || $isVeryDemanded
                ? 'high'
                : ($skill['unlocks_offres'] >= 2 ? 'medium' : 'low');
        }

        return collect($stats)
            ->sortByDesc('unlocks_offres')
            ->sortByDesc('target_level')
            ->values()
            ->all();
    }

    private function buildOfferMatch(Offre $offre, array $studentSkills, array $appliedOfferIds): array
    {
        $requiredSkills = $this->extractSkillsFromOffer($offre);
        $matchedSkills = [];
        $missingSkills = [];

        foreach ($requiredSkills as $skill) {
            $currentLevel = $studentSkills[$skill['key']]['level'] ?? 0;

            if ($currentLevel >= $skill['match_level']) {
                $matchedSkills[] = $skill['name'];
                continue;
            }

            $missingSkills[] = $skill['name'];
        }

        $score = count($requiredSkills) > 0
            ? (int) round((count($matchedSkills) / count($requiredSkills)) * 100)
            : 45;

        return [
            'id' => $offre->id,
            'titre' => $offre->titre,
            'entreprise' => $offre->entreprise?->name,
            'lieu' => $offre->lieu,
            'type_stage' => $offre->type_stage,
            'date_limite' => optional($offre->date_limite)->toDateString(),
            'score' => $score,
            'matched_skills' => array_values($matchedSkills),
            'missing_skills' => array_values($missingSkills),
            'required_skills' => array_values(array_map(fn (array $skill) => $skill['name'], $requiredSkills)),
            'required_skill_details' => $requiredSkills,
            'already_applied' => in_array($offre->id, $appliedOfferIds, true),
        ];
    }

    private function collectStudentSkills(User $user): array
    {
        $skills = [];

        foreach ($user->competences as $competence) {
            $key = $this->normalizeSkillKey($competence->nom);

            if ($key === '') {
                continue;
            }

            $skills[$key] = [
                'key' => $key,
                'name' => $this->normalizeSkillLabel($competence->nom),
                'level' => (int) $competence->niveau,
                'priority' => $competence->priorite,
                'source' => 'competence',
            ];
        }

        return $skills;
    }

    private function extractSkillsFromOffer(Offre $offre): array
    {
        $skills = [];

        // 1. Extraire depuis competences_requises
        if (is_array($offre->competences_requises) && $offre->competences_requises !== []) {
            foreach ($offre->competences_requises as $skill) {
                $name = is_array($skill) ? ($skill['nom'] ?? $skill['name'] ?? '') : $skill;
                if (trim((string) $name) !== '') {
                    $key = $this->normalizeSkillKey((string) $name);
                    if ($key !== '') {
                        $skills[$key] = [
                            'key' => $key,
                            'name' => $this->normalizeSkillLabel((string) $name),
                            'target_level' => is_array($skill) ? (int) ($skill['niveau'] ?? $skill['level'] ?? 70) : 70,
                            'match_level' => is_array($skill) ? max(40, (int) ($skill['niveau'] ?? $skill['level'] ?? 70) - 20) : 50,
                        ];
                    }
                }
            }
        }

        // 2. Extraire depuis le texte de l'offre
        $content = $this->normalizeText(
            implode(' ', [
                $offre->titre,
                $offre->description,
                $offre->type_stage,
                $offre->lieu,
            ])
        );

        $detectedSkills = $this->detectSkillsFromText($content);
        foreach ($detectedSkills as $detected) {
            if (!isset($skills[$detected['key']])) {
                $skills[$detected['key']] = $detected;
            }
        }

        if ($skills !== []) {
            return array_values($skills);
        }

        return $this->fallbackSkillsForOffer($content);
    }

    private function detectSkillsFromText(string $content): array
    {
        $skills = [];

        foreach (self::SKILL_RULES as $rule) {
            foreach ($rule['patterns'] as $pattern) {
                if (preg_match($pattern, $content) !== 1) {
                    continue;
                }

                $skills[$rule['key']] = [
                    'key' => $rule['key'],
                    'name' => $rule['label'],
                    'target_level' => $rule['target_level'],
                    'match_level' => max(40, $rule['target_level'] - 20),
                ];
                break;
            }
        }

        return array_values($skills);
    }

    private function fallbackSkillsForOffer(string $content): array
    {
        $fallback = [];

        if (str_contains($content, 'full stack') || str_contains($content, 'fullstack')) {
            $fallback = ['laravel', 'angular', 'sql', 'git'];
        } elseif (str_contains($content, 'backend')) {
            $fallback = ['php', 'api-rest', 'sql'];
        } elseif (str_contains($content, 'frontend')) {
            $fallback = ['angular', 'javascript', 'html-css'];
        } elseif (str_contains($content, 'devops')) {
            $fallback = ['docker', 'linux', 'git'];
        } elseif (str_contains($content, 'web')) {
            $fallback = ['html-css', 'javascript', 'git'];
        } elseif (str_contains($content, 'data')) {
            $fallback = ['sql', 'python', 'analyse'];
        }

        return collect($fallback)
            ->map(function (string $key): ?array {
                $rule = collect(self::SKILL_RULES)->firstWhere('key', $key);

                if (! is_array($rule)) {
                    return null;
                }

                return [
                    'key' => $rule['key'],
                    'name' => $rule['label'],
                    'target_level' => $rule['target_level'],
                    'match_level' => max(40, $rule['target_level'] - 20),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    private function normalizeSkillLabel(string $name): string
    {
        $detected = $this->detectSkillsFromText($this->normalizeText($name));

        if ($detected !== []) {
            return $detected[0]['name'];
        }

        return Str::of($this->normalizeText($name))
            ->headline()
            ->replace('Api', 'API')
            ->replace('Sql', 'SQL')
            ->replace('Css', 'CSS')
            ->replace('Html', 'HTML')
            ->replace('Js', 'JS')
            ->value();
    }

    private function normalizeSkillKey(string $name): string
    {
        $normalized = $this->normalizeText($name);

        foreach (self::SKILL_RULES as $rule) {
            if (in_array($normalized, $rule['aliases'], true)) {
                return $rule['key'];
            }
        }

        return Str::of($normalized)
            ->replace(' ', '-')
            ->value();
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

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'profile_photo_url' => PublicMedia::url($user->profile_photo_path),
        ];
    }
}
