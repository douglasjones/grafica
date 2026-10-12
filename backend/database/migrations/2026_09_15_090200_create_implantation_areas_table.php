<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Migration nº 3 de T3.1 §X.1 — `implantation_areas`.
     *
     * Conteúdo conforme T3.1 §C.2 / §D.2 / §H.2 / §E.1 (FKs 6 a 9):
     * unique multiempresa, 2 índices secundários e 4 FKs RESTRICT.
     * Depende da migration nº 2.
     *
     * - NÃO possui coluna `status`: o status da ÁREA é derivado (T3.1 §I.4);
     *   o cancelamento é persistido em `cancelled_at` / `cancelled_by_user_id`.
     * - NÃO cria `idx_ia_company_cancelled_at` (D6 — não é índice da V1).
     * - Sem ENUM/CHECK/trigger/coluna gerada.
     */
    public function up(): void
    {
        Schema::create('implantation_areas', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id');
            $table->unsignedBigInteger('implantation_id');
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->unsignedBigInteger('responsible_user_id')->nullable();
            $table->dateTime('cancelled_at')->nullable();
            $table->unsignedBigInteger('cancelled_by_user_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'id'], 'uq_implantation_areas_company_id');
            $table->index(['company_id', 'implantation_id', 'position'], 'idx_ia_company_implantation_position');
            $table->index(['responsible_user_id', 'company_id'], 'idx_ia_responsible_company');
        });

        DB::statement('ALTER TABLE `implantation_areas` ADD CONSTRAINT `fk_implantation_areas_company` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_areas` ADD CONSTRAINT `fk_implantation_areas_implantation_company` FOREIGN KEY (`company_id`, `implantation_id`) REFERENCES `operational_implantations`(`company_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_areas` ADD CONSTRAINT `fk_implantation_areas_responsible_user` FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
        DB::statement('ALTER TABLE `implantation_areas` ADD CONSTRAINT `fk_implantation_areas_cancelled_by_user` FOREIGN KEY (`cancelled_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
    }

    public function down(): void
    {
        Schema::dropIfExists('implantation_areas');
    }
};
