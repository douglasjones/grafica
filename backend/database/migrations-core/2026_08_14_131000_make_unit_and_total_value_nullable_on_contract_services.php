<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('contract_services', 'unit_value') || ! Schema::hasColumn('contract_services', 'total_value')) {
            return;
        }

        DB::statement('ALTER TABLE contract_services MODIFY unit_value DECIMAL(12,2) NULL');
        DB::statement('ALTER TABLE contract_services MODIFY total_value DECIMAL(12,2) NULL');
    }

    public function down(): void
    {
        if (! Schema::hasColumn('contract_services', 'unit_value') || ! Schema::hasColumn('contract_services', 'total_value')) {
            return;
        }

        DB::statement('ALTER TABLE contract_services MODIFY unit_value DECIMAL(12,2) NOT NULL');
        DB::statement('ALTER TABLE contract_services MODIFY total_value DECIMAL(12,2) NOT NULL');
    }
};
