<?php

use App\Models\Offre;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

test('entreprise can create an offre', function () {
    $entreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    Sanctum::actingAs($entreprise);

    $response = $this->postJson('/api/entreprise/offres', [
        'titre' => 'Stage developpeur Laravel',
        'description' => 'Participation au developpement backend de StageLink.',
        'lieu' => 'Paris',
        'type_stage' => 'Temps plein',
        'remuneration' => 650,
        'date_limite' => now()->addMonth()->format('Y-m-d'),
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    $response
        ->assertCreated()
        ->assertJsonPath('offre.titre', 'Stage developpeur Laravel');

    $this->assertDatabaseHas('offres', [
        'titre' => 'Stage developpeur Laravel',
        'entreprise_id' => $entreprise->id,
    ]);
});

test('etudiant can view published offres', function () {
    Offre::factory()->create([
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    Offre::factory()->create([
        'statut' => Offre::STATUT_BROUILLON,
    ]);

    $etudiant = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    Sanctum::actingAs($etudiant);

    $response = $this->getJson('/api/offres');

    $response
        ->assertOk()
        ->assertJsonCount(1);
});

test('entreprise sees only its own offres', function () {
    $entreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $autreEntreprise = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    Offre::factory()->create([
        'entreprise_id' => $entreprise->id,
    ]);

    Offre::factory()->create([
        'entreprise_id' => $autreEntreprise->id,
    ]);

    Sanctum::actingAs($entreprise);

    $response = $this->getJson('/api/entreprise/offres');

    $response
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.entreprise_id', $entreprise->id);
});

test('admin can update an offre statut', function () {
    $admin = User::factory()->create([
        'role' => User::ROLE_ADMIN,
    ]);

    $offre = Offre::factory()->create([
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    Sanctum::actingAs($admin);

    $response = $this->patchJson("/api/admin/offres/{$offre->id}", [
        'statut' => Offre::STATUT_FERMEE,
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('offre.statut', Offre::STATUT_FERMEE);
});

test('etudiant cannot create an offre', function () {
    $etudiant = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    Sanctum::actingAs($etudiant);

    $response = $this->postJson('/api/entreprise/offres', [
        'titre' => 'Offre interdite',
        'description' => 'Test',
        'statut' => Offre::STATUT_PUBLIEE,
    ]);

    $response->assertForbidden();
});
