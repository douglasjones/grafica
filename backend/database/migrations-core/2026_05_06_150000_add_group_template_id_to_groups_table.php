<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('groups', function (Blueprint $table) {
            if (!Schema::hasColumn('groups', 'group_template_id')) {
                $table->foreignId('group_template_id')
                    ->nullable()
                    ->after('company_id')
                    ->constrained('group_templates');
            }
        });
    }

    public function down(): void
    {
        Schema::table('groups', function (Blueprint $table) {
            if (Schema::hasColumn('groups', 'group_template_id')) {
                $table->dropForeign(['group_template_id']);
                $table->dropColumn('group_template_id');
            }
        });
    }
};
