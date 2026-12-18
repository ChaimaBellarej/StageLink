<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->update($request->all());
        return response()->json(['message' => 'Profil mis à jour', 'user' => $user]);
    }

    public function updatePhoto(Request $request): JsonResponse
    {
        // Logic for photo upload
        return response()->json(['message' => 'Photo mise à jour']);
    }

    public function updateCv(Request $request): JsonResponse
    {
        // Logic for CV upload
        return response()->json(['message' => 'CV mis à jour']);
    }
}
