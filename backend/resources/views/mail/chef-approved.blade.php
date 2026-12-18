<x-mail::message>
<span class="status-pill status-pill-success">Application approved</span>

# Welcome to BeChef, {{ $name }}!

Great news: our team reviewed your chef application and **approved it**. Your chef account is ready.

**What you can do now**

- Create your first course and add lessons
- Share recipes with your students
- Publish when you are ready and start teaching

<x-mail::button :url="$url" color="primary">
Open my chef dashboard
</x-mail::button>

If the button does not work, copy this link into your browser:<br>
<span style="word-break: break-all;">{{ $url }}</span>

We are excited to have you on the team.

Warm regards,<br>
The BeChef Team
</x-mail::message>
