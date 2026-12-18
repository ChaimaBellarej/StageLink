<?php

namespace App\Http\Controllers;

use App\Models\Follow;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class FollowController extends Controller
{
    public function toggle(Request $request, $entrepriseId)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $entreprise = User::where('role', 'entreprise')->findOrFail($entrepriseId);

        $follow = Follow::where('user_id', $user->id)
            ->where('entreprise_id', $entrepriseId)
            ->first();

        if ($follow) {
            $follow->delete();
            return response()->json([
                'following' => false,
                'message' => 'Unfollowed successfully'
            ]);
        } else {
            Follow::create([
                'user_id' => $user->id,
                'entreprise_id' => $entrepriseId
            ]);
            return response()->json([
                'following' => true,
                'message' => 'Followed successfully'
            ]);
        }
    }

    public function status($entrepriseId)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['following' => false]);
        }

        $isFollowing = Follow::where('user_id', $user->id)
            ->where('entreprise_id', $entrepriseId)
            ->exists();

        return response()->json(['following' => $isFollowing]);
    }
}
