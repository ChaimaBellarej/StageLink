<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;

class EntrepriseVitrineSeeder extends Seeder
{
    public function run(): void
    {
        $entreprises = User::where('role', 'entreprise')->get();

        if ($entreprises->isEmpty()) {
            echo "No enterprise found. Please run DatabaseSeeder first.\n";
            return;
        }

        foreach ($entreprises as $entreprise) {
            $entreprise->update([
                'slogan'             => 'Innovons ensemble pour un avenir numérique durable.',
                'is_verified_partner'=> true,
                'mission'            => 'Fournir des solutions technologiques de pointe qui simplifient la vie de nos clients, tout en respectant les normes les plus strictes de qualité et de sécurité.',
                'vision'             => 'Devenir le leader tunisien de la transformation digitale en repoussant les limites de l\'innovation et en formant les talents de demain.',
                'culture'            => 'Chez nous, l\'innovation est au cœur de tout ce que nous faisons. Nous croyons en un environnement collaboratif, inclusif et stimulant où chaque voix compte. Notre équipe est notre atout le plus précieux.',
                'avantages'          => ['Horaires flexibles', 'Télétravail 3 jours/semaine', 'Mutuelle 100%', 'Budget formation 2000 TND/an', 'Team building trimestriel', 'Café & snacks à volonté'],
                'domaines'           => ['Intelligence Artificielle', 'Développement Web & Mobile', 'Cloud Computing', 'Cybersécurité', 'Data Science'],
                'technologies'       => ['Angular', 'Laravel', 'Vue.js', 'React', 'Python', 'AWS', 'Docker', 'Node.js'],
                'cover_photo_path'   => 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1600',
                'industry'           => 'Technologies de l\'information',
                'company_size'       => '50-250 employés',
                'website_url'        => 'https://technova.com',
                'linkedin_url'       => 'https://linkedin.com/company/technova',
                'facebook_url'       => 'https://facebook.com/technova',
                'instagram_url'      => 'https://instagram.com/technova',
                'founded_year'       => 2015,
                'hq_location'        => 'Tunis, Berges du Lac',
            ]);

            $entreprise->entreprisePhotos()->delete();

            $photos = [
                // Bureaux
                ['photo_path' => 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&q=80&w=900', 'caption' => 'Open space lumineux', 'category' => 'bureaux', 'sort_order' => 1],
                ['photo_path' => 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&q=80&w=900', 'caption' => 'Salle de réunion moderne', 'category' => 'bureaux', 'sort_order' => 2],
                ['photo_path' => 'https://images.unsplash.com/photo-1604328698692-f76ea9498e76?auto=format&fit=crop&q=80&w=900', 'caption' => 'Espace de travail individuel', 'category' => 'bureaux', 'sort_order' => 3],
                // Équipe
                ['photo_path' => 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=900', 'caption' => 'Notre équipe en action', 'category' => 'equipe', 'sort_order' => 1],
                ['photo_path' => 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&q=80&w=900', 'caption' => 'Réunion de lancement', 'category' => 'equipe', 'sort_order' => 2],
                ['photo_path' => 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=80&w=900', 'caption' => 'Session de brainstorming', 'category' => 'equipe', 'sort_order' => 3],
                // Événements
                ['photo_path' => 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&q=80&w=900', 'caption' => 'Conférence annuelle', 'category' => 'evenements', 'sort_order' => 1],
                ['photo_path' => 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&q=80&w=900', 'caption' => 'Team building 2024', 'category' => 'evenements', 'sort_order' => 2],
                // Environnement de travail
                ['photo_path' => 'https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&q=80&w=900', 'caption' => 'Espace détente & créativité', 'category' => 'environnement', 'sort_order' => 1],
                ['photo_path' => 'https://images.unsplash.com/photo-1525130413817-d45c1d127c42?auto=format&fit=crop&q=80&w=900', 'caption' => 'Terrasse & espaces verts', 'category' => 'environnement', 'sort_order' => 2],
            ];

            foreach ($photos as $photo) {
                $entreprise->entreprisePhotos()->create($photo);
            }

            echo "Vitrine seeded for {$entreprise->name}.\n";
        }
    }
}
