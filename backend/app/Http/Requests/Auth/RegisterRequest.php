<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // Basic account information
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'string', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],

            // User role
            // Admin accounts come from the seeder only
            'role' => ['required', Rule::in(['student', 'chef'])],

            // Chef application information
            'specialty' => [
                'required_if:role,chef',
                'nullable',
                'string',
                'max:150',
            ],

            'bio' => [
                'nullable',
                'string',
                'max:2000',
            ],

            'certificate' => [
                'required_if:role,chef',
                'nullable',
                'file',
                'mimes:pdf,jpg,jpeg,png',
                'max:5120',
            ],
        ];
    }
}
