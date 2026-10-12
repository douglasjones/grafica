<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Migration nº 2 de T3.1 §X.1 — tabela raiz do domínio OPERACIONAL > IMPLANTAÇÃO.
     *
     * Conteúdo conforme T3.1 §C.1 / §D.1 / §H.1 / §E.1 (FKs 1 a 5):
     * unique multiempresa, 6 índices secundários e 5 FKs RESTRICT.
     * Depende da migration nº 1 (unique em `contracts`).
     *
     * Sem `progress`, sem `is_overdue`, sem `workflow_id`/`template_id`/`trigger_id`,
     * sem ENUM/CHECK/trigger/coluna gerada — regras de negócio pertencem ao Service futuro.
     */
    public function up(): void
    {
        Schema::create('operational_implantations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id');
            $table->unsignedBigInteger('client_id')->nullable();
            $table->unsignedBigInteger('work_site_id')->nullable();
            $table->unsignedBigInteger('contract_id')->nullable();
            $table->unsignedBigInteger('responsible_user_id')->nullable();
            $table->date('planned_operation_start_date')->nullable();
            $table->date('actual_operation_start_date')->nullable();
            $table->string('status', 30)->default('planejada');
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'id'], 'uq_operational_implantations_company_id');
            $table->index(['company_id', 'status', 'planned_operation_start_date'], 'idx_oi_company_status_planned');
            $table->index(['company_id', 'work_site_id', 'status'], 'idx_oi_company_site_status');
            $table->index(['company_id', 'client_id'], 'idx_oi_company_client');
            $table->index(['company_id', 'contract_id'], 'idx_oi_company_contract');
            $table->index(['responsible_user_id', 'company_id', 'status'], 'idx_oi_responsible_company_status');
            $table->index(['company_id', 'actual_operation_start_date'], 'idx_oi_company_actual_date');
        });

        DB::statement('ALTER TABLE `operational_implantations` ADD CONSTRAINT `fk_operational_implantations_company` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `operational_implantations` ADD CONSTRAINT `fk_operational_implantations_client_company` FOREIGN KEY (`company_id`, `client_id`) REFERENCES `clients`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `operational_implantations` ADD CONSTRAINT `fk_operational_implantations_work_site_company` FOREIGN KEY (`company_id`, `work_site_id`) REFERENCES `work_sites`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `operational_implantations` ADD CONSTRAINT `fk_operational_implantations_contract_company` FOREIGN KEY (`company_id`, `contract_id`) REFERENCES `contracts`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `operational_implantations` ADD CONSTRAINT `fk_operational_implantations_responsible_user` FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
    }

    public function down(): void
    {
        Schema::dropIfExists('operational_implantations');
    }
};
