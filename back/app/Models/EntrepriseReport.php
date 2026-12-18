<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EntrepriseReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'entreprise_id',
        'etudiant_id',
        'reason',
        'description',
        'status',
    ];

    public function entreprise()
    {
        return $this->belongsTo(User::class, 'entreprise_id');
    }

    public function etudiant()
    {
        return $this->belongsTo(User::class, 'etudiant_id');
    }
}
