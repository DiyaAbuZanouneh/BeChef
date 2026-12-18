<x-mail::message>
<span class="status-pill status-pill-neutral">Application update</span>

# Hello {{ $name }},

Thank you for your interest in teaching on BeChef. After reviewing your application, we are not able to approve it this time.

<x-mail::panel>
**Reason from our team**<br>
{{ $reason }}
</x-mail::panel>

This is not the end of the road. You can update your details and apply again from your student account whenever you are ready.

<x-mail::button :url="$url" color="primary">
Go to my account
</x-mail::button>

If you have questions, just reply to this email or reach us through the contact page.

Warm regards,<br>
The BeChef Team
</x-mail::message>
