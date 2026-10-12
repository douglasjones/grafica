<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->unsignedBigInteger('plan_id')->nullable()->after('id');
            $table->foreign('plan_id')->references('id')->on('plans');
        });

        $planMap = [
            'basic' => 'essencial',
            'pro' => 'operacional',
            'enterprise' => 'enterprise',
        ];

        $statusMap = [
            'ativo' => 'active',
            'active' => 'active',
            'suspenso' => 'suspended',
            'suspended' => 'suspended',
            'cancelado' => 'canceled',
            'canceled' => 'canceled',
            'inativo' => 'suspended',
            'inactive' => 'suspended',
        ];

        $plansBySlug = DB::table('plans')->pluck('id', 'slug');

        $companies = DB::table('companies')
            ->select([
                'id',
                'cnpj',
                'name',
                'razao_social',
                'nome_fantasia',
                'email',
                'telefone',
                'plan',
                'status',
                'created_at',
                'updated_at',
            ])
            ->whereNull('deleted_at')
            ->get();

        foreach ($companies as $company) {
            $legacyPlan = $company->plan ? mb_strtolower((string) $company->plan) : null;
            $planSlug = $legacyPlan ? ($planMap[$legacyPlan] ?? $legacyPlan) : null;
            $planId = $planSlug ? ($plansBySlug[$planSlug] ?? null) : null;

            if (!$planId) {
                throw new RuntimeException("Plano legado sem mapeamento para company_id {$company->id}: {$company->plan}");
            }

            $normalizedStatus = $statusMap[mb_strtolower((string) $company->status)] ?? null;

            if (!$normalizedStatus) {
                throw new RuntimeException("Status legado sem mapeamento para company_id {$company->id}: {$company->status}");
            }

            DB::table('companies')
                ->where('id', $company->id)
                ->update([
                    'plan_id' => $planId,
                    'status' => $normalizedStatus,
                    'updated_at' => now(),
                ]);
        }

        $companiesWithoutMainDocument = DB::table('companies')
            ->leftJoin('company_documents', function ($join) {
                $join->on('company_documents.company_id', '=', 'companies.id')
                    ->where('company_documents.is_main', '=', true)
                    ->whereNull('company_documents.deleted_at');
            })
            ->whereNull('companies.deleted_at')
            ->whereNull('company_documents.id')
            ->select([
                'companies.id',
                'companies.cnpj',
                'companies.name',
                'companies.razao_social',
                'companies.nome_fantasia',
                'companies.email',
                'companies.telefone',
                'companies.status',
                'companies.created_at',
                'companies.updated_at',
            ])
            ->get();

        foreach ($companiesWithoutMainDocument as $company) {
            DB::table('company_documents')->insert([
                'company_id' => $company->id,
                'cnpj' => preg_replace('/\D/', '', (string) $company->cnpj),
                'razao_social' => $company->razao_social ?: $company->name,
                'nome_fantasia' => $company->nome_fantasia,
                'inscricao_estadual' => null,
                'inscricao_municipal' => null,
                'endereco_completo' => json_encode([]),
                'telefone' => $company->telefone,
                'email' => $company->email,
                'is_main' => true,
                'status' => $company->status === 'active' ? 'ativo' : 'inativo',
                'created_at' => $company->created_at ?? now(),
                'updated_at' => $company->updated_at ?? now(),
                'created_by' => null,
                'updated_by' => null,
            ]);
        }

        $remainingWithoutPlan = DB::table('companies')
            ->whereNull('deleted_at')
            ->whereNull('plan_id')
            ->count();

        if ($remainingWithoutPlan > 0) {
            throw new RuntimeException('Existem empresas sem plan_id após a migração.');
        }

        $remainingWithoutMainDocument = DB::table('companies')
            ->leftJoin('company_documents', function ($join) {
                $join->on('company_documents.company_id', '=', 'companies.id')
                    ->where('company_documents.is_main', '=', true)
                    ->whereNull('company_documents.deleted_at');
            })
            ->whereNull('companies.deleted_at')
            ->whereNull('company_documents.id')
            ->count();

        if ($remainingWithoutMainDocument > 0) {
            throw new RuntimeException('Existem empresas sem CNPJ principal após a migração.');
        }

        DB::statement('ALTER TABLE companies MODIFY plan_id BIGINT UNSIGNED NOT NULL');
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('plan');
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('plan')->nullable()->after('nome_fantasia');
        });

        $plans = DB::table('plans')->pluck('slug', 'id');

        $reverseMap = [
            'essencial' => 'basic',
            'operacional' => 'pro',
            'enterprise' => 'enterprise',
        ];

        $companies = DB::table('companies')
            ->select(['id', 'plan_id'])
            ->get();

        foreach ($companies as $company) {
            $slug = $plans[$company->plan_id] ?? null;
            $legacyPlan = $slug ? ($reverseMap[$slug] ?? $slug) : null;

            DB::table('companies')
                ->where('id', $company->id)
                ->update([
                    'plan' => $legacyPlan,
                ]);
        }

        DB::statement('ALTER TABLE companies MODIFY plan_id BIGINT UNSIGNED NULL');

        Schema::table('companies', function (Blueprint $table) {
            $table->dropForeign(['plan_id']);
            $table->dropColumn('plan_id');
        });
    }
};
