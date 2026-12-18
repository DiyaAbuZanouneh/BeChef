<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreContactMessageRequest;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\NewContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Notification;

class ContactMessageController extends Controller
{
    public function store(StoreContactMessageRequest $request): JsonResponse
    {
        $message = ContactMessage::create($request->validated());

        Notification::send(
            User::where('role', 'admin')->get(),
            new NewContactMessage($message->name, $message->subject)
        );

        return response()->json(['message' => 'Your message has been sent.'], 201);
    }
}
