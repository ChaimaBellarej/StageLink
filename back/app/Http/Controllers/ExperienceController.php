<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ExperienceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($request->user()->experiences()->latest()->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'poste' => 'required|string',
            'entreprise' => 'required|string',
            'date_debut' => 'required|date',
            'date_fin' => 'nullable|date',
            'description' => 'nullable|string'
        ]);

        $experience = $request->user()->experiences()->create($data);
        return response()->json($experience, 201);
    }
}
