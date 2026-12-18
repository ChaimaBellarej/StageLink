<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Candidature extends Model
{
    use HasFactory;

    public const STATUT_EN_ATTENTE = 'en_attente';
    public const STATUT_ACCEPTEE = 'acceptee';
    public const STATUT_REFUSEE = 'refusee';

    public const STATUTS = [
        self::STATUT_EN_ATTENTE,
        self::STATUT_ACCEPTEE,
        self::STATUT_REFUSEE,
    ];

    protected $fillable = [
        'offre_id',
        'etudiant_id',
        'motivation',
        'statut',
        'refusal_reason',
    ];

    public function offre(): BelongsTo
    {
        return $this->belongsTo(Offre::class)->withTrashed();
    }

    public function etudiant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'etudiant_id');
    }

    public function conversation(): HasOne
    {
        return $this->hasOne(Conversation::class);
    }

    public function entretiens(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Entretien::class);
    }
}
