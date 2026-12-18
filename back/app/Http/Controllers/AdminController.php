<?php

namespace App\Http\Controllers;

use App\Models\Candidature;
use App\Models\Offre;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function users(): JsonResponse
    {
        $hasIsActive = Schema::hasColumn('users', 'is_active');

        $select = ['id', 'name', 'email', 'role', 'created_at'];

        if ($hasIsActive) {
            $select[] = 'is_active';
        }

        $users = User::query()
            ->select($select)
            ->withCount('offres')
            ->latest()
            ->get()
            ->map(function (User $user) use ($hasIsActive): User {
                if (! $hasIsActive) {
                    $user->setAttribute('is_active', true);
                }

                return $user;
            });

        return response()->json($users);
    }

    public function search(Request $request): JsonResponse
    {
        $hasIsActive = Schema::hasColumn('users', 'is_active');

        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
        ]);

        $term = trim((string) ($data['q'] ?? ''));

        if (mb_strlen($term) < 2) {
            return response()->json([
                'query' => $term,
                'total' => 0,
                'totals' => [
                    'users' => 0,
                    'offres' => 0,
                    'candidatures' => 0,
                ],
                'results' => [
                    'users' => [],
                    'offres' => [],
                    'candidatures' => [],
                ],
            ]);
        }

        $like = '%' . $term . '%';

        $userSelect = ['id', 'name', 'email', 'role', 'created_at'];

        if ($hasIsActive) {
            $userSelect[] = 'is_active';
        }

        $users = User::query()
            ->select($userSelect)
            ->where(function ($query) use ($like): void {
                $query
                    ->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like);
            })
            ->latest()
            ->limit(5)
            ->get()
            ->map(function (User $user) use ($hasIsActive): array {
                return [
                    'id' => $user->id,
                    'type' => 'user',
                    'title' => $user->name,
                    'subtitle' => $user->email,
                    'meta' => ucfirst($user->role),
                    'status' => $hasIsActive
                        ? ($user->is_active ? 'Actif' : 'Inactif')
                        : 'Compte',
                    'route' => '/admin/users',
                    'search' => $user->email ?: $user->name,
                ];
            })
            ->values();

        $offres = Offre::query()
            ->select('id', 'titre', 'lieu', 'statut', 'entreprise_id', 'date_limite', 'created_at')
            ->with('entreprise:id,name')
            ->where(function ($query) use ($like): void {
                $query
                    ->where('titre', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('lieu', 'like', $like)
                    ->orWhereHas('entreprise', function ($subQuery) use ($like): void {
                        $subQuery->where('name', 'like', $like);
                    });
            })
            ->latest()
            ->limit(5)
            ->get()
            ->map(function (Offre $offre): array {
                return [
                    'id' => $offre->id,
                    'type' => 'offre',
                    'title' => $offre->titre,
                    'subtitle' => $offre->entreprise?->name ?? 'Entreprise',
                    'meta' => $offre->lieu ?: 'Lieu non precise',
                    'status' => $offre->statut,
                    'route' => '/admin/offres',
                    'search' => $offre->titre,
                ];
            })
            ->values();

        $candidatures = Candidature::query()
            ->select('id', 'statut', 'offre_id', 'etudiant_id', 'created_at')
            ->with([
                'etudiant:id,name,email',
                'offre:id,titre,entreprise_id',
                'offre.entreprise:id,name',
            ])
            ->where(function ($query) use ($like): void {
                $query
                    ->whereHas('etudiant', function ($subQuery) use ($like): void {
                        $subQuery
                            ->where('name', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    })
                    ->orWhereHas('offre', function ($subQuery) use ($like): void {
                        $subQuery
                            ->where('titre', 'like', $like)
                            ->orWhere('description', 'like', $like)
                            ->orWhere('lieu', 'like', $like);
                    })
                    ->orWhereHas('offre.entreprise', function ($subQuery) use ($like): void {
                        $subQuery->where('name', 'like', $like);
                    });
            })
            ->latest()
            ->limit(5)
            ->get()
            ->map(function (Candidature $candidature): array {
                return [
                    'id' => $candidature->id,
                    'type' => 'candidature',
                    'title' => $candidature->etudiant?->name ?? 'Etudiant',
                    'subtitle' => $candidature->offre?->titre ?? 'Offre',
                    'meta' => $candidature->offre?->entreprise?->name ?? 'Entreprise',
                    'status' => $candidature->statut,
                    'route' => '/admin/candidatures',
                    'search' => $candidature->etudiant?->name
                        ?: ($candidature->offre?->titre ?? ('Candidature #' . $candidature->id)),
                ];
            })
            ->values();

        return response()->json([
            'query' => $term,
            'total' => $users->count() + $offres->count() + $candidatures->count(),
            'totals' => [
                'users' => $users->count(),
                'offres' => $offres->count(),
                'candidatures' => $candidatures->count(),
            ],
            'results' => [
                'users' => $users,
                'offres' => $offres,
                'candidatures' => $candidatures,
            ],
        ]);
    }

    public function updateUserRole(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'role' => ['required', 'string', Rule::in(User::ROLES)],
        ]);

        if ($request->user()->id === $user->id && $data['role'] !== User::ROLE_ADMIN) {
            return response()->json([
                'message' => 'Un administrateur ne peut pas se retirer lui-meme son acces admin.',
            ], 422);
        }

        $user->update($data);

        return response()->json([
            'message' => 'Role utilisateur mis a jour avec succes.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
        ]);
    }

    public function toggleUserStatus(Request $request, User $user): JsonResponse
    {
        if ($request->user()->id === $user->id) {
            return response()->json([
                'message' => 'Vous ne pouvez pas desactiver votre propre compte.',
            ], 422);
        }

        $user->is_active = !$user->is_active;
        $user->save();

        return response()->json([
            'message' => $user->is_active ? 'Compte active avec succes.' : 'Compte desactive avec succes.',
            'is_active' => $user->is_active
        ]);
    }

    public function deleteUser(Request $request, User $user): JsonResponse
    {
        if ($request->user()->id === $user->id) {
            return response()->json([
                'message' => 'Vous ne pouvez pas supprimer votre propre compte.',
            ], 422);
        }

        $user->delete();

        return response()->json([
            'message' => 'Utilisateur supprime avec succes.'
        ]);
    }

    public function statistics(): array
    {
        return [
            'users_total' => User::count(),
            'etudiants_total' => User::where('role', User::ROLE_ETUDIANT)->count(),
            'entreprises_total' => User::where('role', User::ROLE_ENTREPRISE)->count(),
            'admins_total' => User::where('role', User::ROLE_ADMIN)->count(),
            'offres_total' => Offre::count(),
            'offres_publiees_total' => Offre::publishedActive()->count(),
            'offres_brouillon_total' => Offre::where('statut', Offre::STATUT_BROUILLON)->count(),
            'offres_fermees_total' => Offre::where('statut', Offre::STATUT_FERMEE)->count(),
            'candidatures_total' => \App\Models\Candidature::count(),
        ];
    }
}
