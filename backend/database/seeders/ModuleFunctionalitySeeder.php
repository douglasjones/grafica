<?php

namespace Database\Seeders;

use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;

class ModuleFunctionalitySeeder extends Seeder
{
    public function run(): void
    {
        $this->updateBaseModuleLevels();

        $functionalities = [
            'clients' => [
                ['name' => 'Cadastro de clientes', 'slug' => 'clients.cadastro', 'order' => 1],
                ['name' => 'Contatos do cliente', 'slug' => 'clients.contatos', 'order' => 2],
                ['name' => 'Endereços do cliente', 'slug' => 'clients.enderecos', 'order' => 3],
            ],
            'contracts' => [
                ['name' => 'Cadastro de contratos', 'slug' => 'contracts.cadastro', 'order' => 1],
                ['name' => 'Serviços do contrato', 'slug' => 'contracts.servicos', 'order' => 2],
                ['name' => 'Aditivos', 'slug' => 'contracts.aditivos', 'order' => 3],
            ],
            'bank-accounts' => [
                ['name' => 'Cadastro de contas', 'slug' => 'bank-accounts.cadastro', 'order' => 1],
            ],
            'chart-accounts' => [
                ['name' => 'Cadastro de plano de contas', 'slug' => 'chart-accounts.cadastro', 'order' => 1],
            ],
            'payables' => [
                ['name' => 'Cadastro de lançamentos', 'slug' => 'payables.cadastro', 'order' => 1],
                ['name' => 'Conciliação bancária', 'slug' => 'payables.conciliacao', 'order' => 2],
            ],
            'users' => [
                ['name' => 'Cadastro de usuários', 'slug' => 'users.cadastro', 'order' => 1],
                ['name' => 'Gestão de perfis/grupos', 'slug' => 'users.perfis', 'order' => 2],
            ],
            'settings' => [
                ['name' => 'Dados da empresa', 'slug' => 'settings.empresa', 'order' => 1],
                ['name' => 'CNPJs vinculados', 'slug' => 'settings.cnpjs', 'order' => 2],
                ['name' => 'Parâmetros operacionais', 'slug' => 'settings.parametros', 'order' => 3],
            ],
        ];

        foreach ($functionalities as $parentSlug => $items) {
            $parent = Module::query()->where('slug', $parentSlug)->first();
            if (!$parent) {
                continue;
            }

            foreach ($items as $item) {
                Module::query()->updateOrCreate(
                    ['slug' => $item['slug']],
                    [
                        'name' => $item['name'],
                        'route' => null,
                        'icon' => null,
                        'order' => $item['order'],
                        'parent_id' => $parent->id,
                        'level' => 3,
                        'is_permissionable' => true,
                        'role_required' => $parent->role_required,
                        'is_active' => true,
                    ]
                );
            }
        }
    }

    private function updateBaseModuleLevels(): void
    {
        Module::query()->whereIn('slug', ['comercial', 'financeiro', 'adm', 'cpanel'])
            ->update(['level' => 1, 'is_permissionable' => false]);

        Module::query()->whereIn('slug', [
            'clients',
            'contracts',
            'bank-accounts',
            'chart-accounts',
            'payables',
            'users',
            'settings',
            'manage-companies',
            'global-settings',
        ])->update(['level' => 2, 'is_permissionable' => true]);

        Module::query()->whereIn('slug', ['dashboard', 'analytics'])
            ->update(['level' => 2, 'is_permissionable' => true]);
    }
}
