<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §9.7 (R7) — **M6** `pricing_policies`.
 *
 * Cabeçalho da política de precificação da empresa. É o **único** dado de
 * negócio que o usuário nomeia: `name` é rótulo livre, sem unicidade e sem
 * `code`, porque código estável de política seria identificador de negócio
 * (`DA-03`) e a seleção é sempre por **id** explícito (§4.12.1).
 *
 * Decisões aplicadas (§9.7, linha **M6**):
 * - `name` varchar(120);
 * - `index(company_id)` e **nenhuma** unicidade de `name` — duas políticas com o
 *   mesmo rótulo são permitidas (uma por tabela/canal, quando o Gerente decidir);
 * - FK `company_id` com `restrictOnDelete`: apagar a empresa com política é ato
 *   administrativo explícito, não efeito colateral de `DELETE`;
 * - `created_by` NULL + `nullOnDelete` (mesmo padrão das demais tabelas do
 *   módulo, M5/F2-09) e `created_at`/`updated_at`.
 *
 * O `updated_at` **existe aqui** e só aqui: a política é o cabeçalho, e nenhuma
 * versão depende do seu conteúdo. As versões (M7) e os snapshots de preço (M9)
 * são append-only e não o têm.
 *
 * **Sem campo especulativo**: não há `context_key`, vigência (`valid_from`/
 * `valid_to`), `is_active`, moeda, piso ou observação — cada um seria decisão do
 * Gerente (`P-B1-24`), não preparação de schema.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pricing_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->restrictOnDelete();
            $table->string('name', 120);
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamps();

            $table->index(['company_id'], 'pricing_policies_company_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pricing_policies');
    }
};
