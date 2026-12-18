<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class MessageController extends Controller
{
    public function store(Request $request, Conversation $conversation): JsonResponse
    {
        $data = $request->validate([
            'contenu' => 'required|string'
        ]);

        $message = $conversation->messages()->create([
            'contenu' => $data['contenu'],
            'sender_id' => $request->user()->id
        ]);

        return response()->json($message, 201);
    }
}
