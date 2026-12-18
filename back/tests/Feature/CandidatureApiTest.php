<?php

use App\Models\Candidature;
use App\Models\Offre;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

test('etudiant can apply to a published offre', function () {
    $etudiant = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    $offre = Offre::factory()->create([
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    Sanctum::actingAs($etudiant);

    $response = $this->postJson("/api/offres/{$offre->id}/candidatures", [
        'motivation' => 'Je souhaite rejoindre votre equipe pour progresser sur Laravel.',
    ]);

    $response
        ->assertCreated()
        ->assertJsonPath('candidature.offre_id', $offre->id)
        ->assertJsonPath('candidature.etudiant_id', $etudiant->id);

    $this->assertDatabaseHas('candidatures', [
        'offre_id' => $offre->id,
        'etudiant_id' => $etudiant->id,
        'statut' => Candidature::STATUT_EN_ATTENTE,
    ]);
});

test('etudiant cannot apply twice to the same offre', function () {
    $etudiant = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    $offre = Offre::factory()->create([
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    Candidature::factory()->create([
        'offre_id' => $offre->id,
        'etudiant_id' => $etudiant->id,
    ]);

    Sanctum::actingAs($etudiant);

    $response = $this->postJson("/api/offres/{$offre->id}/candidatures");

    $response
        ->assertStatus(422)
        ->assertJsonPath('message', 'Vous avez deja postule a cette offre.');
});

test('entreprise sees received candidatures for its offres only', function () {
    $entreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $autreEntreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $monOffre = Offre::factory()->create([
        'entreprise_id' => $entreprise->id,
    ]);

    $autreOffre = Offre::factory()->create([
        'entreprise_id' => $autreEntreprise->id,
    ]);

    Candidature::factory()->create([
        'offre_id' => $monOffre->id,
    ]);

    Candidature::factory()->create([
        'offre_id' => $autreOffre->id,
    ]);

    Sanctum::actingAs($entreprise);

    $response = $this->getJson('/api/entreprise/candidatures');

    $response
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.offre.id', $monOffre->id);
});

test('entreprise can update candidature statut on its offre', function () {
    $entreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $offre = Offre::factory()->create([
        'entreprise_id' => $entreprise->id,
    ]);

    $candidature = Candidature::factory()->create([
        'offre_id' => $offre->id,
        'statut' => Candidature::STATUT_EN_ATTENTE,
    ]);

    Sanctum::actingAs($entreprise);

    $response = $this->patchJson("/api/entreprise/candidatures/{$candidature->id}", [
        'statut' => Candidature::STATUT_ACCEPTEE,
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('candidature.statut', Candidature::STATUT_ACCEPTEE);

    $this->assertDatabaseHas('candidatures', [
        'id' => $candidature->id,
        'statut' => Candidature::STATUT_ACCEPTEE,
    ]);
});
