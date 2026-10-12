<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_sites', function (Blueprint $table) {
            $table->string('cnpj', 14)->nullable()->after('client_id');
            $table->string('razao_social', 255)->nullable()->after('cnpj');
            $table->string('nome_fantasia', 255)->nullable()->after('razao_social');
            $table->string('phone', 20)->nullable()->after('state');
            $table->string('email', 100)->nullable()->after('phone');
            $table->string('contact_name', 255)->nullable()->after('email');
            $table->text('notes')->nullable()->after('status');
        });

        DB::table('work_sites')
            ->whereNull('cnpj')
            ->update(['cnpj' => DB::raw('REPLACE(REPLACE(REPLACE(cnpj_site, ".", ""), "/", ""), "-", "")')]);

        DB::statement('ALTER TABLE work_sites ADD UNIQUE uq_work_sites_company_client_name (company_id, client_id, name)');
        DB::statement('ALTER TABLE work_sites ADD INDEX idx_work_sites_company_city_state (company_id, city, state)');
    }

    public function down(): void
    {
    }
};
