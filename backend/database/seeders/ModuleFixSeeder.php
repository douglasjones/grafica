<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ModuleFixSeeder extends Seeder
{
    public function run(): void
    {
        $cpanel = $this->upsertModule([
            'name' => 'Cpainel',
            'slug' => 'cpanel',
            'parent_id' => null,
            'route' => null,
            'icon' => 'server',
            'order' => 9,
            'role_required' => 'superadmin',
            'is_active' => 1,
        ]);

        $this->upsertModule([
            'name' => 'Gerenciar Empresas',
            'slug' => 'manage-companies',
            'parent_id' => $cpanel->id,
            'route' => '/cpanel/companies',
            'icon' => 'database',
            'order' => 1,
            'role_required' => 'superadmin',
            'is_active' => 1,
        ]);

        $this->upsertModule([
            'name' => 'Configurações Globais',
            'slug' => 'global-settings',
            'parent_id' => $cpanel->id,
            'route' => '/cpanel/settings',
            'icon' => 'sliders',
            'order' => 2,
            'role_required' => 'superadmin',
            'is_active' => 1,
        ]);

        DB::table('modules')
            ->whereIn('slug', [
                'comercial',
                'financeiro',
            ])
            ->update(['role_required' => null]);

        DB::table('modules')
            ->where('slug', 'adm')
            ->update(['role_required' => 'admin']);

        DB::table('modules')
            ->whereIn('slug', [
                'cpanel',
                'manage-companies',
                'global-settings',
            ])
            ->update(['role_required' => 'superadmin']);

        $routes = [
            'dashboard' => '/comercial/clientes',
            'clients' => '/comercial/clientes',
            'contracts' => '/comercial/contratos',
            'bank-accounts' => '/financeiro/contas-bancarias',
            'chart-accounts' => '/financeiro/plano-contas',
            'payables' => '/financeiro/contas',
            'analytics' => '/analytics',
            'users' => '/usuarios',
            'settings' => '/configuracoes',
            'manage-companies' => '/cpanel/companies',
            'global-settings' => '/cpanel/settings',
        ];

        foreach ($routes as $slug => $route) {
            DB::table('modules')
                ->where('slug', $slug)
                ->update(['route' => $route]);
        }
    }

    private function upsertModule(array $attributes): object
    {
        DB::table('modules')->updateOrInsert(
            ['slug' => $attributes['slug']],
            array_merge($attributes, [
                'created_at' => now(),
                'updated_at' => now(),
            ])
        );

        return DB::table('modules')
            ->where('slug', $attributes['slug'])
            ->firstOrFail();
    }
}
