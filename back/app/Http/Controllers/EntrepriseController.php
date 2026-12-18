<?php

namespace App\Http\Controllers;

use App\Models\Report;
use App\Services\ModerationReportService;
use App\Support\PublicMedia;
use Illuminate\Http\Request;

class EntrepriseController extends Controller
{
    public function index(Request $request)
    {
        $search = $request->query('search');

        $entreprises = \App\Models\User::where('role', 'entreprise')
            ->withCount(['offres as offres_actives_count' => function ($query) {
                $query->where('statut', 'publiee');
            }])
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('industry', 'like', "%{$search}%")
                        ->orWhere('domaines', 'like', "%{$search}%");
                });
            })
            ->orderBy('is_verified_partner', 'desc')
            ->orderBy('name', 'asc')
            ->get(['id', 'name', 'slogan', 'industry', 'domaines', 'technologies', 'cover_photo_path', 'profile_photo_path', 'is_verified_partner'])
            ->map(function ($entreprise) {
                return [
                    'id' => $entreprise->id,
                    'name' => $entreprise->name,
                    'slogan' => $entreprise->slogan,
                    'industry' => $entreprise->industry,
                    'domaines' => $entreprise->domaines,
                    'technologies' => $entreprise->technologies,
                    'cover_photo_path' => $entreprise->cover_photo_path,
                    'cover_photo_url' => PublicMedia::url($entreprise->cover_photo_path),
                    'profile_photo_path' => $entreprise->profile_photo_path,
                    'profile_photo_url' => PublicMedia::url($entreprise->profile_photo_path),
                    'is_verified_partner' => $entreprise->is_verified_partner,
                    'offres_actives_count' => $entreprise->offres_actives_count,
                ];
            })
            ->values();

        return response()->json($entreprises);
    }

    public function showVitrine($id)
    {
        $entreprise = \App\Models\User::with(['entreprisePhotos' => function ($q) {
            $q->orderBy('category')->orderBy('sort_order');
        }, 'offres' => function ($query) {
            $query->where('statut', 'publiee')->orderBy('created_at', 'desc');
        }])->where('role', 'entreprise')->findOrFail($id);

        $offresIds = $entreprise->offres()->pluck('id');
        $candidatures = \App\Models\Candidature::whereIn('offre_id', $offresIds);
        $totalCandidatures = $candidatures->count();
        $processedCandidatures = (clone $candidatures)->where('statut', '!=', 'en_attente')->count();

        $tauxReponse = $totalCandidatures > 0
            ? round(($processedCandidatures / $totalCandidatures) * 100)
            : 0;

        $stats = [
            'offres_count' => $entreprise->offres()->where('statut', 'publiee')->count(),
            'candidatures_recues' => $totalCandidatures,
            'candidats_recrutes' => (clone $candidatures)->where('statut', 'acceptee')->count(),
            'taux_reponse' => $tauxReponse,
            'note_moyenne' => round((float) ($entreprise->evaluationsRecues()->avg('note') ?? 0), 1),
        ];

        return response()->json([
            'entreprise' => array_merge($entreprise->toArray(), [
                'matricule_fiscale' => $entreprise->matricule_fiscale,
                'cover_photo_url' => PublicMedia::url($entreprise->cover_photo_path),
                'profile_photo_url' => PublicMedia::url($entreprise->profile_photo_path),
            ]),
            'stats' => $stats,
        ]);
    }

    public function report(Request $request, $id, ModerationReportService $moderationReportService)
    {
        $data = $request->validate([
            'reason' => 'required|string|max:255',
            'custom_reason' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:2000',
            'priority' => 'nullable|string|in:low,medium,high,urgent',
        ]);

        \App\Models\User::where('role', 'entreprise')->findOrFail($id);

        $report = $moderationReportService->createReport(
            $request->user(),
            Report::TARGET_ENTREPRISE,
            (int) $id,
            $data
        );

        return response()->json([
            'message' => 'Signalement envoye avec succes.',
            'report' => $report,
        ], 201);
    }
}
