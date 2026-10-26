# GRAF-COR-R2 — Relatório de entrega: remoção da exposição do módulo Contratos na navegação comercial

| Item | Valor |
|---|---|
| SPEC | **GRAF-COR-R2** — Correção controlada da exposição indevida de Contratos |
| Origem | Engenharia GPROS Gráfica (autorização do Gerente para a correção R2) |
| Referências | GRAF-AUD-01 (inventário de herança), GRAF-COR-R1 (seeder raiz neutralizado), M3.2 (provisionamento oficial), M3.3 (bootstrap SaaS) |
| Data da execução | 14 de outubro de 2026 |
| Produto | GPROS Gráfica |
| Natureza da entrega | **Alteração de código, não commitada.** 3 arquivos rastreados modificados, 1 arquivo rastreado removido, 1 teste novo e este relatório |
| Escopo funcional | Navegação comercial (`modules` nível 2 filho de `comercial`) e página placeholder `/comercial/contratos` |
| Head no início e no fim | `06ed875` (branch `main`) — **sem commit, sem push, sem deploy** |
| Ambiente de validação | runner Docker efêmero (`gpros-grafica-runtime:local`) contra banco descartável `gpros_sanit` (contêiner `gpros_sanit_mysql`, rede `gpros_sanit_network`, sem porta publicada) |
| Status | Implementado, testado e documentado. **STOP final respeitado** (aguardando avaliação da Engenharia e QA do Gerente) |

## 1. Resumo da implementação

O módulo **Contratos** aparecia como **item independente** do agrupador **Comercial** na navegação, apontando para a página placeholder `/comercial/contratos` (7 linhas, sem imports, sem consumidores e sem função de negócio). A correção foi aplicada **na origem do dado**, não no frontend:

1. **`CoreModuleSeeder`** (único ponto do fluxo oficial que grava a tabela `modules`) passou a declarar `'active' => false` no registro `contracts`, e o mapeamento genérico passou de `'is_active' => true` para **`'is_active' => $module['active'] ?? true`** — ou seja, todos os demais módulos continuam ativos e apenas `contracts` é provisionado **fora da navegação**.
2. **Página placeholder removida**: `frontend/app/(main)/comercial/contratos/page.tsx` e o diretório `frontend/app/(main)/comercial/contratos/` foram excluídos, do modo com que o App Router deixa de resolver a rota (404). **Nenhum redirecionamento** foi criado para tela sem equivalência funcional comprovada.
3. **Nada foi excluído do domínio**: o registro em `modules` permanece íntegro (mesmo `slug`, `name` = "Contratos", `parent_id` = `comercial`, `level` = 2, `route` = `/comercial/contratos`, `icon` = `file-text`, `order` = 3, `role_required` = `null`, `is_permissionable` = `true`) e as funcionalidades `contracts.cadastro`, `contracts.servicos` e `contracts.aditivos` continuam **ativas**. Não houve remoção de permissões, vínculos, templates, tabelas, models, controllers, rotas ou serviços.

A distinção decisiva do diagnóstico: a **aba de contratos do cliente** (dentro do cadastro/detalhamento do cliente) é um recurso **separado** e **não dependia** do módulo `contracts` — seus endpoints usam `module.permission:clients.cadastro`. Por isso a exposição do item de menu pôde ser removida sem qualquer perda funcional.

**Nenhum arquivo do frontend de navegação foi alterado**: a árvore de menu é montada no backend (`MenuService::getUserMenu`) e entregue por API, logo a correção no seeder é suficiente e evita duplicar regra no cliente.

## 2. Diagnóstico confirmado

| # | Constatação | Evidência |
|---|---|---|
| 1 | `is_active` é o sinalizador de exposição da navegação | `backend/app/Modules/Permissions/Services/MenuService.php:27` — `Module::where('is_active', true)` (linhas 78 e 155 aplicam o mesmo critério a serviços/funcionalidades) |
| 2 | O item independente existia porque o seeder forçava `is_active = true` para **todos** os módulos | `CoreModuleSeeder::run()` gravava `'is_active' => true` fixo no `updateOrCreate` de cada módulo |
| 3 | O `CoreModuleSeeder` é o caminho oficial | `CoreProvisionSeeder::run()` linha 80 — `$this->call(CoreModuleSeeder::class)` (acionado por `php artisan gpros:provision-core`) |
| 4 | O contrato do cliente **não** depende do módulo `contracts` | `ClientContractController`/`ClientContractService` protegidos por `module.permission:clients.cadastro`; o frontend consome `frontend/services/clientContractService.ts` → `/clients/{clientId}/contracts` e `/client-contracts/{id}` |
| 5 | O item de menu só servia à rota placeholder | a página removida tinha 7 linhas, zero imports e zero consumidores no frontend |
| 6 | Templates e grupos permanecem íntegros | `GroupTemplateSeeder` resolve por `slug` sem filtrar `is_active`; `CoreProvisionSeeder::provisionGroupPermissions()` concede módulos `is_active = true` + `is_permissionable = true` e é idempotente |

