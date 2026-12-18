<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('normal login accepts etudiant', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ETUDIANT,
    ]);

    $response = $this->postJson('/api/login', [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('user.role', User::ROLE_ETUDIANT)
        ->assertJsonStructure(['message', 'user', 'token']);
});

test('normal login refuses admin', function () {
    $admin = User::factory()->create([
        'role' => User::ROLE_ADMIN,
    ]);

    $response = $this->postJson('/api/login', [
        'email' => $admin->email,
        'password' => 'password',
    ]);

    $response
        ->assertForbidden()
        ->assertJsonPath('message', 'Ce compte doit utiliser la connexion administrateur.');
});

test('admin login accepts admin', function () {
    $admin = User::factory()->create([
        'role' => User::ROLE_ADMIN,
    ]);

    $response = $this->postJson('/api/admin/login', [
        'email' => $admin->email,
        'password' => 'password',
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('user.role', User::ROLE_ADMIN)
        ->assertJsonStructure(['message', 'user', 'token']);
});

test('admin login refuses entreprise', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $response = $this->postJson('/api/admin/login', [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response
        ->assertForbidden()
        ->assertJsonPath('message', 'Acces reserve aux administrateurs.');
});

test('etudiant dashboard is protected by role middleware', function () {
    $user = User::factory()->create([
        'role' => User::ROLE_ENTREPRISE,
    ]);

    $token = $user->createToken('auth_token')->plainTextToken;

    $response = $this
        ->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/etudiant/dashboard');

    $response
        ->assertForbidden()
        ->assertJsonPath('message', 'Acces interdit pour ce role.');
});

test('admin dashboard returns json for admin', function () {
    $admin = User::factory()->create([
        'role' => User::ROLE_ADMIN,
    ]);

    $token = $admin->createToken('admin_token')->plainTextToken;

    $response = $this
        ->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/admin/dashboard');

    $response
        ->assertOk()
        ->assertJsonPath('role', User::ROLE_ADMIN)
        ->assertJsonPath('user.email', $admin->email);
});
