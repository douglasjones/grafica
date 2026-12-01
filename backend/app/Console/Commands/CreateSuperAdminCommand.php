<?php

namespace App\Console\Commands;

use App\Modules\Auth\Models\User;
use App\Services\Audit\AuditLogService;
use App\Support\Provisioning\SuperAdminCredentials;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;
use Throwable;

/**
 * G-3 / ERR-01 `DG-02` — cria o **primeiro ator de plataforma** (`superadmin`).
 *
 * Escopo aprovado (§2, `DG-02`): **1** usuário com `role = 'superadmin'` e
 * `must_change_password = true`, sem empresa, sem grupo, sem concessão e sem
 * serviço (`I-4`: `G-3` não cria tenant). A senha inicial entra por
 * `--password-file` (modo 0600, fora do repositório) ou `--password-stdin`; não
 * existe senha por opção de linha de comando, geração automática, `--prune` nem
 * `--revive-revoked` (`RG-3`/`G-4`).
 *
 * Idempotência (`T-SA-02`): se o e-mail já pertence a um `superadmin`, a
 * execução é **inerte** (nenhuma escrita, nenhuma auditoria). Se o e-mail já
 * pertence a outro papel, o comando **aborta** sem alterar nada — ele nunca
 * transforma usuário existente em `superadmin` (não há escalada de privilégio).
 *
 * `I-5`: fora de `local`/`development`/`testing`, exige `--force`.
 * `I-8`: usuário + auditoria são gravados na **mesma transação**, com
 * verificação de contagem ao final; divergência desfaz o degrau inteiro.
 */
#[AsCommand(name: 'gpros:create-superadmin')]
class CreateSuperAdminCommand extends Command
{
    /**
     * Ambientes em que o comando roda **sem** `--force`.
     *
     * Fora deles (`production` e qualquer ambiente não declarado) a execução
     * exige `--force`, conforme `I-5`.
     */
    public const UNGUARDED_ENVIRONMENTS = ['local', 'development', 'testing'];

    /** Papel do ator de plataforma (`DG-02`). */
    public const SUPERADMIN_ROLE = 'superadmin';

    /** Ação registrada em `audit_log` (`DG-09` — `origin = 'system'`). */
    public const AUDIT_ACTION = 'provision.superadmin';

    protected $signature = 'gpros:create-superadmin
        {--email= : E-mail do ator de plataforma (obrigatório)}
        {--name=Superadmin : Nome exibido do ator de plataforma}
        {--password-file= : Arquivo com a senha inicial (modo 0600, fora do repositório)}
        {--password-stdin : Lê a senha inicial do STDIN (pipe, sem arquivo)}
        {--force : Autoriza execução fora de local/development/testing (I-5)}
        {--dry-run : Mostra o que seria feito sem escrever nada e sem ler a senha}';

    protected $description = 'Cria o ator de plataforma (1 usuário role=superadmin) — idempotente, sem tenant, sem senha em log.';

    public function handle(AuditLogService $audit): int
    {
        $environment = app()->environment();
        $dryRun = (bool) $this->option('dry-run');

        $this->components->twoColumnDetail('Ambiente', $environment);
        $this->components->twoColumnDetail('Modo', $dryRun ? 'simulação (--dry-run)' : 'execução');

        $email = mb_strtolower(trim((string) $this->option('email')));

        if ($email === '') {
            $this->components->error('Informe o e-mail do ator de plataforma com --email=…');

            return self::FAILURE;
        }

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->components->error(sprintf('E-mail inválido para o ator de plataforma: %s', $email));

            return self::FAILURE;
        }

        // `I-5` — produção (ou ambiente não declarado) exige intenção explícita.
        if (! $dryRun && ! (bool) $this->option('force') && ! app()->environment(self::UNGUARDED_ENVIRONMENTS)) {
            $this->components->error(sprintf(
                'Execução bloqueada no ambiente "%s" sem --force (I-5). Ambientes liberados sem --force: %s.',
                $environment,
                implode(', ', self::UNGUARDED_ENVIRONMENTS)
            ));

            return self::FAILURE;
        }

        $name = trim((string) $this->option('name'));

        if ($name === '') {
            $this->components->error('Informe o nome exibido do ator de plataforma com --name=…');

            return self::FAILURE;
        }

        // `I-2`/`RG-3` — `users.deleted_at` existe no schema, mas o model `User`
        // **não** usa `SoftDeletes`: a consulta Eloquent devolve registros
        // removidos. Por isso a decisão é tomada na leitura crua, para que um
        // registro removido **nunca** seja tratado como ator existente (o que
        // transformaria a execução em "inerte" com um ator inutilizável).
        $record = DB::table('users')->where('email', $email)->first();

