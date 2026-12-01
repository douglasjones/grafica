<?php

namespace App\Console\Commands;

use App\Services\Audit\AuditLogService;
use App\Support\Provisioning\InstanceCatalogProvisioner;
use App\Support\Provisioning\InstanceProvisioningReport;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * G-2 — provisionamento **institucional** do catálogo estrutural (ERR-01
 * `DG-01`).
 *
 * É o degrau 2 da receita de instalação:
 *
 * ```
 * migrate --force → gpros:provision-instance --force → gpros:create-superadmin --email=… --force
 * ```
 *
 * Escopo: planos, módulos/funcionalidades, serviços disponíveis e templates de
 * perfil. **Nada** de tenant — empresa, usuário, grupo e concessão são `G-3`/`G-4`
 * (`I-4`).
 *
 * Contrato de execução:
 *
 * - **insert-only**: cria o que falta; nunca reescreve, nunca reativa
 *   (`is_active`) e nunca ressuscita concessão revogada (`I-1`…`I-3`);
 * - **idempotente**: a segunda execução cria zero registro e preserva tudo;
 * - **`--dry-run`**: imprime o diff e **não escreve nada** — nem catálogo, nem
 *   auditoria (`I-6`);
 * - **`--force`**: obrigatório em ambiente diferente de `local`/`development`/
 *   `testing` para a execução real (`I-5`). `--dry-run` dispensa `--force`
 *   porque não escreve;
 * - **auditoria**: cada execução real grava **uma** linha em `audit_log` com
 *   `origin = 'system'` e os contadores medidos (`DG-09`);
 * - **transacional**: catálogo e auditoria entram na mesma transação — falha no
 *   meio não deixa estado parcial silencioso (`I-8`).
 *
 * O gate de ambiente de `gpros:provision-core` **não** é alterado por este
 * comando (`T-NI-03`): os dois caminhos são independentes e o de produção é
 * este.
 */
#[AsCommand(name: 'gpros:provision-instance')]
class ProvisionInstanceCommand extends Command
{
    /** Ambientes em que a execução real dispensa `--force`. */
    public const UNGUARDED_ENVIRONMENTS = ['local', 'development', 'testing'];

    protected $signature = 'gpros:provision-instance
        {--force : Executa fora de local/development/testing (produção) — intenção explícita}
        {--dry-run : Mostra o que seria criado, sem escrever nada}';

    protected $description = 'Provisiona o catálogo institucional (planos, módulos, serviços, templates de perfil) — insert-only e sem tenant.';

    public function handle(InstanceCatalogProvisioner $provisioner, AuditLogService $audit): int
    {
        $environment = (string) app()->environment();
        $dryRun = (bool) $this->option('dry-run');
        $force = (bool) $this->option('force');

        $this->components->twoColumnDetail('Ambiente', $environment);
        $this->components->twoColumnDetail('Modo', $dryRun ? 'simulação (--dry-run)' : 'execução');

        if (!$dryRun && !$force && !app()->environment(self::UNGUARDED_ENVIRONMENTS)) {
            $this->components->error(sprintf(
                'Provisionamento de instância bloqueado no ambiente "%s" sem --force. '
                . 'Use --dry-run para simular ou --force para executar.',
                $environment
            ));

            return self::FAILURE;
        }

        if ($dryRun) {
            return $this->renderPlan($provisioner->plan());
        }

        try {
            $report = DB::transaction(function () use ($provisioner, $audit): InstanceProvisioningReport {
                $report = $provisioner->execute();
                $this->registerAudit($audit, $report);

                return $report;
            });
        } catch (RuntimeException $exception) {
            $this->components->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->renderReport($report);

        $this->components->info(sprintf(
            'Provisionamento de instância concluído: %d registro(s) criado(s).',
            $report->createdTotal()
        ));

        return self::SUCCESS;
    }

    /**
     * Simulação: imprime o diff e não escreve nada.
     *
     * @param  array<string, array<string, mixed>>  $plan
     */
    private function renderPlan(array $plan): int
    {
        $rows = [];
        $pending = 0;

        foreach ($plan as $layer) {
            $rows[] = [$layer['label'], $layer['catalog'], $layer['to_create'], $layer['preserved']];
            $pending += (int) $layer['to_create'];
        }

        $this->table(['Camada', 'Catálogo', 'A criar', 'Preservados'], $rows);

        foreach ($plan as $layer) {
            if ($layer['missing'] === []) {
                continue;
            }

            $this->line(sprintf('  <fg=yellow>%s</> — a criar:', $layer['label']));
            $this->components->bulletList(array_map('strval', $layer['missing']));
        }

        $this->components->twoColumnDetail('Registros que seriam criados', (string) $pending);

        $this->components->info('Simulação (--dry-run): nenhuma escrita foi realizada (nem catálogo, nem auditoria).');

        return self::SUCCESS;
    }

    private function renderReport(InstanceProvisioningReport $report): void
    {
        $rows = [];

        foreach ($report->layers() as $layer) {
            $rows[] = [
                $layer['label'],
                (string) $layer['before'],
                (string) $layer['after'],
                (string) $layer['created'],
                array_key_exists('inactive', $layer) ? (string) $layer['inactive'] : '—',
            ];
        }

        $this->table(['Camada', 'Antes', 'Depois', 'Criados', 'Inativos preservados'], $rows);

        $tenantRows = [];

        foreach ($report->tenants() as $row) {
            $tenantRows[] = [
                $row['label'],
                (string) $row['before'],
                (string) $row['after'],
                $row['preserved'] ? 'preservada' : 'ALTERADA',
            ];
        }

        $this->table(['Dado de tenant', 'Antes', 'Depois', 'Situação'], $tenantRows);

        $integrity = $report->integrity();

        $this->components->twoColumnDetail(
            'Catálogo de módulos',
            sprintf('%d/%d slugs presentes', (int) $integrity['catalog_modules_present'], (int) $integrity['catalog_modules'])
        );
        $this->components->twoColumnDetail(
            'Permissões do template administrativo',
            sprintf('%d/%d concedidas', (int) $integrity['template_permissions_granted'], (int) $integrity['template_permissions_required'])
        );
    }

    /**
     * `DG-09`: uma linha de auditoria por execução real, com os contadores
     * medidos e **sem** dado pessoal ou identificador de tenant.
     */
    private function registerAudit(AuditLogService $audit, InstanceProvisioningReport $report): void
    {
        $audit->log(
            userId: null,
            companyId: null,
            action: 'provision.instance',
            request: $this->laravel->make(Request::class),
            entity: 'instance_catalog',
            entityId: null,
            before: null,
            after: $report->toAuditPayload(),
            origin: AuditLogService::ORIGIN_SYSTEM
        );
    }
}
