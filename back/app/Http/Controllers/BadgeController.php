<?php

namespace App\Http\Controllers;

use App\Models\Candidature;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BadgeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user        = $request->user();
        $candidatures = $user->candidatures()->get();
        $candidatureCount = $candidatures->count();
        $hasAccepted = $candidatures->where('statut', Candidature::STATUT_ACCEPTEE)->isNotEmpty();

        // Profile completeness: 6 optional fields must all be filled
        $profileFields  = ['university', 'level', 'field_of_study', 'city', 'phone', 'bio'];
        $filledCount    = collect($profileFields)->filter(fn ($f) => !empty($user->$f))->count();
        $profileComplete = $filledCount === count($profileFields);

        // Offres vues — extensible placeholder (no view tracking table yet)
        $offresVues = 0;

        $badges = [
            [
                'key'         => 'premier_pas',
                'name'        => 'Premier pas',
                'description' => 'Bienvenue sur StageLink ! Votre compte étudiant a été créé.',
                'icon'        => 'fa-solid fa-rocket',
                'color'       => 'purple',
                'unlocked'    => true,
                'unlocked_at' => $user->created_at?->toDateString(),
                'progress'    => null,
                'criteria'    => 'Créer votre compte étudiant sur StageLink.',
            ],
            [
                'key'         => 'profil_complet',
                'name'        => 'Profil complet',
                'description' => 'Tous les champs de votre profil ont été renseignés.',
                'icon'        => 'fa-solid fa-id-card',
                'color'       => 'blue',
                'unlocked'    => $profileComplete,
                'unlocked_at' => $profileComplete ? $user->updated_at?->toDateString() : null,
                'progress'    => ['current' => $filledCount, 'total' => count($profileFields)],
                'criteria'    => 'Renseigner : université, niveau, domaine, ville, téléphone et bio.',
            ],
            [
                'key'         => 'candidat_actif',
                'name'        => 'Candidat actif',
                'description' => 'Vous avez envoyé au moins 3 candidatures.',
                'icon'        => 'fa-solid fa-paper-plane',
                'color'       => 'green',
                'unlocked'    => $candidatureCount >= 3,
                'unlocked_at' => null,
                'progress'    => ['current' => min($candidatureCount, 3), 'total' => 3],
                'criteria'    => 'Envoyer au moins 3 candidatures à des offres de stage.',
            ],
            [
                'key'         => 'candidat_regulier',
                'name'        => 'Candidat régulier',
                'description' => 'Vous avez envoyé au moins 5 candidatures.',
                'icon'        => 'fa-solid fa-star',
                'color'       => 'orange',
                'unlocked'    => $candidatureCount >= 5,
                'unlocked_at' => null,
                'progress'    => ['current' => min($candidatureCount, 5), 'total' => 5],
                'criteria'    => 'Envoyer au moins 5 candidatures à des offres de stage.',
            ],
            [
                'key'         => 'top_candidat',
                'name'        => 'Top candidat',
                'description' => 'Au moins une de vos candidatures a été acceptée !',
                'icon'        => 'fa-solid fa-trophy',
                'color'       => 'gold',
                'unlocked'    => $hasAccepted,
                'unlocked_at' => null,
                'progress'    => ['current' => $hasAccepted ? 1 : 0, 'total' => 1],
                'criteria'    => 'Obtenir au moins une acceptation d\'une entreprise.',
            ],
            [
                'key'         => 'explorateur',
                'name'        => 'Explorateur',
                'description' => 'Vous avez consulté au moins 10 offres de stage.',
                'icon'        => 'fa-solid fa-compass',
                'color'       => 'teal',
                'unlocked'    => $offresVues >= 10,
                'unlocked_at' => null,
                'progress'    => ['current' => min($offresVues, 10), 'total' => 10],
                'criteria'    => 'Consulter au moins 10 offres de stage différentes.',
            ],
        ];

        $unlockedCount = collect($badges)->where('unlocked', true)->count();

        return response()->json([
            'message' => 'Badges récupérés avec succès',
            'badges'  => $badges,
            'summary' => [
                'total'    => count($badges),
                'unlocked' => $unlockedCount,
                'locked'   => count($badges) - $unlockedCount,
            ],
        ]);
    }
}
