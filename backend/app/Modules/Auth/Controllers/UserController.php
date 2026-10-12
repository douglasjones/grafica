<?php

namespace App\Modules\Auth\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Auth\Requests\StoreUserRequest;
use App\Modules\Auth\Requests\UpdateUserRequest;
use App\Modules\Permissions\Models\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        $groupNames = Group::query()
            ->where('company_id', $companyId)
            ->pluck('name', 'id');

        $users = User::query()
            ->where('company_id', $companyId)
            ->orderBy('id')
            ->get()
            ->map(function (User $user) use ($groupNames) {
                return [
                    'id' => (int) $user->id,
                    'name' => (string) $user->name,
                    'email' => (string) $user->email,
                    'cellphone' => $user->celular ? (string) $user->celular : null,
                    'role' => (string) $user->role,
                    'status' => (string) $user->status,
                    'group_id' => $user->group_id ? (int) $user->group_id : null,
                    'group_name' => $user->group_id ? $groupNames->get($user->group_id) : null,
                ];
            })
            ->values();

        return response()->json([
            'data' => $users,
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $this->findCompanyUser((int) $request->attributes->get('company_id'), $id);

        return response()->json([
            'data' => $this->mapUserResponse($user),
        ]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $validated = $request->validated();

        $group = Group::query()->findOrFail((int) $validated['group_id']);
        $role = (string) ($validated['role'] ?? $this->inferRoleFromGroup($group));
        $temporaryPassword = blank($validated['password'] ?? null)
            ? Str::password(12, true, true, true, false)
            : null;
        $resolvedPassword = $temporaryPassword ?? (string) $validated['password'];

        $user = User::create([
            'company_id' => $companyId,
            'group_id' => (int) $validated['group_id'],
            'name' => $validated['name'],
            'email' => $validated['email'],
            'celular' => $validated['cellphone'] ?? null,
            'password' => Hash::make($resolvedPassword),
            'role' => $role,
            'status' => $validated['status'] ?? 'active',
            'must_change_password' => $temporaryPassword !== null,
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $companyId,
            'role' => $role,
            'is_active' => true,
            'is_default' => true,
        ]);

        return response()->json([
            'data' => [
                'id' => (int) $user->id,
                'name' => (string) $user->name,
                'email' => (string) $user->email,
                'role' => (string) $user->role,
                'group_id' => (int) $user->group_id,
                'group_name' => (string) $group->name,
                'temporary_credentials' => $temporaryPassword ? [
                    'email' => (string) $user->email,
                    'password' => $temporaryPassword,
                ] : null,
            ],
        ], 201);
    }

    public function update(UpdateUserRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $validated = $request->validated();
        $user = $this->findCompanyUser($companyId, $id);
        $group = Group::query()->findOrFail((int) $validated['group_id']);
        $role = (string) ($validated['role'] ?? $this->inferRoleFromGroup($group));

        $payload = [
            'group_id' => (int) $validated['group_id'],
            'name' => $validated['name'],
            'email' => $validated['email'],
            'celular' => $validated['cellphone'] ?? null,
            'role' => $role,
            'status' => $validated['status'] ?? 'active',
        ];

        if (filled($validated['password'] ?? null)) {
            $payload['password'] = Hash::make((string) $validated['password']);
        }

        $user->forceFill($payload)->save();

        UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->update([
                'role' => $role,
                'updated_at' => now(),
            ]);

        return response()->json([
            'data' => $this->mapUserResponse($user->fresh()),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $user = $this->findCompanyUser($companyId, $id);

        UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->delete();

        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'message' => 'Usuário removido com sucesso.',
        ]);
    }

    public function resetPassword(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $user = $this->findCompanyUser($companyId, $id);
        $temporaryPassword = Str::password(12, true, true, true, false);

        $user->forceFill([
            'password' => Hash::make($temporaryPassword),
            'must_change_password' => true,
        ])->save();

        $user->tokens()->delete();

        return response()->json([
            'data' => [
                ...$this->mapUserResponse($user->fresh()),
                'temporary_credentials' => [
                    'email' => (string) $user->email,
                    'password' => $temporaryPassword,
                ],
            ],
        ]);
    }

    private function findCompanyUser(int $companyId, int $userId): User
    {
        return User::query()
            ->where('company_id', $companyId)
            ->findOrFail($userId);
    }

    private function mapUserResponse(User $user): array
    {
        $groupName = $user->group_id
            ? Group::query()->where('company_id', $user->company_id)->where('id', $user->group_id)->value('name')
            : null;

        return [
            'id' => (int) $user->id,
            'name' => (string) $user->name,
            'email' => (string) $user->email,
            'cellphone' => $user->celular ? (string) $user->celular : null,
            'role' => (string) $user->role,
            'status' => (string) $user->status,
            'group_id' => $user->group_id ? (int) $user->group_id : null,
            'group_name' => $groupName ? (string) $groupName : null,
        ];
    }

    private function inferRoleFromGroup(Group $group): string
    {
        return match (mb_strtolower($group->name)) {
            'superadmin' => 'superadmin',
            'admin' => 'admin',
            default => 'user',
        };
    }
}
