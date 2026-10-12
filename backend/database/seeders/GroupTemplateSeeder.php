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
                'name' => 'Financeiro',
                'slug' => 'financeiro',
                'description' => 'Gestão financeira completa com leitura comercial.',
                'permissions' => function (): array {
                    return array_merge(
                        $this->fullAccess(['bank-accounts', 'bank-accounts.cadastro', 'chart-accounts', 'chart-accounts.cadastro', 'payables', 'payables.cadastro', 'payables.conciliacao']),
                        $this->viewOnly(['contracts', 'contracts.cadastro', 'contracts.servicos', 'contracts.aditivos', 'clients', 'clients.cadastro', 'clients.contatos', 'clients.enderecos'])
                    );
                },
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
                $permissions = $this->fullAccess(
                    Module::query()
                        ->where('is_active', true)
                        ->where('is_permissionable', true)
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

    private function viewOnly(array $slugs): array
    {
        $result = [];
        foreach ($slugs as $slug) {
            $result[$slug] = [
                'can_view' => true,
                'can_create' => false,
                'can_update' => false,
                'can_delete' => false,
            ];
        }

        return $result;
    }
}
