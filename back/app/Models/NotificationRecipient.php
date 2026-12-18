<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NotificationRecipient extends Model
{
    use HasFactory;

    protected $fillable = [
        'notification_id',
        'user_id',
        'is_read',
        'read_at',
        'is_archived'
    ];

    protected $casts = [
        'is_read' => 'boolean',
        'is_archived' => 'boolean',
        'read_at' => 'datetime'
    ];

    public function notification(): BelongsTo
    {
        return $this->belongsTo(Notification::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
    
    protected static function booted()
    {
        static::created(function ($recipient) {
            \Illuminate\Support\Facades\Cache::forget("user_{$recipient->user_id}_unread_notifications_count");
        });

        static::updated(function ($recipient) {
            if ($recipient->wasChanged('is_read')) {
                \Illuminate\Support\Facades\Cache::forget("user_{$recipient->user_id}_unread_notifications_count");
            }
        });

        static::deleted(function ($recipient) {
            \Illuminate\Support\Facades\Cache::forget("user_{$recipient->user_id}_unread_notifications_count");
        });
    }
}
