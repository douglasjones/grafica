<?php

namespace Database\Seeders;

use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\GroupTemplatePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;

class GroupTemplateSeeder extends Seeder
{
    public function run(): void
    {
        $templates = [
            [
                'name' => 'Admin',
                'slug' => 'admin',
                'description' => 'Acesso administrativo completo para a empresa.',
                'permissions' => 'all',
            ],
            [
                'name' => 'Colaborador',
                'slug' => 'colaborador',
                'description' => 'Perfil base sem acesso administrativo.',
                'permissions' => [],
            ],
        ];

        foreach ($templates as $templateData) {
            $template = GroupTemplate::query()->updateOrCreate(
                ['slug' => $templateData['slug']],
                [
                    'name' => $templateData['name'],
                    'description' => $templateData['description'],
                    'is_active' => true,
                ]
            );

            GroupTemplatePermission::query()->where('group_template_id', $template->id)->delete();

            $permissions = $templateData['permissions'];
            if ($permissions === 'all') {
                // O Cpainel é exclusivo do papel superadmin: nunca é concedido por
                // template de perfil de empresa.
                $permissions = $this->fullAccess(
                    Module::query()
                        ->where('is_active', true)
                        ->where('is_permissionable', true)
                        ->whereNotIn('slug', CoreProvisionSeeder::CPANEL_SLUGS)
                        ->pluck('slug')
                        ->all()
                );
            } elseif (is_callable($permissions)) {
                $permissions = $permissions();
            }

            foreach ($permissions as $slug => $flags) {
                $moduleId = Module::query()->where('slug', $slug)->value('id');
                if (!$moduleId) {
                    continue;
                }

                GroupTemplatePermission::query()->updateOrCreate(
                    [
                        'group_template_id' => $template->id,
                        'module_id' => $moduleId,
                    ],
                    $flags
                );
            }
        }
    }

    private function fullAccess(array $slugs): array
    {
        $result = [];
        foreach ($slugs as $slug) {
            $result[$slug] = [
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
            ];
        }

        return $result;
    }
}
