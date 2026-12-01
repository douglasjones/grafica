<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §9.7 (R7) — **M7** `pricing_policy_versions`.
 *
 * Versão **imutável** de uma política: é ela que o cálculo referencia por id
 * (§4.12.1) e é ela que o `policy_hash` identifica por conteúdo (§6.3.2).
 *
 * Decisões aplicadas (§9.7, linha **M7**):
 * - `default_markup_percent` **nullable** `decimal(9,4)`: nulo significa "o
 *   padrão não foi decidido", e é o que produz `422 pricing.policy_incomplete`
 *   quando o item também não tem override (§4.12.2). Não existe default de
 *   sistema — nem `0`, nem `1.3` (`DA-03`);
 * - `policy_hash` `char(64)` NOT NULL: `sha256` do payload canônico de §6.3.2,
 *   calculado na escrita. Um id de versão sozinho não prova conteúdo;
 * - `unique(pricing_policy_id, version)` — a numeração é do servidor
 *   (`max(version) + 1`, §5.7) e a corrida é resolvida **pela unicidade**,
 *   nunca por "última grava";
 * - `index(company_id, pricing_policy_id)` para a leitura por empresa;
 * - **append-only**: sem `updated_at`, e `created_at` NOT NULL preserva a ordem
 *   de gravação. Não existe `PUT`/`PATCH`/`DELETE` de versão (§4.12.1):
 *   corrigir é criar a próxima versão;
 * - `company_id` redundante por normalização e **obrigatório por contrato**
 *   (§9.7): é ele que permite filtrar por coluna em toda consulta
 *   (`forCompany`, §2.7 do `GRAF-COM-B0`) sem depender do `JOIN` da cadeia
 *   inteira.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pricing_policy_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->restrictOnDelete();
            $table->foreignId('pricing_policy_id')
                ->constrained('pricing_policies')
                ->restrictOnDelete();
            $table->unsignedInteger('version');
            $table->decimal('default_markup_percent', 9, 4)->nullable();
            $table->char('policy_hash', 64);
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('created_at');

            $table->unique(
                ['pricing_policy_id', 'version'],
                'pricing_policy_versions_policy_version_unique'
            );
            $table->index(
                ['company_id', 'pricing_policy_id'],
                'pricing_policy_versions_company_policy_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pricing_policy_versions');
    }
};