## 3. Arquivos alterados nesta entrega

### 3.1 Criados

| Arquivo | Linhas | Papel |
|---|---|---|
| `backend/tests/Feature/ContractsExposureRemovalTest.php` | 731 | 7 casos de integração da SPEC §5 (menu, placeholder, aba do cliente, permissões/estrutura de contratos, provisionamento, não regressão de R1/R3) |
| `docs/reports/GRAF-COR-R2-relatorio-entrega.md` | este arquivo | Relatório de entrega |

### 3.2 Modificados

| Arquivo | Alteração | Observação |
|---|---|---|
| `backend/database/seeders/CoreModuleSeeder.php` | `'active' => false` no registro `contracts`, mapeamento `'is_active' => $module['active'] ?? true` e docblock da SPEC | Delta efetivo R2: 3 hunks |
| `backend/tests/Feature/CoreSaasBootstrapTest.php` | Teste-pin do bootstrap atualizado (Contratos fora da navegação) + helpers `menuRoutes()` e `menuChildSlugs()` | +71/-6 |
| `backend/tests/Unit/CoreContractStructureTest.php` | Teste-pin de estrutura reescrito (rótulo/rota preservados, exposição removida) e teste do placeholder movido para método próprio | +94/-26 (inclui hunks pré-existentes de R1/M4.1) |

### 3.3 Removido

| Arquivo | Linhas | Conteúdo |
|---|---|---|
| `frontend/app/(main)/comercial/contratos/page.tsx` (+ diretório `comercial/contratos/`) | 7 | Placeholder sem função (`export default function Page()` com `<h1>Contratos</h1>`) |

### 3.4 Conferido e **não** modificado

`MenuService` · `MenuController` · `Module` (model) · `CoreProvisionSeeder` · `CoreAvailableServicesSeeder` · `GroupTemplateSeeder` · `GroupModulePermission` (model/seeder) · `ClientContractController` · `ClientContractService` · `ClientContract`/`ClientContractService` (models) · rotas `clients/{id}/contracts` e `client-contracts/{id}` · `ModuleSeeder` e `ModuleFixSeeder` legados · migrations (`migrations-core/**`) · demais arquivos de `frontend/**`.

## 4. Diff das alterações (saída real do Git)

### 4.1 `CoreModuleSeeder` — hunks da R2

```diff
@@ -74,6 +100,9 @@
             'icon' => 'file-text',
             'order' => 3,
             'role_required' => null,
+            // SPEC GRAF-COR-R2 §4.1 — cadastro preservado; navegação independente
+            // removida (`MenuService` só expõe módulos com `is_active = true`).
+            'active' => false,
         ],

@@ -192,7 +224,9 @@ public function run(): void
                     'icon' => $module['icon'],
                     'order' => $module['order'],
                     'role_required' => $module['role_required'],
-                    'is_active' => true,
+                    // SPEC GRAF-COR-R2 §4.1 — módulos sem `active` continuam ativos;
+                    // apenas `contracts` é provisionado fora da navegação.
+                    'is_active' => $module['active'] ?? true,
                 ]
             );
```

O docblock da classe recebeu o bloco explicativo da SPEC (`§4.1`), registrando que o registro permanece íntegro e que a reversão é a troca de um único valor.

> Observação de escopo: o mesmo arquivo contém, **pré-existentes no working tree**, hunks da SPEC M4.1 (módulo `demands` e funcionalidade `demands.levantamento`) e da R1. Eles **não** fazem parte desta entrega e não foram tocados por ela.

### 4.2 Página removida

```diff
diff --git a/frontend/app/(main)/comercial/contratos/page.tsx b/frontend/app/(main)/comercial/contratos/page.tsx
deleted file mode 100644
index f1456bf..0000000
--- a/frontend/app/(main)/comercial/contratos/page.tsx
+++ /dev/null
@@ -1,7 +0,0 @@
-export default function Page() {
-  return (
-    <div style={{ padding: 20 }}>
-      <h1>Contratos</h1>
-    </div>
-  )
-}
```

