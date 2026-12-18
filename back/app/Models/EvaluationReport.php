<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EvaluationReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'evaluation_id',
        'etudiant_id',
        'reason',
        'status',
    ];

    public function evaluation()
    {
        return $this->belongsTo(Evaluation::class);
    }

    public function etudiant()
    {
        return $this->belongsTo(User::class, 'etudiant_id');
    }
}
