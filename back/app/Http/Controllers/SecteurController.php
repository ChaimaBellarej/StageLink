<?php

namespace App\Http\Controllers;

use App\Models\Secteur;
use Illuminate\Http\JsonResponse;

class SecteurController extends Controller
{
    public function index(): JsonResponse
    {
        // Try to get Secteur model, fallback to empty array if table doesn't exist
        try {
            return response()->json(\App\Models\Secteur::all());
        } catch (\Exception $e) {
            return response()->json([]);
        }
    }
}
