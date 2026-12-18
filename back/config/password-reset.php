<?php

return [
    'otp_expires_minutes' => max((int) env('PASSWORD_RESET_OTP_EXPIRES_MINUTES', 15), 5),
    'reset_token_expires_minutes' => max((int) env('PASSWORD_RESET_RESET_TOKEN_EXPIRES_MINUTES', 15), 5),
    'resend_cooldown_seconds' => max((int) env('PASSWORD_RESET_OTP_RESEND_COOLDOWN_SECONDS', 60), 0),
    'max_verify_attempts' => max((int) env('PASSWORD_RESET_OTP_MAX_VERIFY_ATTEMPTS', 5), 1),
];
