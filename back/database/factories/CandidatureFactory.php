<?php

namespace Database\Factories;

use App\Models\Candidature;
use App\Models\Offre;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Candidature>
 */
class CandidatureFactory extends Factory
{
    protected $model = Candidature::class;

    public function definition(): array
    {
        return [
            'offre_id' => Offre::factory(),
            'etudiant_id' => User::factory()->state([
                'role' => User::ROLE_ETUDIANT,
            ]),
            'motivation' => fake()->sentence(),
            'statut' => Candidature::STATUT_EN_ATTENTE,
        ];
    }
}
