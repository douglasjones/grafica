<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('group_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('slug', 100)->unique();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('group_template_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_template_id')->constrained('group_templates');
            $table->foreignId('module_id')->constrained('modules');
            $table->boolean('can_view')->default(false);
            $table->boolean('can_create')->default(false);
            $table->boolean('can_update')->default(false);
            $table->boolean('can_delete')->default(false);
            $table->timestamps();
            $table->unique(['group_template_id', 'module_id'], 'uq_template_module');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('group_template_permissions');
        Schema::dropIfExists('group_templates');
    }
};
