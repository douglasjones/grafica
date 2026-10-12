<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (! Schema::hasColumn('contract_services', 'shift_type_id')) {
                $table->foreignId('shift_type_id')
                    ->nullable()
                    ->after('shift_info')
                    ->constrained('shift_types')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('contract_services', 'scale_type_id')) {
                $table->foreignId('scale_type_id')
                    ->nullable()
                    ->after('scale_info')
                    ->constrained('scale_types')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('contract_services', 'service_value')) {
                $table->decimal('service_value', 12, 2)->nullable()->after('total_value');
            }
        });
    }

    public function down(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (Schema::hasColumn('contract_services', 'service_value')) {
                $table->dropColumn('service_value');
            }

            if (Schema::hasColumn('contract_services', 'scale_type_id')) {
                $table->dropConstrainedForeignId('scale_type_id');
            }

            if (Schema::hasColumn('contract_services', 'shift_type_id')) {
                $table->dropConstrainedForeignId('shift_type_id');
            }
        });
    }
};
