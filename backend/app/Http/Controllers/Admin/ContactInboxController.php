<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ContactMessageResource;
use App\Models\ContactMessage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ContactInboxController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'unread' => ['sometimes', 'boolean'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);

        $messages = ContactMessage::query()
            ->when($filters['unread'] ?? false, fn ($query) => $query->where('is_read', false))
            ->latest()
            ->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 15))
            ->appends($request->only('unread', 'per_page'));

        return ContactMessageResource::collection($messages);
    }

    public function markAsRead(ContactMessage $contactMessage): ContactMessageResource
    {
        $contactMessage->update(['is_read' => true]);

        return new ContactMessageResource($contactMessage);
    }

    public function destroy(ContactMessage $contactMessage): Response
    {
        $contactMessage->delete();

        return response()->noContent();
    }
}