        if ($record !== null) {
            if ($record->deleted_at !== null) {
                $this->components->error(sprintf(
                    'Existe um registro removido (soft delete) com o e-mail %s. O comando não restaura nem sobrescreve usuário existente (DG-02); resolva por intervenção manual.',
                    self::maskEmail($email)
                ));

                return self::FAILURE;
            }

            $existing = User::query()->find($record->id);

            if ($existing !== null) {
                return $this->handleExistingUser($existing, $email);
            }
        }

        if ($dryRun) {
            $this->components->info('Simulação: nenhuma escrita foi feita e a senha não foi lida.');
            $this->components->twoColumnDetail('Usuário a criar', sprintf('%s (%s)', self::maskEmail($email), self::SUPERADMIN_ROLE));
            $this->components->twoColumnDetail('Empresa / grupo', 'nenhum (G-3 não cria tenant)');
            $this->components->twoColumnDetail('Troca de senha no 1º acesso', 'obrigatória (must_change_password = true)');

            return self::SUCCESS;
        }

        try {
            $password = $this->resolvePassword();

            /** @var array{user: User, counters: array<string, array{before: int, after: int}>} $result */
            $result = DB::transaction(function () use ($email, $name, $password, $audit): array {
                $before = $this->snapshot();

                $user = User::query()->create([
                    'company_id' => null,
                    'group_id' => null,
                    'name' => $name,
                    'email' => $email,
                    'password' => Hash::make($password),
                    'role' => self::SUPERADMIN_ROLE,
                    'status' => 'active',
                    'must_change_password' => true,
                ]);

                $after = $this->snapshot();

                // `I-8` — verificação dentro da transação: divergência desfaz tudo.
                $this->assertOnlyUserCreated($before, $after);
                $this->assertPersisted($user, $email);

                $audit->log(
                    userId: null,
                    companyId: null,
                    action: self::AUDIT_ACTION,
                    request: $this->auditRequest(),
                    entity: 'users',
                    entityId: (int) $user->id,
                    before: null,
                    after: [
                        'role' => self::SUPERADMIN_ROLE,
                        'must_change_password' => true,
                        'email' => self::maskEmail($email),
                    ],
                    origin: AuditLogService::ORIGIN_SYSTEM,
                );

                return ['user' => $user, 'counters' => $this->counters($before, $after)];
            });
        } catch (RuntimeException $exception) {
            // Mensagens dos leitores de senha citam apenas caminho/modo.
            $this->components->error($exception->getMessage());

            return self::FAILURE;
        } catch (Throwable $exception) {
            report($exception);

            $this->components->error(sprintf(
                'Falha ao criar o ator de plataforma: %s (%s). Nenhum estado foi gravado (transação revertida).',
                $exception->getMessage(),
                $exception::class
            ));

            return self::FAILURE;
        }

        $this->renderReport($result['user'], $result['counters']);

