<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Certification extends Model
{
    protected $fillable = [
        'user_id',
        'nom',
        'organisation',
        'date_obtention',
        'date_expiration',
        'url',
        'identifiant',
    ];

    protected function casts(): array
    {
        return [
            'date_obtention' => 'date',
            'date_expiration' => 'date',
        ];
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
