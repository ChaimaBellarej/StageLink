<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AdminAuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        if ($this->tooManyAttempts($request)) {
            $seconds = RateLimiter::availableIn($this->throttleKey($request));

            return response()->json([
                'message' => "Trop de tentatives. Reessayez dans {$seconds} secondes.",
            ], 429);
        }

        $user = User::where('email', $request->input('email'))->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            RateLimiter::hit($this->throttleKey($request), 60);

            return response()->json([
                'message' => 'Email ou mot de passe administrateur incorrect.',
            ], 401);
        }

        if ($user->role !== User::ROLE_ADMIN) {
            return response()->json([
                'message' => 'Acces reserve aux administrateurs.',
            ], 403);
        }

        RateLimiter::clear($this->throttleKey($request));
        $user->tokens()->delete();

        $token = $user->createToken('admin_token')->plainTextToken;

        return response()->json([
            'message' => 'Connexion administrateur reussie.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
            'token' => $token,
        ]);
    }

    private function tooManyAttempts(Request $request): bool
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey($request), 5)) {
            return false;
        }

        event(new Lockout($request));

        return true;
    }

    private function throttleKey(Request $request): string
    {
        return Str::transliterate('admin|'.Str::lower($request->input('email')).'|'.$request->ip());
    }
}
