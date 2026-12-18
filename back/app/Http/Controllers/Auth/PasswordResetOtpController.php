<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\PasswordResetOtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class PasswordResetOtpController extends Controller
{
    public function __construct(
        private readonly PasswordResetOtpService $passwordResetOtpService,
    ) {
    }

    public function requestCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        try {
            $payload = $this->passwordResetOtpService->requestCode($validated['email']);
        } catch (RuntimeException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 503);
        }

        return response()->json($payload);
    }

    public function resendCode(Request $request): JsonResponse
    {
        return $this->requestCode($request);
    }

    public function verifyCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'code' => ['required', 'digits:6'],
        ]);

        $payload = $this->passwordResetOtpService->verifyCode(
            $validated['email'],
            $validated['code'],
        );

        return response()->json($payload);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'reset_token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $this->passwordResetOtpService->resetPassword(
            $validated['email'],
            $validated['reset_token'],
            $validated['password'],
        );

        return response()->json([
            'message' => 'Mot de passe reinitialise avec succes.',
        ]);
    }
}