Confirmado por `ls -la frontend/app/(main)/comercial/`: restaram apenas `clientes/`, `demandas/` e `oportunidades/` — o diretório `contratos/` deixou de existir.

### 4.3 Testes-pin atualizados

`CoreSaasBootstrapTest` (SPEC M3.3 §1 → GRAF-COR-R2 §4.1):

```diff
-        $this->assertContains('contracts', $slugs);
+        $this->assertNotContains('contracts', $slugs, 'Contratos não deve aparecer como módulo independente.');
+        $this->assertNull($this->menuNode($menuTree, 'contracts'));
+        $this->assertNotContains('/comercial/contratos', $this->menuRoutes($menuTree));
+        $this->assertSame(['clients', 'demands'], $this->menuChildSlugs($menuTree, 'comercial'));
+
+        $contractsModule = Module::query()->where('slug', 'contracts')->firstOrFail();
+        $this->assertSame('Contratos', $contractsModule->name);
+        $this->assertSame('/comercial/contratos', $contractsModule->route);
+        $this->assertFalse((bool) $contractsModule->is_active);
```

`CoreContractStructureTest`: o método foi renomeado para `test_contracts_module_keeps_the_contratos_label_outside_the_navigation()` e passou a exigir `'active' => false` no registro `contracts`; a verificação da página placeholder saiu para `test_contracts_placeholder_page_was_removed_and_has_no_replacement()`, que usa `assertFileDoesNotExist()` + `assertDirectoryDoesNotExist()`.

## 5. Preservação comprovada (nada foi perdido)

| Ativo | Situação após a correção | Como foi verificado |
|---|---|---|
| Registro `modules.contracts` | Íntegro: `slug`, `name` = "Contratos", `parent_id` = `comercial`, `level` = 2, `route` = `/comercial/contratos`, `icon` = `file-text`, `order` = 3, `role_required` = `null`, `is_permissionable` = `true`; apenas `is_active` = `false` | `CoreSaasBootstrapTest` (consulta real ao banco) e `CoreContractStructureTest` (leitura do seeder) |
| Funcionalidades `contracts.cadastro` / `contracts.servicos` / `contracts.aditivos` | Mantidas e **ativas** (nível 3) | `CoreModuleSeeder::FUNCTIONALITIES` (`is_active => true` preservado para funcionalidades) + teste de permissões/estrutura |
| Aba de contratos do cliente | Funcional e sem dependência do item de menu: `frontend/services/clientContractService.ts` preservado com os endpoints `/clients/{clientId}/contracts` e `/client-contracts/{id}`; a página do cliente mantém o import `@/services/clientContractService` e a aba `'contratos'` | `ContractsExposureRemovalTest::test_placeholder_page_was_removed_while_the_client_contracts_tab_remains` |
| Rotas de API de contratos do cliente | Inalteradas e registradas (`GET/POST /clients/{id}/contracts`, `PUT /client-contracts/{id}`) | `ContractsExposureRemovalTest::test_client_contracts_tab_remains_functional_without_the_navigation_item` (via `Route::getRoutes()` + chamada autenticada) |
| Tabelas/models de contratos | Nenhuma migration criada, alterada ou removida | `git status` (nenhum arquivo em `migrations-core/` ou `migrations/`) |
| Grupos, permissões e templates | Preservados: nenhum `group_module_permissions` ou `group_templates` é apagado; `GroupTemplateSeeder` resolve por `slug` sem filtrar `is_active`; o provisionamento continua concedendo os módulos ativos | `ContractsExposureRemovalTest::test_contracts_registration_permissions_and_structure_are_preserved` |
| Demais itens da navegação comercial | "Clientes" e "Demandas comerciais" continuam na mesma ordem (`['clients', 'demands']`), com o Comercial no mesmo nível/ordem | `$this->assertSame(['clients', 'demands'], $this->menuChildSlugs($menuTree, 'comercial'))` |
| Provisionamento oficial | Continua funcional e **idempotente** (dois provisionamentos consecutivos não alteram a fotografia de `modules`) | `ContractsExposureRemovalTest::test_official_provisioning_remains_functional_and_idempotent` |
| Correções R1 e R3 | Preservadas (seeder raiz inerte; autorização por empresa intacta) | `ContractsExposureRemovalTest::test_r1_and_r3_corrections_remain_preserved` |

## 6. Testes executados (resultados reais)

Runner: `docker run --rm --network gpros_sanit_network --env-file <fora do repositório> -e APP_ENV=testing -v backend:/var/www/html -v frontend:/var/www/frontend:ro gpros-grafica-runtime:local php vendor/bin/phpunit ...` (PHP 8.3.33, PHPUnit 11.5.55).

