<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('client_proposals', 'closed_at')) {
            Schema::table('client_proposals', function (Blueprint $table) {
                $table->date('closed_at')->nullable()->after('validity_date');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('client_proposals', 'closed_at')) {
            Schema::table('client_proposals', function (Blueprint $table) {
                $table->dropColumn('closed_at');
            });
        }
    }
};
