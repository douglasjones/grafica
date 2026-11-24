<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.3 — modelo produtivo e sua revisão de trabalho.
 *
 * O modelo é a composição reutilizável (processo + roteiro); a ficha continua
 * sendo a variante de um item (`C-01`), por isso tabelas próprias: nenhuma
 * coluna de `technical_sheet_*` é alterada.
 *
 * Decisões de modelagem (todas do contrato):
 * - **`company_id` nas 6 tabelas** (`cascadeOnDelete`), como nas fichas: toda
 *   filha carrega a empresa, o que permite índice por empresa e leitura
 *   escopada sem `join`. A coerência empresa pai/filho é regra de aplicação
 *   (o serviço copia o `company_id` do pai e ignora o do cliente); a FK só
 *   garante que a empresa existe (`T-F1-19`);
 * - **tipos, tamanhos e escalas idênticos aos de `technical_sheet_*`**: a
 *   promoção (§5.4) é cópia campo a campo, e escala divergente exigiria
 *   conversão, exatamente o que `C-02` proíbe;
 * - **`setup_cost_mode` nasce na migration base** com `default 'stage'` — na
 *   ficha a coluna chegou depois (`2026_10_26_120000`), mas aqui não há
 *   histórico a preservar e o resultado final é o mesmo (`C-10`);
 * - **sem `softDeletes`** (`E-04`): `archived` é estado explícito e o `DELETE`
 *   físico só é permitido em modelo nunca publicado (§5.5.2);
 * - **coluna proibida não existe**: `outsourced_cost` (`C-03`) e
 *   `catalog_item_attribute_id` (`C-04`) ficam de fora — invariante `T-F1-11`;
 * - **procedência `source_*` sem FK** (`R1-04`): a promoção precisa sobreviver
 *   ao arquivamento da ficha de origem; nada é apagado fisicamente por caminho
 *   de produto e versão `active` nunca é descartada;
 * - `draft_guard`/`published_guard` são `TINYINT` nulos com índice único
 *   `(production_model_id, guard)`: o MySQL não tem índice parcial, e `NULL`
 *   não colide enquanto `1` colide — no máximo uma revisão em rascunho e uma
 *   publicada por modelo, sem depender apenas do serviço (`R1-03`);
 * - `content_hash`, `submitted_*`, `published_*` e `published_revision_id`
 *   nascem aqui vazios: são da F2, e criá-los agora evita migration nova no
 *   meio da publicação.
 *
 * Migration **puramente aditiva**: nenhuma tabela existente é alterada, então
 * roda em base com dados. `down()` derruba na ordem inversa de FK.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('production_models', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 160);
            $table->foreignId('productive_process_id')
                ->constrained('productive_processes')
                ->restrictOnDelete();
            $table->string('application_scope', 255);
            // `status` é derivado (§1.9): draft/published/suspended/archived.
            $table->string('status', 20)->default('draft');
            // Sem FK de propósito: ciclo `models ↔ revisions` na ordem da
            // migration; a integridade é do serviço de publicação (F2).
            $table->unsignedBigInteger('published_revision_id')->nullable();
            $table->timestamp('suspended_at')->nullable();
            $table->unsignedBigInteger('suspended_by')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->unsignedBigInteger('archived_by')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['company_id', 'code'], 'production_models_company_code_unique');
            $table->index(['company_id', 'status'], 'production_models_company_status_index');
            $table->index(
                ['company_id', 'productive_process_id'],
                'production_models_company_process_index'
            );
        });

        Schema::create('production_model_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('production_model_id')
                ->constrained('production_models')
                ->cascadeOnDelete();
            $table->unsignedSmallInteger('revision_number');
            $table->string('status', 20)->default('draft');
            $table->tinyInteger('draft_guard')->nullable();
            $table->tinyInteger('published_guard')->nullable();
            $table->unsignedBigInteger('submitted_by')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->unsignedBigInteger('published_by')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->decimal('base_quantity', 12, 4);
            $table->string('base_unit', 20);
            $table->text('notes')->nullable();
            // Procedência imutável e sem FK (`R1-04`): só a promoção grava.
            $table->unsignedBigInteger('source_technical_sheet_id')->nullable();
            $table->unsignedBigInteger('source_technical_sheet_version_id')->nullable();
            $table->string('content_hash', 64)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(
                ['production_model_id', 'revision_number'],
                'production_model_revisions_model_number_unique'
            );
            $table->unique(
                ['production_model_id', 'draft_guard'],
                'production_model_revisions_model_draft_unique'
            );
            $table->unique(
                ['production_model_id', 'published_guard'],
                'production_model_revisions_model_published_unique'
            );
            $table->index(
                ['company_id', 'production_model_id', 'status'],
                'production_model_revisions_company_model_status_index'
            );
            $table->index(
                ['company_id', 'source_technical_sheet_version_id'],
                'production_model_revisions_company_source_version_index'
            );
        });

        Schema::create('production_model_stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('production_model_revision_id')
                ->constrained('production_model_revisions')
                ->cascadeOnDelete();
            $table->unsignedSmallInteger('sequence');
            $table->foreignId('productive_operation_id')
                ->constrained('productive_operations')
                ->restrictOnDelete();
            $table->string('label', 120)->nullable();
            $table->decimal('setup_time_minutes', 10, 2)->nullable();
            $table->decimal('setup_cost', 15, 4)->nullable();
            $table->string('setup_cost_mode', 24)->default('stage');
            $table->decimal('run_time_minutes', 10, 4)->nullable();
            // Descritivo: a promoção copia o declarado e não altera cálculo
            // (`C-11`/`P-06`).
            $table->boolean('is_parallelizable')->default(false);
            $table->boolean('is_outsourced')->default(false);
            $table->string('outsourced_cost_basis', 20)->nullable();
            $table->string('outsourced_supplier_name', 160)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['production_model_revision_id', 'sequence'],
                'production_model_stages_revision_sequence_unique'
            );
            $table->index('productive_operation_id', 'production_model_stages_operation_index');
            $table->index(
                ['company_id', 'productive_operation_id'],
                'production_model_stages_company_operation_index'
            );
        });

        Schema::create('production_model_stage_resources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('production_model_stage_id')
                // Nome da constraint explícito: o padrão do Laravel
                // (`production_model_stage_resources_production_model_stage_id_foreign`)
                // tem 65 caracteres e excede o limite de 64 do MySQL.
                ->constrained('production_model_stages', 'id', 'pm_stage_resources_stage_fk')
                ->cascadeOnDelete();
            $table->foreignId('productive_resource_id')
                ->constrained('productive_resources')
                ->restrictOnDelete();
            $table->decimal('quantity', 10, 4)->default(1);
            $table->boolean('is_primary')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['production_model_stage_id', 'productive_resource_id'],
                'production_model_stage_resources_stage_resource_unique'
            );
            $table->index(
                ['company_id', 'productive_resource_id'],
                'production_model_stage_resources_company_resource_index'
            );
        });

        Schema::create('production_model_stage_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('production_model_stage_id')
                ->constrained('production_model_stages', 'id', 'pm_stage_materials_stage_fk')
                ->cascadeOnDelete();
            $table->foreignId('material_id')
                ->constrained('materials')
                ->restrictOnDelete();
            $table->string('consumption_mode', 20)->default('per_unit');
            $table->decimal('quantity', 12, 4);
            $table->string('unit', 20);
            // Fatores declarados, nunca derivados (`C-02`/DA-07).
            $table->decimal('material_unit_factor', 16, 6)->nullable();
            $table->decimal('base_unit_factor', 16, 6)->nullable();
            $table->decimal('waste_percent', 5, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['production_model_stage_id', 'material_id'],
                'production_model_stage_materials_stage_material_unique'
            );
            $table->index(
                ['company_id', 'material_id'],
                'production_model_stage_materials_company_material_index'
            );
        });

        Schema::create('production_model_variables', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('production_model_revision_id')
                ->constrained('production_model_revisions')
                ->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('source', 20)->default('manual');
            $table->string('value_type', 20)->default('text');
            // Sugestão: quem decide o valor é a ficha/item (`C-05`).
            $table->string('suggested_value', 255)->nullable();
            $table->string('unit', 20)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->unique(
                ['production_model_revision_id', 'name'],
                'production_model_variables_revision_name_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('production_model_variables');
        Schema::dropIfExists('production_model_stage_materials');
        Schema::dropIfExists('production_model_stage_resources');
        Schema::dropIfExists('production_model_stages');
        Schema::dropIfExists('production_model_revisions');
        Schema::dropIfExists('production_models');
    }
};
