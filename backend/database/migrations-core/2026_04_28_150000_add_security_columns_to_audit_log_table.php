<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_log', function (Blueprint $table) {
            $table->string('ip', 45)->nullable()->after('origin');
            $table->string('user_agent', 500)->nullable()->after('ip');
        });

        DB::statement('ALTER TABLE audit_log MODIFY company_id BIGINT UNSIGNED NULL');
    }

    public function down(): void
    {
        Schema::table('audit_log', function (Blueprint $table) {
            $table->dropColumn(['ip', 'user_agent']);
        });
    }
};
