<?php

namespace App\Http\Controllers;

use App\Models\Report;
use App\Services\ModerationReportService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    public function store(Request $request, ModerationReportService $moderationReportService)
    {
        $data = $request->validate([
            'target_type' => ['required', 'string', Rule::in(Report::TARGET_TYPES)],
            'target_id' => 'required|integer',
            'reason' => 'required|string|max:255',
            'custom_reason' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:2000',
            'priority' => ['nullable', 'string', Rule::in(Report::PRIORITIES)],
        ]);

        $report = $moderationReportService->createReport(
            $request->user(),
            $data['target_type'],
            (int) $data['target_id'],
            $data
        );

        return response()->json([
            'message' => 'Signalement envoye avec succes. L administration a ete notifiee.',
            'report' => $report,
        ], 201);
    }
}
