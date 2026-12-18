<?php

namespace App\Http\Controllers;

use App\Models\Offre;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class LandingController extends Controller
{
    public function stats(): JsonResponse
    {
        return response()->json([
            'offres_count' => Offre::publishedActive()->count(),
            'entreprises_count' => User::where('role', 'entreprise')->count(),
            'etudiants_count' => User::where('role', 'etudiant')->count(),
            'candidatures_count' => \App\Models\Candidature::count(),
        ]);
    }

    public function topCompanies(): JsonResponse
    {
        $companies = User::where('role', 'entreprise')
            ->withCount('offres')
            ->orderByDesc('offres_count')
            ->take(6)
            ->get();

        return response()->json($companies);
    }

    public function latestOffers(): JsonResponse
    {
        $offres = Offre::publishedActive()
            ->with('entreprise:id,name,profile_photo_path')
            ->latest()
            ->take(6)
            ->get();

        return response()->json($offres);
    }
}
