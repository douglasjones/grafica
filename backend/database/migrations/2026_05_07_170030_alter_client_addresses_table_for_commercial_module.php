<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('client_addresses', function (Blueprint $table) {
            $table->enum('type', ['sede', 'filial', 'correspondencia', 'outro'])->default('sede')->after('client_id');
            $table->boolean('is_main')->default(false)->after('uf');
        });

        $mainIds = DB::table('client_addresses')
            ->select(DB::raw('MIN(id) as id'))
            ->whereNull('deleted_at')
            ->groupBy('client_id')
            ->pluck('id');

        if ($mainIds->isNotEmpty()) {
            DB::table('client_addresses')->whereIn('id', $mainIds)->update(['is_main' => true]);
        }
    }

    public function down(): void
    {
    }
};
