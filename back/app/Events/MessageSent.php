<?php

namespace App\Events;

use App\Models\Message;
use App\Support\PublicMedia;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageSent implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Message $message)
    {
    }

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('conversation.'.$this->message->conversation_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'message.sent';
    }

    public function broadcastWith(): array
    {
        $this->message->loadMissing('sender:id,name,email,role,profile_photo_path');

        return [
            'message' => [
                'id' => $this->message->id,
                'conversation_id' => $this->message->conversation_id,
                'contenu' => $this->message->contenu,
                'sender_id' => $this->message->sender_id,
                'created_at' => $this->message->created_at?->toISOString(),
                'lu_le' => $this->message->lu_le?->toISOString(),
                'sender' => $this->message->sender ? [
                    'id' => $this->message->sender->id,
                    'name' => $this->message->sender->name,
                    'email' => $this->message->sender->email,
                    'role' => $this->message->sender->role,
                    'profile_photo_url' => PublicMedia::url($this->message->sender->profile_photo_path),
                ] : null,
                'attachment' => $this->message->attachment_path ? [
                    'name' => $this->message->attachment_name,
                    'mime' => $this->message->attachment_mime,
                    'size' => $this->message->attachment_size !== null ? (int) $this->message->attachment_size : null,
                    'url' => PublicMedia::url($this->message->attachment_path),
                    'is_image' => is_string($this->message->attachment_mime)
                        && str_starts_with($this->message->attachment_mime, 'image/'),
                    'is_pdf' => $this->message->attachment_mime === 'application/pdf',
                ] : null,
            ],
        ];
    }
}
