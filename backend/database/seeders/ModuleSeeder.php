<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run()
    {
        // Limpar dependências primeiro (ordem correta por FK)
        \DB::table('group_module_permissions')->delete();

        // Limpar modules sem desabilitar FK
        \DB::table('modules')->delete();

        $modules = [

            // DASHBOARD
            ['id'=>1,'parent_id'=>null,'name'=>'Dashboard','slug'=>'dashboard','route'=>'/comercial/clientes','icon'=>'home','order'=>1,'role_required'=>null],

            // COMERCIAL
            ['id'=>2,'parent_id'=>null,'name'=>'Comercial','slug'=>'comercial','route'=>null,'icon'=>'briefcase','order'=>2,'role_required'=>'admin'],
            ['id'=>3,'parent_id'=>2,'name'=>'Clientes','slug'=>'clients','route'=>'/clients','icon'=>'building','order'=>1,'role_required'=>null],
            ['id'=>5,'parent_id'=>2,'name'=>'Contratos','slug'=>'contracts','route'=>'/contracts','icon'=>'file-text','order'=>3,'role_required'=>null],

            // FINANCEIRO
            ['id'=>14,'parent_id'=>null,'name'=>'Financeiro','slug'=>'financeiro','route'=>null,'icon'=>'dollar-sign','order'=>6,'role_required'=>'admin'],
            ['id'=>15,'parent_id'=>14,'name'=>'Contas Bancárias','slug'=>'bank-accounts','route'=>'/financial/banks','icon'=>'landmark','order'=>1,'role_required'=>null],
            ['id'=>16,'parent_id'=>14,'name'=>'Plano de Contas','slug'=>'chart-accounts','route'=>'/financial/chart','icon'=>'list','order'=>2,'role_required'=>null],
            ['id'=>17,'parent_id'=>14,'name'=>'Contas a Pagar/Receber','slug'=>'payables','route'=>'/financial/bills','icon'=>'credit-card','order'=>3,'role_required'=>null],

            // ANALYTICS
            ['id'=>18,'parent_id'=>null,'name'=>'Analytics','slug'=>'analytics','route'=>'/analytics','icon'=>'bar-chart','order'=>7,'role_required'=>'admin'],

            // ADM
            ['id'=>19,'parent_id'=>null,'name'=>'ADM SaaS','slug'=>'adm','route'=>null,'icon'=>'shield','order'=>8,'role_required'=>'admin'],
            ['id'=>20,'parent_id'=>19,'name'=>'Usuários','slug'=>'users','route'=>'/users','icon'=>'user-plus','order'=>1,'role_required'=>'admin'],
            ['id'=>21,'parent_id'=>19,'name'=>'Configurações','slug'=>'settings','route'=>'/settings','icon'=>'settings','order'=>2,'role_required'=>'admin'],

            // CPAINEL
            ['id'=>22,'parent_id'=>null,'name'=>'Cpainel','slug'=>'cpanel','route'=>null,'icon'=>'server','order'=>9,'role_required'=>'superadmin'],
            ['id'=>23,'parent_id'=>22,'name'=>'Gerenciar Empresas','slug'=>'manage-companies','route'=>'/cpanel/companies','icon'=>'database','order'=>1,'role_required'=>'superadmin'],
            ['id'=>24,'parent_id'=>22,'name'=>'Configurações Globais','slug'=>'global-settings','route'=>'/cpanel/settings','icon'=>'sliders','order'=>2,'role_required'=>'superadmin'],
        ];

        foreach ($modules as $module) {
            \App\Modules\Permissions\Models\Module::create($module);
        }
    }
}
