# Architecture Pattern

## Layers
- `Application/Actions`: camada HTTP (entrada/saída), valida request, lê `token_data`, chama service/use case, mapeia status code.
- `Application/Services`: orquestra fluxos e coordena regras entre use cases/repositórios.
- `Application/UseCases`: regra de negócio de um fluxo específico (um caso de uso por classe).
- `Domain/Repositories`: contratos de persistência.
- `Infrastructure/Persistence`: implementação concreta de banco.

## Action Standard
- Toda Action deve `extends App\Application\Actions\Action`.
- Implementar somente `protected function action(): Response`.
- Usar `respondWithData(...)` para respostas JSON padronizadas.
- Não acessar PDO/SQL direto dentro de Action.

## Use Case Standard
- Nome: `<Verbo><Entidade>UseCase`.
- Método principal: `execute(...)` com parâmetros explícitos.
- Regras do fluxo ficam no use case (validações de negócio, defaults, orquestração).
- Exceções de negócio do fluxo ficam ao lado do use case.

## Example Implemented
- `Application/UseCases/User/CreateUserUseCase`
  - Verifica duplicidade de login por tenant.
  - Aplica `password_hash`.
  - Persiste via `UserRepositoryInterface`.
- `CreateUserAction` delega ao `UserService`, que delega ao `CreateUserUseCase`.

## Migrations e provisionamento (SPEC M3.2)

- **Caminho operacional:** `database/migrations-core`. `php artisan migrate` (sem `--path`)
  executa apenas esse diretório; `migrate:status`, `migrate:reset`, `migrate:rollback` e
  `make:migration` seguem a mesma política.
- **Caminho histórico congelado:** `database/migrations` (87 migrations) é preservado e
  **recusado** em tempo de execução (`App\Support\Migrations\CoreMigrationPaths`), para que
  migrations exclusivas do Facilities nunca rodem neste produto.
- **Implementação:** `app/Support/Migrations/CoreMigrationPaths.php`,
  `app/Console/Commands/Migrations/*` (registrados em `bootstrap/app.php` com
  `->withCommands([...])`), bindings em `App\Providers\CoreMigrationServiceProvider`.
- **Infraestrutura do framework:** `sessions`, `password_reset_tokens`, `jobs` e `failed_jobs`
  vivem em `2026_10_12_000001_create_core_infrastructure_tables.php` (caminho operacional);
  `cache`/`cache_locks` vieram da M3.1.
- **Provisionamento de desenvolvimento:** `php artisan gpros:provision-core` (idempotente,
  restrito a local/development/testing; senha aleatória gravada fora do repositório, modo 0600).
- Relatório da etapa: `docs/m3_2_nucleo_saas_operacional.md`.

