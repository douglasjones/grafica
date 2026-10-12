<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $moduleIds = DB::table('modules')
            ->whereIn('slug', ['worksites', 'contracts', 'client_groups'])
            ->where('parent_id', 2)
            ->pluck('id');

        if ($moduleIds->isNotEmpty()) {
            Schema::disableForeignKeyConstraints();
            
            DB::table('group_module_permissions')->whereIn('module_id', $moduleIds)->delete();
            DB::table('group_template_permissions')->whereIn('module_id', $moduleIds)->delete();
            DB::table('modules')->whereIn('id', $moduleIds)->delete();
            
            Schema::enableForeignKeyConstraints();
        }
    }

    public function down(): void
    {
    }
};
