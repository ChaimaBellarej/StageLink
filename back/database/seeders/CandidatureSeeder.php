<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Candidature;
use App\Models\User;
use App\Models\Offre;

class CandidatureSeeder extends Seeder
{
    public function run(): void
    {
        // Récupérer tous les étudiants
        $etudiants = User::where('role', 'etudiant')->get();
        // Récupérer toutes les offres
        $offres = Offre::all();

        if ($etudiants->isEmpty()) {
            $this->command->error('Aucun étudiant trouvé. Veuillez créer des étudiants d\'abord.');
            return;
        }

        if ($offres->isEmpty()) {
            $this->command->error('Aucune offre trouvée. Veuillez créer des offres d\'abord.');
            return;
        }

        $this->command->info("Étudiants trouvés : {$etudiants->count()}");
        $this->command->info("Offres trouvées : {$offres->count()}");

        $lettresMotivation = [
            "Madame, Monsieur,\n\nPassionné(e) par le domaine du développement web, je souhaite rejoindre votre équipe dans le cadre de ce stage. Mon expérience académique et mes projets personnels m'ont permis de développer des compétences solides en programmation. Je suis convaincu(e) que ce stage me permettra d'acquérir une expérience professionnelle précieuse tout en apportant ma contribution à votre entreprise.\n\nCordialement.",

            "Madame, Monsieur,\n\nTrès motivé(e) par votre offre de stage, je me permets de vous soumettre ma candidature. Actuellement étudiant(e) en informatique, j'ai développé de nombreuses compétences techniques au cours de ma formation. Je suis rigoureux(se), dynamique et prêt(e) à m'investir pleinement dans les missions qui me seront confiées.\n\nVeuillez agréer mes salutations distinguées.",

            "Madame, Monsieur,\n\nC'est avec un grand intérêt que je vous adresse ma candidature pour ce stage. Votre entreprise est reconnue pour son innovation et son excellence, ce qui correspond parfaitement à mes aspirations professionnelles. Je suis disponible immédiatement et impatient(e) de mettre mes compétences au service de votre équipe.\n\nCordialement.",

            "Madame, Monsieur,\n\nVotre offre de stage a retenu toute mon attention. En tant qu'étudiant(e) passionné(e) par les nouvelles technologies, je cherche à intégrer une entreprise dynamique pour y développer mes compétences. Mon profil technique et ma capacité d'adaptation rapide constitueraient un atout pour votre équipe.\n\nDans l'attente de votre réponse, je vous adresse mes cordiales salutations.",

            "Madame, Monsieur,\n\nJe vous contacte afin de vous soumettre ma candidature pour le poste de stagiaire proposé. Étudiant(e) sérieux(se) et motivé(e), je cherche à acquérir une première expérience significative dans ce domaine. Mes projets universitaires m'ont préparé(e) aux défis du monde professionnel et je suis enthousiaste à l'idée de rejoindre votre équipe.\n\nCordialement.",
        ];

        $statuts = [
            Candidature::STATUT_EN_ATTENTE,
            Candidature::STATUT_EN_ATTENTE,
            Candidature::STATUT_EN_ATTENTE,
            Candidature::STATUT_ACCEPTEE,
            Candidature::STATUT_REFUSEE,
        ];

        $refusalReasons = [
            "Votre profil ne correspond pas aux exigences du poste pour le moment.",
            "Nous avons reçu un grand nombre de candidatures et avons retenu des profils plus adaptés.",
            "Le poste a été pourvu en interne.",
            "Votre niveau d'expérience ne correspond pas à nos attentes actuelles.",
        ];

        $created  = 0;
        $skipped  = 0;

        // Pour chaque étudiant, créer entre 2 et 4 candidatures sur des offres différentes
        foreach ($etudiants as $etudiantIndex => $etudiant) {
            // Sélectionner quelques offres au hasard pour cet étudiant
            $nombreCandidatures = min(rand(2, 4), $offres->count());
            $offresChoisies = $offres->random($nombreCandidatures);

            foreach ($offresChoisies as $offreIndex => $offre) {
                // Vérifier si la candidature existe déjà
                $exists = Candidature::where('etudiant_id', $etudiant->id)
                    ->where('offre_id', $offre->id)
                    ->exists();

                if ($exists) {
                    $skipped++;
                    continue;
                }

                $statut = $statuts[($etudiantIndex + $offreIndex) % count($statuts)];
                $lettre = $lettresMotivation[($etudiantIndex + $offreIndex) % count($lettresMotivation)];
                $entrepriseName = $offre->entreprise ? $offre->entreprise->name : 'votre entreprise';
                $lettre = str_replace(
                    ["votre offre de stage", "votre équipe"],
                    ["l'offre \"{$offre->titre}\"", "l'équipe de {$entrepriseName}"],
                    $lettre
                );

                $data = [
                    'offre_id'    => $offre->id,
                    'etudiant_id' => $etudiant->id,
                    'motivation'  => $lettre,
                    'statut'      => $statut,
                ];

                if ($statut === Candidature::STATUT_REFUSEE) {
                    $data['refusal_reason'] = $refusalReasons[($etudiantIndex + $offreIndex) % count($refusalReasons)];
                }

                Candidature::create($data);
                $created++;
            }
        }

        $this->command->info("✅ {$created} candidature(s) créée(s).");
        if ($skipped > 0) {
            $this->command->warn("⏭️  {$skipped} candidature(s) ignorée(s) (déjà existante(s)).");
        }
    }
}
