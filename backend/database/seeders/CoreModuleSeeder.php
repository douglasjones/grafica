<?php

namespace Database\Seeders;

use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;

/**
 * SPEC M3.2 §3 — módulos válidos do núcleo SaaS + comercial do GPROS Gráfica.
 *
 * Derivado dos seeders legados `ModuleSeeder`, `ModuleFunctionalitySeeder` e
 * `ModuleFixSeeder`, mantendo literalmente nomes, slugs, rotas, ícones, ordem,
 * níveis e `role_required` — com uma única diferença de escopo: os módulos cujas
 * tabelas NÃO existem no caminho limpo da M3.1 (`financeiro`, `analytics` e seus
 * filhos) foram omitidos, porque apontariam para telas/recursos sem lastro no
 * núcleo. Nada de Facilities é criado.
 *
 * SPEC M3.3 §1 — o rótulo do módulo `contracts` foi corrigido de "Propostas"
 * para "Contratos", preservando o `slug` e a rota `/comercial/contratos`.
 *
 * Idempotente: cada módulo é resolvido pelo `slug` (coluna única).
 */
class CoreModuleSeeder extends Seeder
{
    /**
     * Módulos, na ordem de criação (pais antes dos filhos).
     *
     * @var array<int, array<string, mixed>>
     */
    private const MODULES = [
        // Dashboard (nível 2, sem pai — como no legado).
        [
            'slug' => 'dashboard',
            'name' => 'Dashboard',
            'parent' => null,
            'level' => 2,
            'permissionable' => true,
            'route' => '/comercial/clientes',
            'icon' => 'home',
            'order' => 1,
            'role_required' => null,
        ],

        // Comercial.
        [
            'slug' => 'comercial',
            'name' => 'Comercial',
            'parent' => null,
            'level' => 1,
            'permissionable' => false,
            'route' => null,
            'icon' => 'briefcase',
            'order' => 2,
            'role_required' => null,
        ],
        [
            'slug' => 'clients',
            'name' => 'Clientes',
            'parent' => 'comercial',
            'level' => 2,
            'permissionable' => true,
            'route' => '/comercial/clientes',
            'icon' => 'building',
            'order' => 1,
            'role_required' => null,
        ],
        [
            'slug' => 'contracts',
            'name' => 'Contratos',
            'parent' => 'comercial',
            'level' => 2,
            'permissionable' => true,
            'route' => '/comercial/contratos',
            'icon' => 'file-text',
            'order' => 3,
            'role_required' => null,
        ],

        // ADM SaaS.
        [
            'slug' => 'adm',
            'name' => 'ADM SaaS',
            'parent' => null,
            'level' => 1,
            'permissionable' => false,
            'route' => null,
            'icon' => 'shield',
            'order' => 8,
            'role_required' => 'admin',
        ],
        [
            'slug' => 'users',
            'name' => 'Usuários',
            'parent' => 'adm',
            'level' => 2,
            'permissionable' => true,
            'route' => '/usuarios',
            'icon' => 'user-plus',
            'order' => 1,
            'role_required' => 'admin',
        ],
        [
            'slug' => 'settings',
            'name' => 'Configurações',
            'parent' => 'adm',
            'level' => 2,
            'permissionable' => true,
            'route' => '/configuracoes',
            'icon' => 'settings',
            'order' => 2,
            'role_required' => 'admin',
        ],

        // Cpainel (exclusivo do papel superadmin).
        [
            'slug' => 'cpanel',
            'name' => 'Cpainel',
            'parent' => null,
            'level' => 1,
            'permissionable' => false,
            'route' => null,
            'icon' => 'server',
            'order' => 9,
            'role_required' => 'superadmin',
        ],
        [
            'slug' => 'manage-companies',
            'name' => 'Gerenciar Empresas',
            'parent' => 'cpanel',
            'level' => 2,
            'permissionable' => true,
            'route' => '/cpanel/companies',
            'icon' => 'database',
            'order' => 1,
            'role_required' => 'superadmin',
        ],
        [
            'slug' => 'global-settings',
            'name' => 'Configurações Globais',
            'parent' => 'cpanel',
            'level' => 2,
            'permissionable' => true,
            'route' => '/cpanel/settings',
            'icon' => 'sliders',
            'order' => 2,
            'role_required' => 'superadmin',
        ],
    ];

    /**
     * Funcionalidades (nível 3) por módulo pai, iguais às do legado.
     *
     * @var array<string, array<int, array{0: string, 1: string, 2: int}>>
     */
    private const FUNCTIONALITIES = [
        'clients' => [
            ['Cadastro de clientes', 'clients.cadastro', 1],
            ['Contatos do cliente', 'clients.contatos', 2],
            ['Endereços do cliente', 'clients.enderecos', 3],
        ],
        'contracts' => [
            ['Cadastro de contratos', 'contracts.cadastro', 1],
            ['Serviços do contrato', 'contracts.servicos', 2],
            ['Aditivos', 'contracts.aditivos', 3],
        ],
        'users' => [
            ['Cadastro de usuários', 'users.cadastro', 1],
            ['Gestão de perfis/grupos', 'users.perfis', 2],
        ],
        'settings' => [
            ['Dados da empresa', 'settings.empresa', 1],
            ['CNPJs vinculados', 'settings.cnpjs', 2],
            ['Parâmetros operacionais', 'settings.parametros', 3],
        ],
    ];

    public function run(): void
    {
        $ids = [];

        foreach (self::MODULES as $module) {
            $parentId = $module['parent'] !== null ? ($ids[$module['parent']] ?? null) : null;

            $model = Module::query()->updateOrCreate(
                ['slug' => $module['slug']],
                [
                    'name' => $module['name'],
                    'parent_id' => $parentId,
                    'level' => $module['level'],
                    'is_permissionable' => $module['permissionable'],
                    'route' => $module['route'],
                    'icon' => $module['icon'],
                    'order' => $module['order'],
                    'role_required' => $module['role_required'],
                    'is_active' => true,
                ]
            );

            $ids[$module['slug']] = $model->id;
        }

        foreach (self::FUNCTIONALITIES as $parentSlug => $items) {
            if (!isset($ids[$parentSlug])) {
                continue;
            }

            foreach ($items as [$name, $slug, $order]) {
                Module::query()->updateOrCreate(
                    ['slug' => $slug],
                    [
                        'name' => $name,
                        'parent_id' => $ids[$parentSlug],
                        'level' => 3,
                        'is_permissionable' => true,
                        'route' => null,
                        'icon' => null,
                        'order' => $order,
                        'role_required' => null,
                        'is_active' => true,
                    ]
                );
            }
        }
    }
}
