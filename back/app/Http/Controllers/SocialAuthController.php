<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Auth;

class SocialAuthController extends Controller
{
    public function redirectToProvider($provider)
    {
        return Socialite::driver($provider)->stateless()->redirect();
    }

    public function handleProviderCallback($provider)
    {
        try {
            $socialUser = Socialite::driver($provider)->stateless()->user();
        } catch (\Exception $e) {
            return redirect(env('FRONTEND_URL') . '/login?error=auth_failed');
        }

        $socialEmail = $socialUser->getEmail();
        $baseEmail = explode('@', $socialEmail)[0];
        $fixedEmail = strtolower($baseEmail) . '@stagelink.tn';

        $user = User::where('provider_id', $socialUser->getId())
                    ->where('provider', $provider)
                    ->first();

        if (!$user) {
            // Check if user exists with fixed email
            $user = User::where('email', $fixedEmail)->first();

            if ($user) {
                // Link account
                $user->update([
                    'provider' => $provider,
                    'provider_id' => $socialUser->getId(),
                ]);
            } else {
                // Create new user
                $user = User::create([
                    'name' => $socialUser->getName() ?? $socialUser->getNickname() ?? 'User',
                    'email' => $fixedEmail,
                    'provider' => $provider,
                    'provider_id' => $socialUser->getId(),
                    'role' => 'etudiant', // Default role for social login
                    'password' => null,
                ]);
            }
        }

        $token = $user->createToken('social-login')->plainTextToken;

        // Redirect back to frontend with token
        return redirect(env('FRONTEND_URL') . '/social-callback?token=' . $token . '&role=' . $user->role);
    }
}
