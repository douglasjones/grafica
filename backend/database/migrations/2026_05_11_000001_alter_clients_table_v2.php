<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            if (!Schema::hasColumn('clients', 'name')) {
                $table->string('name', 255)->after('company_id')->nullable();
            }
            if (!Schema::hasColumn('clients', 'segment_id')) {
                $table->foreignId('segment_id')->nullable()->after('client_group_id');
            }
            
            // Address fields (moving from client_addresses to clients inline)
            if (!Schema::hasColumn('clients', 'zip_code')) {
                $table->string('zip_code', 10)->nullable();
            }
            if (!Schema::hasColumn('clients', 'street')) {
                $table->string('street', 255)->nullable();
            }
            if (!Schema::hasColumn('clients', 'number')) {
                $table->string('number', 30)->nullable();
            }
            if (!Schema::hasColumn('clients', 'complement')) {
                $table->string('complement', 255)->nullable();
            }
            if (!Schema::hasColumn('clients', 'district')) {
                $table->string('district', 150)->nullable();
            }
            if (!Schema::hasColumn('clients', 'city')) {
                $table->string('city', 150)->nullable();
            }
            if (!Schema::hasColumn('clients', 'state')) {
                $table->char('state', 2)->nullable();
            }
        });

        // Update name from legal_name or nome if name is null
        DB::statement("UPDATE clients SET name = COALESCE(legal_name, nome, razao_social) WHERE name IS NULL");

        // Attempt to backfill address from client_addresses if exists
        if (Schema::hasTable('client_addresses')) {
            DB::statement("
                UPDATE clients c
                JOIN client_addresses ca ON ca.client_id = c.id
                SET 
                    c.zip_code = ca.cep,
                    c.street = ca.logradouro,
                    c.number = ca.numero,
                    c.complement = ca.complemento,
                    c.district = ca.bairro,
                    c.city = ca.cidade,
                    c.state = ca.uf
                WHERE c.zip_code IS NULL
            ");
        }

        // Modify status enum
        DB::statement("
            ALTER TABLE clients
            MODIFY COLUMN status ENUM(
                'prospeccao',
                'contatado',
                'em_negociacao',
                'contrato_fechado',
                'sem_interesse'
            ) NOT NULL DEFAULT 'prospeccao'
        ");
    }

    public function down(): void
    {
    }
};
