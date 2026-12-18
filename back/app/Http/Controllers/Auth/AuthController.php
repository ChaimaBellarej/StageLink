<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\PublicMedia;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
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
                'message' => 'Email ou mot de passe incorrect.',
            ], 401);
        }

        if (! in_array($user->role, User::PUBLIC_ROLES, true)) {
            return response()->json([
                'message' => 'Ce compte doit utiliser la connexion administrateur.',
            ], 403);
        }

        RateLimiter::clear($this->throttleKey($request));
        $user->tokens()->delete();

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Connexion reussie.',
            'user' => $this->userPayload($user),
            'token' => $token,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Deconnexion reussie.',
        ]);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json($this->userPayload($request->user()));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'linkedin_url' => ['nullable', 'url', 'max:255'],
            'github_url' => ['nullable', 'url', 'max:255'],
            'portfolio_url' => ['nullable', 'url', 'max:255'],
            'university' => ['nullable', 'string', 'max:255'],
            'level' => ['nullable', 'string', 'max:100'],
            'field_of_study' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40'],
            'bio' => ['nullable', 'string', 'max:500'],
            'cv_path' => ['nullable', 'string', 'max:255'],
            'industry' => ['nullable', 'string', 'max:255'],
            'company_size' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:255'],
            'matricule_fiscale' => ['nullable', 'string', 'max:255'],
            'website_url' => ['nullable', 'url', 'max:255'],
            'slogan' => ['nullable', 'string', 'max:255'],
            'mission' => ['nullable', 'string', 'max:1000'],
            'vision' => ['nullable', 'string', 'max:1000'],
            'culture' => ['nullable', 'string', 'max:1000'],
            'avantages' => ['nullable', 'array'],
            'domaines' => ['nullable', 'array'],
            'technologies' => ['nullable', 'array'],
            'facebook_url' => ['nullable', 'url', 'max:255'],
            'instagram_url' => ['nullable', 'url', 'max:255'],
            'twitter_url' => ['nullable', 'url', 'max:255'],
            'founded_year' => ['nullable', 'integer', 'min:1900', 'max:'.date('Y')],
            'hq_location' => ['nullable', 'string', 'max:255'],
            'current_password' => ['nullable', 'required_with:password', 'string'],
            'password' => ['nullable', 'confirmed', Password::defaults()],
        ]);

        if (! empty($data['password']) && ! Hash::check($data['current_password'] ?? '', $user->password)) {
            return response()->json([
                'message' => 'Le mot de passe actuel est incorrect.',
                'errors' => [
                    'current_password' => ['Le mot de passe actuel est incorrect.'],
                ],
            ], 422);
        }

        $user->name = $data['name'];
        $user->email = $data['email'];
        $user->linkedin_url = $data['linkedin_url'] ?? null;
        $user->github_url = $data['github_url'] ?? null;
        $user->portfolio_url = $data['portfolio_url'] ?? null;
        $user->university = $data['university'] ?? null;
        $user->level = $data['level'] ?? null;
        $user->field_of_study = $data['field_of_study'] ?? null;
        $user->city = $data['city'] ?? null;
        $user->phone = $data['phone'] ?? null;
        $user->bio = $data['bio'] ?? null;
        $user->cv_path = $data['cv_path'] ?? null;
        $user->industry = $data['industry'] ?? null;
        $user->company_size = $data['company_size'] ?? null;
        $user->address = $data['address'] ?? null;
        $user->matricule_fiscale = $data['matricule_fiscale'] ?? null;
        $user->website_url = $data['website_url'] ?? null;
        $user->slogan = $data['slogan'] ?? null;
        $user->mission = $data['mission'] ?? null;
        $user->vision = $data['vision'] ?? null;
        $user->culture = $data['culture'] ?? null;
        $user->avantages = $data['avantages'] ?? null;
        $user->domaines = $data['domaines'] ?? null;
        $user->technologies = $data['technologies'] ?? null;
        $user->facebook_url = $data['facebook_url'] ?? null;
        $user->instagram_url = $data['instagram_url'] ?? null;
        $user->twitter_url = $data['twitter_url'] ?? null;
        $user->founded_year = $data['founded_year'] ?? null;
        $user->hq_location = $data['hq_location'] ?? null;

        if (! empty($data['password'])) {
            $user->password = Hash::make($data['password']);
        }

        $user->save();

        return response()->json([
            'message' => 'Profil mis a jour avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function updateProfilePhoto(Request $request): JsonResponse
    {
        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $user = $request->user();

        if ($user->profile_photo_path) {
            Storage::disk('public')->delete($user->profile_photo_path);
        }

        $user->profile_photo_path = $request->file('photo')->store('profile-photos', 'public');
        $user->save();

        return response()->json([
            'message' => 'Photo de profil mise a jour avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function deleteProfilePhoto(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->profile_photo_path) {
            Storage::disk('public')->delete($user->profile_photo_path);
            $user->profile_photo_path = null;
            $user->save();
        }

        return response()->json([
            'message' => 'Photo de profil supprimee avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function updateProfileCoverPhoto(Request $request): JsonResponse
    {
        $request->validate([
            'cover' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:15360'],
        ]);

        $user = $request->user();

        if ($user->cover_photo_path && preg_match('/^https?:\/\//i', $user->cover_photo_path) !== 1) {
            Storage::disk('public')->delete($user->cover_photo_path);
        }

        $user->cover_photo_path = $request->file('cover')->store('cover-photos', 'public');
        $user->save();

        return response()->json([
            'message' => 'Banner mis a jour avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function deleteProfileCoverPhoto(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->cover_photo_path && preg_match('/^https?:\/\//i', $user->cover_photo_path) !== 1) {
            Storage::disk('public')->delete($user->cover_photo_path);
        }

        $user->cover_photo_path = null;
        $user->save();

        return response()->json([
            'message' => 'Banner supprime avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function uploadCv(Request $request): JsonResponse
    {
        $request->validate([
            'cv' => ['required', 'file', 'mimes:pdf', 'max:5120'],
        ]);

        $user = $request->user();

        if ($user->cv_path) {
            Storage::disk('public')->delete($user->cv_path);
        }

        $user->cv_path = $request->file('cv')->store('student-cv', 'public');
        $user->save();

        return response()->json([
            'message' => 'CV mis a jour avec succes.',
            'user' => $this->userPayload($user),
        ]);
    }

    public function deleteCv(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->cv_path) {
            Storage::disk('public')->delete($user->cv_path);
            $user->cv_path = null;
            $user->save();
        }

        return response()->json([
            'message' => 'CV supprime avec succes.',
            'user' => $this->userPayload($user),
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
        return Str::transliterate(Str::lower($request->input('email')).'|'.$request->ip());
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'linkedin_url' => $user->linkedin_url,
            'github_url' => $user->github_url,
            'portfolio_url' => $user->portfolio_url,
            'university' => $user->university,
            'level' => $user->level,
            'field_of_study' => $user->field_of_study,
            'city' => $user->city,
            'phone' => $user->phone,
            'bio' => $user->bio,
            'skills' => $user->skillNames(),
            'cv_path' => $user->cv_path,
            'cv_url' => PublicMedia::url($user->cv_path),
            'profile_photo_path' => $user->profile_photo_path,
            'profile_photo_url' => PublicMedia::url($user->profile_photo_path),
            'industry' => $user->industry,
            'is_verified' => $user->is_verified,
            'company_size' => $user->company_size,
            'address' => $user->address,
            'matricule_fiscale' => $user->matricule_fiscale,
            'website_url' => $user->website_url,
            'slogan' => $user->slogan,
            'mission' => $user->mission,
            'vision' => $user->vision,
            'culture' => $user->culture,
            'avantages' => $user->avantages,
            'domaines' => $user->domaines,
            'technologies' => $user->technologies,
            'cover_photo_path' => $user->cover_photo_path,
            'cover_photo_url' => PublicMedia::url($user->cover_photo_path),
            'is_verified_partner' => $user->is_verified_partner,
            'facebook_url' => $user->facebook_url,
            'instagram_url' => $user->instagram_url,
            'twitter_url' => $user->twitter_url,
            'founded_year' => $user->founded_year,
            'hq_location' => $user->hq_location,
        ];
    }
}
