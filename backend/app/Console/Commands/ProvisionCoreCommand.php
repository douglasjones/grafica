<?php

namespace App\Console\Commands;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Permissions\Models\Group;
use Database\Seeders\CoreProvisionSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * SPEC M3.2 §3 — provisionamento mínimo do núcleo SaaS.
 *
 * Cria exclusivamente empresa de teste, usuário administrador de teste, grupo e
 * permissões administrativas, módulos válidos e os registros obrigatórios para o
 * núcleo operar. É idempotente e limitado ao ambiente de desenvolvimento.
 *
 * A senha do administrador é gerada com `Str::password()` (aleatoriedade
 * criptográfica) e gravada em arquivo JSON FORA do repositório, com permissão
 * 0600 — nunca em arquivo versionado e nunca com credencial fixa do legado.
 */
#[AsCommand(name: 'gpros:provision-core')]
class ProvisionCoreCommand extends Command
{
    /** Ambientes em que o provisionamento é permitido. */
    public const ALLOWED_ENVIRONMENTS = ['local', 'development', 'testing'];

    protected $signature = 'gpros:provision-core
        {--company-name=GPROS Gráfica (Teste) : Nome da empresa de teste}
        {--company-cnpj=11222333000181 : CNPJ (válido) da empresa de teste}
        {--admin-name=Administrador de Teste : Nome do usuário administrador de teste}
        {--admin-email=admin@gpros-grafica.test : E-mail do usuário administrador de teste}
        {--credentials-file= : Arquivo JSON de credenciais (obrigatoriamente fora do repositório)}
        {--reset-password : Gera nova senha mesmo quando o usuário já existe}
        {--show-password : Exibe a senha gerada no terminal}';

    protected $description = 'Provisiona o núcleo SaaS (empresa, grupo, administrador, módulos e permissões) — somente em ambiente de desenvolvimento.';

    public function handle(): int
    {
        if (!app()->environment(self::ALLOWED_ENVIRONMENTS)) {
            $this->components->error(sprintf(
                'Provisionamento bloqueado no ambiente "%s". Permitido apenas em: %s.',
                app()->environment(),
                implode(', ', self::ALLOWED_ENVIRONMENTS)
            ));

            return self::FAILURE;
        }

        $email = mb_strtolower(trim((string) $this->option('admin-email')));
        $credentialsFile = $this->credentialsFile();

        $userExists = User::query()->where('email', $email)->exists();
        $generatePassword = !$userExists || (bool) $this->option('reset-password');
        $password = $generatePassword ? Str::password(24) : null;

        $seeder = $this->laravel->make(CoreProvisionSeeder::class, [
            'config' => [
                'company_name' => (string) $this->option('company-name'),
                'company_cnpj' => (string) $this->option('company-cnpj'),
                'admin_name' => (string) $this->option('admin-name'),
                'admin_email' => $email,
                'admin_password' => $password,
            ],
        ]);
        $seeder->setContainer($this->laravel);
        $seeder->setCommand($this);
        $seeder->run();

        $company = Company::withTrashed()->where('cnpj', (string) $this->option('company-cnpj'))->firstOrFail();
        $user = User::query()->where('email', $email)->firstOrFail();
        $group = Group::withTrashed()
            ->where('company_id', $company->id)
            ->where('name', 'Administrador')
            ->firstOrFail();

        if ($password !== null) {
            $this->writeCredentials($credentialsFile, [
                'generated_at' => now()->toIso8601String(),
                'environment' => app()->environment(),
                'company' => ['id' => $company->id, 'name' => $company->name, 'cnpj' => $company->cnpj],
                'user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role],
                'group' => ['id' => $group->id, 'name' => $group->name],
                'password' => $password,
                'note' => 'Credenciais de teste do GPROS Gráfica. Arquivo fora do repositório e com permissão 0600.',
            ]);
        }

        $this->newLine();
        $this->components->info('Provisionamento do núcleo SaaS concluído (idempotente).');
        $this->components->twoColumnDetail('Empresa', sprintf('#%d %s (%s)', $company->id, $company->name, $company->cnpj));
        $this->components->twoColumnDetail('Grupo administrativo', sprintf('#%d %s', $group->id, $group->name));
        $this->components->twoColumnDetail('Administrador', sprintf('#%d %s', $user->id, $user->email));
        $this->components->twoColumnDetail('Módulos ativos', (string) DB::table('modules')->where('is_active', true)->count());
        $this->components->twoColumnDetail('Permissões do grupo', (string) DB::table('group_module_permissions')->where('group_id', $group->id)->whereNull('deleted_at')->count());

        if ($password !== null) {
            $this->components->twoColumnDetail('Credenciais', $credentialsFile);

            if ((bool) $this->option('show-password')) {
                $this->components->twoColumnDetail('Senha gerada', $password);
            }
        } else {
            $this->components->twoColumnDetail('Senha', 'preservada (use --reset-password para gerar nova)');
        }

        return self::SUCCESS;
    }

    /**
     * Resolve o caminho do arquivo de credenciais e garante que ele fique fora
     * do repositório (nunca versionável).
     */
    private function credentialsFile(): string
    {
        $path = trim((string) $this->option('credentials-file'));

        if ($path === '') {
            $path = $this->defaultCredentialsFile();
        }

        $absolute = $this->absolutePath($path);

        if ($this->isInsideRepository($absolute)) {
            throw new RuntimeException(sprintf(
                'O arquivo de credenciais deve ficar FORA do repositório. Recebido: %s (raiz do repositório: %s).',
                $absolute,
                $this->repositoryRoot()
            ));
        }

        return $absolute;
    }

    private function defaultCredentialsFile(): string
    {
        $home = getenv('HOME');

        if (!is_string($home) || trim($home) === '') {
            $home = sys_get_temp_dir();
        }

        return rtrim($home, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . '.config/gpros-grafica-core/core-credentials.json';
    }

    private function absolutePath(string $path): string
    {
        if (str_starts_with($path, DIRECTORY_SEPARATOR)) {
            return $path;
        }

        return rtrim((string) getcwd(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $path;
    }

    private function repositoryRoot(): string
    {
        return dirname(rtrim($this->laravel->basePath(), DIRECTORY_SEPARATOR));
    }

    private function isInsideRepository(string $path): bool
    {
        foreach ([$this->laravel->basePath(), $this->repositoryRoot()] as $root) {
            $root = rtrim($root, DIRECTORY_SEPARATOR);

            if ($root === '' || $root === DIRECTORY_SEPARATOR) {
                continue;
            }

            if ($path === $root || str_starts_with($path, $root . DIRECTORY_SEPARATOR)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function writeCredentials(string $file, array $payload): void
    {
        $directory = dirname($file);

        if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
            throw new RuntimeException(sprintf('Não foi possível criar o diretório de credenciais: %s', $directory));
        }

        $contents = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if ($contents === false || file_put_contents($file, $contents . PHP_EOL) === false) {
            throw new RuntimeException(sprintf('Não foi possível gravar o arquivo de credenciais: %s', $file));
        }

        @chmod($file, 0600);
    }
}
