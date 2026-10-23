<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Seeder raiz do GPROS Gráfica — NEUTRALIZADO (SPEC GRAF-COR-R1 / risco R1 da GRAF-AUD-01).
 *
 * A classe é mantida exclusivamente por compatibilidade com o Laravel 11, que a resolve
 * como alvo padrão de `php artisan db:seed` e de `php artisan migrate --seed`. A partir
 * desta correção o método `run()` é um no-op: NÃO executa seeders, comandos, SQL nem
 * qualquer operação de escrita.
 *
 * Motivo: os seeders herdados do projeto-base que este seeder acionava (`PlanSeeder`,
 * `CompanySeeder`, `ModuleSeeder`, `ModuleFunctionalitySeeder`, `UserSeeder`,
 * `UserCompanyAccessSeeder`, `GroupModulePermissionSeeder`, `GroupTemplateSeeder`,
 * `RoleSeeder`, `AvailableServicesSeeder`, `MasterCompanySeeder`, `ModuleFixSeeder`,
 * `GroupModulePermissionFixSeeder`, `ClientSegmentSeeder`, `ServiceSeeder`, entre outros)
 * executavam `DELETE FROM modules`, `DELETE FROM group_module_permissions` e
 * `DELETE FROM user_company_access`, reintroduziam módulos de negócio e recriavam dados e
 * credenciais fixas do projeto-base. Acioná-los por `db:seed` ou por `migrate --seed`
 * reintroduzia herança e destruía permissões personalizadas (R1).
 *
 * SPEC GRAF-SAN-EXEC-01: os seeders de negócio (clientes, demandas, propostas, contratos,
 * financeiro, operacional, analytics) foram REMOVIDOS de `database/seeders/`. Permanecem
 * apenas os seeders estruturais usados pelo provisionamento oficial (`PlanSeeder`,
 * `GroupTemplateSeeder`, `CoreModuleSeeder`, `CoreAvailableServicesSeeder` e
 * `CoreProvisionSeeder`). Este seeder continua no-op.
 *
 * PROVISIONAMENTO OFICIAL: ocorre exclusivamente pelo fluxo
 * `php artisan gpros:provision-core` (App\Console\Commands\ProvisionCoreCommand), que
 * executa `CoreProvisionSeeder` — idempotente, restrito aos ambientes local/development/
 * testing e com senha gerada fora do repositório.
 *
 * Este seeder não expõe flag, opção, parâmetro ou fallback capaz de acionar qualquer
 * outro seeder.
 */
class DatabaseSeeder extends Seeder
{
    /**
     * No-op deliberado: nenhum seeder é executado por este caminho.
     *
     * Não reintroduza chamadas a seeders nem operações de escrita aqui —
     * ver o docblock da classe e a SPEC GRAF-COR-R1.
     */
    public function run(): void
    {
        // Intencionalmente vazio: `db:seed` e `migrate --seed` não devem escrever nada.
    }
}
