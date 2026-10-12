<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (! Schema::hasColumn('contracts', 'contract_name')) {
                $table->string('contract_name', 150)->nullable()->after('code_or_identifier');
                $table->index('contract_name', 'idx_contracts_contract_name');
            }

            if (! Schema::hasColumn('contracts', 'responsible_company_document_id')) {
                $table->foreignId('responsible_company_document_id')
                    ->nullable()
                    ->after('linked_company_id')
                    ->constrained('company_documents')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('contracts', 'term_months')) {
                $table->unsignedSmallInteger('term_months')->nullable()->after('end_date');
            }

            if (! Schema::hasColumn('contracts', 'contract_total_value')) {
                $table->decimal('contract_total_value', 12, 2)->nullable()->after('monthly_value');
            }

            if (! Schema::hasColumn('contracts', 'application_gpros_ponto')) {
                $table->boolean('application_gpros_ponto')->default(false)->after('contract_total_value');
            }

            if (! Schema::hasColumn('contracts', 'application_gpros_rh_digital')) {
                $table->boolean('application_gpros_rh_digital')->default(false)->after('application_gpros_ponto');
            }

            if (! Schema::hasColumn('contracts', 'application_gpros_tag_service')) {
                $table->boolean('application_gpros_tag_service')->default(false)->after('application_gpros_rh_digital');
            }

            if (! Schema::hasColumn('contracts', 'includes_materials_equipment_inputs')) {
                $table->boolean('includes_materials_equipment_inputs')->default(false)->after('application_gpros_tag_service');
            }

            if (! Schema::hasColumn('contracts', 'materials_equipment_inputs_notes')) {
                $table->text('materials_equipment_inputs_notes')->nullable()->after('includes_materials_equipment_inputs');
            }

            if (! Schema::hasColumn('contracts', 'general_notes')) {
                $table->text('general_notes')->nullable()->after('materials_equipment_inputs_notes');
            }
        });
    }

    public function down(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (Schema::hasColumn('contracts', 'responsible_company_document_id')) {
                $table->dropConstrainedForeignId('responsible_company_document_id');
            }

            if (Schema::hasColumn('contracts', 'general_notes')) {
                $table->dropColumn('general_notes');
            }

            if (Schema::hasColumn('contracts', 'materials_equipment_inputs_notes')) {
                $table->dropColumn('materials_equipment_inputs_notes');
            }

            if (Schema::hasColumn('contracts', 'includes_materials_equipment_inputs')) {
                $table->dropColumn('includes_materials_equipment_inputs');
            }

            if (Schema::hasColumn('contracts', 'application_gpros_tag_service')) {
                $table->dropColumn('application_gpros_tag_service');
            }

            if (Schema::hasColumn('contracts', 'application_gpros_rh_digital')) {
                $table->dropColumn('application_gpros_rh_digital');
            }

            if (Schema::hasColumn('contracts', 'application_gpros_ponto')) {
                $table->dropColumn('application_gpros_ponto');
            }

            if (Schema::hasColumn('contracts', 'contract_total_value')) {
                $table->dropColumn('contract_total_value');
            }

            if (Schema::hasColumn('contracts', 'term_months')) {
                $table->dropColumn('term_months');
            }

            if (Schema::hasColumn('contracts', 'contract_name')) {
                $table->dropIndex('idx_contracts_contract_name');
                $table->dropColumn('contract_name');
            }
        });
    }
};
