<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ETUDIANT = 'etudiant';
    public const ROLE_ENTREPRISE = 'entreprise';
    public const ROLE_ADMIN = 'admin';

    public const ROLES = [
        self::ROLE_ETUDIANT,
        self::ROLE_ENTREPRISE,
        self::ROLE_ADMIN,
    ];

    public const PUBLIC_ROLES = [
        self::ROLE_ETUDIANT,
        self::ROLE_ENTREPRISE,
    ];

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'linkedin_url',
        'github_url',
        'profile_photo_path',
        'university',
        'level',
        'field_of_study',
        'city',
        'phone',
        'bio',
        'portfolio_url',
        'cv_path',
        'website_url',
        'industry',
        'company_size',
        'address',
        'matricule_fiscale',
        'birth_date',
        'gender',
        'is_active',
        'provider',
        'provider_id',
        'slogan',
        'is_verified_partner',
        'mission',
        'vision',
        'culture',
        'avantages',
        'domaines',
        'technologies',
        'cover_photo_path',
        'facebook_url',
        'instagram_url',
        'twitter_url',
        'founded_year',
        'hq_location',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'skills' => 'array',
            'birth_date' => 'date',
            'is_active' => 'boolean',
            'is_verified_partner' => 'boolean',
            'avantages' => 'array',
            'domaines' => 'array',
            'technologies' => 'array',
        ];
    }

    public function isEtudiant(): bool
    {
        return $this->role === self::ROLE_ETUDIANT;
    }

    public function isEntreprise(): bool
    {
        return $this->role === self::ROLE_ENTREPRISE;
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function offres(): HasMany
    {
        return $this->hasMany(Offre::class, 'entreprise_id');
    }

    public function candidatures(): HasMany
    {
        return $this->hasMany(Candidature::class, 'etudiant_id');
    }

    public function entrepriseConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'entreprise_id');
    }

    public function etudiantConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'etudiant_id');
    }

    public function sentMessages(): HasMany
    {
        return $this->hasMany(Message::class, 'sender_id');
    }

    public function competences(): HasMany
    {
        return $this->hasMany(Competence::class);
    }

    public function favoris(): HasMany
    {
        return $this->hasMany(Favori::class);
    }

    public function favoriteOffres(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Offre::class, 'favoris');
    }

    public function offreViews(): HasMany
    {
        return $this->hasMany(OffreView::class);
    }

    public function evaluationsRecues(): HasMany
    {
        return $this->hasMany(Evaluation::class, 'entreprise_id');
    }

    public function evaluationsDonnees(): HasMany
    {
        return $this->hasMany(Evaluation::class, 'etudiant_id');
    }

    public function badges(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Badge::class)
            ->withPivot('unlocked_at')
            ->withTimestamps();
    }

    public function experiences(): HasMany
    {
        return $this->hasMany(Experience::class);
    }

    public function formations(): HasMany
    {
        return $this->hasMany(Formation::class);
    }

    public function certifications(): HasMany
    {
        return $this->hasMany(Certification::class);
    }

    public function langues(): HasMany
    {
        return $this->hasMany(Langue::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(NotificationRecipient::class)->orderBy('created_at', 'desc');
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function entreprisePhotos(): HasMany
    {
        return $this->hasMany(EntreprisePhoto::class);
    }

    public function unreadNotificationsCount(): int
    {
        return \Illuminate\Support\Facades\Cache::remember(
            "user_{$this->id}_unread_notifications_count",
            now()->addDays(1),
            fn () => $this->notifications()->where('is_read', false)->count()
        );
    }

    public function invalidateNotificationCache(): void
    {
        \Illuminate\Support\Facades\Cache::forget("user_{$this->id}_unread_notifications_count");
    }

    public function skillNames(): array
    {
        return $this->competenceCollection()
            ->pluck('nom')
            ->filter(fn ($skill) => is_string($skill) && trim($skill) !== '')
            ->map(fn (string $skill) => trim($skill))
            ->unique(fn (string $skill) => mb_strtolower($skill))
            ->values()
            ->all();
    }

    public function competenceCollection(): Collection
    {
        $this->loadMissing('competences');

        return $this->competences
            ->sortBy([
                ['niveau', 'desc'],
                ['nom', 'asc'],
            ])
            ->values();
    }

    public function followers(): HasMany
    {
        return $this->hasMany(Follow::class, 'entreprise_id');
    }

    public function passwordResetOtps(): HasMany
    {
        return $this->hasMany(PasswordResetOtp::class);
    }

    public function followingEntreprises(): HasMany
    {
        return $this->hasMany(Follow::class, 'user_id');
    }
}
