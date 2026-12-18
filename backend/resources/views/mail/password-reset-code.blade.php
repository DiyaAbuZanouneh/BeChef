<x-mail::message>
<span class="status-pill status-pill-neutral">Password reset</span>

# Hello {{ $name }},

Use this code to reset your BeChef password. It is valid for {{ $minutes }} minutes.

<x-mail::panel>
<p style="margin: 0; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 10px; color: #c2410c;">{{ $code }}</p>
</x-mail::panel>

Enter it on the reset page together with your new password. Never share this code with anyone. The BeChef team will never ask for it.

If you did not ask to reset your password, you can ignore this email. Your password will not change.

Warm regards,<br>
The BeChef Team
</x-mail::message>
