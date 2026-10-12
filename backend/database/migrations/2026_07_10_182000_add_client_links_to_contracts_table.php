<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (!Schema::hasColumn('contracts', 'client_id')) {
                $table->foreignId('client_id')->nullable()->after('company_id')->constrained('clients')->nullOnDelete();
            }

            if (!Schema::hasColumn('contracts', 'source_proposal_id')) {
                $table->foreignId('source_proposal_id')->nullable()->after('client_id')->constrained('client_proposals')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (Schema::hasColumn('contracts', 'source_proposal_id')) {
                $table->dropConstrainedForeignId('source_proposal_id');
            }

            if (Schema::hasColumn('contracts', 'client_id')) {
                $table->dropConstrainedForeignId('client_id');
            }
        });
    }
};
