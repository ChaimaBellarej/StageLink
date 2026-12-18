<?php

namespace App\Http\Controllers;

use App\Models\NotificationRecipient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class NotificationController extends Controller
{
    /**
     * Get all notifications for the authenticated user.
     */
    public function index(Request $request)
    {
        $query = Auth::user()->notifications()
            ->with(['notification.type', 'notification.sender'])
            ->where('is_archived', false);

        if ($request->has('filter') && $request->filter === 'unread') {
            $query->where('is_read', false);
        }

        if ($request->has('search')) {
            $search = $request->search;
            $query->whereHas('notification', function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('content', 'like', "%{$search}%");
            });
        }

        $notifications = $query->latest('created_at')->paginate(15);

        return response()->json($notifications);
    }

    /**
     * Get unread notifications count.
     */
    public function getUnreadCount()
    {
        return response()->json([
            'count' => Auth::user()->unreadNotificationsCount()
        ]);
    }

    /**
     * Mark a specific notification as read.
     */
    public function markAsRead($id)
    {
        $recipient = NotificationRecipient::where('user_id', Auth::id())
            ->where('id', $id)
            ->firstOrFail();

        $recipient->update([
            'is_read' => true,
            'read_at' => now()
        ]);

        return response()->json(['message' => 'Notification marquée comme lue']);
    }

    /**
     * Mark all unread notifications as read.
     */
    public function markAllAsRead()
    {
        NotificationRecipient::where('user_id', Auth::id())
            ->where('is_read', false)
            ->update([
                'is_read' => true,
                'read_at' => now()
            ]);

        Auth::user()->invalidateNotificationCache();

        return response()->json(['message' => 'Toutes les notifications sont marquées comme lues']);
    }

    /**
     * Archive/Delete a notification for the user.
     */
    public function destroy($id)
    {
        $recipient = NotificationRecipient::where('user_id', Auth::id())
            ->where('id', $id)
            ->firstOrFail();

        $recipient->update(['is_archived' => true]);
        
        Auth::user()->invalidateNotificationCache();

        return response()->json(['message' => 'Notification archivée']);
    }
}
