<?php

namespace App\Modules\Permissions\Policies;

use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Policies\GroupPolicy;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;

class BasePolicy
{
    public function __construct(private readonly GroupPolicy $groupPolicy)
    {
    }

    public function authorize(Request $request): void
    {
        $user = $request->user();
        $companyId = (int) $request->attributes->get('company_id');

        if (!$user instanceof User || $companyId <= 0 || !$this->groupPolicy->authorize($user)) {
            throw new AuthorizationException('Forbidden');
        }

        $belongsToCompany = UserCompanyAccess::where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->exists();

        if (!$belongsToCompany) {
            throw new AuthorizationException('Forbidden');
        }
    }
}
