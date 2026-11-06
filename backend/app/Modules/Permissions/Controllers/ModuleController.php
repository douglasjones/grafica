<?php

namespace App\Modules\Permissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Policies\BasePolicy;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\Permissions\Support\PermissionMatrixModulePresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ModuleController extends Controller
{
    public function __construct(
        private readonly PermissionService $permissionService,
        private readonly BasePolicy $basePolicy
    ) {
    }

    /**
     * Catálogo aplicável à empresa, **no formato da matriz de permissões**
     * (GRAF-COM-B1-F3-SC-R15-FIX01).
     *
     * O filtro continua sendo o mesmo: módulos ativos de nível ≤ 3, recortados
     * pelo entitlement da empresa (`permissionMatrixModules($companyId, true)`),
     * exatamente como em `GET /groups/{id}/permissions`. O que muda é só o
     * formato: cada item carrega `permissions` (com os quatro flags em `false`,
     * porque o catálogo não tem concessão) e `is_overridden: false`. Sem isso a
     * tela de criação de Perfis não consegue inicializar a matriz e o `POST
     * /groups` perde silenciosamente todos os módulos que o usuário não tocou.
     *
     * A projeção é a mesma dos Perfis-modelo do Cpanel
     * (`PermissionMatrixModulePresenter`), para não haver dois formatos do mesmo
     * catálogo.
     */
    public function index(Request $request): JsonResponse
    {
        $this->basePolicy->authorize($request);

        return response()->json([
            'data' => PermissionMatrixModulePresenter::collection(
                $this->permissionService->permissionMatrixModules(
                    (int) $request->attributes->get('company_id'),
                    true
                )
            ),
        ]);
    }
}
