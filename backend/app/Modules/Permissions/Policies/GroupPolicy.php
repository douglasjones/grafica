<?php

namespace App\Modules\Permissions\Policies;

use App\Modules\Auth\Models\User;

class GroupPolicy
{
    public function authorize(User $user): bool
    {
        return in_array($user->role, ['admin', 'superadmin'], true);
    }
}
