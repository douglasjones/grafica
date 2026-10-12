<?php

namespace App\Modules\Permissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Policies\BasePolicy;
use App\Modules\Permissions\Requests\GroupRequest;
use App\Modules\Permissions\Requests\SaveGroupPermissionsRequest;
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
            'data' => $this->permissionService->listGroups((int) $request->attributes->get('company_id')),
        ]);
    }

    public function store(GroupRequest $request): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $validated = $request->validated();

        return response()->json([
            'data' => $this->permissionService->createGroup(
                (int) $request->attributes->get('company_id'),
                $validated,
                $request->user()?->id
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
                $request->user()?->id
            ),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->basePolicy->authorize($request);
        $this->permissionService->deleteGroup((int) $request->attributes->get('company_id'), $id);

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
                $request->user()?->id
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
                $request->user()?->id
            ),
        ], 201);
    }
}
