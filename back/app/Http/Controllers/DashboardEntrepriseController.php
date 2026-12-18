<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class DashboardEntrepriseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(['message' => 'Dashboard Entreprise']);
    }

    public function stats(Request $request): JsonResponse
    {
        return response()->json(['stats' => []]);
    }
}
