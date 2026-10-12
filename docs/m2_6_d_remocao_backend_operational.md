# M2.6-D — Remoção do backend Operational Facilities

## Resultado

Módulo backend `app/Modules/Operational` removido. O registro dinâmico de rotas em `bootstrap/app.php` foi preservado; como o arquivo `Routes/api.php` do módulo deixou de existir, a descoberta atual não registra seus endpoints. Nenhum outro módulo funcional foi removido ou adaptado.

## Arquivos excluídos

Foram removidos os 32 arquivos PHP pertencentes ao módulo:

- 4 controllers de implantação, áreas, histórico e tarefas.
- 4 models: `OperationalImplantation`, `ImplantationArea`, `ImplantationHistory` e `ImplantationTask`.
- 12 requests de implantação, áreas e tarefas.
- `Routes/api.php`.
- 11 serviços, validadores e enums do domínio de implantação.

Também foram removidos 17 testes Feature exclusivos que importavam classes do módulo ou verificavam seus endpoints: testes de APIs de implantação, áreas, tarefas e histórico; serviços/domínio; auditoria multiempresa; cobertura de permissões; e o `OperationalImplantationApiTestCase` compartilhado por esses testes. O teste `ModuleFunctionalitySeederTest` foi mantido porque cobre o seeder/permissão preservado e não importa classes nem exige rotas do módulo.

## Referências e rotas

- Busca no backend confirmou ausência de imports `App\Modules\Operational`, classes removidas, `OperationalImplantationApiTestCase` e rotas `operational/implantations`.
- Não foram encontrados consumidores diretos dessas classes em outros módulos, bootstrap, providers ou configurações.
- Nenhuma referência frontend aos endpoints/classes removidos foi encontrada.
- O mecanismo dinâmico de descoberta continua em `backend/bootstrap/app.php`, sem alterações.
- Listagem real do Laravel: **135 rotas totais**, **0** rotas `operational/implantations`.
- Referência anterior M2.3-A: **159 rotas**. A redução de **24 rotas** corresponde ao registro removido do módulo Operational; o arquivo tinha 24 declarações de rotas efetivas. A listagem atual carregou rotas das áreas Auth (11), Clients (39), Company (13), Cpanel (25), Permissions (11), Settings (12), Wizard (7) e WorkSites (11), além de Diagnostic (1).

## Testes e verificações

- `php vendor/bin/phpunit --no-configuration --do-not-cache-result tests/Unit/CoreContractStructureTest.php`: **aprovado — 6 testes, 177 assertions**.
- `php -l backend/bootstrap/app.php`: sem erros.
- `php -l backend/tests/Unit/CoreContractStructureTest.php`: sem erros.
- `php artisan route:list --sort=definition --json` em ambiente isolado (`APP_ENV=testing`, SQLite em memória, cache array, arquivos de cache/views em diretório temporário e logging para stderr): **135 rotas**, sem erro de carregamento e sem rotas de implantação Operational.
- Diretório `backend/app/Modules/Operational` e recursos internos: ausentes.
- Os únicos arquivos temporários da listagem foram armazenados fora do repositório e removidos ao final.
- Nenhuma migration, seeder, tabela, foreign key ou operação de banco foi executada/modificada. Não foram iniciados serviços ou containers.
- Não houve execução de Feature tests dependentes de banco.

## Dependências Facilities legadas para etapa posterior

Foram preservadas deliberadamente, sem reconstrução nem adaptação nesta tarefa:

- `backend/app/Modules/Wizard/Services/WizardService.php`: etapa `operacionais` e validações dos catálogos `shift_types`/`scale_types`.
- `backend/app/Modules/Settings/Controllers/ShiftTypeController.php`, `ScaleTypeController.php` e `backend/app/Modules/Settings/Requests/StoreOperationalTypeRequest.php`: gerenciamento dos catálogos operacionais, que pertence ao módulo Settings e não ao diretório removido.
- Frontend Facilities fora das páginas de implantação removidas: telas em `frontend/app/(main)/operacional/`, `frontend/app/(main)/comercial/postos/page.tsx`, configurações de turnos/escalas em `frontend/app/(main)/configuracoes/page.tsx`, uso no wizard `frontend/app/wizard/[step]/page.tsx`, `frontend/services/operationalTypeService.ts` e navegação em `frontend/components/layout/Sidebar.tsx`.
- Menus, módulos, grupos, permissões e serviços nos seeders `ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, `GroupTemplateSeeder`, `GroupModulePermissionSeeder`, `GroupModulePermissionFixSeeder`, `AvailableServicesSeeder` e `PlanSeeder`. O slug `operacional.implantacao` e seu teste de seeder permanecem sem alteração, de acordo com a restrição de preservar permissões/seeders.
- Migrations históricas das tabelas `implantations`, `operational_implantations`, `implantation_areas`, `implantation_tasks` e `implantation_history` permanecem intactas. A migration de unicidade composta em `contracts` também permanece; nenhuma limpeza física do schema foi feita.
- `backend/tests/Feature/CpanelCompanyCreationTest.php` e `WizardModuleTest.php` mantêm assertions sobre a tabela `implantations`; `WorkSiteContractModuleTest.php` conserva um teste relativo ao campo `implantation_status`. São acoplamentos de dados/teste a avaliar na limpeza própria de Facilities.

## Integridade

- Login/autenticação, usuários/grupos, permissões, empresas/multiempresa, auditoria e infraestrutura geral de menu não foram alterados.
- Nenhum outro módulo foi excluído.
- O projeto original `gpros-crm-base` não foi modificado.
- Commit/push: nenhum. O repositório de destino não possui `HEAD` nem remote configurado.
