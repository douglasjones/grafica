<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Migration nº 5 de T3.1 §X.1 — `implantation_history`.
     *
     * Conteúdo conforme T3.1 §C.4 / §D.4 / §H.4 / §E.1 (FKs 14 a 18):
     * 4 índices secundários, 1 índice de apoio de FK e 5 FKs RESTRICT.
     * Depende das migrations nº 2, 3 e 4.
     *
     * Timeline funcional APPEND-ONLY (T3.1 §R): sem `updated_at`, sem
     * `deleted_at`, sem `updated_by` e sem SoftDeletes. `occurred_at` é o
     * momento funcional do evento; `created_at` (DEFAULT CURRENT_TIMESTAMP)
     * é o momento da persistência.
     *
     * Sem ENUM/CHECK/trigger/coluna gerada.
     */
    public function up(): void
    {
        Schema::create('implantation_history', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id');
            $table->unsignedBigInteger('implantation_id');
            $table->unsignedBigInteger('area_id')->nullable();
            $table->unsignedBigInteger('task_id')->nullable();
            $table->string('event_type', 60);
            $table->unsignedBigInteger('actor_user_id')->nullable();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30)->nullable();
            $table->json('payload')->nullable();
            $table->dateTime('occurred_at');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['company_id', 'implantation_id', 'occurred_at'], 'idx_ih_company_implantation_occurred');
            $table->index(['company_id', 'area_id', 'occurred_at'], 'idx_ih_company_area_occurred');
            $table->index(['company_id', 'task_id', 'occurred_at'], 'idx_ih_company_task_occurred');
            $table->index(['company_id', 'event_type', 'occurred_at'], 'idx_ih_company_event_type_occurred');
            $table->index('actor_user_id', 'implantation_history_actor_user_id_foreign');
        });

        DB::statement('ALTER TABLE `implantation_history` ADD CONSTRAINT `fk_implantation_history_company` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_history` ADD CONSTRAINT `fk_implantation_history_implantation_company` FOREIGN KEY (`company_id`, `implantation_id`) REFERENCES `operational_implantations`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_history` ADD CONSTRAINT `fk_implantation_history_area_company` FOREIGN KEY (`company_id`, `area_id`) REFERENCES `implantation_areas`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_history` ADD CONSTRAINT `fk_implantation_history_task_company` FOREIGN KEY (`company_id`, `task_id`) REFERENCES `implantation_tasks`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_history` ADD CONSTRAINT `fk_implantation_history_actor_user` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
    }

    public function down(): void
    {
        Schema::dropIfExists('implantation_history');
    }
};
