<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('client_occurrences', function (Blueprint $table) {
            if (!Schema::hasColumn('client_occurrences', 'work_site_id')) {
                $table->foreignId('work_site_id')->nullable()->after('client_id')->constrained('work_sites')->nullOnDelete();
            }

            $table->index(['company_id', 'work_site_id', 'status'], 'idx_client_occurrences_work_site_status');
        });
    }

    public function down(): void
    {
        Schema::table('client_occurrences', function (Blueprint $table) {
            $table->dropIndex('idx_client_occurrences_work_site_status');

            if (Schema::hasColumn('client_occurrences', 'work_site_id')) {
                $table->dropConstrainedForeignId('work_site_id');
            }
        });
    }
};