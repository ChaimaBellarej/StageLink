<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'affinda' => [
        'api_key' => env('AFFINDA_API_KEY'),
        'base_url' => env('AFFINDA_BASE_URL', 'https://api.affinda.com'),
        'workspace' => env('AFFINDA_WORKSPACE'),
        'collection' => env('AFFINDA_COLLECTION'),
        'document_type' => env('AFFINDA_DOCUMENT_TYPE'),
        'language' => env('AFFINDA_LANGUAGE', 'fr'),
        'region_bias_country' => env('AFFINDA_REGION_BIAS_COUNTRY'),
        'cache_ttl_minutes' => (int) env('AFFINDA_CACHE_TTL_MINUTES', 360),
        'use_v3_documents' => env('AFFINDA_USE_V3_DOCUMENTS', false),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    'facebook' => [
        'client_id' => env('FACEBOOK_CLIENT_ID'),
        'client_secret' => env('FACEBOOK_CLIENT_SECRET'),
        'redirect' => env('FACEBOOK_REDIRECT_URI'),
    ],

    'apple' => [
        'client_id' => env('APPLE_CLIENT_ID'),
        'client_secret' => env('APPLE_CLIENT_SECRET'),
        'redirect' => env('APPLE_REDIRECT_URI'),
    ],

    'brevo' => [
        'api_key' => env('BREVO_API_KEY', env('app.brevo.api-key')),
        'base_url' => env('BREVO_BASE_URL', env('app.brevo.base-url', 'https://api.brevo.com/v3')),
        'sender_email' => env('BREVO_SENDER_EMAIL', env('app.brevo.sender-email')),
        'sender_name' => env('BREVO_SENDER_NAME', env('app.brevo.sender-name', env('APP_NAME', 'StageLink'))),
    ],

];
