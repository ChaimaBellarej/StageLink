<?php

namespace App\Http\Controllers;

use App\Services\CvAtsAnalyzer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class CvAtsController extends Controller
{
    public function show(Request $request, CvAtsAnalyzer $analyzer): JsonResponse
    {
        try {
            return response()->json([
                'message' => 'Analyse ATS du CV calculee avec succes.',
                ...$analyzer->analyze($request->user(), $request->boolean('refresh')),
            ]);
        } catch (RuntimeException $exception) {
            return response()->json($this->fallbackPayload($exception->getMessage()));
        } catch (Throwable) {
            return response()->json($this->fallbackPayload(
                'Une erreur est survenue pendant l analyse ATS.'
            ));
        }
    }

    private function fallbackPayload(string $message): array
    {
        return [
            'message' => $message,
            'score' => 0,
            'grade' => 'Erreur de lecture',
            'summary' => $message,
            'checks' => [],
            'matched_keywords' => [],
            'missing_keywords' => [],
            'tips' => [],
            'provider' => 'ATS Parser',
            'provider_version' => '',
            'live' => false,
            'analyzed_at' => null,
            'parsed_skills' => [],
            'years_experience' => 0,
            'confidence' => null,
        ];
    }
}
