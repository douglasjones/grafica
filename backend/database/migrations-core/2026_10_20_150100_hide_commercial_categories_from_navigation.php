<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-02.1 §2 — "Categorias" deixa de ser item autônomo do menu.
 *
 * A funcionalidade `commercial.categories` continua existindo como escopo de
 * permissão (a matriz de perfis e o gate da tela não mudam) e a rota
 * `/catalogo/categorias` continua acessível por URL e pela aba interna de
 * Catálogo. O que muda é apenas a navegação: o `MenuService` só publica
 * funcionalidades de nível 3 com `route` preenchida, então zerar a rota remove
 * o item duplicado do menu sem apagar módulo nem permissões de nenhum perfil.
 *
 * Idempotente e espelhada pelo `CoreModuleSeeder`, fonte de verdade do
 * provisionamento.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('modules')
            ->where('slug', 'commercial.categories')
            ->whereNotNull('route')
            ->update(['route' => null, 'updated_at' => now()]);
    }

    public function down(): void
    {
        DB::table('modules')
            ->where('slug', 'commercial.categories')
            ->update(['route' => '/catalogo/categorias', 'updated_at' => now()]);
    }
};
