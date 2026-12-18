<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Offre extends Model
{
    use HasFactory;
    use SoftDeletes;

    public const STATUT_BROUILLON = 'brouillon';
    public const STATUT_PUBLIEE = 'publiee';
    public const STATUT_FERMEE = 'fermee';

    public const STATUTS = [
        self::STATUT_BROUILLON,
        self::STATUT_PUBLIEE,
        self::STATUT_FERMEE,
    ];

    protected $fillable = [
        'entreprise_id',
        'titre',
        'description',
        'lieu',
        'type_stage',
        'remuneration',
        'date_limite',
        'statut',
        'nb_postes',
        'secteur_id',
        'remuneration_details',
        'competences_requises',
    ];

    protected function casts(): array
    {
        return [
            'date_limite' => 'date',
            'remuneration' => 'decimal:2',
            'competences_requises' => 'array',
        ];
    }

    public function scopePublishedActive(Builder $query): Builder
    {
        return $query
            ->where('statut', self::STATUT_PUBLIEE)
            ->where(function (Builder $subQuery): void {
                $subQuery
                    ->whereNull('date_limite')
                    ->orWhereDate('date_limite', '>=', today());
            });
    }

    public function isExpired(): bool
    {
        return $this->date_limite !== null && $this->date_limite->lt(today());
    }

    public function canReceiveApplications(): bool
    {
        return ! $this->trashed()
            && $this->statut === self::STATUT_PUBLIEE
            && ! $this->isExpired();
    }

    public function entreprise(): BelongsTo
    {
        return $this->belongsTo(User::class, 'entreprise_id');
    }

    public function candidatures(): HasMany
    {
        return $this->hasMany(Candidature::class);
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }

    public function secteur(): BelongsTo
    {
        return $this->belongsTo(Secteur::class);
    }

    public function favoris(): HasMany
    {
        return $this->hasMany(Favori::class);
    }

    public function views(): HasMany
    {
        return $this->hasMany(OffreView::class);
    }
}
