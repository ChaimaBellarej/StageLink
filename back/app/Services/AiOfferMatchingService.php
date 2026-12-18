<?php

namespace App\Services;

use App\Models\Candidature;
use App\Models\Offre;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class AiOfferMatchingService
{
    public const RECOMMENDATION_THRESHOLD = 55;

    public function __construct(
        private readonly AtsRankingService $atsRankingService
    ) {
    }

    public function enrichOfferForStudent(Offre $offre, User $student): Offre
    {
        $matching = $this->buildForOffer($offre, $student);

        foreach ($matching as $key => $value) {
            $offre->setAttribute($key, $value);
        }

        $offre->setAttribute('competences', $this->requiredSkillNames($offre));

        return $offre;
    }

    public function enrichOfferCollectionForStudent(iterable $offres, User $student): void
    {
        foreach ($offres as $offre) {
            if ($offre instanceof Offre) {
                $this->enrichOfferForStudent($offre, $student);
            }
        }
    }

    public function requiredSkillNames(Offre $offre): array
    {
        return $this->collectRequiredSkills($offre)
            ->pluck('nom')
            ->values()
            ->all();
    }

    public function buildForOffer(Offre $offre, User $student): array
    {
        $student->loadMissing(['competences', 'experiences']);

        $temporaryCandidature = new Candidature([
            'offre_id' => $offre->id,
            'etudiant_id' => $student->id,
        ]);
        $temporaryCandidature->setRelation('offre', $offre);
        $temporaryCandidature->setRelation('etudiant', $student);

        $score = $this->atsRankingService->calculateMatchScore($temporaryCandidature);
        $requiredSkills = $this->collectRequiredSkills($offre);
        $studentSkills = $this->collectStudentSkills($student);

        [$matchedSkills, $missingSkills] = $this->splitMatchedAndMissingSkills($requiredSkills, $studentSkills);

        $coverage = $requiredSkills->isEmpty()
            ? null
            : (int) round(($matchedSkills->count() / max($requiredSkills->count(), 1)) * 100);

        // A recommendation is valid if the score is decent, even if some skills are missing
        // or if the student covers at least 50% of required skills.
        $isRecommended = $score >= self::RECOMMENDATION_THRESHOLD || ($coverage !== null && $coverage >= 50 && $score >= 40);
        $requiredSkillsMastered = $requiredSkills->isEmpty() || $missingSkills->isEmpty();

        return [
            'matching_score' => $score,
            'matching_label' => $this->atsRankingService->getMatchLabel($score),
            'matching_summary' => $this->buildSummary($score, $matchedSkills, $missingSkills, $requiredSkills),
            'matching_coverage' => $coverage,
            'required_skills_mastered' => $requiredSkillsMastered,
            'is_recommended' => $isRecommended,
            'matched_skills' => $matchedSkills->values()->all(),
            'missing_skills' => $missingSkills->values()->all(),
        ];
    }

    private function collectRequiredSkills(Offre $offre): Collection
    {
        return collect($offre->competences_requises ?? [])
            ->map(function ($skill): ?array {
                $name = trim((string) (is_array($skill)
                    ? ($skill['nom'] ?? $skill['name'] ?? '')
                    : $skill));

                if ($name === '') {
                    return null;
                }

                return [
                    'nom' => $name,
                    'niveau' => max(0, min(100, (int) (is_array($skill)
                        ? ($skill['niveau'] ?? $skill['level'] ?? 70)
                        : 70))),
                    'normalized' => $this->normalizeSkill($name),
                ];
            })
            ->filter(fn (?array $skill) => $skill !== null && $skill['normalized'] !== '')
            ->unique('normalized')
            ->values();
    }

    private function collectStudentSkills(User $student): Collection
    {
        return $student->competences
            ->map(function ($competence): ?array {
                $name = trim((string) $competence->nom);

                if ($name === '') {
                    return null;
                }

                return [
                    'nom' => $name,
                    'niveau' => (int) $competence->niveau,
                    'normalized' => $this->normalizeSkill($name),
                ];
            })
            ->filter();
    }

    private function splitMatchedAndMissingSkills(Collection $requiredSkills, Collection $studentSkills): array
    {
        $matched = collect();
        $missing = collect();

        foreach ($requiredSkills as $requiredSkill) {
            $studentSkill = $this->findStudentSkillMatch($requiredSkill, $studentSkills);

            if ($studentSkill !== null && $this->studentSkillMeetsRequiredLevel($studentSkill, $requiredSkill)) {
                $matched->push($requiredSkill['nom']);
            } else {
                $missing->push($requiredSkill['nom']);
            }
        }

        return [$matched, $missing];
    }

    private function findStudentSkillMatch(array $requiredSkill, Collection $studentSkills): ?array
    {
        $normalizedRequired = $requiredSkill['normalized'] ?? '';

        if ($normalizedRequired === '') {
            return null;
        }

        return $studentSkills->first(function (array $studentSkill) use ($normalizedRequired): bool {
            $normalizedStudent = $studentSkill['normalized'] ?? '';

            return $normalizedStudent === $normalizedRequired
                || str_contains($normalizedStudent, $normalizedRequired)
                || str_contains($normalizedRequired, $normalizedStudent);
        });
    }

    private function studentSkillMeetsRequiredLevel(array $studentSkill, array $requiredSkill): bool
    {
        return (int) ($studentSkill['niveau'] ?? 0) >= (int) ($requiredSkill['niveau'] ?? 0);
    }

    private function buildSummary(
        int $score,
        Collection $matchedSkills,
        Collection $missingSkills,
        Collection $requiredSkills
    ): string {
        if ($requiredSkills->isEmpty()) {
            return $score >= 70
                ? 'Votre profil est deja bien aligne avec cette offre.'
                : 'Le matching repose surtout sur votre profil global et votre parcours.';
        }

        $matchedCount = $matchedSkills->count();
        $requiredCount = $requiredSkills->count();

        if ($missingSkills->isEmpty()) {
            return "Vous couvrez deja les {$requiredCount} competences demandees pour cette offre.";
        }

        $firstMissing = $missingSkills->first();

        return "{$matchedCount} competence(s) sur {$requiredCount} correspondent deja. A renforcer en priorite: {$firstMissing}.";
    }

    private function normalizeSkill(string $value): string
    {
        return Str::of($value)
            ->ascii()
            ->lower()
            ->replace(['/', '-', '_'], ' ')
            ->replaceMatches('/[^a-z0-9\\s]+/', ' ')
            ->squish()
            ->value();
    }
}
