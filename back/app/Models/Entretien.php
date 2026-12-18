<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Entretien extends Model
{
    protected $fillable = [
        'candidature_id',
        'date_entretien',
        'type',
        'lieu_lien',
        'notes',
        'statut',
    ];

    protected function casts(): array
    {
        return [
            'date_entretien' => 'datetime',
        ];
    }

    public function candidature(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Candidature::class);
    }
}
