<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Notification extends Model
{
    use HasFactory;

    private const DEFAULT_TYPES = [
        'message' => [
            'label' => 'Nouveau message',
            'icon' => 'envelope',
            'color' => '#3b82f6',
        ],
        'candidature_recue' => [
            'label' => 'Nouvelle candidature',
            'icon' => 'file-alt',
            'color' => '#8b5cf6',
        ],
        'candidature_acceptee' => [
            'label' => 'Candidature acceptee',
            'icon' => 'check-circle',
            'color' => '#10b981',
        ],
        'candidature_refusee' => [
            'label' => 'Candidature refusee',
            'icon' => 'times-circle',
            'color' => '#ef4444',
        ],
        'entretien_prevu' => [
            'label' => 'Entretien planifie',
            'icon' => 'calendar',
            'color' => '#f59e0b',
        ],
        'admin_broadcast' => [
            'label' => 'Annonce administrative',
            'icon' => 'bullhorn',
            'color' => '#6366f1',
        ],
        'nouvel_avis' => [
            'label' => 'Nouvel avis recu',
            'icon' => 'star',
            'color' => '#f59e0b',
        ],
        'like_commentaire' => [
            'label' => 'Nouveau Like',
            'icon' => 'heart',
            'color' => '#e0245e',
        ],
        'moderation_report_received' => [
            'label' => 'Nouveau signalement',
            'icon' => 'flag',
            'color' => '#ef4444',
        ],
        'moderation_warning' => [
            'label' => 'Avertissement administratif',
            'icon' => 'triangle-exclamation',
            'color' => '#f59e0b',
        ],
        'moderation_account_suspended' => [
            'label' => 'Compte suspendu',
            'icon' => 'ban',
            'color' => '#dc2626',
        ],
        'moderation_offres_removed' => [
            'label' => 'Offres moderees',
            'icon' => 'briefcase',
            'color' => '#dc2626',
        ],
        'moderation_comment_removed' => [
            'label' => 'Avis retire',
            'icon' => 'trash',
            'color' => '#dc2626',
        ],
    ];

    protected $fillable = [
        'sender_id',
        'type_id',
        'title',
        'content',
        'action_url',
        'metadata'
    ];

    protected $casts = [
        'metadata' => 'array'
    ];

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(NotificationType::class, 'type_id');
    }

    public function recipients(): HasMany
    {
        return $this->hasMany(NotificationRecipient::class);
    }

    /**
     * Helper to send a notification to one or multiple users.
     */
    public static function send($senderId, $recipientIds, $typeName, $title, $content, $actionUrl = null, $metadata = [])
    {
        $type = NotificationType::firstOrCreate(
            ['name' => $typeName],
            array_merge(
                self::DEFAULT_TYPES[$typeName] ?? [
                    'label' => ucfirst(str_replace('_', ' ', $typeName)),
                    'icon' => 'bell',
                    'color' => '#853953',
                ],
                ['name' => $typeName]
            )
        );

        $notification = self::create([
            'sender_id' => $senderId,
            'type_id' => $type->id,
            'title' => $title,
            'content' => $content,
            'action_url' => $actionUrl,
            'metadata' => $metadata
        ]);

        $recipients = is_array($recipientIds) ? $recipientIds : [$recipientIds];

        foreach ($recipients as $recipientId) {
            NotificationRecipient::create([
                'notification_id' => $notification->id,
                'user_id' => $recipientId
            ]);

            // Real-time broadcast
            broadcast(new \App\Events\NotificationSent($notification->load(['type', 'sender']), $recipientId))->toOthers();
        }

        return $notification;
    }
}
