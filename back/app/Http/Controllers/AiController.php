<?php

namespace App\Http\Controllers;

use App\Models\Offre;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiController extends Controller
{
    public function generateMotivationLetter(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            $offreId = $request->input('offre_id');

            if (!$offreId) {
                return response()->json(['message' => 'ID de l\'offre manquant.'], 422);
            }

            $offre = Offre::with('entreprise')->find($offreId);
            if (!$offre) {
                return response()->json(['message' => 'Offre introuvable.'], 404);
            }

            // Ensure we have a User model instance for skillNames()
            if (!$user instanceof User) {
                $user = User::find($user->id);
            }

            $letter = $this->mockAiGeneration($user, $offre);

            return response()->json([
                'message' => 'Lettre de motivation générée avec succès.',
                'letter' => $letter,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error("AI Generator Error: " . $e->getMessage() . "\n" . $e->getTraceAsString());
            return response()->json([
                'message' => 'Erreur technique lors de la génération.',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function mockAiGeneration($user, $offre): string
    {
        $userName = $user->name ?? 'Étudiant';
        $entrepriseName = $offre->entreprise?->name ?? 'votre entreprise';
        $offreTitre = $offre->titre ?? 'votre offre';
        $city = $user->city ?? 'Tunis';
        $date = now()->format('d/m/Y');
        
        $skillsText = "mes compétences techniques";
        if (method_exists($user, 'skillNames')) {
            $skillsList = $user->skillNames();
            $topSkills = array_slice($skillsList, 0, 5);
            if ($topSkills !== []) {
                $skillsText = "mes compétences en " . implode(', ', $topSkills);
            }
        }

        $university = $user->university ?? 'mon établissement';
        $level = $user->level ?? 'actuel';
        $field = $user->field_of_study ?? 'mon domaine d\'études';

        return "{$userName}
{$user->email}
{$user->phone}
{$city}

À l'attention du responsable du recrutement
{$entrepriseName}
{$city}, le {$date}

Objet : Candidature pour le stage : {$offreTitre}

Madame, Monsieur,

C’est avec un vif intérêt que j’ai pris connaissance de votre offre pour le poste de {$offreTitre} au sein de {$entrepriseName}, publiée sur StageLink. Passionné par {$field} et admiratif de la dynamique d'innovation portée par votre entreprise, je souhaite vivement rejoindre vos équipes pour un stage de fin d'études constructif et stimulant.

Actuellement en {$level} à {$university}, mon parcours académique m'a permis d'acquérir des bases théoriques solides et de développer une réelle rigueur de travail. Au-delà des cours, j'ai particulièrement investi du temps dans l'apprentissage de {$skillsText}, des atouts que je considère essentiels pour relever les défis techniques propres à votre secteur d'activité.

Intégrer {$entrepriseName} représente pour moi une opportunité exceptionnelle de participer à des projets d'envergure tout en apprenant aux côtés d'experts. Je suis reconnu pour ma capacité d'adaptation, ma curiosité intellectuelle et mon esprit d'équipe, des qualités que je m'engage à mettre au service de la réussite de vos projets.

Je reste à votre entière disposition pour un entretien afin de vous exposer plus amplement mon projet professionnel et l'adéquation de mon profil avec vos attentes.

Dans l'attente de votre retour, je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

Cordialement,

{$userName}";
    }
}
