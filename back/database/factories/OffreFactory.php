<?php

namespace Database\Factories;

use App\Models\Offre;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Offre>
 */
class OffreFactory extends Factory
{
    protected $model = Offre::class;

    public function definition(): array
    {
        return [
            'entreprise_id' => User::factory()->state([
                'role' => User::ROLE_ENTREPRISE,
            ]),
            'titre' => fake()->jobTitle(),
            'description' => fake()->paragraphs(3, true),
            'lieu' => fake()->city(),
            'type_stage' => fake()->randomElement(['Temps plein', 'Temps partiel', 'Stage PFE']),
            'remuneration' => fake()->randomFloat(2, 0, 1200),
            'date_limite' => fake()->dateTimeBetween('now', '+2 months')->format('Y-m-d'),
            'statut' => Offre::STATUT_PUBLIEE,
        ];
    }
}
