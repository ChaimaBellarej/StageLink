<?php

namespace App\Http\Controllers;

use App\Models\Candidature;
use App\Models\Offre;
use App\Models\User;
use App\Support\PublicMedia;
use App\Services\AiOfferMatchingService;
use App\Services\AtsRankingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    public function etudiant(Request $request, AtsRankingService $atsService, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $competences = $user->competences()
            ->orderByDesc('niveau')
            ->orderBy('nom')
            ->get();

        $competenceMoyenne = (int) round($competences->avg('niveau') ?? 0);
        $profileScore = $this->calculateProfileScore($user, $competences->count());
        $badgeSummary = $this->badgeSummary($user);

        $publishedOffres = Offre::query()
            ->with('entreprise:id,name')
            ->publishedActive()
            ->latest()
            ->get();

        $recommendedOffers = $publishedOffres
            ->map(function (Offre $offre) use ($user, $atsService, $aiMatchingService) {
                $matching = $aiMatchingService->buildForOffer($offre, $user);

                if (($matching['is_recommended'] ?? false) !== true) {
                    return null;
                }

                $score = (int) ($matching['matching_score'] ?? 0);

                return [
                    'id' => $offre->id,
                    'title' => $offre->titre,
                    'company' => $offre->entreprise?->name ?? 'Entreprise',
                    'city' => $offre->lieu,
                    'type' => $offre->type_stage,
                    'score' => $score,
                    'match_label' => $atsService->getMatchLabel($score),
                    'created_at' => $offre->created_at?->toISOString(),
                ];
            })
            ->filter()
            ->sortByDesc('score')
            ->values();

        $recentApplications = $user->candidatures()
            ->with(['offre.entreprise:id,name'])
            ->latest()
            ->take(4)
            ->get()
            ->map(function (Candidature $candidature) use ($atsService): array {
                $score = $atsService->calculateMatchScore($candidature);
                return [
                    'id' => $candidature->id,
                    'title' => $candidature->offre?->titre ?? 'Offre de stage',
                    'company' => $candidature->offre?->entreprise?->name ?? 'Entreprise',
                    'status' => $candidature->statut,
                    'match_score' => $score,
                    'match_label' => $atsService->getMatchLabel($score),
                    'created_at' => $candidature->created_at?->toISOString(),
                ];
            })
            ->values();


        return response()->json([
            'message' => 'Dashboard etudiant',
            'user' => $this->userPayload($user),
            'role' => 'etudiant',
            'competences' => $competences,
            'recommended_offers' => $recommendedOffers->take(4)->values(),
            'recent_applications' => $recentApplications,
            'stats' => [
                'offres_publiees_total' => $publishedOffres->count(),
                'mes_candidatures_total' => $user->candidatures()->count(),
                'mes_candidatures_en_attente_total' => $user->candidatures()->where('statut', Candidature::STATUT_EN_ATTENTE)->count(),
                'mes_candidatures_acceptees_total' => $user->candidatures()->where('statut', Candidature::STATUT_ACCEPTEE)->count(),
                'mes_candidatures_refusees_total' => $user->candidatures()->where('statut', Candidature::STATUT_REFUSEE)->count(),
                'competences_total' => $competences->count(),
                'competence_moyenne' => $competenceMoyenne,
                'profile_score' => $profileScore,
                'badges_total' => $badgeSummary['total'],
                'badges_unlocked_total' => $badgeSummary['unlocked'],
                'compatible_offres_total' => $recommendedOffers->count(),
            ],
        ]);
    }

    public function entreprise(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $recentCandidatures = Candidature::whereHas('offre', fn ($query) => $query->withTrashed()->where('entreprise_id', $user->id))
            ->with(['offre:id,titre', 'etudiant:id,name'])
            ->latest()
            ->take(5)
            ->get()
            ->map(function (Candidature $candidature): array {
                return [
                    'id' => $candidature->id,
                    'user_name' => $candidature->etudiant?->name ?? 'Etudiant',
                    'offre_titre' => $candidature->offre?->titre ?? 'Offre de stage',
                    'status' => $candidature->statut,
                    'created_at' => $candidature->created_at?->toISOString(),
                ];
            });

        $offresFermees = $user->offres()->where('statut', Offre::STATUT_FERMEE)->count();
        $entretiensPrevus = \App\Models\Entretien::whereHas('candidature.offre', fn ($q) => $q->where('entreprise_id', $user->id))
            ->where('date_entretien', '>=', now())
            ->count();

        // Calcul du temps de réponse moyen (en jours)
        $candidaturesTraitees = Candidature::whereHas('offre', fn ($q) => $q->where('entreprise_id', $user->id))
            ->where('statut', '!=', Candidature::STATUT_EN_ATTENTE)
            ->get();

        $tempsReponseMoyen = 0;
        if ($candidaturesTraitees->isNotEmpty()) {
            $totalHours = $candidaturesTraitees->sum(function ($c) {
                return $c->created_at->diffInHours($c->updated_at);
            });
            $tempsReponseMoyen = round(($totalHours / $candidaturesTraitees->count()) / 24, 1);
        }

        $candidaturesTotales = Candidature::whereHas('offre', fn ($query) => $query->withTrashed()->where('entreprise_id', $user->id))->count();
        $noteMoyenne = round((float) ($user->evaluationsRecues()->avg('note') ?? 0), 1);

        return response()->json([
            'message' => 'Dashboard entreprise',
            'user' => array_merge($this->userPayload($user), [
                'note_moyenne' => $noteMoyenne,
            ]),
            'role' => 'entreprise',
            'recent_candidatures' => $recentCandidatures,
            'stats' => [
                'mes_offres_total' => $user->offres()->count(),
                'mes_offres_publiees_total' => $user->offres()->publishedActive()->count(),
                'mes_offres_brouillon_total' => $user->offres()->where('statut', Offre::STATUT_BROUILLON)->count(),
                'candidatures_recues_total' => $candidaturesTotales,
                'candidatures_recues_en_attente_total' => Candidature::whereHas('offre', fn ($query) => $query->withTrashed()->where('entreprise_id', $user->id))
                    ->where('statut', Candidature::STATUT_EN_ATTENTE)
                    ->count(),
                'offres_fermees_count' => $offresFermees,
                'entretiens_prevus_count' => $entretiensPrevus,
                'temps_reponse_moyen' => $tempsReponseMoyen,
                'taux_reponse' => $candidaturesTotales > 0 ? round(($candidaturesTraitees->count() / $candidaturesTotales) * 100) : 0,
            ],
        ]);
    }

    public function admin(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Dashboard admin',
            'user' => $this->userPayload($request->user()),
            'role' => 'admin',
            'stats' => [
                'users_total' => User::count(),
                'etudiants_total' => User::where('role', User::ROLE_ETUDIANT)->count(),
                'entreprises_total' => User::where('role', User::ROLE_ENTREPRISE)->count(),
                'admins_total' => User::where('role', User::ROLE_ADMIN)->count(),
                'offres_total' => Offre::count(),
                'offres_publiees_total' => Offre::publishedActive()->count(),
                'candidatures_total' => Candidature::count(),
            ],
        ]);
    }

    private function studentSkillKeywords(Collection $competences): array
    {
        return $competences
            ->pluck('nom')
            ->filter(fn ($skill) => is_string($skill) && trim($skill) !== '')
            ->map(fn (string $skill) => mb_strtolower(trim($skill)))
            ->unique()
            ->values()
            ->all();
    }

    private function mapRecommendedOffer(Offre $offre, array $skillKeywords): array
    {
        return [
            'id' => $offre->id,
            'title' => $offre->titre,
            'company' => $offre->entreprise?->name ?? 'Entreprise',
            'city' => $offre->lieu,
            'type' => $offre->type_stage,
            'score' => $this->offerMatchScore($offre, $skillKeywords),
            'created_at' => $offre->created_at?->toISOString(),
        ];
    }

    private function offerMatchScore(Offre $offre, array $skillKeywords): int
    {
        $text = mb_strtolower(trim(implode(' ', [
            $offre->titre ?? '',
            $offre->description ?? '',
            $offre->lieu ?? '',
            $offre->type_stage ?? '',
        ])));

        if ($skillKeywords === []) {
            $baseScore = 60;
        } else {
            $matchedSkills = collect($skillKeywords)
                ->filter(fn (string $skill) => $skill !== '' && str_contains($text, $skill))
                ->count();

            $matchRatio = $matchedSkills / max(count($skillKeywords), 1);
            $baseScore = 45 + (int) round($matchRatio * 40);
        }

        $bonus = 0;

        if ($offre->created_at !== null && $offre->created_at->greaterThan(now()->subDays(10))) {
            $bonus += 8;
        }

        if ($offre->date_limite !== null && $offre->date_limite->greaterThanOrEqualTo(now()->startOfDay())) {
            $bonus += 5;
        }

        if ($offre->remuneration !== null) {
            $bonus += 3;
        }

        return max(35, min(99, $baseScore + $bonus));
    }

    private function calculateProfileScore(User $user, int $competenceCount): int
    {
        $score = 20;

        $optionalFields = [
            $user->university,
            $user->level,
            $user->field_of_study,
            $user->city,
            $user->phone,
            $user->bio,
            $user->linkedin_url,
            $user->github_url,
            $user->portfolio_url,
        ];

        foreach ($optionalFields as $field) {
            if (! empty($field)) {
                $score += 7;
            }
        }

        if ($user->profile_photo_path) {
            $score += 8;
        }

        if ($user->cv_path) {
            $score += 9;
        }

        $score += min(20, $competenceCount * 4);

        return min(100, $score);
    }

    private function badgeSummary(User $user): array
    {
        $candidatures = $user->candidatures()->get();
        $candidatureCount = $candidatures->count();
        $hasAccepted = $candidatures->where('statut', Candidature::STATUT_ACCEPTEE)->isNotEmpty();

        $profileFields = ['university', 'level', 'field_of_study', 'city', 'phone', 'bio'];
        $filledCount = collect($profileFields)
            ->filter(fn (string $field) => ! empty($user->{$field}))
            ->count();

        $profileComplete = $filledCount === count($profileFields);
        $total = 6;
        $unlocked = 1;

        if ($profileComplete) {
            $unlocked++;
        }

        if ($candidatureCount >= 3) {
            $unlocked++;
        }

        if ($candidatureCount >= 5) {
            $unlocked++;
        }

        if ($hasAccepted) {
            $unlocked++;
        }

        return [
            'total' => $total,
            'unlocked' => $unlocked,
        ];
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'linkedin_url' => $user->linkedin_url,
            'github_url' => $user->github_url,
            'portfolio_url' => $user->portfolio_url,
            'university' => $user->university,
            'level' => $user->level,
            'field_of_study' => $user->field_of_study,
            'city' => $user->city,
            'phone' => $user->phone,
            'bio' => $user->bio,
            'skills' => $user->skillNames(),
            'website_url' => $user->website_url,
            'industry' => $user->industry,
            'company_size' => $user->company_size,
            'address' => $user->address,
            'cv_path' => $user->cv_path,
            'cv_url' => PublicMedia::url($user->cv_path),
            'profile_photo_path' => $user->profile_photo_path,
            'profile_photo_url' => PublicMedia::url($user->profile_photo_path),
        ];
    }
}