### 6.1 Teste novo da SPEC — `backend/tests/Feature/ContractsExposureRemovalTest.php`

```
.......                                                             7 / 7 (100%)
Time: 00:03.731, Memory: 42.50 MB
OK (7 tests, 93 assertions)
```

Casos cobertos (nomes reais dos métodos):

1. `test_contracts_is_not_exposed_as_an_independent_commercial_navigation_item`
2. `test_remaining_navigation_items_are_preserved`
3. `test_placeholder_page_was_removed_while_the_client_contracts_tab_remains`
4. `test_client_contracts_tab_remains_functional_without_the_navigation_item`
5. `test_contracts_registration_permissions_and_structure_are_preserved`
6. `test_official_provisioning_remains_functional_and_idempotent`
7. `test_r1_and_r3_corrections_remain_preserved`

Nenhuma migration/seeder é executada em banco persistente: o teste usa `DatabaseTransactions` e provisiona sempre no banco descartável da suíte.

### 6.2 Testes-pin e vizinhança

```
OK (34 tests, 386 assertions)
```

(`CoreSaasBootstrapTest`, `CoreContractStructureTest`, `PermissionsModuleTest`, `ClientCreationTest`)

### 6.3 Suíte completa (`tests/Unit` + `tests/Feature`)

```
............................................................... 126 / 126 (100%)
Time: 00:17.999, Memory: 56.50 MB
OK (126 tests, 947 assertions)
```

**Zero falhas, zero erros, zero regressões.**

## 7. Ambiente de validação (isolado)

| Item | Valor |
|---|---|
| Imagem | `gpros-grafica-runtime:local` |
| Rede | `gpros_sanit_network` (`internal`, sem porta publicada) |
| Banco | `gpros_sanit` no contêiner `gpros_sanit_mysql` (MySQL 8.0) |
| Credenciais | arquivo temporário fora do repositório (`/private/tmp/gpros-r2/runner.env`, modo `600`), nunca versionado |
| APP_ENV | `testing` |

Prova de isolamento (leitura da configuração efetiva dentro do contêiner, sem tocar o banco):

```
env=testing connection=mysql database=gpros_sanit host=gpros_sanit_mysql
```

Nenhuma migration e nenhum seeder foram executados em banco persistente, e nenhuma credencial foi gravada em arquivo versionado.

## 8. Estado do Git (antes e depois)

- Head antes: `06ed875` — `feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)`.
- Head depois: `06ed875` (**inalterado**) — sem commit, sem push, sem deploy, sem tag, sem alteração em `origin`.
- Branch: `main`. `origin/main` permanece em `f2af7b1` (baseline).

Delta desta entrega (R2):

```
 M backend/database/seeders/CoreModuleSeeder.php
 M backend/tests/Feature/CoreSaasBootstrapTest.php
 M backend/tests/Unit/CoreContractStructureTest.php
 D frontend/app/(main)/comercial/contratos/page.tsx
?? backend/tests/Feature/ContractsExposureRemovalTest.php
?? docs/reports/GRAF-COR-R2-relatorio-entrega.md
```

O working tree contém, **além da R2**, trabalho de outros workstreams já presente antes desta tarefa e **não atribuível a esta entrega**: `backend/app/Modules/Clients/Services/ClientService.php`, `backend/app/Modules/Company/Routes/api.php`, `backend/bootstrap/app.php`, `backend/database/seeders/DatabaseSeeder.php`, `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx`, `frontend/components/layout/Sidebar.tsx` (ícone `demands`, M4.1), `backend/app/Modules/Demands/**`, `backend/app/Http/Middleware/EnsureCompanyAdmin.php`, `frontend/app/(main)/comercial/demandas/**`, `frontend/services/commercialDemandService.ts`, a migration `2026_10_12_162929_create_commercial_demands_table.php`, os testes `ClientCreationTest`, `CommercialDemandsTest`, `CompanyServiceAuthorizationTest`, `DatabaseSeederNeutralizationTest` e os relatórios `GRAF-AUD-01`, `GRAF-COR-R1`, `GRAF-COR-R3-A`, `GRAF-COR-R3-B`, `M4.1`.

## 9. Riscos residuais e mitigações

