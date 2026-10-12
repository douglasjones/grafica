<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Campos de encerramento do contrato (status ended / "Encerrado").
     *
     * - closed_at: data do encerramento do contrato.
     * - closing_notes: observação registrada no encerramento do contrato.
     *
     * Ambos permanecem opcionais no banco; a obrigatoriedade é aplicada por
     * validação sempre que o status do contrato for "ended".
     */
    public function up(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (! Schema::hasColumn('contracts', 'closed_at')) {
                $table->date('closed_at')->nullable()->after('end_date');
            }

            if (! Schema::hasColumn('contracts', 'closing_notes')) {
                $table->text('closing_notes')->nullable()->after('closed_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            if (Schema::hasColumn('contracts', 'closing_notes')) {
                $table->dropColumn('closing_notes');
            }

            if (Schema::hasColumn('contracts', 'closed_at')) {
                $table->dropColumn('closed_at');
            }
        });
    }
};
