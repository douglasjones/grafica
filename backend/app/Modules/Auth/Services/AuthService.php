<?php

namespace App\Modules\Auth\Services;

use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Auth\Models\Company;
use App\Services\Audit\AuditLogService;
use App\Services\Auth\LoginAttemptService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\NewAccessToken;

class AuthService
{
    public function __construct(
        private readonly LoginAttemptService $loginAttemptService,
        private readonly AuditLogService $auditLogService
    ) {
    }

    public function login(Request $request, array $credentials): array
    {
        $email = (string) $credentials['email'];
        $user = User::where('email', $credentials['email'])->first();
        $auditContext = $this->auditContext($user);

        try {
            $this->loginAttemptService->ensureNotBlocked($email);
        } catch (AuthorizationException $exception) {
            $this->auditLogService->log(
                $auditContext['user_id'],
                $auditContext['company_id'],
                'login_blocked',
                $request
            );

            throw $exception;
        }

        if (!$user || !Hash::check($credentials['password'], $user->password)) {
            $this->loginAttemptService->recordFailedAttempt($email);
            $this->auditLogService->log(
                $auditContext['user_id'],
                $auditContext['company_id'],
                'login_failed',
                $request
            );
            throw ValidationException::withMessages([
                'email' => ['Credenciais inválidas.'],
            ]);
        }

        $access = $this->defaultAccess($user);
        $token = $this->createToken($user, $access);
        $this->loginAttemptService->clear($email);

        return [
            'token' => $token,
            'user' => $this->userPayload($user, (int) $access->company_id, (string) $access->role),
            'company' => $this->companyPayload($access),
            'needsPasswordChange' => (bool) $user->must_change_password,
        ];
    }

    public function logout(Request $request): void
    {
        $request->user()?->currentAccessToken()?->delete();
    }

    public function switchCompany(Request $request, int $companyId): array
    {
        $user = $request->user();
        $access = $this->resolveAccess($user, $companyId);
        $request->user()?->currentAccessToken()?->delete();
        $token = $this->createToken($user, $access);
        $this->auditLogService->log(
            $user?->id,
            (int) $access->company_id,
            'switch_company',
            $request,
            entity: 'auth',
            after: ['company_id' => (int) $access->company_id]
        );

        return [
            'token' => $token,
            'user' => $this->userPayload($user, (int) $access->company_id, (string) $access->role),
            'company' => $this->companyPayload($access),
            'companies' => $this->companiesCollection($user)->all(),
        ];
    }

    public function authenticatedUser(Request $request): array
    {
        $user = $request->user();
        $access = $this->currentAccess($request, $user);
        $companies = $this->companiesCollection($user);

        return [
            'user' => $this->userPayload($user, (int) $access->company_id, (string) $access->role),
            'company' => $this->companyPayload($access),
            'companies' => $companies->all(),
            'needsPasswordChange' => (bool) $user->must_change_password,
        ];
    }

