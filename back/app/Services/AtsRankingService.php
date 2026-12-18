<?php

namespace App\Services;

use App\Models\Candidature;
use App\Models\Competence;
use Illuminate\Support\Str;

class AtsRankingService
{
    public function hasRequiredSkillsMastered(Candidature $candidature): bool
    {
        $offre = $candidature->offre;
        $etudiant = $candidature->etudiant;

        if (! $offre || ! $etudiant) {
            return false;
        }

        $etudiant->loadMissing(['competences']);

        $requiredSkills = collect($offre->competences_requises ?? [])
            ->filter()
            ->values()
            ->all();

        if ($requiredSkills === []) {
            return true;
        }

        $studentCompetences = $this->mapStudentCompetences($etudiant->competences->all());

        foreach ($requiredSkills as $required) {
            $requiredName = trim((string) (is_array($required)
                ? ($required['nom'] ?? $required['name'] ?? '')
                : $required));

            if ($requiredName === '') {
                continue;
            }

            $levelNeeded = (int) (is_array($required)
                ? ($required['niveau'] ?? $required['level'] ?? 50)
                : 50);

            $match = $this->findMatchingStudentCompetence($requiredName, $studentCompetences);

            if ($match === null || (int) ($match['niveau'] ?? 0) < $levelNeeded) {
                return false;
            }
        }

        return true;
    }

    public function calculateMatchScore(Candidature $candidature): int
    {
        $offre = $candidature->offre;
        $etudiant = $candidature->etudiant;

        if (! $offre || ! $etudiant) {
            return 0;
        }

        $etudiant->loadMissing(['competences', 'experiences']);

        $score = 0.0;

        $requiredSkills = collect($offre->competences_requises ?? [])
            ->filter()
            ->values()
            ->all();

        $studentCompetences = $this->mapStudentCompetences($etudiant->competences->all());

        if ($requiredSkills !== []) {
            $matchedPoints = 0.0;
            $possiblePoints = 0.0;

            foreach ($requiredSkills as $required) {
                $requiredName = trim((string) (is_array($required)
                    ? ($required['nom'] ?? $required['name'] ?? '')
                    : $required));

                if ($requiredName === '') {
                    continue;
                }

                $levelNeeded = (int) (is_array($required)
                    ? ($required['niveau'] ?? $required['level'] ?? 50)
                    : 50);

                $match = $this->findMatchingStudentCompetence($requiredName, $studentCompetences);
                $priorityBonus = $match !== null
                    ? $this->priorityBonus((string) ($match['priorite'] ?? Competence::PRIORITE_MEDIUM))
                    : 0;

                $possiblePoints += 100 + $priorityBonus;

                if ($match === null) {
                    continue;
                }

                $basePoints = $this->levelPoints(
                    (int) ($match['niveau'] ?? 0),
                    $levelNeeded,
                    (bool) ($match['exact'] ?? false)
                );

                if ($basePoints <= 0) {
                    continue;
                }

                $matchedPoints += min(100 + $priorityBonus, $basePoints + $priorityBonus);
            }

            $score += $possiblePoints > 0 ? ($matchedPoints / $possiblePoints) * 50 : 0;
        } else {
            $score += $studentCompetences !== [] ? 35 : 15;
        }

        $offreDescription = Str::lower((string) ($offre->description ?? ''));

        if ($etudiant->level) {
            if (Str::contains($offreDescription, Str::lower($etudiant->level))) {
                $score += 15;
            } else {
                $score += 10;
            }
        }

        if ($etudiant->field_of_study && Str::contains($offreDescription, Str::lower($etudiant->field_of_study))) {
            $score += 5;
        }

        if ($this->cityMatchesOffer($etudiant->city, $offre->lieu)) {
            $score += 10;
        }

        $experienceCount = $etudiant->experiences->count();

        if ($experienceCount >= 3) {
            $score += 20;
        } elseif ($experienceCount >= 1) {
            $score += 15;
        }

        if ($etudiant->cv_path) {
            $score += 4;
        }

        if ($etudiant->profile_photo_path) {
            $score += 3;
        }

        if ($etudiant->bio && strlen($etudiant->bio) > 50) {
            $score += 3;
        }

        return (int) min(100, round($score));
    }

    public function getMatchLabel(int $score): string
    {
        return match (true) {
            $score >= 85 => 'Excellente',
            $score >= 70 => 'Tres bonne',
            $score >= 50 => 'Bonne',
            $score >= 30 => 'Moyenne',
            default => 'Faible',
        };
    }

    /**
     * @param  array<int, Competence>  $competences
     * @return array<string, array{nom: string, niveau: int, priorite: string}>
     */
    private function mapStudentCompetences(array $competences): array
    {
        $mapped = [];

        foreach ($competences as $competence) {
            $normalized = $this->normalizeSkill((string) $competence->nom);

            if ($normalized === '') {
                continue;
            }

            $mapped[$normalized] = [
                'nom' => (string) $competence->nom,
                'niveau' => (int) $competence->niveau,
                'priorite' => (string) ($competence->priorite ?: Competence::PRIORITE_MEDIUM),
            ];
        }

        return $mapped;
    }

    /**
     * @param  array<string, array{nom: string, niveau: int, priorite: string}>  $studentCompetences
     * @return array{nom: string, niveau: int, priorite: string, exact: bool}|null
     */
    private function findMatchingStudentCompetence(string $requiredName, array $studentCompetences): ?array
    {
        $normalizedRequired = $this->normalizeSkill($requiredName);

        if ($normalizedRequired === '') {
            return null;
        }

        if (isset($studentCompetences[$normalizedRequired])) {
            return [
                ...$studentCompetences[$normalizedRequired],
                'exact' => true,
            ];
        }

        foreach ($studentCompetences as $normalizedStudent => $competence) {
            if (
                str_contains($normalizedStudent, $normalizedRequired)
                || str_contains($normalizedRequired, $normalizedStudent)
            ) {
                return [
                    ...$competence,
                    'exact' => false,
                ];
            }
        }

        return null;
    }

    private function levelPoints(int $studentLevel, int $requiredLevel, bool $exact): float
    {
        if ($exact) {
            if ($studentLevel >= $requiredLevel) {
                return 100;
            }

            $ratio = $requiredLevel > 0 ? ($studentLevel / $requiredLevel) : 0;

            return max(40, min(95, 45 + ($ratio * 45)));
        }

        return max(30, min(75, 35 + ($studentLevel * 0.4)));
    }

    private function priorityBonus(string $priority): int
    {
        return match ($priority) {
            Competence::PRIORITE_HIGH => 14,
            Competence::PRIORITE_MEDIUM => 7,
            Competence::PRIORITE_LOW => 0,
            default => 5,
        };
    }

    private function cityMatchesOffer(?string $studentCity, ?string $offerLocation): bool
    {
        $normalizedStudentCity = $this->normalizeLocation($studentCity);
        $normalizedOfferLocation = $this->normalizeLocation($offerLocation);

        if ($normalizedStudentCity === '' || $normalizedOfferLocation === '') {
            return false;
        }

        return $normalizedStudentCity === $normalizedOfferLocation
            || str_contains($normalizedOfferLocation, $normalizedStudentCity)
            || str_contains($normalizedStudentCity, $normalizedOfferLocation);
    }

    private function normalizeLocation(?string $value): string
    {
        return Str::of((string) $value)
            ->ascii()
            ->lower()
            ->replace(',', ' ')
            ->replace('-', ' ')
            ->replaceMatches('/[^a-z0-9\\s]+/', ' ')
            ->squish()
            ->value();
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
