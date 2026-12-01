<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\User;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Services\Audit\AuditLogService;
use App\Support\Provisioning\SuperAdminCredentials;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Symfony\Component\Console\Exception\RuntimeException as ConsoleRuntimeException;
use Tests\Support\VerifiesCompanyIsolation;
use Tests\TestCase;
use Throwable;

/**
 * G-3 — ator de plataforma (`gpros:create-superadmin`), contrato ERR-01 `DG-02`.
 *
 * Cada caso executa o **comando real** (`Artisan::call`) dentro da transação do
 * teste (`DatabaseTransactions`, convenção do projeto) e mede o efeito no banco.
 * As expectativas vêm do contrato, não do código sob teste:
 *
 * - `T-SA-01`: **1** usuário `role = 'superadmin'` com `must_change_password = true`;
 * - `T-SA-02`: 2ª execução **inerte**; e-mail com outro papel **aborta** sem alterar;
 * - `T-SA-03`: senha fora de stdout/`Artisan::output()`/`audit_log`; arquivo `0600`;
 * - `T-SA-04`: nada de empresa, grupo, concessão ou serviço (`I-4`);
 * - `T-NI-02` (`I-5`): produção sem `--force` ⇒ `FAILURE` e zero escrita;
 * - `I-8`: falha no meio não deixa estado parcial;
 * - `G-4`: ausência de `--prune`/`--revive-revoked` e de qualquer opção de revogação.
 *
 * `NC-4` (§7.4) foi aplicado como controle negativo fora deste arquivo:
 * voltar `must_change_password = false` no comando faz o `T-SA-01` falhar.
 */
class CreateSuperAdminCommandTest extends TestCase
{
    use DatabaseTransactions;
    use VerifiesCompanyIsolation;

    private const COMMAND = 'gpros:create-superadmin';

    private const PASSWORD = 'S3nha-Inicial-2026!';

