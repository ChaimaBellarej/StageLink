<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Competence extends Model
{
    use HasFactory;

    public const PRIORITE_HIGH = 'high';
    public const PRIORITE_MEDIUM = 'medium';
    public const PRIORITE_LOW = 'low';

    public const PRIORITES = [
        self::PRIORITE_HIGH,
        self::PRIORITE_MEDIUM,
        self::PRIORITE_LOW,
    ];

    protected $fillable = [
        'user_id',
        'nom',
        'niveau',
        'priorite',
    ];

    protected $casts = [
        'niveau' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
