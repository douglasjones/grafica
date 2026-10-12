<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Migration nº 4 de T3.1 §X.1 — `implantation_tasks`.
     *
     * Conteúdo conforme T3.1 §C.3 / §D.3 / §H.3 / §E.1 (FKs 10 a 13):
     * unique multiempresa, 4 índices secundários, 1 índice de apoio de FK
     * e 4 FKs RESTRICT. Depende da migration nº 3.
     *
     * - NÃO possui `implantation_id`: normalização obrigatória
     *   Task → Area → Implantation (T3.1 §I.7 — decisão final).
     * - Sem ENUM/CHECK/trigger/coluna gerada.
     */
    public function up(): void
    {
        Schema::create('implantation_tasks', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id');
            $table->unsignedBigInteger('area_id');
            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->unsignedBigInteger('responsible_user_id')->nullable();
            $table->date('due_date')->nullable();
            $table->string('status', 30)->default('pendente');
            $table->unsignedSmallInteger('position')->default(0);
            $table->text('notes')->nullable();
            $table->boolean('is_required')->default(true);
            $table->dateTime('completed_at')->nullable();
            $table->unsignedBigInteger('completed_by_user_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'id'], 'uq_implantation_tasks_company_id');
            $table->index(['company_id', 'area_id', 'position'], 'idx_it_company_area_position');
            $table->index(['company_id', 'area_id', 'status', 'is_required'], 'idx_it_company_area_status_required');
            $table->index(['company_id', 'due_date', 'status'], 'idx_it_company_due_date_status');
            $table->index(['responsible_user_id', 'company_id', 'status'], 'idx_it_responsible_company_status');
            $table->index('completed_by_user_id', 'implantation_tasks_completed_by_user_id_foreign');
        });

        DB::statement('ALTER TABLE `implantation_tasks` ADD CONSTRAINT `fk_implantation_tasks_company` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_tasks` ADD CONSTRAINT `fk_implantation_tasks_area_company` FOREIGN KEY (`company_id`, `area_id`) REFERENCES `implantation_areas`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_tasks` ADD CONSTRAINT `fk_implantation_tasks_responsible_user` FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_tasks` ADD CONSTRAINT `fk_implantation_tasks_completed_by_user` FOREIGN KEY (`completed_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
    }

    public function down(): void
    {
        Schema::dropIfExists('implantation_tasks');
    }
};
