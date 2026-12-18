<?php

namespace App\Support;

class PublicMedia
{
    public static function url(?string $path): ?string
    {
        if (! is_string($path) || trim($path) === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $path) === 1) {
            return $path;
        }

        $normalizedPath = ltrim(str_replace('\\', '/', trim($path)), '/');
        $encodedPath = implode('/', array_map('rawurlencode', array_filter(explode('/', $normalizedPath))));

        return url('/api/media/'.$encodedPath);
    }
}
