<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Offre;
use App\Services\AiOfferMatchingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OffreController extends Controller
{
    public function index(Request $request, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $offres = Offre::query()
            ->with('entreprise:id,name,email')
            ->publishedActive()
            ->latest()
            ->get();

        $this->decorateOffers($offres, $this->resolveViewer($request), $aiMatchingService);

        return response()->json($offres);
    }

    public function show(Request $request, Offre $offre, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $offre->load('entreprise:id,name,email');
        $viewer = $this->resolveViewer($request);
        $canPreviewHiddenOffer = $viewer !== null
            && ($viewer->role === 'admin' || $offre->entreprise_id === $viewer->id);

        if (! $canPreviewHiddenOffer && ! $offre->canReceiveApplications()) {
            return response()->json([
                'message' => 'Cette offre n est plus accessible pour les candidatures.',
            ], 404);
        }

        $this->decorateOffer($offre, $viewer, $aiMatchingService);

        return response()->json($offre);
    }

    public function entrepriseIndex(Request $request, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $offres = $request->user()
            ->offres()
            ->latest()
            ->get();

        $this->decorateOffers($offres, null, $aiMatchingService);

        return response()->json($offres);
    }

    public function store(Request $request, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $data = $this->validatedData($request, false);
        $data['entreprise_id'] = $request->user()->id;

        $offre = Offre::create($data);
        $offre->load('entreprise:id,name,email');
        $this->decorateOffer($offre, null, $aiMatchingService);

        return response()->json([
            'message' => 'Offre creee avec succes.',
            'offre' => $offre,
        ], 201);
    }

    public function entrepriseUpdate(Request $request, Offre $offre, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        if ($offre->entreprise_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Vous ne pouvez modifier que vos propres offres.',
            ], 403);
        }

        $offre->update($this->validatedData($request, true, $offre));
        $offre->load('entreprise:id,name,email');
        $this->decorateOffer($offre, null, $aiMatchingService);

        return response()->json([
            'message' => 'Offre mise a jour avec succes.',
            'offre' => $offre,
        ]);
    }

    public function entrepriseDestroy(Request $request, Offre $offre): JsonResponse
    {
        if ($offre->entreprise_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Vous ne pouvez supprimer que vos propres offres.',
            ], 403);
        }

        if ($offre->conversations()->exists()) {
            return response()->json([
                'message' => 'Cette offre ne peut pas etre supprimee car une messagerie est deja active sur une candidature acceptee.',
            ], 422);
        }

        $offre->delete();

        return response()->json([
            'message' => 'Offre retiree avec succes. Les candidatures liees restent conservees dans l historique.',
        ]);
    }

    public function adminIndex(AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $offres = Offre::query()
            ->with('entreprise:id,name,email')
            ->latest()
            ->get();

        $this->decorateOffers($offres, null, $aiMatchingService);

        return response()->json($offres);
    }

    public function adminUpdate(Request $request, Offre $offre, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        $offre->update($this->validatedData($request, true, $offre));
        $offre->load('entreprise:id,name,email');
        $this->decorateOffer($offre, null, $aiMatchingService);

        return response()->json([
            'message' => 'Offre admin mise a jour avec succes.',
            'offre' => $offre,
        ]);
    }

    public function adminDestroy(Offre $offre): JsonResponse
    {
        if ($offre->conversations()->exists()) {
            return response()->json([
                'message' => 'Suppression impossible: cette offre possede deja une conversation active.',
            ], 422);
        }

        $offre->delete();

        return response()->json([
            'message' => 'Offre retiree par l administration. Les candidatures existantes restent historisees.',
        ]);
    }

    public function studentMatching(Request $request, Offre $offre, AiOfferMatchingService $aiMatchingService): JsonResponse
    {
        if (! $offre->canReceiveApplications()) {
            return response()->json([
                'message' => 'Cette offre n est plus accessible pour le matching.',
            ], 404);
        }

        /** @var User $student */
        $student = $request->user();

        return response()->json([
            'offre_id' => $offre->id,
            ...$aiMatchingService->buildForOffer($offre->loadMissing('entreprise:id,name,email'), $student),
        ]);
    }

    private function validatedData(Request $request, bool $isUpdate, ?Offre $existingOffre = null): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        $data = $request->validate([
            'titre' => [$required, 'string', 'max:255'],
            'description' => [$required, 'string'],
            'lieu' => ['nullable', 'string', 'max:255'],
            'type_stage' => ['nullable', 'string', 'max:100'],
            'remuneration' => ['nullable', 'numeric', 'min:0'],
            'date_limite' => ['nullable', 'date'],
            'competences_requises' => [$isUpdate ? 'sometimes' : 'nullable', 'array', 'max:20'],
            'competences_requises.*.nom' => ['required', 'string', 'max:100'],
            'competences_requises.*.niveau' => ['nullable', 'integer', 'min:0', 'max:100'],
            'statut' => [
                $required,
                'string',
                Rule::in(Offre::STATUTS),
            ],
        ]);

        $nextStatus = $data['statut'] ?? $existingOffre?->statut ?? Offre::STATUT_PUBLIEE;
        $nextDateLimite = $data['date_limite']
            ?? $existingOffre?->date_limite?->toDateString();

        if (
            $nextStatus === Offre::STATUT_PUBLIEE
            && $nextDateLimite !== null
            && Carbon::parse($nextDateLimite)->lt(today())
        ) {
            throw ValidationException::withMessages([
                'date_limite' => ['Une offre publiee doit avoir une date limite egale ou posterieure a aujourd hui.'],
            ]);
        }

        if (array_key_exists('competences_requises', $data)) {
            $data['competences_requises'] = $this->normalizeRequiredSkills($data['competences_requises']);
        } elseif (! $isUpdate) {
            $data['competences_requises'] = [];
        }

        return $data;
    }

    private function decorateOffers(iterable $offres, ?User $viewer, AiOfferMatchingService $aiMatchingService): void
    {
        foreach ($offres as $offre) {
            if ($offre instanceof Offre) {
                $this->decorateOffer($offre, $viewer, $aiMatchingService);
            }
        }
    }

    private function decorateOffer(Offre $offre, ?User $viewer, AiOfferMatchingService $aiMatchingService): void
    {
        if ($viewer !== null && $viewer->role === User::ROLE_ETUDIANT) {
            $aiMatchingService->enrichOfferForStudent($offre, $viewer);

            return;
        }

        $offre->setAttribute('competences', $aiMatchingService->requiredSkillNames($offre));
    }

    private function resolveViewer(Request $request): ?User
    {
        $viewer = $request->user();

        if ($viewer instanceof User) {
            return $viewer;
        }

        $sanctumViewer = auth('sanctum')->user();

        return $sanctumViewer instanceof User ? $sanctumViewer : null;
    }

    private function normalizeRequiredSkills(array $skills): array
    {
        return collect($skills)
            ->map(function (array $skill): ?array {
                $name = trim((string) ($skill['nom'] ?? ''));

                if ($name === '') {
                    return null;
                }

                return [
                    'nom' => $name,
                    'niveau' => max(0, min(100, (int) ($skill['niveau'] ?? 70))),
                ];
            })
            ->filter()
            ->unique(fn (array $skill) => mb_strtolower($skill['nom']))
            ->values()
            ->all();
    }
}
