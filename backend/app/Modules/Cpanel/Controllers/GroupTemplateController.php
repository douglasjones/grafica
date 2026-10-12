<?php

namespace App\Modules\Cpanel\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Cpanel\Requests\GroupTemplateRequest;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\GroupTemplatePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class GroupTemplateController extends Controller
{
    public function __construct(
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(): JsonResponse
    {
        $templates = GroupTemplate::query()
            ->withCount('groups')
            ->withCount('permissions')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $templates->map(fn (GroupTemplate $template) => [
                ...$template->toArray(),
                'linked_groups_count' => (int) ($template->groups_count ?? 0),
                'can_delete' => ((int) ($template->groups_count ?? 0)) === 0,
            ])->values(),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $template = GroupTemplate::query()->findOrFail($id);

        return response()->json([
            'data' => [
                ...$template->toArray(),
                'permissions' => GroupTemplatePermission::query()
                    ->where('group_template_id', $template->id)
                    ->with('module')
                    ->orderBy('module_id')
                    ->get(),
                'modules' => $this->permissionService->permissionMatrixModules()
                    ->map(fn ($module) => [
                        'id' => $module->id,
                        'name' => $module->name,
                        'slug' => $module->slug,
                        'parent_id' => $module->parent_id,
                        'level' => $module->level,
                        'is_permissionable' => $module->is_permissionable,
                        'permissions' => [
                            'can_view' => false,
                            'can_create' => false,
                            'can_update' => false,
                            'can_delete' => false,
                        ],
                        'is_overridden' => false,
                    ])
                    ->values(),
            ],
        ]);
    }

    public function modules(): JsonResponse
    {
        return response()->json([
            'data' => $this->permissionService->permissionMatrixModules()
                ->map(fn ($module) => [
                    'id' => $module->id,
                    'name' => $module->name,
                    'slug' => $module->slug,
                    'parent_id' => $module->parent_id,
                    'level' => $module->level,
                    'is_permissionable' => $module->is_permissionable,
                    'permissions' => [
                        'can_view' => false,
                        'can_create' => false,
                        'can_update' => false,
                        'can_delete' => false,
                    ],
                    'is_overridden' => false,
                ])
                ->values(),
        ]);
    }

    public function store(GroupTemplateRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $template = DB::transaction(function () use ($validated) {
            $template = GroupTemplate::query()->create([
                'name' => $validated['name'],
                'slug' => $validated['slug'],
                'description' => $validated['description'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $this->syncPermissions($template->id, $validated['permissions'] ?? []);

            return $template;
        });

        return response()->json([
            'data' => $template->fresh(),
        ], 201);
    }

    public function update(GroupTemplateRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $template = GroupTemplate::query()->findOrFail($id);

        DB::transaction(function () use ($template, $validated) {
            $template->fill([
                'name' => $validated['name'],
                'slug' => $validated['slug'],
                'description' => $validated['description'] ?? null,
                'is_active' => $validated['is_active'] ?? $template->is_active,
            ])->save();

            $this->syncPermissions($template->id, $validated['permissions'] ?? []);
        });

        return response()->json([
            'data' => $template->fresh(),
        ]);
    }

    public function duplicate(int $id): JsonResponse
    {
        $template = GroupTemplate::query()
            ->with('permissions')
            ->findOrFail($id);

        $copy = DB::transaction(function () use ($template) {
            $baseSlug = $template->slug . '-copy';
            $slug = $baseSlug;
            $suffix = 2;

            while (GroupTemplate::query()->where('slug', $slug)->exists()) {
                $slug = $baseSlug . '-' . $suffix;
                $suffix++;
            }

            $copy = GroupTemplate::query()->create([
                'name' => $template->name . ' (Cópia)',
                'slug' => $slug,
                'description' => $template->description,
                'is_active' => $template->is_active,
            ]);

            foreach ($template->permissions as $permission) {
                GroupTemplatePermission::query()->create([
                    'group_template_id' => $copy->id,
                    'module_id' => $permission->module_id,
                    'can_view' => $permission->can_view,
                    'can_create' => $permission->can_create,
                    'can_update' => $permission->can_update,
                    'can_delete' => $permission->can_delete,
                ]);
            }

            return $copy;
        });

        return response()->json([
            'data' => $copy,
        ], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $template = GroupTemplate::query()
            ->withCount('groups')
            ->findOrFail($id);

        if ((int) ($template->groups_count ?? 0) > 0) {
            return response()->json([
                'message' => 'Não é permitido excluir perfil-modelo que já foi utilizado em perfis de empresas.',
            ], 422);
        }

        DB::transaction(function () use ($template) {
            GroupTemplatePermission::query()
                ->where('group_template_id', $template->id)
                ->delete();

            $template->delete();
        });

        return response()->json([
            'message' => 'Perfil-modelo excluído com sucesso.',
        ]);
    }

    private function syncPermissions(int $templateId, array $permissions): void
    {
        $moduleIds = [];

        foreach ($permissions as $permission) {
            $module = isset($permission['module_id'])
                ? Module::query()->findOrFail($permission['module_id'])
                : Module::query()->where('slug', $permission['slug'] ?? '')->firstOrFail();

            $moduleIds[] = (int) $module->id;
            $normalized = $this->normalizeFlags($permission);

            GroupTemplatePermission::query()->updateOrCreate(
                [
                    'group_template_id' => $templateId,
                    'module_id' => $module->id,
                ],
                $normalized
            );
        }

        GroupTemplatePermission::query()
            ->where('group_template_id', $templateId)
            ->when($moduleIds !== [], fn ($query) => $query->whereNotIn('module_id', $moduleIds))
            ->when($moduleIds === [], fn ($query) => $query)
            ->delete();
    }

    private function normalizeFlags(array $permission): array
    {
        $canView = (bool) ($permission['can_view'] ?? false);
        $canCreate = (bool) ($permission['can_create'] ?? false);
        $canUpdate = (bool) ($permission['can_update'] ?? false);
        $canDelete = (bool) ($permission['can_delete'] ?? false);

        if ($canCreate || $canUpdate || $canDelete) {
            $canView = true;
        }

        if (!$canView) {
            $canCreate = false;
            $canUpdate = false;
            $canDelete = false;
        }

        return [
            'can_view' => $canView,
            'can_create' => $canCreate,
            'can_update' => $canUpdate,
            'can_delete' => $canDelete,
        ];
    }
}
