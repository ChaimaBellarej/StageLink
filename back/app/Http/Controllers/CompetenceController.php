<?php

namespace App\Http\Controllers;

use App\Models\Competence;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CompetenceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()
                ->competences()
                ->orderByDesc('niveau')
                ->orderBy('nom')
                ->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'nom' => ['required', 'string', 'max:100'],
            'niveau' => ['required', 'integer', 'min:0', 'max:100'],
            'priorite' => ['required', 'string', Rule::in(Competence::PRIORITES)],
        ]);

        $competence = $request->user()->competences()->updateOrCreate(
            ['nom' => $data['nom']],
            [
                'niveau' => $data['niveau'],
                'priorite' => $data['priorite'],
            ]
        );

        return response()->json([
            'message' => 'Competence enregistree avec succes.',
            'competence' => $competence,
        ], 201);
    }

    public function update(Request $request, Competence $competence): JsonResponse
    {
        if ($competence->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Acces interdit pour cette competence.',
            ], 403);
        }

        $data = $request->validate([
            'nom' => ['sometimes', 'required', 'string', 'max:100'],
            'niveau' => ['sometimes', 'required', 'integer', 'min:0', 'max:100'],
            'priorite' => ['sometimes', 'required', 'string', Rule::in(Competence::PRIORITES)],
        ]);

        $competence->update($data);

        return response()->json([
            'message' => 'Competence mise a jour avec succes.',
            'competence' => $competence,
        ]);
    }

    public function destroy(Request $request, Competence $competence): JsonResponse
    {
        if ($competence->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Acces interdit pour cette competence.',
            ], 403);
        }

        $competence->delete();

        return response()->json([
            'message' => 'Competence supprimee avec succes.',
        ]);
    }
}
