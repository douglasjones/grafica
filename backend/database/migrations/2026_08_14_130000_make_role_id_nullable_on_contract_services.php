<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const FOREIGN_KEY_NAME = 'fk_contract_services_role_company';

    public function up(): void
    {
        if (! Schema::hasColumn('contract_services', 'role_id')) {
            return;
        }

        Schema::table('contract_services', function (Blueprint $table) {
            $table->dropForeign(self::FOREIGN_KEY_NAME);
        });

        DB::statement('ALTER TABLE contract_services MODIFY role_id BIGINT UNSIGNED NULL');
        DB::statement(
            'ALTER TABLE contract_services
             ADD CONSTRAINT '.self::FOREIGN_KEY_NAME.'
             FOREIGN KEY (company_id, role_id) REFERENCES roles(company_id, id)'
        );
    }

    public function down(): void
    {
        if (! Schema::hasColumn('contract_services', 'role_id')) {
            return;
        }

        Schema::table('contract_services', function (Blueprint $table) {
            $table->dropForeign(self::FOREIGN_KEY_NAME);
        });

        DB::statement('ALTER TABLE contract_services MODIFY role_id BIGINT UNSIGNED NOT NULL');
        DB::statement(
            'ALTER TABLE contract_services
             ADD CONSTRAINT '.self::FOREIGN_KEY_NAME.'
             FOREIGN KEY (company_id, role_id) REFERENCES roles(company_id, id)'
        );
    }
};
