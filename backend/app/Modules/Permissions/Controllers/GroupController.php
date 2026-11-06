<?php

namespace App\Modules\Permissions\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureModulePermission;
use App\Modules\Permissions\Policies\BasePolicy;
use App\Modules\Permissions\Requests\GroupRequest;
use App\Modules\Permissions\Requests\SaveGroupPermissionsRequest;
use App\Modules\Permissions\Requests\SaveGroupProfileRequest;
use App\Modules\Permissions\Requests\StoreGroupRequest;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GroupController extends Controller
{
    public function __construct(
        private readonly PermissionService $permissionService,
        private readonly BasePolicy $basePolicy
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $this->basePolicy->authorize($request);

        return response()->json([
            'data' => $this->permissionService->listGroups(
                (int) $request->attributes->get('company_id'),
                // R13 B2: a tela de Perfis pede `?include_inactive=1` para que um
                // perfil desativado apareça na lista e possa ser aberto/reativado.
                $request->boolean('include_inactive')
            ),
        ]);
    }

    /**
     * Criação de perfil (R13 B1).
     *
     * O payload antigo (só metadados) continua válido: sem `permissions`, nada
     * muda. Com `permissions`, perfil e matriz são gravados na mesma transação.
     *
     * A escrita da matriz continua exigindo `users.perfis,update` (a mesma
     * permissão do contrato dedicado) — o novo contrato não amplia privilégio.
     */
    public function store(StoreGroupRequest $request, EnsureModulePermission $modulePermission): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $validated = $request->validated();

        $permissions = isset($validated['permissions']) ? (array) $validated['permissions'] : null;
        unset($validated['permissions']);

        if ($permissions !== null && !$modulePermission->allows($request, 'users.perfis', 'update')) {
            return response()->json([
                'message' => 'Você não possui permissão para acessar esta funcionalidade.',
            ], 403);
        }

        return response()->json([
            'data' => $this->permissionService->createGroup(
                (int) $request->attributes->get('company_id'),
                $validated,
                $request->user()?->id,
                $permissions,
                $request
            ),
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);

        return response()->json([
            'data' => $this->permissionService->getGroup((int) $request->attributes->get('company_id'), $id),
        ]);
    }

    public function update(GroupRequest $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $validated = $request->validated();

        return response()->json([
            'data' => $this->permissionService->updateGroup(
                (int) $request->attributes->get('company_id'),
                $id,
                $validated,
                $request->user()?->id,
                $request
            ),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $this->permissionService->deleteGroup(
            (int) $request->attributes->get('company_id'),
            $id,
            $request->user()?->id,
            $request
        );

        return response()->json(['message' => 'Deleted']);
    }

    public function permissions(Request $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);

        return response()->json([
            'data' => $this->permissionService->permissionMatrixForGroup(
                (int) $request->attributes->get('company_id'),
                $id,
                true
            ),
        ]);
    }

    public function savePermissions(SaveGroupPermissionsRequest $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $validated = $request->validated();

        return response()->json([
            'data' => $this->permissionService->saveGroupPermissions(
                (int) $request->attributes->get('company_id'),
                $id,
                $validated['permissions'],
                $request->user()?->id,
                $request
            ),
        ]);
    }

    /**
     * Contrato composto de Perfis (R13 B1): metadados + matriz em um único PUT.
     *
     * Devolve o mesmo envelope de `GET /groups/{id}/permissions` (`group` +
     * `modules`) lido **depois** do commit, para a tela reconciliar o estado
     * canônico sem segunda chamada.
     */
    public function saveProfile(SaveGroupProfileRequest $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $validated = $request->validated();

        $permissions = (array) $validated['permissions'];
        unset($validated['permissions']);

        return response()->json([
            'data' => $this->permissionService->saveGroupProfile(
                (int) $request->attributes->get('company_id'),
                $id,
                $validated,
                $permissions,
                $request->user()?->id,
                $request
            ),
        ]);
    }

    public function duplicate(Request $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);

        return response()->json([
            'data' => $this->permissionService->duplicateGroup(
                (int) $request->attributes->get('company_id'),
                $id,
                $request->user()?->id,
                $request
            ),
        ], 201);
    }
}
