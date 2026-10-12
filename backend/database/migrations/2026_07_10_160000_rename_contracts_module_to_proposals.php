<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('modules')
            ->where('slug', 'contracts')
            ->update(['name' => 'Propostas']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.cadastro')
            ->update(['name' => 'Cadastro de propostas']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.servicos')
            ->update(['name' => 'Servicos da proposta']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.aditivos')
            ->update(['name' => 'Versoes da proposta']);
    }

    public function down(): void
    {
        DB::table('modules')
            ->where('slug', 'contracts')
            ->update(['name' => 'Contratos']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.cadastro')
            ->update(['name' => 'Cadastro de contratos']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.servicos')
            ->update(['name' => 'Serviços do contrato']);

        DB::table('module_functionalities')
            ->where('slug', 'contracts.aditivos')
            ->update(['name' => 'Aditivos']);
    }
};
