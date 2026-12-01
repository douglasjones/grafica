<?php

namespace Database\Seeders;

use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;

/**
 * SPEC GRAF-SAN-EXEC-01 §2 — módulos válidos do núcleo SaaS do GPROS Gráfica.
 *
 * Este seeder provisiona a navegação estrutural do núcleo — `dashboard`,
 * `commercial` → `commercial.customers`/`commercial.catalog`/
 * `commercial.categories` (agrupador Comercial com clientes, catálogo e
 * categorias do catálogo), `productive` → `productive.materials`/
 * `productive.material_categories`/`productive.resources` (agrupador Recursos
 * produtivos com materiais/insumos gráficos, suas categorias e máquinas e
 * equipamentos — SPEC GRAF-BASE-02, somados aos processos de produção e às
 * operações/acabamentos da SPEC GRAF-BASE-03), `adm` → `users`/`settings` e
 * `cpanel` → `manage-companies`/`global-settings`. Os demais domínios de negócio
 * herdados — demandas, propostas, ocorrências, Contratos, Financeiro, Analytics
 * e a parametrização operacional de Facilities — foram removidos do produto e
 * não são provisionados.
 *
 * SPEC GRAF-COM-01 §3: o domínio Comercial foi REINTRODUZIDO de forma
 * controlada, restrito ao cadastro de clientes (pessoa física/jurídica,
 * endereço e contatos). O slug `commercial` é novo e não reativa nenhum
 * artefato do legado (`clients`, `client_*`, `commercial_demands`, propostas),
 * que permanecem removidos do banco e do código.
 *
 * A remoção dos registros correspondentes em bancos instalados (módulos,
 * funcionalidades e permissões) é feita pela migration
 * `sanitize_graphics_business_domains` (migrations-core), que restaura módulos
 * e permissões em `down()`. Abaixo dela, este seeder é a única fonte de verdade
 * do provisionamento futuro.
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
            'route' => '/dashboard',
            'icon' => 'home',
            'order' => 1,
            'role_required' => null,
        ],

        // Comercial (SPEC GRAF-COM-01.1 §3): agrupador retrátil do menu.
        // Não tem rota própria — a navegação acontece pela funcionalidade
        // "Clientes" (nível 3, `/clientes`).
        [
            'slug' => 'commercial',
            'name' => 'Comercial',
            'parent' => null,
            'level' => 2,
            'permissionable' => true,
            'route' => null,
            'icon' => 'commercial',
            'order' => 2,
            'role_required' => null,
        ],

        // Recursos produtivos (SPEC GRAF-BASE-01 §3.4): agrupador retrátil com
        // o cadastro de materiais e insumos gráficos.
        [
            'slug' => 'productive',
            'name' => 'Recursos produtivos',
            'parent' => null,
            'level' => 2,
            'permissionable' => true,
            'route' => null,
            'icon' => 'productive',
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
     * Funcionalidades (nível 3) por módulo pai.
     *
     * O quarto elemento é a rota da funcionalidade: só funcionalidades com rota
     * própria viram item de menu (`MenuService`). As demais permanecem como
     * escopo de permissão na matriz de perfis.
     *
     * @var array<string, array<int, array{0: string, 1: string, 2: int, 3: string|null}>>
     */
    private const FUNCTIONALITIES = [
        'users' => [
            ['Cadastro de usuários', 'users.cadastro', 1, null],
            ['Gestão de perfis/grupos', 'users.perfis', 2, null],
        ],
        'settings' => [
            ['Dados da empresa', 'settings.empresa', 1, null],
            ['CNPJs vinculados', 'settings.cnpjs', 2, null],
        ],
        // SPEC GRAF-COM-01.1 §3 — item navegável do agrupador "Comercial".
        // SPEC GRAF-COM-02 §3.4 — Catálogo e Categorias completam o domínio.
        // SPEC GRAF-COM-02.1 §2 — "Categorias" não é item autônomo de menu: a
        // rota fica nula (escopo de permissão) e a tela é acessada pela aba
        // interna de Catálogo, em `/catalogo/categorias`.
        'commercial' => [
            ['Clientes', 'commercial.customers', 1, '/clientes'],
            ['Catálogo', 'commercial.catalog', 2, '/catalogo'],
            ['Categorias', 'commercial.categories', 3, null],
        ],
        // SPEC GRAF-BASE-01 §3.4 — "Categorias de materiais" não é item
        // autônomo de menu: a rota fica nula (escopo de permissão) e a tela é
        // acessada pela aba interna de Materiais e insumos, em
        // `/materiais/categorias`.
        //
        // SPEC GRAF-UX-03 §3.2 / DP-01 — "Fichas técnicas" abre o agrupador:
        // é o ponto de entrada do domínio (o usuário parte da ficha e chega
        // às etapas, recursos e materiais). A ordem abaixo é a mesma aplicada
        // por `2026_10_21_152812_reorder_productive_technical_sheets_navigation`.
        'productive' => [
            ['Fichas técnicas', 'productive.technical_sheets', 1, '/fichas-tecnicas'],
            ['Materiais e insumos', 'productive.materials', 2, '/materiais'],
            ['Categorias de materiais', 'productive.material_categories', 3, null],
            // SPEC GRAF-BASE-02 §3.4 — máquinas e equipamentos produtivos.
            ['Máquinas e equipamentos', 'productive.resources', 4, '/recursos-produtivos'],
            // SPEC GRAF-BASE-03 §3.6 — processos e operações produtivas. As
            // categorias de processo não são item de menu: são aba interna de
            // Processos e compartilham o escopo `productive.processes`.
            ['Processos de produção', 'productive.processes', 5, '/processos-produtivos'],
            ['Operações e acabamentos', 'productive.operations', 6, '/operacoes-produtivas'],
        ],
    ];

    /**
     * Catálogo de módulos (níveis 1–2) declarado por este seeder.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function catalogModules(): array
    {
        return self::MODULES;
    }

    /**
     * Catálogo de funcionalidades (nível 3) declarado por este seeder, por pai.
     *
     * @return array<string, array<int, array{0: string, 1: string, 2: int, 3: string|null}>>
     */
    public static function catalogFunctionalities(): array
    {
        return self::FUNCTIONALITIES;
    }

    /**
     * Todos os slugs provisionados por este seeder (módulos + funcionalidades),
     * na ordem de criação — pais antes dos filhos.
     *
     * Usado como **critério de integridade** do provisionamento de instância
     * (`App\Support\Provisioning\InstanceCatalogProvisioner`): ao final da
     * execução, todo slug desta lista precisa existir em `modules`.
     *
     * @return array<int, string>
     */
    public static function moduleSlugs(): array
    {
        $slugs = [];

        foreach (self::MODULES as $module) {
            $slugs[] = $module['slug'];
        }

        foreach (self::FUNCTIONALITIES as $items) {
            foreach ($items as [, $slug]) {
                $slugs[] = $slug;
            }
        }

        return $slugs;
    }

    /**
     * Slugs que nascem permissionáveis (`is_permissionable = true`), na ordem do
     * catálogo. A exclusão do Cpainel é regra de template
     * (`CoreProvisionSeeder::CPANEL_SLUGS`), não do catálogo.
     *
     * @return array<int, string>
     */
    public static function permissionableSlugs(): array
    {
        $slugs = [];

        foreach (self::MODULES as $module) {
            if ($module['permissionable'] === true) {
                $slugs[] = $module['slug'];
            }
        }

        foreach (self::FUNCTIONALITIES as $items) {
            foreach ($items as [, $slug]) {
                $slugs[] = $slug;
            }
        }

        return $slugs;
    }

    /**
     * Provisionamento **insert-only** (G-2 / ERR-01 §3 `I-1`):
     *
     * - módulo ausente é criado com os atributos do catálogo;
     * - módulo existente **não** é reescrito e **nunca** é reativado
     *   (`is_active` é decisão da operação, não do provisionamento);
     * - nenhuma linha é apagada ou desativada.
     *
     * Antes desta correção o seeder usava `updateOrCreate()`, que reescrevia
     * nome/pai/rota/ordem e forçava `is_active = true` a cada execução.
     */
    public function run(): void
    {
        $ids = [];

        foreach (self::MODULES as $module) {
            $parentId = $module['parent'] !== null ? ($ids[$module['parent']] ?? null) : null;

            $model = Module::query()->firstOrCreate(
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

            foreach ($items as [$name, $slug, $order, $route]) {
                Module::query()->firstOrCreate(
                    ['slug' => $slug],
                    [
                        'name' => $name,
                        'parent_id' => $ids[$parentSlug],
                        'level' => 3,
                        'is_permissionable' => true,
                        'route' => $route,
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
