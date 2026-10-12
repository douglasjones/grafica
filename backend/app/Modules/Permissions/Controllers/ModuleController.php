<?php

namespace App\Modules\Permissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Policies\BasePolicy;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ModuleController extends Controller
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
            'data' => $this->permissionService->permissionMatrixModules(
                (int) $request->attributes->get('company_id'),
                true
            ),
        ]);
    }
}