    public function changePassword(Request $request, array $data): void
    {
        $user = $request->user();

        if (!Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Senha atual inválida.'],
            ]);
        }

        $user->forceFill([
            'password' => Hash::make($data['password']),
            'must_change_password' => false,
        ])->save();
    }

    public function tokenData(Request $request): array
    {
        $accessToken = $request->user()?->currentAccessToken();
        $abilities = $accessToken?->abilities ?? [];

        return [
            'user_id' => $abilities['user_id'] ?? null,
            'company_id' => $accessToken?->company_id,
            'role' => $abilities['role'] ?? null,
            'name' => $abilities['name'] ?? null,
            'email' => $abilities['email'] ?? null,
        ];
    }

    private function resolveAccess(User $user, ?int $companyId): UserCompanyAccess
    {
        $query = UserCompanyAccess::with('company')
            ->where('user_id', $user->id)
            ->where('is_active', true);

        if ($companyId !== null) {
            $query->where('company_id', $companyId);
        }

        $access = $query->orderBy('id')->first();

        if (!$access) {
            throw new AuthorizationException('Forbidden');
        }

        $this->ensureCompanyIsAccessible($access);

        return $access;
    }

    private function defaultAccess(User $user): UserCompanyAccess
    {
        $defaultAccess = UserCompanyAccess::with('company')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->whereHas('company', fn ($query) => $query->where('status', 'active')->whereNull('deleted_at'))
            ->where('is_default', true)
            ->orderBy('id')
            ->first();

        if ($defaultAccess) {
            return $defaultAccess;
        }

        $fallbackAccess = UserCompanyAccess::with('company')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->whereHas('company', fn ($query) => $query->where('status', 'active')->whereNull('deleted_at'))
            ->orderBy('id')
            ->first();

        if (!$fallbackAccess) {
            $hasAnyAccess = UserCompanyAccess::where('user_id', $user->id)
                ->where('is_active', true)
                ->exists();

            if ($hasAnyAccess) {
                throw new AuthorizationException('Empresa suspensa ou cancelada.');
            }

            throw ValidationException::withMessages([
                'email' => ['Usuário sem empresa vinculada.'],
            ]);
        }

        return $fallbackAccess;
    }

    private function currentAccess(Request $request, User $user): UserCompanyAccess
    {
        $companyId = (int) ($request->user()?->currentAccessToken()?->company_id ?? 0);

        return $this->resolveAccess($user, $companyId);
    }

    private function createToken(User $user, UserCompanyAccess $access): string
    {
        $user->tokens()->delete();

        $token = $user->createToken('auth-token');
        $this->persistTokenCompanyContext($token, $user, $access);

        return $token->plainTextToken;
    }

    private function persistTokenCompanyContext(NewAccessToken $token, User $user, UserCompanyAccess $access): void
    {
        $token->accessToken->forceFill([
            'company_id' => (int) $access->company_id,
            'abilities' => [
                'user_id' => (int) $user->id,
                'role' => (string) $access->role,
                'name' => (string) $user->name,
                'email' => (string) $user->email,
            ],
        ])->save();
    }

    private function userPayload(User $user, int $companyId, string $role): array
    {
        return [
            'id' => (int) $user->id,
            'pk' => (int) $user->id,
            'company_id' => $companyId,
            'group_id' => $user->group_id ? (int) $user->group_id : null,
            'name' => (string) $user->name,
            'ds_usuario' => (string) $user->name,
            'email' => (string) $user->email,
            'role' => $role,
        ];
    }

    private function companyPayload(UserCompanyAccess $access): ?array
    {
        $company = $access->company;

        if (!$company) {
            return null;
        }

        return [
            'id' => (int) $company->id,
            'company_id' => (int) $company->id,
            'name' => (string) $company->name,
            'cnpj' => $company->cnpj,
            'plan' => $company->plan?->name,
            'status' => $company->status,
            'is_default' => (bool) $access->is_default,
        ];
    }

    private function companiesCollection(User $user): Collection
    {
        return UserCompanyAccess::with('company')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->get()
            ->map(fn (UserCompanyAccess $access) => $this->companyPayload($access))
            ->filter()
            ->values()
            ;
    }

    private function auditContext(?User $user): array
    {
        if (!$user) {
            return [
                'user_id' => null,
                'company_id' => null,
            ];
        }

        $access = UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->first();

        return [
            'user_id' => (int) $user->id,
            'company_id' => $access ? (int) $access->company_id : null,
        ];
    }

    private function ensureCompanyIsAccessible(UserCompanyAccess $access): void
    {
        $company = $access->company;

        if (!$company instanceof Company || $company->deleted_at !== null) {
            throw new AuthorizationException('Forbidden');
        }

        if ($company->status !== 'active') {
            throw new AuthorizationException('Empresa suspensa ou cancelada.');
        }
    }
}
