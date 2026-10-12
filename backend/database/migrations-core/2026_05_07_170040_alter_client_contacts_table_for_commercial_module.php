<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('client_contacts', function (Blueprint $table) {
            $table->enum('role', ['comercial', 'financeiro', 'administrativo', 'operacional', 'diretoria', 'outro'])->default('comercial')->after('nome');
            $table->string('phone', 20)->nullable()->after('email');
            $table->string('mobile', 20)->nullable()->after('phone');
            $table->boolean('is_whatsapp')->default(false)->after('mobile');
            $table->boolean('is_main')->default(false)->after('is_whatsapp');
            $table->text('notes')->nullable()->after('is_main');
        });

        DB::table('client_contacts')
            ->whereNull('phone')
            ->update(['phone' => DB::raw('telefone')]);

        DB::table('client_contacts')
            ->whereNull('mobile')
            ->update(['mobile' => DB::raw('celular')]);

        DB::table('client_contacts')
            ->where('principal', true)
            ->update(['is_main' => true]);

        DB::table('client_contacts')
            ->whereNotNull('whatsapp')
            ->where('whatsapp', '!=', '')
            ->update(['is_whatsapp' => true]);

        $mainIds = DB::table('client_contacts')
            ->select(DB::raw('MIN(id) as id'))
            ->whereNull('deleted_at')
            ->groupBy('client_id')
            ->pluck('id');

        if ($mainIds->isNotEmpty()) {
            DB::table('client_contacts')
                ->whereIn('id', $mainIds)
                ->update(['is_main' => true]);
        }
    }

    public function down(): void
    {
    }
};
