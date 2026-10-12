<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('razao_social', 255)->nullable()->after('name');
            $table->string('nome_fantasia', 255)->nullable()->after('razao_social');
            $table->string('email', 100)->nullable()->after('corporate_email');
            $table->string('telefone', 20)->nullable()->after('email');
            $table->json('endereco')->nullable()->after('telefone');
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn(['razao_social', 'nome_fantasia', 'email', 'telefone', 'endereco']);
        });
    }
};
