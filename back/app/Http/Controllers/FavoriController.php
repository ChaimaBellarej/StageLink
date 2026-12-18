<?php

namespace App\Http\Controllers;

use App\Models\Offre;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class FavoriController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($request->user()->favoriteOffres()->get());
    }

    public function toggle(Request $request, Offre $offre): JsonResponse
    {
        $user = $request->user();
        $isFavori = $user->favoriteOffres()->where('offre_id', $offre->id)->exists();

        if ($isFavori) {
            $user->favoriteOffres()->detach($offre->id);
            $message = 'Offre retirée des favoris';
            $status = false;
        } else {
            $user->favoriteOffres()->attach($offre->id);
            $message = 'Offre ajoutée aux favoris';
            $status = true;
        }

        return response()->json(['message' => $message, 'is_favori' => $status]);
    }
}
