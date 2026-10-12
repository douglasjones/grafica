<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (!Schema::hasColumn('contract_services', 'service_id')) {
                $table->foreignId('service_id')->nullable()->after('contract_id')->constrained('services')->nullOnDelete();
            }

            if (!Schema::hasColumn('contract_services', 'service_name')) {
                $table->string('service_name', 255)->nullable()->after('service_id');
            }

            if (!Schema::hasColumn('contract_services', 'shift_info')) {
                $table->string('shift_info', 255)->nullable()->after('quantity');
            }

            if (!Schema::hasColumn('contract_services', 'scale_info')) {
                $table->string('scale_info', 255)->nullable()->after('shift_info');
            }
        });
    }

    public function down(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (Schema::hasColumn('contract_services', 'scale_info')) {
                $table->dropColumn('scale_info');
            }

            if (Schema::hasColumn('contract_services', 'shift_info')) {
                $table->dropColumn('shift_info');
            }

            if (Schema::hasColumn('contract_services', 'service_name')) {
                $table->dropColumn('service_name');
            }

            if (Schema::hasColumn('contract_services', 'service_id')) {
                $table->dropConstrainedForeignId('service_id');
            }
        });
    }
};
