<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->unsignedBigInteger('client_group_id')->nullable()->after('company_id');
            $table->string('inscricao_estadual', 20)->nullable()->after('nome_fantasia');
            $table->string('inscricao_municipal', 20)->nullable()->after('inscricao_estadual');
            $table->text('notes')->nullable()->after('status');
        });

        DB::statement("
            ALTER TABLE clients
            MODIFY COLUMN status ENUM(
                'ativo',
                'inativo',
                'implantacao',
                'bloqueado',
                'prospeccao',
                'negociacao',
                'em_implantacao',
                'suspenso',
                'cancelado'
            ) NOT NULL DEFAULT 'prospeccao'
        ");

        DB::table('clients')
            ->whereNull('inscricao_estadual')
            ->update(['inscricao_estadual' => DB::raw('ie')]);

        DB::table('clients')
            ->whereNull('notes')
            ->update(['notes' => DB::raw('observacao')]);

        $companies = DB::table('companies')->whereNull('deleted_at')->get(['id', 'name']);

        foreach ($companies as $company) {
            $groupId = DB::table('client_groups')->insertGetId([
                'company_id' => $company->id,
                'name' => 'Grupo legado - ' . $company->name,
                'status' => 'ativo',
                'notes' => 'Grupo criado automaticamente para compatibilizar clientes legados.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('clients')
                ->where('company_id', $company->id)
                ->whereNull('client_group_id')
                ->update(['client_group_id' => $groupId]);
        }

        DB::statement('
            ALTER TABLE clients
            ADD CONSTRAINT fk_clients_group_company
            FOREIGN KEY (company_id, client_group_id)
            REFERENCES client_groups(company_id, id)
        ');
    }

    public function down(): void
    {
    }
};
