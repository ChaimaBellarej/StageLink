<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Offre;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class FollowedEntrepriseController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user) return response()->json([], 401);

        $query = $user->followingEntreprises()->with([
            'entreprise' => function ($q) {
                $q->select('id', 'name', 'slogan', 'industry', 'profile_photo_path', 'updated_at')
                  ->withCount('offres')
                  ->withCount('followers');
            }
        ]);

        if ($request->has('search') && !empty($request->search)) {
            $search = $request->search;
            $query->whereHas('entreprise', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('industry', 'like', "%{$search}%");
            });
        }

        if ($request->has('industry') && !empty($request->industry)) {
            $query->whereHas('entreprise', function ($q) use ($request) {
                $q->where('industry', $request->industry);
            });
        }

        $follows = $query->latest()->paginate(9)->through(function ($follow) {
            $ent = $follow->entreprise;
            return [
                'id' => $ent->id,
                'name' => $ent->name,
                'slogan' => $ent->slogan,
                'industry' => $ent->industry,
                'profile_photo_url' => $ent->profile_photo_path ? url('storage/' . $ent->profile_photo_path) : null,
                'offres_count' => $ent->offres_count,
                'followers_count' => $ent->followers_count,
                'note_moyenne' => $ent->evaluationsRecues()->avg('note') ?? 0,
                'followed_at' => $follow->created_at,
                'last_active' => $ent->updated_at,
            ];
        });

        $industries = $user->followingEntreprises()
            ->with('entreprise:id,industry')
            ->get()
            ->pluck('entreprise.industry')
            ->filter()
            ->unique()
            ->values();

        return response()->json([
            'data' => $follows,
            'filters' => [
                'industries' => $industries
            ]
        ]);
    }

    public function activity()
    {
        $user = Auth::user();
        if (!$user) return response()->json([], 401);

        // Récupérer les IDs des entreprises suivies
        $followedIds = $user->followingEntreprises()->pluck('entreprise_id');

        // Dernières offres des entreprises suivies uniquement
        $latestOffers = Offre::whereIn('entreprise_id', $followedIds)
            ->with(['entreprise' => function($q) {
                $q->select('id', 'name', 'profile_photo_path', 'updated_at');
            }])
            ->publishedActive() // Uniquement les offres publiées et non expirées
            ->latest()
            ->take(5)
            ->get()
            ->map(function ($offre) {
                return [
                    'id' => $offre->id,
                    'titre' => $offre->titre,
                    'type_stage' => $offre->type_stage,
                    'ville' => $offre->lieu,
                    'created_at' => $offre->created_at,
                    'entreprise' => [
                        'id' => $offre->entreprise->id,
                        'name' => $offre->entreprise->name,
                        'profile_photo_url' => $offre->entreprise->profile_photo_path ? url('storage/' . $offre->entreprise->profile_photo_path) : null,
                    ]
                ];
            });

        // Suggestions distinctes d'entreprises populaires (non suivies)
        $suggestions = User::where('role', 'entreprise')
            ->whereNotIn('id', $followedIds)
            ->where('is_active', true)
            ->withCount('followers')
            ->orderByDesc('followers_count')
            ->take(3)
            ->get()
            ->map(function ($ent) {
                return [
                    'id' => $ent->id,
                    'name' => $ent->name,
                    'industry' => $ent->industry,
                    'profile_photo_url' => $ent->profile_photo_path ? url('storage/' . $ent->profile_photo_path) : null,
                    'followers_count' => $ent->followers_count,
                ];
            });

        return response()->json([
            'latest_offers' => $latestOffers,
            'suggestions' => $suggestions,
        ]);
    }
}
