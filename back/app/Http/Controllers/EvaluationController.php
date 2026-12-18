<?php

namespace App\Http\Controllers;

use App\Models\Evaluation;
use App\Models\User;
use App\Models\Report;
use App\Services\ModerationReportService;
use App\Support\PublicMedia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class EvaluationController extends Controller
{
    public function index(Request $request, $entrepriseId)
    {
        $entreprise = User::where('role', 'entreprise')->findOrFail($entrepriseId);

        $sort = $request->query('sort', 'recent'); // recent, best, useful

        $query = Evaluation::where('entreprise_id', $entrepriseId)
            ->with(['etudiant:id,name,profile_photo_path', 'likes'])
            ->withCount('likes');

        if ($sort === 'best') {
            $query->orderByDesc('note');
        } elseif ($sort === 'useful') {
            $query->orderByDesc('likes_count');
        } else {
            $query->latest();
        }

        $evaluations = $query->paginate(10)->through(
            fn (Evaluation $eval) => $this->formatEvaluation($eval, Auth::id())
        );

        // Distribution des notes
        $distribution = Evaluation::where('entreprise_id', $entrepriseId)
            ->selectRaw('note, count(*) as count')
            ->groupBy('note')
            ->pluck('count', 'note')
            ->toArray();

        $total = array_sum($distribution);
        $distributionPct = [];
        for ($i = 5; $i >= 1; $i--) {
            $count = $distribution[$i] ?? 0;
            $distributionPct[$i] = $total > 0 ? round(($count / $total) * 100) : 0;
        }

        return response()->json([
            'evaluations' => $evaluations,
            'distribution' => $distributionPct,
            'total_reviews' => $total,
            'average' => $entreprise->evaluationsRecues()->avg('note') ?? 0,
        ]);
    }

    public function store(Request $request, $entrepriseId)
    {
        $request->validate([
            'note' => 'required|integer|min:1|max:5',
            'commentaire' => 'nullable|string|max:1000',
        ]);

        $user = Auth::user();
        if (!$user || $user->role !== 'etudiant') {
            return response()->json(['message' => 'Only students can rate companies'], 403);
        }

        $entreprise = User::where('role', 'entreprise')->findOrFail($entrepriseId);

        $evaluation = Evaluation::updateOrCreate(
            [
                'etudiant_id' => $user->id,
                'entreprise_id' => $entrepriseId,
            ],
            [
                'note' => $request->note,
                'commentaire' => $request->commentaire,
            ]
        );

        $evaluation->loadMissing(['etudiant:id,name,profile_photo_path', 'likes']);
        $evaluation->loadCount('likes');

        // Notify Enterprise
        $average = $entreprise->evaluationsRecues()->avg('note');
        
        \App\Models\Notification::send(
            $user->id,
            $entreprise->id,
            'nouvel_avis',
            'Nouvel avis recu',
            "L'etudiant {$user->name} a laisse une note de {$request->note}/5.",
            "/entreprise/profil", // Link to vitrine/reviews section
            [
                'evaluation_id' => $evaluation->id,
                'note' => $evaluation->note,
                'commentaire' => $evaluation->commentaire,
                'etudiant_name' => $user->name,
                'etudiant_avatar' => PublicMedia::url($user->profile_photo_path),
            ]
        );

        return response()->json([
            'message' => 'Evaluation enregistrée avec succès',
            'evaluation' => $this->formatEvaluation($evaluation, $user->id),
            'average' => $average
        ]);
    }

    public function destroy($entrepriseId)
    {
        $user = Auth::user();
        $evaluation = Evaluation::where('etudiant_id', $user->id)
            ->where('entreprise_id', $entrepriseId)
            ->firstOrFail();
            
        $evaluation->delete();

        return response()->json(['message' => 'Evaluation deleted']);
    }

    public function status($entrepriseId)
    {
        $user = Auth::user();
        if (!$user) return response()->json(['rated' => false]);

        $evaluation = Evaluation::where('etudiant_id', $user->id)
            ->where('entreprise_id', $entrepriseId)
            ->first();

        return response()->json([
            'rated' => $evaluation ? true : false,
            'note' => $evaluation ? $evaluation->note : null,
            'commentaire' => $evaluation ? $evaluation->commentaire : null,
        ]);
    }

    public function toggleLike($entrepriseId, $evaluationId)
    {
        $user = Auth::user();
        $evaluation = Evaluation::where('entreprise_id', $entrepriseId)->findOrFail($evaluationId);

        $existingLike = $evaluation->likes()->where('etudiant_id', $user->id)->first();

        if ($existingLike) {
            $existingLike->delete();
            return response()->json(['message' => 'Like removed', 'liked' => false]);
        } else {
            $evaluation->likes()->create(['etudiant_id' => $user->id]);

            // Notify comment owner if it's not the same person
            if ($evaluation->etudiant_id !== $user->id) {
                \App\Models\Notification::send(
                    $user->id,
                    $evaluation->etudiant_id,
                    'like_commentaire',
                    'Nouveau like sur votre avis',
                    "{$user->name} a aimé votre commentaire sur l'entreprise.",
                    "/etudiant/entreprises/{$entrepriseId}/vitrine",
                    [
                        'evaluation_id' => $evaluation->id,
                        'comment_snippet' => \Illuminate\Support\Str::limit($evaluation->commentaire, 50),
                        'liker_name' => $user->name,
                        'liker_avatar' => PublicMedia::url($user->profile_photo_path),
                        'type' => 'like'
                    ]
                );
            }

            return response()->json(['message' => 'Like added', 'liked' => true]);
        }
    }

    public function report(Request $request, $entrepriseId, $evaluationId, ModerationReportService $moderationReportService)
    {
        $data = $request->validate([
            'reason' => 'required|string|max:255',
            'custom_reason' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:2000',
            'priority' => 'nullable|string|in:low,medium,high,urgent',
        ]);

        Evaluation::where('entreprise_id', $entrepriseId)->findOrFail($evaluationId);

        $report = $moderationReportService->createReport(
            $request->user(),
            Report::TARGET_EVALUATION,
            (int) $evaluationId,
            $data
        );

        return response()->json([
            'message' => 'Signalement envoye avec succes.',
            'report' => $report,
        ], 201);
    }

    private function formatEvaluation(Evaluation $eval, ?int $viewerId = null): array
    {
        return [
            'id' => $eval->id,
            'note' => $eval->note,
            'commentaire' => $eval->commentaire,
            'created_at' => $eval->created_at,
            'likes_count' => $eval->likes_count ?? $eval->likes()->count(),
            'is_liked' => $viewerId ? $eval->likes->contains('etudiant_id', $viewerId) : false,
            'etudiant' => [
                'id' => $eval->etudiant->id,
                'name' => $eval->etudiant->name,
                'profile_photo_url' => PublicMedia::url($eval->etudiant->profile_photo_path),
            ],
        ];
    }
}
