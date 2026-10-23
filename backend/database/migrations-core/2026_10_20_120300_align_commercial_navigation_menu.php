<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-01.1 §3 — navegação comercial em agrupador retrátil.
 *
 * "Comercial" passa a ser um agrupador do menu (sem rota própria) e "Clientes"
 * o item navegável em `/clientes`. A estrutura de módulos já existia
 * (`commercial` nível 2 → `commercial.customers` nível 3), mas a rota estava no
 * agrupador e a funcionalidade ficava invisível no menu — o `MenuService`
 * renderizava apenas níveis 1 e 2.
 *
 * Esta migration alinha as rotas em bancos já instalados, espelhando o
 * `CoreModuleSeeder` (fonte de verdade do provisionamento). Idempotente.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('modules')
            ->where('slug', 'commercial')
            ->whereNotNull('route')
            ->update(['route' => null, 'updated_at' => now()]);

        DB::table('modules')
            ->where('slug', 'commercial.customers')
            ->update(['route' => '/clientes', 'updated_at' => now()]);

        // O ícone do agrupador acompanha o slug novo (`commercial`); o token
        // legado `comercial` deixou de ser provisionado.
        DB::table('modules')
            ->where('slug', 'commercial')
            ->update(['icon' => 'commercial', 'updated_at' => now()]);
    }

    public function down(): void
    {
        DB::table('modules')
            ->where('slug', 'commercial')
            ->update(['route' => '/clientes', 'icon' => 'clientes', 'updated_at' => now()]);

        DB::table('modules')
            ->where('slug', 'commercial.customers')
            ->update(['route' => null, 'updated_at' => now()]);
    }
};