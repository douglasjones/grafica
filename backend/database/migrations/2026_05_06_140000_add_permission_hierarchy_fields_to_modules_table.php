<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            if (!Schema::hasColumn('modules', 'level')) {
                $table->unsignedTinyInteger('level')->default(1)->after('parent_id');
            }

            if (!Schema::hasColumn('modules', 'is_permissionable')) {
                $table->boolean('is_permissionable')->default(false)->after('level');
            }
        });
    }

    public function down(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            if (Schema::hasColumn('modules', 'is_permissionable')) {
                $table->dropColumn('is_permissionable');
            }

            if (Schema::hasColumn('modules', 'level')) {
                $table->dropColumn('level');
            }
        });
    }
};
