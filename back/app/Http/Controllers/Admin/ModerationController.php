<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Report;
use App\Services\ModerationReportService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ModerationController extends Controller
{
    public function index(Request $request)
    {
        $stats = [
            'total' => Report::count(),
            'pending' => Report::where('status', Report::STATUS_PENDING)->count(),
            'urgent' => Report::where('priority', Report::PRIORITY_URGENT)->count(),
            'resolved' => Report::where('status', Report::STATUS_RESOLVED)->count(),
            'companies_reported' => Report::where('target_type', Report::TARGET_ENTREPRISE)->distinct('target_id')->count(),
            'comments_reported' => Report::where('target_type', Report::TARGET_EVALUATION)->distinct('target_id')->count(),
        ];

        $query = Report::query()
            ->select([
                'id',
                'reporter_id',
                'target_type',
                'target_id',
                'reason',
                'custom_reason',
                'description',
                'status',
                'priority',
                'created_at',
                'updated_at',
            ])
            ->with(['reporter:id,name']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->string('priority')->toString());
        }

        if ($request->filled('type')) {
            $query->where('target_type', $request->string('type')->toString());
        }

        $reports = $query->latest()->paginate(15);

        return response()->json([
            'stats' => $stats,
            'reports' => $reports,
        ]);
    }

    public function show(int $id, ModerationReportService $moderationReportService)
    {
        $report = Report::query()
            ->with(['reporter:id,name,email', 'target', 'resolver:id,name'])
            ->findOrFail($id);

        $similarCount = Report::query()
            ->where('target_type', $report->target_type)
            ->where('target_id', $report->target_id)
            ->where('id', '!=', $report->id)
            ->count();

        return response()->json([
            'report' => $report,
            'similar_count' => $similarCount,
            'available_actions' => $moderationReportService->availableActionsFor($report),
        ]);
    }

    public function updateStatus(Request $request, int $id, ModerationReportService $moderationReportService)
    {
        $data = $request->validate([
            'status' => ['required', 'string', Rule::in([
                Report::STATUS_PENDING,
                Report::STATUS_UNDER_REVIEW,
                Report::STATUS_RESOLVED,
                Report::STATUS_REJECTED,
            ])],
            'admin_note' => 'nullable|string',
        ]);

        $report = Report::query()->findOrFail($id);
        $updated = $moderationReportService->updateStatus(
            $report,
            $data['status'],
            $data['admin_note'] ?? null,
            $request->user()
        );

        return response()->json([
            'message' => 'Statut du signalement mis a jour.',
            'report' => $updated,
        ]);
    }

    public function takeAction(Request $request, int $id, ModerationReportService $moderationReportService)
    {
        $data = $request->validate([
            'action' => 'required|string|max:100',
            'admin_note' => 'nullable|string',
        ]);

        $report = Report::query()->with(['reporter:id,name', 'target', 'resolver:id,name'])->findOrFail($id);
        $result = $moderationReportService->applyAction(
            $report,
            $data['action'],
            $request->user(),
            $data['admin_note'] ?? null
        );

        return response()->json([
            'message' => $result['message'],
            'report' => $result['report'],
        ]);
    }
}
