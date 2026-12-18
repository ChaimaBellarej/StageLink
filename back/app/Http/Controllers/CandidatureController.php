<?php
namespace App\Http\Controllers;
use App\Models\Candidature;
use App\Models\Conversation;
use App\Models\Notification;
use App\Models\Offre;
use App\Models\User;
use App\Support\PublicMedia;
use App\Services\AtsRankingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CandidatureController extends Controller
{
    public function __construct(private readonly AtsRankingService $atsRankingService)
    {
    }
    public function index(): JsonResponse
    {
        $candidatures = $this->baseQuery()->latest()->get();
        return response()->json($this->appendAtsScores($candidatures));
    }

    public function adminIndex(): JsonResponse
    {
        $candidatures = $this->baseQuery()->latest()->get();
        return response()->json($this->appendAtsScores($candidatures));
    }

    public function etudiantIndex(Request $request): JsonResponse
    {
        $candidatures = $request->user()
            ->candidatures()
            ->with(['offre.entreprise', 'conversation'])
            ->latest()
            ->get();

        return response()->json($this->appendAtsScores($candidatures));
    }

    public function entrepriseIndex(Request $request): JsonResponse
    {
        $candidatures = $this->baseQuery()
            ->whereHas('offre', fn ($query) => $query->withTrashed()->where('entreprise_id', $request->user()->id))
            ->latest()
            ->get();

        return response()->json($this->appendAtsScores($candidatures));
    }

    public function store(Request $request, Offre $offre): JsonResponse
    {
        /** @var User $etudiant */
        $etudiant = $request->user();

        if (! $offre->canReceiveApplications()) {
            return response()->json([
                'message' => 'Cette offre n accepte plus de candidatures.',
            ], 422);
        }

        if (Candidature::where('offre_id', $offre->id)->where('etudiant_id', $etudiant->id)->exists()) {
            return response()->json([
                'message' => 'Vous avez deja postule a cette offre.',
            ], 422);
        }

        $data = $request->validate([
            'motivation' => ['required', 'string', 'min:50', 'max:5000'],
        ], [
            'motivation.required' => 'La lettre de motivation est obligatoire.',
            'motivation.min' => 'Votre lettre de motivation est trop courte (minimum 50 caracteres).',
        ]);

        $candidature = Candidature::create([
            'offre_id' => $offre->id,
            'etudiant_id' => $etudiant->id,
            'motivation' => trim($data['motivation']),
            'statut' => Candidature::STATUT_EN_ATTENTE,
        ]);

        Notification::send(
            $etudiant->id,
            $offre->entreprise_id,
            'candidature_recue',
            'Nouvelle candidature recue',
            "{$etudiant->name} a postule a l offre {$offre->titre}.",
            '/entreprise/candidatures',
            ['candidature_id' => $candidature->id, 'offre_id' => $offre->id]
        );

        $candidature->load(['offre.entreprise', 'etudiant', 'conversation']);

        return response()->json([
            'message' => 'Votre candidature a ete envoyee avec succes.',
            'candidature' => $candidature,
        ], 201);
    }

    public function destroy(Request $request, Candidature $candidature): JsonResponse
    {
        if ($candidature->etudiant_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Acces non autorise.',
            ], 403);
        }

        if ($candidature->statut === Candidature::STATUT_ACCEPTEE || $candidature->conversation()->exists()) {
            return response()->json([
                'message' => 'Cette candidature ne peut plus etre supprimee.',
            ], 422);
        }

        $candidature->delete();

        return response()->json([
            'message' => 'Candidature supprimee avec succes.',
        ]);
    }

    public function adminDestroy(Candidature $candidature): JsonResponse
    {
        if ($candidature->conversation()->exists()) {
            return response()->json([
                'message' => 'Cette candidature ne peut pas etre supprimee car une conversation est deja active.',
            ], 422);
        }

        $candidature->delete();

        return response()->json([
            'message' => 'Candidature supprimee par l administration avec succes.',
        ]);
    }

    public function entrepriseUpdate(Request $request, Candidature $candidature): JsonResponse
    {
        if ($response = $this->authorizeEntreprise($request, $candidature)) {
            return $response;
        }

        $data = $request->validate([
            'statut' => ['required', 'string', 'in:en_attente,acceptee,refusee'],
            'refusal_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $candidature->statut = $data['statut'];
        $candidature->refusal_reason = $data['statut'] === Candidature::STATUT_REFUSEE
            ? ($data['refusal_reason'] ?? null)
            : null;
        $candidature->save();

        if ($data['statut'] === Candidature::STATUT_ACCEPTEE) {
            Conversation::firstOrCreate(
                ['candidature_id' => $candidature->id],
                [
                    'offre_id' => $candidature->offre_id,
                    'entreprise_id' => $candidature->offre->entreprise_id,
                    'etudiant_id' => $candidature->etudiant_id,
                ]
            );
        }

        $type = $data['statut'] === Candidature::STATUT_ACCEPTEE
            ? 'candidature_acceptee'
            : ($data['statut'] === Candidature::STATUT_REFUSEE ? 'candidature_refusee' : null);

        if ($type !== null) {
            $content = $data['statut'] === Candidature::STATUT_ACCEPTEE
                ? "Votre candidature pour {$candidature->offre->titre} a ete acceptee."
                : ($data['refusal_reason'] ?? "Votre candidature pour {$candidature->offre->titre} a ete refusee.");

            Notification::send(
                $request->user()->id,
                $candidature->etudiant_id,
                $type,
                $data['statut'] === Candidature::STATUT_ACCEPTEE ? 'Candidature acceptee' : 'Candidature refusee',
                $content,
                '/etudiant/candidatures',
                ['candidature_id' => $candidature->id, 'offre_id' => $candidature->offre_id]
            );
        }

        $candidature->load(['offre.entreprise', 'etudiant', 'conversation']);

        return response()->json([
            'message' => 'Statut de la candidature mis a jour.',
            'candidature' => $candidature,
        ]);
    }

    public function updateStatut(Request $request, Candidature $candidature): JsonResponse
    {
        return $this->entrepriseUpdate($request, $candidature);
    }

    public function entrepriseShowEtudiantProfil(Request $request, Candidature $candidature): JsonResponse
    {
        if ($response = $this->authorizeEntreprise($request, $candidature)) {
            return $response;
        }

        $candidature->load(['offre.entreprise', 'etudiant.competences', 'etudiant.experiences', 'conversation']);
        
        $score = $this->atsRankingService->calculateMatchScore($candidature);
        $candidature->match_score = $score;
        $candidature->match_label = $this->atsRankingService->getMatchLabel($score);

        return response()->json([
            'message' => 'Profil etudiant charge.',
            'candidature' => $candidature,
            'etudiant' => $this->userPayload($candidature->etudiant),
        ]);
    }

    private function authorizeEntreprise(Request $request, Candidature $candidature): ?JsonResponse
    {
        if ($candidature->offre?->entreprise_id === $request->user()->id) {
            return null;
        }

        return response()->json([
            'message' => 'Acces non autorise.',
        ], 403);
    }

    private function baseQuery()
    {
        return Candidature::query()->with([
            'offre.entreprise', 
            'etudiant.competences', 
            'etudiant.experiences', 
            'conversation'
        ]);
    }

    private function appendAtsScores($candidatures)
    {
        $candidatures->each(function ($candidature) {
            $score = $this->atsRankingService->calculateMatchScore($candidature);
            $requiredSkillsMastered = $this->atsRankingService->hasRequiredSkillsMastered($candidature);
            $candidature->match_score = $score;
            $candidature->match_label = $this->atsRankingService->getMatchLabel($score);
            $candidature->required_skills_mastered = $requiredSkillsMastered;
            $candidature->top_candidature = $score >= 60 && $requiredSkillsMastered;
        });

        return $candidatures;
    }

    private function userPayload(?User $user): ?array
    {
        if (! $user) {
            return null;
        }

        $user->loadMissing('competences');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'linkedin_url' => $user->linkedin_url,
            'github_url' => $user->github_url,
            'portfolio_url' => $user->portfolio_url,
            'university' => $user->university,
            'level' => $user->level,
            'field_of_study' => $user->field_of_study,
            'city' => $user->city,
            'phone' => $user->phone,
            'bio' => $user->bio,
            'skills' => $user->skillNames(),
            'cv_path' => $user->cv_path,
            'cv_url' => PublicMedia::url($user->cv_path),
            'profile_photo_path' => $user->profile_photo_path,
            'profile_photo_url' => PublicMedia::url($user->profile_photo_path),
            'website_url' => $user->website_url,
            'industry' => $user->industry,
            'company_size' => $user->company_size,
            'address' => $user->address,
        ];
    }
}
