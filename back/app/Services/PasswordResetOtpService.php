<?php

namespace App\Services;

use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class PasswordResetOtpService
{
    public function __construct(
        private readonly BrevoEmailService $brevoEmailService,
    ) {
    }

    public function requestCode(string $email): array
    {
        $normalizedEmail = $this->normalizeEmail($email);
        $user = $this->findUserByEmail($normalizedEmail);

        $this->ensureResendCooldown($normalizedEmail);

        $code = $this->generateOtpCode();
        $expiresInMinutes = (int) config('password-reset.otp_expires_minutes', 15);

        $otp = PasswordResetOtp::create([
            'user_id' => $user->id,
            'email' => $normalizedEmail,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes($expiresInMinutes),
        ]);

        try {
            $this->brevoEmailService->sendPasswordResetCode($user, $code, $expiresInMinutes);
        } catch (Throwable $exception) {
            $otp->delete();

            throw new RuntimeException('Impossible d envoyer le code de reinitialisation pour le moment.');
        }

        PasswordResetOtp::query()
            ->where('email', $normalizedEmail)
            ->whereKeyNot($otp->id)
            ->whereNull('used_at')
            ->whereNull('invalidated_at')
            ->update([
                'invalidated_at' => now(),
            ]);

        return [
            'message' => 'Un code de verification a ete envoye par email.',
            'expires_in_minutes' => $expiresInMinutes,
            'resend_available_in_seconds' => (int) config('password-reset.resend_cooldown_seconds', 60),
        ];
    }

    public function verifyCode(string $email, string $code): array
    {
        $normalizedEmail = $this->normalizeEmail($email);
        $otp = $this->findLatestPendingOtp($normalizedEmail);

        if ($otp === null) {
            throw ValidationException::withMessages([
                'code' => 'Aucun code actif n a ete trouve pour cet email.',
            ]);
        }

        if ($otp->isExpired()) {
            $otp->forceFill([
                'invalidated_at' => now(),
            ])->save();

            throw ValidationException::withMessages([
                'code' => 'Ce code a expire. Demandez un nouveau code.',
            ]);
        }

        if ($otp->verified_at !== null) {
            throw ValidationException::withMessages([
                'code' => 'Ce code a deja ete utilise.',
            ]);
        }

        $maxVerifyAttempts = (int) config('password-reset.max_verify_attempts', 5);

        if ($otp->attempts >= $maxVerifyAttempts) {
            $otp->forceFill([
                'invalidated_at' => now(),
            ])->save();

            throw ValidationException::withMessages([
                'code' => 'Le nombre maximal de tentatives a ete atteint. Demandez un nouveau code.',
            ]);
        }

        if (! Hash::check($code, $otp->code_hash)) {
            $attempts = $otp->attempts + 1;

            $otp->forceFill([
                'attempts' => $attempts,
                'invalidated_at' => $attempts >= $maxVerifyAttempts ? now() : null,
            ])->save();

            throw ValidationException::withMessages([
                'code' => $attempts >= $maxVerifyAttempts
                    ? 'Code incorrect. Le nombre maximal de tentatives a ete atteint.'
                    : 'Code incorrect.',
            ]);
        }

        $resetToken = Str::random(64);
        $resetTokenExpiresInMinutes = (int) config('password-reset.reset_token_expires_minutes', 15);

        $otp->forceFill([
            'verified_at' => now(),
            'reset_token_hash' => Hash::make($resetToken),
            'reset_token_expires_at' => now()->addMinutes($resetTokenExpiresInMinutes),
        ])->save();

        return [
            'message' => 'Code verifie. Vous pouvez maintenant definir un nouveau mot de passe.',
            'reset_token' => $resetToken,
            'reset_token_expires_in_minutes' => $resetTokenExpiresInMinutes,
        ];
    }

    public function resetPassword(string $email, string $resetToken, string $password): void
    {
        $normalizedEmail = $this->normalizeEmail($email);
        $otp = $this->findLatestVerifiedOtp($normalizedEmail);

        if ($otp === null || blank($otp->reset_token_hash)) {
            throw ValidationException::withMessages([
                'reset_token' => 'Aucune verification valide n a ete trouvee pour cet email.',
            ]);
        }

        if ($otp->reset_token_expires_at === null || $otp->reset_token_expires_at->isPast()) {
            $otp->forceFill([
                'invalidated_at' => now(),
            ])->save();

            throw ValidationException::withMessages([
                'reset_token' => 'La verification a expire. Recommencez la procedure.',
            ]);
        }

        if (! Hash::check($resetToken, $otp->reset_token_hash)) {
            throw ValidationException::withMessages([
                'reset_token' => 'Le jeton de reinitialisation est invalide.',
            ]);
        }

        $user = $this->findUserByEmail($normalizedEmail);

        DB::transaction(function () use ($otp, $password, $user, $normalizedEmail): void {
            $user->forceFill([
                'password' => Hash::make($password),
                'remember_token' => Str::random(60),
            ])->save();

            $user->tokens()->delete();

            $otp->forceFill([
                'used_at' => now(),
                'invalidated_at' => now(),
                'reset_token_hash' => null,
            ])->save();

            PasswordResetOtp::query()
                ->where('email', $normalizedEmail)
                ->whereKeyNot($otp->id)
                ->whereNull('used_at')
                ->whereNull('invalidated_at')
                ->update([
                    'invalidated_at' => now(),
                ]);
        });
    }

    private function findUserByEmail(string $email): User
    {
        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if ($user === null) {
            throw ValidationException::withMessages([
                'email' => 'Aucun compte n est associe a cette adresse email.',
            ]);
        }

        return $user;
    }

    private function ensureResendCooldown(string $email): void
    {
        $cooldownSeconds = (int) config('password-reset.resend_cooldown_seconds', 60);

        if ($cooldownSeconds <= 0) {
            return;
        }

        $latestOtp = PasswordResetOtp::query()
            ->where('email', $email)
            ->latest()
            ->first();

        if ($latestOtp === null) {
            return;
        }

        $availableAt = $latestOtp->created_at->copy()->addSeconds($cooldownSeconds);

        if ($availableAt->isFuture()) {
            throw ValidationException::withMessages([
                'email' => 'Veuillez patienter '.$availableAt->diffInSeconds(now()).' secondes avant de demander un nouveau code.',
            ]);
        }
    }

    private function findLatestPendingOtp(string $email): ?PasswordResetOtp
    {
        return PasswordResetOtp::query()
            ->where('email', $email)
            ->whereNull('used_at')
            ->whereNull('invalidated_at')
            ->latest()
            ->first();
    }

    private function findLatestVerifiedOtp(string $email): ?PasswordResetOtp
    {
        return PasswordResetOtp::query()
            ->where('email', $email)
            ->whereNotNull('verified_at')
            ->whereNull('used_at')
            ->whereNull('invalidated_at')
            ->latest()
            ->first();
    }

    private function generateOtpCode(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    private function normalizeEmail(string $email): string
    {
        return mb_strtolower(trim($email));
    }
}