        return self::SUCCESS;
    }

    /**
     * `T-SA-02` — execução repetida é **inerte**; outro papel aborta sem alterar.
     */
    private function handleExistingUser(User $existing, string $email): int
    {
        if ($existing->role !== self::SUPERADMIN_ROLE) {
            $this->components->error(sprintf(
                'O e-mail %s já pertence a um usuário com papel "%s". O comando não altera usuário existente (DG-02) e não eleva privilégio: nenhuma escrita foi feita.',
                self::maskEmail($email),
                (string) $existing->role
            ));

            return self::FAILURE;
        }

        $this->components->info('Ator de plataforma já existe: execução inerte (nenhuma escrita, nenhuma auditoria).');
        $this->components->twoColumnDetail('Usuário', sprintf('#%d %s', $existing->id, self::maskEmail((string) $existing->email)));
        $this->components->twoColumnDetail('Papel', self::SUPERADMIN_ROLE);
        $this->components->twoColumnDetail('Troca de senha pendente', (bool) $existing->must_change_password ? 'sim' : 'não');

        if (! (bool) $existing->must_change_password) {
            $this->components->warn('O usuário existente já concluiu a troca de senha. Nada foi alterado (o comando não redefine senha nem flags — DG-02).');
        }

        return self::SUCCESS;
    }

    /**
     * `DG-02`/`I-7` — senha por arquivo `0600` fora do repositório **ou** por pipe.
     *
     * @throws RuntimeException quando nenhum canal é informado, quando os dois
     *                          canais são informados (entrada ambígua) ou quando o
     *                          conteúdo não passa na validação de `SuperAdminCredentials`
     */
    private function resolvePassword(): string
    {
        $file = trim((string) $this->option('password-file'));
        $stdin = (bool) $this->option('password-stdin');

        if ($file !== '' && $stdin) {
            throw new RuntimeException('Informe apenas um canal de senha: --password-file OU --password-stdin.');
        }

        if ($file !== '') {
            return SuperAdminCredentials::fromFile($file, $this->repositoryRoot());
        }

        if ($stdin) {
            $stream = fopen('php://stdin', 'rb');

            if ($stream === false) {
                throw new RuntimeException('STDIN indisponível: use `--password-stdin` apenas com um pipe.');
            }

            return SuperAdminCredentials::fromStream($stream);
        }

        throw new RuntimeException(sprintf(
            'Senha inicial obrigatória: use --password-file=<arquivo 0600 fora do repositório> ou --password-stdin. O comando não gera senha (DG-02); mínimo de %d caracteres.',
            SuperAdminCredentials::MIN_LENGTH
        ));
    }

    /**
     * Raiz do repositório (o `backend/` fica um nível abaixo) — `I-7`.
     */
    private function repositoryRoot(): string
    {
        return dirname(base_path());
    }

    /**
     * Contagens usadas pelo `I-8`/`T-SA-04`. `users` é a **única** tabela que
     * `G-3` pode alterar.
     *
     * @return array<string, int>
     */
    private function snapshot(): array
    {
        return [
            'companies' => DB::table('companies')->count(),
            'groups' => DB::table('groups')->count(),
            'grants_live' => DB::table('group_module_permissions')->whereNull('deleted_at')->count(),
            'grants_revoked' => DB::table('group_module_permissions')->whereNotNull('deleted_at')->count(),
            'company_access' => DB::table('user_company_access')->count(),
            'company_services' => DB::table('company_module_settings')->count(),
            'users' => DB::table('users')->count(),
        ];
    }

    /**
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     *
     * @throws RuntimeException quando qualquer tabela de tenant muda (`T-SA-04`)
     */
    private function assertOnlyUserCreated(array $before, array $after): void
    {
        foreach ($before as $table => $count) {
            $expected = $table === 'users' ? $count + 1 : $count;

            if ($after[$table] !== $expected) {
                throw new RuntimeException(sprintf(
                    'Contagem divergente em "%s" (%d → %d; esperado %d). O degrau G-3 escreve apenas em "users"; transação revertida (I-8).',
                    $table,
                    $count,
                    $after[$table],
                    $expected
                ));
            }
        }
    }

    /**
     * @throws RuntimeException quando o usuário não está persistido como `superadmin` com troca obrigatória
     */
    private function assertPersisted(User $user, string $email): void
    {
        $persisted = User::query()->where('email', $email)->first();

        if ($persisted === null
            || (int) $persisted->id !== (int) $user->id
            || $persisted->role !== self::SUPERADMIN_ROLE
            || ! (bool) $persisted->must_change_password) {
            throw new RuntimeException('Verificação pós-escrita falhou: o usuário não foi persistido com papel "superadmin" e must_change_password = true. Transação revertida (I-8).');
        }
    }

    /**
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     * @return array<string, array{before: int, after: int}>
     */
    private function counters(array $before, array $after): array
    {
        $counters = [];

        foreach ($before as $table => $count) {
            $counters[$table] = ['before' => $count, 'after' => $after[$table]];
        }

        return $counters;
    }

    /**
     * @param  array<string, array{before: int, after: int}>  $counters
     */
    private function renderReport(User $user, array $counters): void
    {
        $this->newLine();
        $this->components->info('Ator de plataforma criado (G-3 concluído).');
        $this->components->twoColumnDetail('Usuário', sprintf('#%d %s', $user->id, self::maskEmail((string) $user->email)));
        $this->components->twoColumnDetail('Papel', self::SUPERADMIN_ROLE);
        $this->components->twoColumnDetail('Empresa / grupo', 'nenhum (G-3 não cria tenant)');
        $this->components->twoColumnDetail('Troca de senha no 1º acesso', 'obrigatória');

        $rows = [];

        foreach ($counters as $table => $counter) {
            $rows[] = [
                $table,
                (string) $counter['before'],
                (string) $counter['after'],
                (string) ($counter['after'] - $counter['before']),
            ];
        }

        $this->table(['Tabela', 'Antes', 'Depois', 'Delta'], $rows);
        $this->components->twoColumnDetail('Auditoria', sprintf('%s (origin = %s)', self::AUDIT_ACTION, AuditLogService::ORIGIN_SYSTEM));
    }

    /**
     * `DG-09` — a auditoria do degrau não tem contexto HTTP; o `Request`
     * explícito evita depender de valores do processo e mantém o registro honesto
     * (IP local, agente identificando o comando).
     */
    private function auditRequest(): Request
    {
        return Request::create('/', 'POST', [], [], [], [
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_USER_AGENT' => 'gpros:create-superadmin',
        ]);
    }

    /**
     * `I-7`/`DG-09` — saída e auditoria só carregam e-mail **mascarado**.
     */
    private static function maskEmail(string $email): string
    {
        $parts = explode('@', $email, 2);
        $local = $parts[0];
        $domain = $parts[1] ?? '';
        $masked = mb_substr($local, 0, 2) . str_repeat('*', max(3, mb_strlen($local) - 2));

        return $domain === '' ? $masked : $masked . '@' . $domain;
    }
}