| # | Risco | Avaliação | Mitigação / contorno |
|---|---|---|---|
| 1 | Reexposição por caminho legado | `ModuleSeeder` (legado) insere `contracts` **sem** declarar `is_active`, e a coluna tem `default(true)` (`migrations-core/2026_04_22_160004_create_modules_table.php:17`); `ModuleFixSeeder` também remapeia a rota do slug | Ambos estão **inertes**: `DatabaseSeeder` é no-op desde a R1 e o provisionamento oficial (`gpros:provision-core`) só chama `CoreModuleSeeder`. Uso seria deliberado e explícito (`db:seed --class=...`). Coberto por `ContractsExposureRemovalTest::test_r1_and_r3_corrections_remain_preserved` e `DatabaseSeederNeutralizationTest` |
| 2 | Necessidade futura de reexpor Contratos | Baixo impacto: reversão é trocar um único valor (`'active' => true`) — ou receber autorização explícita, conforme o próprio desenho aplicado | Documentado no docblock do seeder e neste relatório |
| 3 | Aba de contratos do cliente afetada | Nulo: o recurso é independente do módulo de navegação | Testes 3, 4 e 5 do novo arquivo exercitam aba, rotas, permissões e estrutura |
| 4 | Link órfão para a página removida | Nenhum: a busca por `/comercial/contratos` em `app/`, `components/`, `contexts/`, `hooks/`, `lib/`, `services/`, `styles/`, `types/` retorna **zero** ocorrências fora de testes | `ContractsExposureRemovalTest` (teste 3) faz a varredura recursiva ignorando `node_modules`/`.next` |
| 5 | Usuário com URL antiga em favoritos | Esperado pelo escopo: a rota deixa de existir (404) — comportamento desejado, sem redirect artificial | Alinhado à SPEC §4.2 |
| 6 | Coexistência com o trabalho não commitado de outros workstreams | O mesmo arquivo `CoreModuleSeeder.php` carrega hunks da M4.1 | Escopo declarado na §4.1; nenhum arquivo de outro workstream foi tocado pela R2 |

## 10. Pendências para QA / Engenharia

1. **Validação visual manual** (não automatizável pela suíte): abrir o sistema com um usuário comum e confirmar que o agrupador **Comercial** exibe somente "Clientes" e "Demandas comerciais" (sem "Contratos"), e que `GET /api/v1/menu` não traz nó/rota de contratos.
2. **Roteiro funcional da aba de contratos**: abrir `Clientes → detalhe do cliente → aba "Contratos"`, criar, editar e excluir um contrato, confirmando que nada regrediu.
3. **Decisão do Gerente sobre a consolidação no Git**: a entrega está **não commitada**; o commit (e o eventual `push`) depende de autorização explícita.
4. **Ambiente do cliente / provisionamento novo**: quando um ambiente novo for provisionado, vale conferir visualmente o menu após o `gpros:provision-core` (esperado por construção + testado em suíte).
5. **Interação com M4.1**: o módulo `demands` aparece no menu por ser entrega de outro workstream; se a Engenharia quiser separar as entregas no versionamento, os hunks precisam ser selecionados por hunk (`git add -p`) no `CoreModuleSeeder.php`.

## 11. Registro de ferramentas de análise (CodeGraph)

Conforme `AGENTS.md`, a análise de fluxo/dependências foi iniciada pela ferramenta de **CodeGraph**, com a seguinte contingência declarada:

- A ferramenta MCP `mcp__codegraph.codegraph_explore` **não estava disponível** neste cliente; a descoberta foi executada pelo **CLI** `codegraph` (v1.4.1, `codegraph explore` / `codegraph status`) direto no repositório, seguindo a instrução de contingência do `AGENTS.md`.
- Verificação de frescor do índice: `codegraph status` → **299 arquivos, 3.454 nós, 6.323 arestas, DB 10,65 MB, journal WAL** — índice coerente com o working tree atual; **não foi necessário** executar `codegraph sync`.
- Alvos consultados no índice: `CoreModuleSeeder`, `MenuService::getUserMenu`, `CoreProvisionSeeder`, `ClientContractController`, `ClientContractService`, `clientContractService.ts`, `MenuController`, rotas do módulo Clients e o agrupador `comercial`.
- Complementação pontual com leitura direta e busca convencional (`grep`/`read_files`) apenas para confirmar detalhes fora do índice (default de `is_active` na migration, mapeamentos do `ModuleFixSeeder`, conteúdo do placeholder).

## 12. STOP

Entrega concluída no escopo autorizado: implementação, testes automatizados reais (7 novos casos + suíte completa verde), documentação e registro da contingência de ferramentas. **Não houve commit, push, deploy, tag ou qualquer alteração em `origin`.** Aguardando avaliação da Engenharia e o QA do Gerente.




