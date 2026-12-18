<?php

use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    config()->set('services.brevo.api_key', 'test-brevo-key');
    config()->set('services.brevo.base_url', 'https://api.brevo.com/v3');
    config()->set('services.brevo.sender_email', 'contact@example.com');
    config()->set('services.brevo.sender_name', 'StageLink');
    config()->set('password-reset.otp_expires_minutes', 15);
    config()->set('password-reset.reset_token_expires_minutes', 15);
    config()->set('password-reset.resend_cooldown_seconds', 0);
    config()->set('password-reset.max_verify_attempts', 5);
});

test('a reset code can be requested and is sent through brevo', function () {
    Http::fake([
        'https://api.brevo.com/v3/smtp/email' => Http::response([
            'messageId' => 'brevo-test-id',
        ], 201),
    ]);

    $user = User::factory()->create([
        'email' => 'student@example.com',
    ]);

    $response = $this->postJson('/api/forgot-password/request', [
        'email' => $user->email,
    ]);

    $response
        ->assertOk()
        ->assertJsonPath('expires_in_minutes', 15);

    $otp = PasswordResetOtp::query()
        ->where('email', $user->email)
        ->first();

    expect($otp)->not->toBeNull();

    Http::assertSent(function ($request) use ($otp, $user) {
        preg_match('/\b(\d{6})\b/', (string) ($request['textContent'] ?? ''), $matches);

        return $request->url() === 'https://api.brevo.com/v3/smtp/email'
            && ($request['to'][0]['email'] ?? null) === $user->email
            && isset($matches[1])
            && Hash::check($matches[1], $otp->code_hash);
    });
});

test('a verified otp can be exchanged for a reset token and a new password', function () {
    $user = User::factory()->create([
        'email' => 'student@example.com',
    ]);

    $otp = PasswordResetOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make('123456'),
        'expires_at' => now()->addMinutes(15),
    ]);

    $verifyResponse = $this->postJson('/api/forgot-password/verify', [
        'email' => $user->email,
        'code' => '123456',
    ]);

    $verifyResponse
        ->assertOk()
        ->assertJsonStructure([
            'message',
            'reset_token',
            'reset_token_expires_in_minutes',
        ]);

    $resetToken = $verifyResponse->json('reset_token');

    expect($resetToken)->toBeString()->not->toBe('');
    expect($otp->fresh()->verified_at)->not->toBeNull();

    $resetResponse = $this->postJson('/api/forgot-password/reset', [
        'email' => $user->email,
        'reset_token' => $resetToken,
        'password' => 'new-password123',
        'password_confirmation' => 'new-password123',
    ]);

    $resetResponse
        ->assertOk()
        ->assertJsonPath('message', 'Mot de passe reinitialise avec succes.');

    expect(Hash::check('new-password123', $user->fresh()->password))->toBeTrue();
    expect($otp->fresh()->used_at)->not->toBeNull();
});

test('an expired otp cannot be verified', function () {
    $user = User::factory()->create([
        'email' => 'student@example.com',
    ]);

    $otp = PasswordResetOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make('123456'),
        'expires_at' => now()->subMinute(),
    ]);

    $response = $this->postJson('/api/forgot-password/verify', [
        'email' => $user->email,
        'code' => '123456',
    ]);

    $response
        ->assertStatus(422)
        ->assertJsonValidationErrors(['code']);

    expect($otp->fresh()->invalidated_at)->not->toBeNull();
});