    /** @var array<int, string> */
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }

        $this->tempFiles = [];

        parent::tearDown();
    }

    /**
     * Arquivo de senha no diretório temporário do sistema — **fora** do
     * repositório, como `I-7` exige — com o modo informado (padrão 0600).
     */
    private function passwordFile(string $password = self::PASSWORD, int $mode = 0o600): string
    {
        $path = sys_get_temp_dir() . '/gpros-g3-superadmin-' . bin2hex(random_bytes(8)) . '.secret';

        file_put_contents($path, $password . "\n");
        chmod($path, $mode);
        clearstatcache(true, $path);

        $this->tempFiles[] = $path;

        return $path;
    }

    private function uniqueEmail(string $prefix = 'superadmin'): string
    {
        return $prefix . '.' . bin2hex(random_bytes(6)) . '@example.test';
    }

    /**
     * Contagens do `I-8`/`T-SA-04`: `users` é a **única** tabela que `G-3` escreve.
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
            'audit_system' => DB::table('audit_log')->where('origin', AuditLogService::ORIGIN_SYSTEM)->count(),
        ];
    }

    private function userRow(string $email): object
    {
        $row = DB::table('users')->where('email', $email)->first();

        $this->assertNotNull($row, 'Usuário não encontrado: ' . $email);

        return $row;
    }

    private function lastSystemAudit(): ?object
    {
        return DB::table('audit_log')
            ->where('action', 'provision.superadmin')
            ->orderByDesc('id')
            ->first();
    }

    // ----------------------------------------------------- pré-condição do degrau

    /**
     * Sem e-mail válido o comando **não** escreve nada: o e-mail identifica o ator
     * e é a chave de idempotência.
     */
    public function test_email_obrigatorio_e_valido_antes_de_qualquer_escrita(): void
    {
        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--password-file' => $this->passwordFile()]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('--email', Artisan::output());
        $this->assertSame($before, $this->snapshot());

        $exit = Artisan::call(self::COMMAND, [
            '--email' => 'sem-arroba.example.test',
            '--password-file' => $this->passwordFile(),
        ]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('E-mail inválido', Artisan::output());
        $this->assertSame($before, $this->snapshot());
    }

    // ------------------------------------------------------------------- T-SA-01

    /**
     * `T-SA-01` — cria **1** usuário `role = 'superadmin'` com
     * `must_change_password = true`, sem empresa e sem grupo, e registra **uma**
     * linha de auditoria de origem `system` (`DG-09`).
     */
    public function test_t_sa_01_cria_um_unico_superadmin_com_troca_de_senha_obrigatoria(): void
    {
        $email = $this->uniqueEmail();
        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, [
            '--email' => $email,
            '--name' => 'Ator de Plataforma',
            '--password-file' => $this->passwordFile(),
        ]);
        $output = Artisan::output();

        $this->assertSame(0, $exit, $output);

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'name' => 'Ator de Plataforma',
            'role' => 'superadmin',
            'status' => 'active',
            'must_change_password' => true,
            'company_id' => null,
            'group_id' => null,
        ]);

        $this->assertSame(1, DB::table('users')->where('email', $email)->count(), 'Exatamente 1 usuário com o e-mail informado.');

        $row = $this->userRow($email);
        $this->assertTrue(Hash::check(self::PASSWORD, $row->password), 'A senha gravada é a senha inicial informada, com hash.');

        $after = $this->snapshot();
        $this->assertSame($before['users'] + 1, $after['users']);
        $this->assertSame($before['audit_system'] + 1, $after['audit_system'], 'DG-09: uma linha de auditoria system por execução real.');

        $audit = $this->lastSystemAudit();
        $this->assertNotNull($audit);
        $this->assertSame(AuditLogService::ORIGIN_SYSTEM, (string) $audit->origin);
        $this->assertSame('users', (string) $audit->entity);
        $this->assertSame((int) $row->id, (int) $audit->entity_id);
        $this->assertSame(0, (int) $audit->user_id, 'A execução não tem ator humano.');
        $this->assertNull($audit->company_id, 'G-3 não pertence a tenant.');
        $this->assertStringNotContainsString($email, (string) $audit->after_json, 'I-7: auditoria não guarda o e-mail completo.');
        $this->assertStringContainsString('superadmin', (string) $audit->after_json);

        $this->assertStringContainsString('G-3 concluído', $output);
    }

    // ------------------------------------------------------------------- T-SA-02

    /**
     * `T-SA-02` — a 2ª execução é **inerte**: nenhuma escrita, nenhuma auditoria,
     * senha e nome preservados.
     */
    public function test_t_sa_02_segunda_execucao_e_inerte(): void
    {
        $email = $this->uniqueEmail();
        $file = $this->passwordFile();

        $this->assertSame(0, Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $file]));

        $first = $this->userRow($email);
        $afterFirst = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--name' => 'Outro Nome', '--password-file' => $file]);

        $this->assertSame(0, $exit, 'Reexecução idempotente devolve sucesso (nada a fazer).');
        $this->assertStringContainsString('inerte', Artisan::output());

        $second = $this->userRow($email);
        $this->assertSame((int) $first->id, (int) $second->id);
        $this->assertSame($first->password, $second->password, 'A senha não é redefinida na reexecução.');
        $this->assertSame($first->name, $second->name, 'O nome não é sobrescrito na reexecução.');
        $this->assertSame($first->updated_at, $second->updated_at);
        $this->assertSame($afterFirst, $this->snapshot(), 'Execução inerte não escreve nada (nem auditoria).');
    }

    /**
     * `T-SA-02` — e-mail existente com **outro papel** aborta sem alterar nada:
     * o comando não converte usuário existente em `superadmin`.
     */
    public function test_t_sa_02_email_existente_com_outro_papel_aborta_sem_alterar(): void
    {
        $email = $this->uniqueEmail('admin-existente');
        $hash = Hash::make('Senha-Do-Admin-123');

        User::create([
            'company_id' => null,
            'group_id' => null,
            'name' => 'Administrador Legado',
            'email' => $email,
            'password' => $hash,
            'role' => 'admin',
            'status' => 'active',
            'must_change_password' => false,
        ]);

        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $this->passwordFile()]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('já pertence a um usuário com papel', Artisan::output());

        $row = $this->userRow($email);
        $this->assertSame('admin', (string) $row->role, 'Papel preservado: sem escalada de privilégio.');
        $this->assertSame($hash, $row->password, 'Senha preservada: o comando não redefine senha de usuário existente.');
        $this->assertSame(0, (int) $row->must_change_password);
        $this->assertSame($before, $this->snapshot(), 'Abortar não pode escrever nada.');
    }

    /**
     * Registro **removido** (soft delete) com o mesmo e-mail: o índice único de
     * `users.email` não ignora descartados, logo criar falharia. O comando aborta
     * com diagnóstico e **não** restaura nem sobrescreve (`I-2`/`RG-3`).
     */
    public function test_t_sa_02_email_removido_aborta_sem_restaurar(): void
    {
        $email = $this->uniqueEmail('removido');

        User::create([
            'company_id' => null,
            'group_id' => null,
            'name' => 'Superadmin Removido',
            'email' => $email,
            'password' => Hash::make('Senha-Removida-123'),
            'role' => 'superadmin',
            'status' => 'active',
            'must_change_password' => true,
        ]);

        DB::table('users')->where('email', $email)->update(['deleted_at' => now()]);

        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $this->passwordFile()]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('removido', Artisan::output());
        $this->assertSame($before, $this->snapshot(), 'Nada é criado, restaurado ou alterado.');

        $row = $this->userRow($email);
        $this->assertNotNull($row->deleted_at, 'O registro removido continua removido.');
        $this->assertSame(1, DB::table('users')->where('email', $email)->count(), 'Nenhuma linha duplicada é criada.');
    }

    // ------------------------------------------------------------------- T-SA-03

    /**
     * `T-SA-03`/`I-7` — a senha **não** aparece em stdout, em
     * `Artisan::output()` nem em `audit_log`, e o arquivo do canal
     * `--password-file` tem modo `0600`.
     */
    public function test_t_sa_03_senha_nao_aparece_na_saida_nem_no_log(): void
    {
        $email = $this->uniqueEmail();
        $password = 'Senha-Unica-G3-' . bin2hex(random_bytes(4));
        $file = $this->passwordFile($password);

        $this->assertSame(0o600, fileperms($file) & 0o777, 'O canal --password-file exige modo 0600.');

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $file]);
        $output = Artisan::output();

        $this->assertSame(0, $exit, $output);
        $this->assertStringNotContainsString($password, $output, 'A senha não pode aparecer na saída do comando.');

        $audit = $this->lastSystemAudit();
        $this->assertNotNull($audit);
        $this->assertStringNotContainsString($password, (string) $audit->after_json);
        $this->assertStringNotContainsString($password, (string) $audit->before_json);

        $row = $this->userRow($email);
        $this->assertNotSame($password, $row->password, 'A senha nunca é gravada em texto claro.');
        $this->assertTrue(Hash::check($password, $row->password));
    }

    /**
     * `I-7` — arquivo de senha com modo diferente de `0600` é recusado **antes**
     * de qualquer escrita.
     */
    public function test_t_sa_03_arquivo_com_modo_diferente_de_0600_e_recusado(): void
    {
        $email = $this->uniqueEmail();
        $file = $this->passwordFile(self::PASSWORD, 0o644);
        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $file]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('0600', Artisan::output());
        $this->assertSame(0, DB::table('users')->where('email', $email)->count());
        $this->assertSame($before, $this->snapshot());
    }

    /**
     * `I-7` — arquivo de senha **dentro** do repositório é recusado (nada de
     * segredo versionável), mesmo com modo correto.
     */
    public function test_t_sa_03_arquivo_dentro_do_repositorio_e_recusado(): void
    {
        $email = $this->uniqueEmail();
        $path = base_path('.g3-senha-' . bin2hex(random_bytes(6)) . '.secret');

        file_put_contents($path, self::PASSWORD . "\n");
        chmod($path, 0o600);
        clearstatcache(true, $path);

        $before = $this->snapshot();

        try {
            $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $path]);
        } finally {
            @unlink($path);
        }

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('dentro do repositório', Artisan::output());
        $this->assertSame(0, DB::table('users')->where('email', $email)->count());
        $this->assertSame($before, $this->snapshot());
    }

    /**
     * `DG-02`/`I-7` — sem canal de senha o comando **não** inventa senha (falha);
     * com os dois canais a entrada é ambígua e também é recusada.
     */
    public function test_t_sa_03_senha_ausente_ou_ambigua_e_recusada(): void
    {
        $email = $this->uniqueEmail();
        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('Senha inicial obrigatória', Artisan::output());
        $this->assertSame($before, $this->snapshot(), 'Sem canal de senha nada é escrito.');

        $exit = Artisan::call(self::COMMAND, [
            '--email' => $email,
            '--password-file' => $this->passwordFile(),
            '--password-stdin' => true,
        ]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('apenas um canal', Artisan::output());
        $this->assertSame($before, $this->snapshot(), 'Entrada ambígua nada escreve.');
    }

    /**
     * Canal `--password-stdin`: o leitor remove **apenas** o terminador de linha
     * (espaços internos da senha são preservados) e recusa vazio/curto.
     */
    public function test_t_sa_03_canal_stdin_preserva_espacos_internos_e_recusa_senha_curta(): void
    {
        $stream = fopen('php://temp', 'w+b');
        fwrite($stream, "  S3nha com espaco  \n");
        rewind($stream);

        try {
            $this->assertSame('  S3nha com espaco  ', SuperAdminCredentials::fromStream($stream));
        } finally {
            fclose($stream);
        }

        $short = fopen('php://temp', 'w+b');
        fwrite($short, "curta\n");
        rewind($short);

        try {
            $this->expectException(RuntimeException::class);
            $this->expectExceptionMessage('Senha inicial curta');

            SuperAdminCredentials::fromStream($short);
        } finally {
            fclose($short);
        }
    }

    // ------------------------------------------------------------------- T-SA-04

    /**
     * `T-SA-04`/`I-4` — o comando cria **apenas** o usuário: nenhuma empresa,
     * nenhum grupo, nenhuma concessão, nenhum serviço e nenhum vínculo de empresa.
     * Tenants pré-existentes ficam intactos (isolamento multiempresa).
     */
    public function test_t_sa_04_nao_cria_empresa_grupo_concessao_nem_servico(): void
    {
        $company = $this->createIsolationCompany('G3 tenant');

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil G3 ' . uniqid(),
            'is_active' => true,
        ]);

        $module = Module::query()->firstOrCreate(
            ['slug' => 'operacional'],
            ['name' => 'Operacional', 'is_active' => true]
        );

        $grant = GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $module->id,
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);

        $before = $this->snapshot();
        $email = $this->uniqueEmail();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $this->passwordFile()]);

        $this->assertSame(0, $exit, Artisan::output());

        $after = $this->snapshot();
        $this->assertSame($before['users'] + 1, $after['users']);
        $this->assertSame($before['companies'], $after['companies'], 'G-3 não cria empresa.');
        $this->assertSame($before['groups'], $after['groups'], 'G-3 não cria grupo.');
        $this->assertSame($before['grants_live'], $after['grants_live'], 'G-3 não cria nem reativa concessão.');
        $this->assertSame($before['grants_revoked'], $after['grants_revoked'], 'G-3 não revoga concessão.');
        $this->assertSame($before['company_access'], $after['company_access'], 'G-3 não vincula o ator a empresa.');
        $this->assertSame($before['company_services'], $after['company_services'], 'G-3 não habilita serviço.');

        $row = $this->userRow($email);
        $this->assertNull($row->company_id);
        $this->assertNull($row->group_id);
        $this->assertSame(0, DB::table('user_company_access')->where('user_id', $row->id)->count());

        // O tenant pré-existente continua exatamente como estava.
        $this->assertSame(1, DB::table('groups')->where('id', $group->id)->where('company_id', $company->id)->count());
        $this->assertSame(1, DB::table('group_module_permissions')->where('id', $grant->id)->whereNull('deleted_at')->count());
        $this->assertDatabaseHas('group_module_permissions', [
            'id' => $grant->id,
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);
    }

    // ------------------------------------------------------- T-NI-02 (`I-5`)

    /**
     * `T-NI-02` — em `production` **sem** `--force` o comando devolve `FAILURE` e
     * não escreve nada; com `--force` executa normalmente.
     */
    public function test_t_sa_05_producao_sem_force_falha_e_nao_escreve(): void
    {
        $email = $this->uniqueEmail();
        $file = $this->passwordFile();
        $before = $this->snapshot();

        $this->app['env'] = 'production';

        try {
            $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $file]);

            $this->assertSame(1, $exit);
            $this->assertStringContainsString('--force', Artisan::output());
            $this->assertSame($before, $this->snapshot(), 'I-5: produção sem --force não escreve.');

            $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $file, '--force' => true]);

            $this->assertSame(0, $exit, Artisan::output());
        } finally {
            $this->app['env'] = 'testing';
        }

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'role' => 'superadmin',
            'must_change_password' => true,
        ]);
    }

    /**
     * `--dry-run` é o ensaio do degrau: não escreve, não lê a senha (logo funciona
     * sem canal de senha) e é permitido até em produção — é o que torna a
     * pré-checagem de `ERR-01-P11` possível.
     */
    public function test_t_sa_05_dry_run_nao_escreve_e_nao_le_a_senha(): void
    {
        $email = $this->uniqueEmail();
        $before = $this->snapshot();

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--dry-run' => true]);
        $output = Artisan::output();

        $this->assertSame(0, $exit, $output);
        $this->assertStringContainsString('Simulação', $output);
        $this->assertSame($before, $this->snapshot(), 'Simulação não escreve nada.');
        $this->assertSame(0, DB::table('users')->where('email', $email)->count());

        $this->app['env'] = 'production';

        try {
            $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--dry-run' => true]);

            $this->assertSame(0, $exit, Artisan::output());
        } finally {
            $this->app['env'] = 'testing';
        }

        $this->assertSame($before, $this->snapshot());
    }

    // ------------------------------------------------------ `G-4` (por ausência)

    /**
     * `G-4`/`RG-3` — o comando **não** oferece opção de remoção, revogação,
     * restauração ou redefinição de senha, e uma opção inexistente é rejeitada
     * pelo console antes de qualquer escrita.
     */
    public function test_g_4_nao_expoe_opcoes_de_remocao_ou_revogacao(): void
    {
        $definition = Artisan::all()[self::COMMAND]->getDefinition();

        foreach (['prune', 'revive-revoked', 'reset-password', 'password', 'restore'] as $forbidden) {
            $this->assertFalse($definition->hasOption($forbidden), 'G-4: opção não pode existir: --' . $forbidden);
        }

        $this->assertTrue($definition->hasOption('password-file'));
        $this->assertTrue($definition->hasOption('password-stdin'));

        $email = $this->uniqueEmail();
        $before = $this->snapshot();

        $rejected = false;

        try {
            $exit = Artisan::call(self::COMMAND, [
                '--email' => $email,
                '--prune' => true,
                '--password-file' => $this->passwordFile(),
            ]);

            $rejected = $exit !== 0;
        } catch (ConsoleRuntimeException $exception) {
            $this->assertStringContainsString('prune', $exception->getMessage());
            $rejected = true;
        } catch (Throwable $exception) {
            $rejected = true;
        }

        $this->assertTrue($rejected, 'O console deveria rejeitar --prune (opção inexistente).');
        $this->assertSame(0, DB::table('users')->where('email', $email)->count());
        $this->assertSame($before, $this->snapshot());
    }

    // --------------------------------------------------------- `I-8` (atomicidade)

    /**
     * `I-8` — falha depois da criação do usuário (aqui, na auditoria) **reverte**
     * a criação: nenhum estado parcial silencioso.
     */
    public function test_i_8_falha_na_auditoria_reverte_a_criacao_do_usuario(): void
    {
        $email = $this->uniqueEmail();
        $before = $this->snapshot();

        $this->app->instance(AuditLogService::class, new class extends AuditLogService
        {
            public function log(
                ?int $userId,
                ?int $companyId,
                string $action,
                Request $request,
                string $entity = 'auth',
                ?int $entityId = null,
                ?array $before = null,
                ?array $after = null,
                string $origin = self::ORIGIN_API
            ): void {
                throw new RuntimeException('falha simulada na auditoria');
            }
        });

        $exit = Artisan::call(self::COMMAND, ['--email' => $email, '--password-file' => $this->passwordFile()]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('falha simulada na auditoria', Artisan::output());
        $this->assertSame(0, DB::table('users')->where('email', $email)->count(), 'I-8: sem estado parcial.');
        $this->assertSame($before, $this->snapshot());
    }
}
