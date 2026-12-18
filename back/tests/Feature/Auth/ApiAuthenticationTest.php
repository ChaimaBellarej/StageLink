<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('users can log in through the api', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    $response = $this->postJson('/api/login', [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('user.email', $user->email)
        ->assertJsonStructure([
            'message',
            'user' => ['id', 'name', 'email', 'role'],
            'token',
        ]);
});

test('users can not log in with invalid credentials', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    $response = $this->postJson('/api/login', [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});

test('authenticated users can log out through the api', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $token = $user->createToken('auth_token')->plainTextToken;

    $response = $this
        ->withHeader('Authorization', 'Bearer '.$token)
        ->postJson('/api/logout');

    $response
        ->assertOk()
        ->assertJsonPath('message', 'Deconnexion reussie.');

    expect($user->fresh()->tokens)->toHaveCount(0);
});
