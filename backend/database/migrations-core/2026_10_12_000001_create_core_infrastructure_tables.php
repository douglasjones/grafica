<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC M3.2 §2 — tabelas de infraestrutura do núcleo SaaS.
 *
 * Drivers adotados pelo GPROS Gráfica (verificados em config/session.php,
 * config/cache.php, config/queue.php e config/auth.php):
 *  - sessão:  `database`  → exige `sessions`;
 *  - cache:   `database`  → `cache`/`cache_locks` já existem
 *                            (`2026_04_28_151000_create_cache_tables`), nada a criar;
 *  - fila:    `database` + falhas `database-uuids` → exige `jobs` e `failed_jobs`;
 *  - senha:   broker `users` com tabela `password_reset_tokens` → exige a tabela.
 *
 * Nenhum serviço externo (Redis/beanstalk/SQS) é adotado, conforme a restrição
 * da SPEC ("não instalar serviços externos desnecessários"). `job_batches` NÃO é
 * criada porque o código do produto não usa `Bus::batch`.
 *
 * As tabelas das 57 migrations históricas são preservadas: este arquivo cria
 * somente o que ainda não existe (`hasTable`), sem recriar nem apagar nada.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('sessions')) {
            Schema::create('sessions', function (Blueprint $table) {
                $table->string('id')->primary();
                $table->foreignId('user_id')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->longText('payload');
                $table->integer('last_activity')->index();
            });
        }

        if (!Schema::hasTable('password_reset_tokens')) {
            Schema::create('password_reset_tokens', function (Blueprint $table) {
                $table->string('email')->primary();
                $table->string('token');
                $table->timestamp('created_at')->nullable();
            });
        }

        if (!Schema::hasTable('jobs')) {
            Schema::create('jobs', function (Blueprint $table) {
                $table->bigIncrements('id');
                $table->string('queue')->index();
                $table->longText('payload');
                $table->unsignedTinyInteger('attempts');
                $table->unsignedInteger('reserved_at')->nullable();
                $table->unsignedInteger('available_at');
                $table->unsignedInteger('created_at');
            });
        }

        if (!Schema::hasTable('failed_jobs')) {
            Schema::create('failed_jobs', function (Blueprint $table) {
                $table->id();
                $table->string('uuid')->unique();
                $table->text('connection');
                $table->text('queue');
                $table->longText('payload');
                $table->longText('exception');
                $table->timestamp('failed_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('failed_jobs');
        Schema::dropIfExists('jobs');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
