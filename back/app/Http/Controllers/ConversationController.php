<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Notification;
use App\Models\User;
use App\Support\PublicMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ConversationController extends Controller
{
    public function etudiantIndex(Request $request): JsonResponse
    {
        return $this->indexForRole($request, User::ROLE_ETUDIANT);
    }

    public function entrepriseIndex(Request $request): JsonResponse
    {
        return $this->indexForRole($request, User::ROLE_ENTREPRISE);
    }

    public function etudiantShow(Request $request, Conversation $conversation): JsonResponse
    {
        return $this->showForRole($request, $conversation, User::ROLE_ETUDIANT);
    }

    public function entrepriseShow(Request $request, Conversation $conversation): JsonResponse
    {
        return $this->showForRole($request, $conversation, User::ROLE_ENTREPRISE);
    }

    public function adminShow(Request $request, Conversation $conversation): JsonResponse
    {
        $conversation->load([
            'offre:id,titre,lieu,type_stage',
            'candidature:id,offre_id,etudiant_id,statut,created_at',
            'etudiant:id,name,email,role,profile_photo_path',
            'entreprise:id,name,email,role,profile_photo_path',
            'messages' => fn ($query) => $query
                ->with('sender:id,name,email,role,profile_photo_path')
                ->oldest(),
        ]);

        $payload = $this->conversationDetailPayload($conversation, $conversation->etudiant_id);
        $payload['etudiant'] = $this->userPayload($conversation->etudiant);
        $payload['entreprise'] = $this->userPayload($conversation->entreprise);

        return response()->json([
            'conversation' => $payload,
        ]);
    }

    public function etudiantStoreMessage(Request $request, Conversation $conversation): JsonResponse
    {
        return $this->storeMessageForRole($request, $conversation, User::ROLE_ETUDIANT);
    }

    public function entrepriseStoreMessage(Request $request, Conversation $conversation): JsonResponse
    {
        return $this->storeMessageForRole($request, $conversation, User::ROLE_ENTREPRISE);
    }

    private function indexForRole(Request $request, string $role): JsonResponse
    {
        $user = $request->user();
        $column = $role === User::ROLE_ETUDIANT ? 'etudiant_id' : 'entreprise_id';

        $conversations = Conversation::query()
            ->where($column, $user->id)
            ->with(['offre', 'etudiant', 'entreprise', 'latestMessage'])
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->whereNull('lu_le')
                    ->where('sender_id', '!=', $user->id),
            ])
            ->orderByDesc('updated_at')
            ->get();

        return response()->json([
            'conversations' => $conversations
                ->map(fn (Conversation $conversation) => $this->conversationListPayload($conversation, $user->id))
                ->values(),
        ]);
    }

    private function showForRole(Request $request, Conversation $conversation, string $role): JsonResponse
    {
        if ($response = $this->authorizeConversation($request, $conversation, $role)) {
            return $response;
        }

        $user = $request->user();

        $conversation->messages()
            ->whereNull('lu_le')
            ->where('sender_id', '!=', $user->id)
            ->update(['lu_le' => now()]);

        $conversation->load([
            'offre:id,titre,lieu,type_stage',
            'candidature:id,offre_id,etudiant_id,statut,created_at',
            'etudiant:id,name,email,role,profile_photo_path',
            'entreprise:id,name,email,role,profile_photo_path',
            'messages' => fn ($query) => $query
                ->with('sender:id,name,email,role,profile_photo_path')
                ->oldest(),
        ]);

        return response()->json([
            'conversation' => $this->conversationDetailPayload($conversation, $user->id),
        ]);
    }

    private function storeMessageForRole(Request $request, Conversation $conversation, string $role): JsonResponse
    {
        if ($response = $this->authorizeConversation($request, $conversation, $role)) {
            return $response;
        }

        $data = $request->validate([
            'contenu' => ['nullable', 'string', 'max:4000'],
            'piece_jointe' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $contenu = trim((string) ($data['contenu'] ?? ''));
        $attachment = $request->file('piece_jointe');

        if ($contenu === '' && ! $attachment) {
            return response()->json([
                'message' => 'Ajoutez un message ou une piece jointe.',
            ], 422);
        }

        $attachmentPath = null;
        $attachmentName = null;
        $attachmentMime = null;
        $attachmentSize = null;

        if ($attachment) {
            $attachmentPath = $attachment->store('message-attachments', 'public');
            $attachmentName = $attachment->getClientOriginalName();
            $attachmentMime = $attachment->getMimeType();
            $attachmentSize = $attachment->getSize();
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $request->user()->id,
            'contenu' => $contenu,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
            'attachment_mime' => $attachmentMime,
            'attachment_size' => $attachmentSize,
        ]);

        $conversation->forceFill([
            'last_message_at' => $message->created_at,
        ])->save();

        $message->load('sender:id,name,email,role,profile_photo_path');

        broadcast(new \App\Events\MessageSent($message))->toOthers();

        // Notify Recipient
        $recipientId = ($conversation->etudiant_id === $request->user()->id) 
            ? $conversation->entreprise_id 
            : $conversation->etudiant_id;

        $msgPreview = strlen($message->contenu) > 50 
            ? substr($message->contenu, 0, 47) . '...' 
            : ($message->contenu ?: 'Fichier joint');

        $notifUrl = ($request->user()->role === User::ROLE_ETUDIANT)
            ? "/entreprise/messages"
            : "/etudiant/messages";

        Notification::send(
            $request->user()->id,
            $recipientId,
            'message',
            "Nouveau message de {$request->user()->name}",
            $msgPreview,
            $notifUrl
        );

        return response()->json([
            'message' => 'Message envoye avec succes.',
            'data' => $this->messagePayload($message, $request->user()->id),
        ], 201);
    }

    private function authorizeConversation(Request $request, Conversation $conversation, string $role): ?JsonResponse
    {
        $user = $request->user();

        if ($role === User::ROLE_ETUDIANT && $conversation->etudiant_id === $user->id) {
            return null;
        }

        if ($role === User::ROLE_ENTREPRISE && $conversation->entreprise_id === $user->id) {
            return null;
        }

        return response()->json([
            'message' => 'Acces non autorise a cette conversation.',
        ], 403);
    }

    private function conversationListPayload(Conversation $conversation, int $currentUserId): array
    {
        $otherUser = $conversation->etudiant_id === $currentUserId
            ? $conversation->entreprise
            : $conversation->etudiant;

        return [
            'id' => $conversation->id,
            'candidature_id' => $conversation->candidature_id,
            'offre' => [
                'id' => $conversation->offre?->id,
                'titre' => $conversation->offre?->titre,
                'lieu' => $conversation->offre?->lieu,
                'type_stage' => $conversation->offre?->type_stage,
            ],
            'other_user' => $otherUser ? $this->userPayload($otherUser) : null,
            'last_message' => $conversation->latestMessage ? [
                'id' => $conversation->latestMessage->id,
                'contenu' => $conversation->latestMessage->contenu,
                'sender_id' => $conversation->latestMessage->sender_id,
                'created_at' => $conversation->latestMessage->created_at?->toISOString(),
                'attachment' => $this->attachmentPayload($conversation->latestMessage),
            ] : null,
            'unread_count' => (int) ($conversation->unread_count ?? 0),
            'last_message_at' => $conversation->last_message_at?->toISOString(),
            'created_at' => $conversation->created_at?->toISOString(),
        ];
    }

    private function conversationDetailPayload(Conversation $conversation, int $currentUserId): array
    {
        $otherUser = $conversation->etudiant_id === $currentUserId
            ? $conversation->entreprise
            : $conversation->etudiant;

        return [
            'id' => $conversation->id,
            'candidature_id' => $conversation->candidature_id,
            'offre' => [
                'id' => $conversation->offre?->id,
                'titre' => $conversation->offre?->titre,
                'lieu' => $conversation->offre?->lieu,
                'type_stage' => $conversation->offre?->type_stage,
            ],
            'candidature' => [
                'id' => $conversation->candidature?->id,
                'statut' => $conversation->candidature?->statut,
                'created_at' => $conversation->candidature?->created_at?->toISOString(),
            ],
            'other_user' => $otherUser ? $this->userPayload($otherUser) : null,
            'messages' => $conversation->messages
                ->map(fn (Message $message) => $this->messagePayload($message, $currentUserId))
                ->values(),
            'last_message_at' => $conversation->last_message_at?->toISOString(),
            'created_at' => $conversation->created_at?->toISOString(),
        ];
    }

    private function messagePayload(Message $message, int $currentUserId): array
    {
        return [
            'id' => $message->id,
            'conversation_id' => $message->conversation_id,
            'contenu' => $message->contenu,
            'sender_id' => $message->sender_id,
            'is_mine' => $message->sender_id === $currentUserId,
            'lu_le' => $message->lu_le?->toISOString(),
            'created_at' => $message->created_at?->toISOString(),
            'sender' => $message->sender ? $this->userPayload($message->sender) : null,
            'attachment' => $this->attachmentPayload($message),
        ];
    }

    private function attachmentPayload(Message $message): ?array
    {
        if (! $message->attachment_path) {
            return null;
        }

        $mime = $message->attachment_mime;

        return [
            'name' => $message->attachment_name,
            'mime' => $mime,
            'size' => $message->attachment_size !== null ? (int) $message->attachment_size : null,
            'url' => PublicMedia::url($message->attachment_path),
            'is_image' => is_string($mime) && str_starts_with($mime, 'image/'),
            'is_pdf' => $mime === 'application/pdf',
        ];
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'profile_photo_url' => PublicMedia::url($user->profile_photo_path),
        ];
    }
}
