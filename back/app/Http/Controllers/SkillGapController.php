<?php

namespace App\Http\Controllers;

use App\Services\SkillGapAnalyzer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SkillGapController extends Controller
{
    public function show(Request $request, SkillGapAnalyzer $analyzer): JsonResponse
    {
        return response()->json([
            'message' => 'Analyse Skill Gap calculee avec succes.',
            ...$analyzer->analyze($request->user()),
        ]);
    }
}
