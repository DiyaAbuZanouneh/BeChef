<?php

namespace App\Http\Resources;

use App\Services\FileUploader;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * PATTERN FOR ALL RESOURCES
 * - List only the fields the client may see (never password, never quiz answers).
 * - Turn stored file paths into URLs (<field>_url).
 * - Include relations with whenLoaded() / counts with whenCounted(), so the controller decides
 *   what is loaded:  UserResource::collection(User::with('chefProfile')->paginate())
 * - Return one with  new UserResource($user)  and many with  UserResource::collection($users).
 *
 * @mixin \App\Models\User
 */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'avatar' => $this->avatar,
            'avatar_url' => FileUploader::url($this->avatar),
            'created_at' => $this->created_at,
        ];
    }
}
