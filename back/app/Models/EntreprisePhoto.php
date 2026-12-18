<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EntreprisePhoto extends Model
{
    protected $fillable = [
        'user_id',
        'photo_path',
        'caption',
        'category',
        'sort_order',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
