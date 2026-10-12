<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up()
    {
        Schema::table('modules', function (Blueprint $table) {

            if (!Schema::hasColumn('modules', 'parent_id')) {
                $table->unsignedBigInteger('parent_id')->nullable()->after('id');
            }

            if (!Schema::hasColumn('modules', 'route')) {
                $table->string('route')->nullable();
            }

            if (!Schema::hasColumn('modules', 'icon')) {
                $table->string('icon')->nullable();
            }

            if (!Schema::hasColumn('modules', 'role_required')) {
                $table->string('role_required')->nullable();
            }

            if (!Schema::hasColumn('modules', 'is_active')) {
                $table->boolean('is_active')->default(true);
            }

            $table->foreign('parent_id')
                ->references('id')
                ->on('modules')
                ->cascadeOnDelete();
        });
    }

    public function down()
    {
        Schema::table('modules', function (Blueprint $table) {
            $table->dropForeign(['parent_id']);
            $table->dropColumn([
                'parent_id',
                'route',
                'icon',
                'role_required',
                'is_active'
            ]);
        });
    }
};
