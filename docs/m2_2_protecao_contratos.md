# M2.2 — Protecao dos contratos tecnicos do nucleo

## Cobertura adicionada

Foi criado `backend/tests/Unit/CoreContractStructureTest.php`, uma suite PHPUnit unitária que lê o código-fonte sem iniciar a aplicação, acessar banco ou executar seeders:

- Confirma registro dos arquivos de rotas Auth, Permissions, Company e Cpanel; verifica existência de todos os arquivos de rotas registrados e das classes `App\...::class` que eles referenciam.
- Verifica limites de middleware em login, logout, `/auth/me`, troca de empresa e `/me/modules`.
- Protege a estrutura existente de relacionamentos `User`–`Company`–`UserCompanyAccess`, sem adicionar regra multiempresa.
- Confirma alias do middleware de permissões, lookup do módulo ativo, delegação ao `PermissionService`, negação 403 e mapeamento de ações `view/create/update/delete`.
- Protege identificadores centrais (`dashboard`, `users`, `settings`, `cpanel`, `manage-companies`, `global-settings`, `users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs`), sem exigir módulos ou itens de menu de Facilities.
- Confirma contrato compartilhado `menuService` → `/me/modules` → `MenuItem` → `AuthContext`/Sidebar, sem congelar entradas atuais do menu.
- Confirma existência e ordem dos seeders centrais, arquivos associados e estrutura inicial de empresa, grupo Admin e vínculo de usuário à empresa.

A verificação de classes de controller cobre somente arquivos efetivamente registrados em `backend/bootstrap/app.php` e `backend/routes/api.php`. Assim, a retirada futura de uma rota exclusiva de Facilities do registro não falha por exigência de manter sua rota.

## Cobertura comportamental existente

Foram identificados testes PHPUnit existentes que cobrem comportamento e não foram duplicados:

- `backend/tests/Feature/AuthModuleTest.php`: login e payload/token, `/auth/me`, requisição sem token (401), troca de empresa, empresa inválida (403) e auditoria.
- `backend/tests/Feature/PermissionsModuleTest.php`: usuário sem permissão (403), persistência/isolamento por empresa, herança e comportamento do menu.
- `backend/tests/Feature/CompanyProfileTest.php`: autorização para alterações de perfil/configuração da empresa.

Esses testes usam `DatabaseTransactions` e precisam de banco de teste configurado com schema disponível. Não foram executados nesta tarefa.

## Ferramentas e comandos

- Backend: PHPUnit 11 declarado em `backend/composer.json`; configuração existente em `backend/phpunit.xml`.
- Frontend: `frontend/package.json` declara lint/build, mas não declara script ou framework de testes. Não foram adicionadas ferramentas nem dependências.
- Executar teste estrutural quando as dependências já estiverem instaladas:

  ```sh
  cd backend
  ./vendor/bin/phpunit tests/Unit/CoreContractStructureTest.php
  ```

- Executar testes comportamentais existentes apenas com ambiente e banco de teste descartável, previamente configurados e confirmados como não produtivos:

  ```sh
  cd backend
  ./vendor/bin/phpunit tests/Feature/AuthModuleTest.php
  ./vendor/bin/phpunit tests/Feature/PermissionsModuleTest.php
  ./vendor/bin/phpunit tests/Feature/CompanyProfileTest.php
  ```

Nenhum desses comandos executa migrations por si, mas os testes de Feature abrem transações e escrevem dados de teste; não os executar com conexão de produção.

## Validacao nesta tarefa

- `php -l backend/tests/Unit/CoreContractStructureTest.php`: passou.
- Os seis metodos de contrato foram exercitados por um shim inline minimo de assertions, sem framework Laravel ou banco; isso nao substitui a execucao via PHPUnit.
- PHPUnit não foi executado: `backend/vendor/bin/phpunit` e `backend/vendor/` não existem. Composer também não está disponível no ambiente.
- Frontend: nenhum runner de testes, configuração Jest/Vitest/Playwright, `node_modules` ou script `test` foi encontrado; não houve instalação.
- Não foram executados testes de Feature, aplicação, migrations ou seeders.
- Alterações limitadas a este teste e a esta documentação; nenhum código funcional, rota, menu, migration ou seeder de produção foi alterado.
