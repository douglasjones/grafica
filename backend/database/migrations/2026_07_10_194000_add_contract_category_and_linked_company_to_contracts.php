<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (!Schema::hasColumn('contracts', 'contract_category')) {
                $table->string('contract_category', 30)->default('fixed_contract')->after('contract_type');
            }

            if (!Schema::hasColumn('contracts', 'linked_company_id')) {
                $table->foreignId('linked_company_id')->nullable()->after('source_proposal_id')->constrained('companies')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (Schema::hasColumn('contracts', 'linked_company_id')) {
                $table->dropConstrainedForeignId('linked_company_id');
            }

            if (Schema::hasColumn('contracts', 'contract_category')) {
                $table->dropColumn('contract_category');
            }
        });
    }
};
