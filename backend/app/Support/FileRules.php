<?php

namespace App\Support;

/**
 * Shared upload validation rules, so every endpoint accepts the same files.
 *
 *   'image'       => ['nullable', ...FileRules::image()],
 *   'certificate' => ['required', ...FileRules::certificate()],
 */
class FileRules
{
    public const IMAGE_MAX_KB = 2048;       // 2 MB
    public const CERTIFICATE_MAX_KB = 5120; // 5 MB

    /** Avatars, course images, recipe images, badge icons: jpg, png, webp, max 2 MB. */
    public static function image(): array
    {
        return ['file', 'mimes:jpg,jpeg,png,webp', 'max:'.self::IMAGE_MAX_KB];
    }

    /** Chef certificate: pdf, jpg, png, max 5 MB. */
    public static function certificate(): array
    {
        return ['file', 'mimes:pdf,jpg,jpeg,png', 'max:'.self::CERTIFICATE_MAX_KB];
    }

    /** Food analysis photo: jpg, png, webp, max 5 MB (not stored, only sent to the AI). */
    public static function foodPhoto(): array
    {
        return ['file', 'mimes:jpg,jpeg,png,webp', 'max:'.self::CERTIFICATE_MAX_KB];
    }
}
