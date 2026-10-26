# GRAF-BASE-02.2 — INTEGRAÇÃO E HOMOLOGAÇÃO DE "RECURSOS PRODUTIVOS"

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-02.2 — integrar e homologar o agrupador **Recursos produtivos** (Materiais e insumos / Máquinas e equipamentos) no ambiente de desenvolvimento |
| Módulo | Recursos produtivos (`productive`) > `productive.materials`, `productive.material_categories`, `productive.resources` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-02.2-relatorio-integracao-homologacao.md`) + 8 capturas em `docs/reports/evidence/GRAF-BASE-02.2/` |
| Natureza | Correção de integração (permissões/navegação), ajuste visual de grids, evidências de homologação e validação de suítes |
| Resultado | **Homologado com ressalvas cosméticas não bloqueantes** (§7) — suítes verdes, `tsc --noEmit` e `next build` sem erros |
| Data | 20/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph explore "PermissionService PermissionService.php getPermissionMatrix MenuService"` (CLI — contingência prevista no `AGENTS.md`) | Executado; mapeou 76 símbolos em 4 arquivos, 23 chamadores de `PermissionService` (`EnsureModulePermission`, `GroupController`, `ModuleController`, `GroupTemplateController` e outros) e 6 chamadores de `MenuService` |
| `codegraph status` | Índice **atualizado** — 316 arquivos, 3.973 nós, 7.652 arestas (`✓ Index is up to date`) |
| Leitura direta / busca convencional | Apenas para complementar o que o índice não cobre: JSX das listagens, migrations, requests e conteúdo das capturas |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| API | `http://127.0.0.1:8090/api/v1` (container `gpros_grafica_dev_backend`) |
| Banco | MySQL `gpros_grafica_dev_mysql` |
| Empresa | GPROS Gráfica (Teste) — CNPJ 11.222.333/0001-81 |
| Usuário | Administrador de Teste (perfil **Administrador**) |
| Frontend | build de desenvolvimento do Next.js 14 consumindo a API acima |
| Viewport das capturas | 1600 × 1000 (deviceScaleFactor 1) |
| Caminho de migrations | `backend/database/migrations-core` (fluxo único; `backend/database/migrations` permanece congelado) |

### 0.3 Dados de homologação criados (HML)

| Registro | Conteúdo |
|---|---|
| Categoria | **Papéis HML** — descrição "Categoria de homologação GRAF-BASE-02.2", 1 material vinculado |
| Material | **HML-BASE01** — "Papel couché 300g (homologação)", tipo Papel e cartão, unidade Folha, custo de referência **1,8590**, vigência 20/10/2026, 1 registro de histórico |
| Recurso produtivo | **HML-BASE02** — "Impressora digital HML", tipo Impressão digital, fabricante Ricoh, modelo Pro C7200, série HML-OOO2, capacidade 3.600 impressões/hora, custo hora-máquina **185,7500 → 192,4000** (+3,58%), 2 registros de histórico |

Os dados foram criados pela própria interface/API (não por SQL direto), como um usuário faria, e permanecem no banco de desenvolvimento para reprodução das capturas.

---

## 1. Objetivo e critério de aceite

A especificação GRAF-BASE-02.2 exige que o agrupador **Recursos produtivos** seja operável de ponta a ponta no ambiente real (dev), e não apenas nos testes isolados. Critérios de aceite adotados:

1. A sidebar autenticada exibe o grupo "Recursos produtivos" com os filhos navegáveis **Materiais e insumos** (`/materiais`) e **Máquinas e equipamentos** (`/recursos-produtivos`).
2. As duas listagens renderizam dados reais com filtros, paginação e ações, sem truncamento de cabeçalho e sem quebra do bloco de ações.
3. As telas de formulário, de categorias de materiais (abas internas) e de histórico de custo abrem e refletem os dados persistidos.
4. A matriz de perfis (`/perfis` → permissões) expõe o grupo e os três escopos produtivos com as colunas Visualizar / Registrar / Editar / Excluir.
5. Suítes de teste verdes, `tsc --noEmit` e `next build` sem erros.

---


## 2. Diagnóstico

### 2.1 Menu não exibia o grupo (provisionamento)

O banco de desenvolvimento não havia executado as migrations do domínio produtivo (`productive`, `productive.materials`, `productive.material_categories`, `productive.resources`). Como os testes rodam em banco isolado com a suíte completa de migrations, o defeito só aparecia no ambiente real: `GET /api/v1/me/modules` não devolvia o grupo porque os módulos não existiam.

**Correção:** execução do fluxo oficial de migrations (`php artisan migrate`, que opera apenas `migrations-core`) no ambiente de desenvolvimento. Estado final verificado por `migrate:status`:

```
2026_10_20_160000_create_material_categories_table ................ [10] Ran
2026_10_20_160100_create_materials_table .......................... [10] Ran
2026_10_20_160200_create_material_cost_history_table .............. [10] Ran
2026_10_20_160300_provision_productive_materials_navigation ....... [10] Ran
2026_10_20_170000_create_productive_resources_table ............... [10] Ran
2026_10_20_170100_create_productive_resource_cost_history_table ... [10] Ran
2026_10_20_170200_provision_productive_resources_navigation ....... [10] Ran
```

Módulos provisionados (consulta à tabela `modules`):

| slug | name | level | route | is_active | is_permissionable |
|---|---|---|---|---|---|
| `productive` | Recursos produtivos | 2 | — | 1 | 1 |
| `productive.material_categories` | Categorias de materiais | 3 | — | 1 | 1 |
| `productive.materials` | Materiais e insumos | 3 | `/materiais` | 1 | 1 |
| `productive.resources` | Máquinas e equipamentos | 3 | `/recursos-produtivos` | 1 | 1 |

`productive.material_categories` **não** tem rota própria por decisão de produto: é escopo de permissão e é acessada pela aba interna "Categorias" da tela de Materiais.

### 2.2 Matriz de perfis escondia os módulos produtivos (assimetria de entitlement)

`PermissionService::permissionMatrixModules()` filtrava módulos de nível 2 e 3 exclusivamente por `available_services` + `company_module_settings`. Com o catálogo de serviços contratáveis **vazio** — estado definido pela SPEC GRAF-SAN-EXEC-01 e confirmado no dev (`available_services` = 0 linhas) —, todo módulo de nível 2/3 desaparecia da matriz. Resultado prático: o Administrador via o menu (o `MenuService` já tratava o catálogo vazio como "sem gating"), mas **não conseguia conceder nem visualizar** as permissões produtivas na tela de perfis, porque elas não eram listadas.

### 2.3 Grids com cabeçalho truncado e ações quebrando linha

Nas duas listagens as colunas usavam larguras percentuais fixas cuja soma **ultrapassava 100%**. Efeito visível: cabeçalhos cortados (`CUSTO DE REFER…`, `VIGÊNCIA DO…`), células comprimidas e o bloco `.table-actions` (três botões de ícone) quebrando em duas linhas, desalinhando os dados em relação ao cabeçalho.

---

## 3. Correções aplicadas

### 3.1 `PermissionService` — simetria com o `MenuService`

Arquivo: `backend/app/Modules/Permissions/Services/PermissionService.php`.

Regra final de `permissionMatrixModules()` (equivalente à elegibilidade usada pelo menu):

1. **Nível 1** — sempre listado (estrutura).
2. **Nível 2** — se o slug **não** está no catálogo `available_services`, é listado (sem gating); se está, exige `company_module_settings.is_enabled` para o serviço ativo, ou que o módulo não seja permissionável.
3. **Nível 3** — se o **pai** não está no catálogo, é listado; se o pai está, exige o pai contratado/habilitado. Módulo sem pai é descartado.

O serviço também passou a considerar apenas serviços **ativos** do catálogo (`available_services.is_active = true`) ao montar `$activeServiceSlugs`, evitando que um serviço desativado continuasse liberando módulos.

Efeito: com o catálogo vazio, a matriz volta a listar `productive`, `productive.materials`, `productive.material_categories` e `productive.resources` (assim como `commercial` e seus filhos); quando o catálogo contém o serviço e a empresa não o contratou, o gating continua valendo — comportamento preservado e coberto por teste.

### 3.2 Cobertura de teste adicionada

Arquivo: `backend/tests/Feature/ProductiveMenuIntegrationTest.php` (novo, 6 testes — inclui 2 cenários criados nesta etapa).

| Teste | O que garante |
|---|---|
| `test_core_module_seeder_provisions_productive_group_with_navigable_children` | `CoreModuleSeeder` cria `productive` (nível 2, sem rota) + `productive.materials`, `productive.material_categories`, `productive.resources` na ordem correta; categorias sem rota |
| `test_menu_endpoint_returns_productive_group_for_authorized_administrator` | `GET /api/v1/me/modules` devolve o grupo e apenas filhos navegáveis (`/materiais`, `/recursos-produtivos`) |
| `test_menu_endpoint_shows_productive_group_when_user_has_access_to_a_single_child` | Acesso a um único filho já exibe o agrupador |
| **`test_permission_matrix_exposes_productive_scopes_without_entitlement_catalog`** *(novo nesta etapa)* | Com `available_services` vazio: `GET /api/v1/modules` contém `productive`, `productive.materials`, `productive.resources` e `commercial`; `GET /api/v1/groups/{id}/permissions` devolve os escopos produtivos com `view/create/update = true` e `delete = false` |
| **`test_permission_matrix_keeps_entitlement_gating_for_catalog_modules`** *(novo nesta etapa)* | Com `commercial` cadastrado no catálogo e **não** habilitado para a empresa, `commercial` sai da matriz e os escopos produtivos permanecem — o gating por entitlement não foi afrouxado |
| `test_menu_endpoint_hides_productive_group_from_user_without_permission` | Sem permissão, o grupo não aparece no menu |

### 3.3 Larguras das colunas (`DataGrid`)

Arquivos: `frontend/app/(main)/materiais/page.tsx` e `frontend/app/(main)/recursos-produtivos/page.tsx`.

Método: medição do texto real de cada cabeçalho e do bloco de ações com `canvas.measureText` (mesma fonte, peso e espaçamento do tema) somada ao padding da célula, para obter a largura mínima por coluna; em seguida, distribuição das sobras. As duas grades passaram a somar **exatamente 100%**, com a coluna "Ações" dimensionada para manter os três botões em uma única linha.

**Materiais e insumos** (`/materiais`):

| Coluna | Largura | Acumulado |
|---|---|---|
| Material / insumo | 14% | 14,0% |
| Categoria | 10,8% | 24,8% |
| Tipo | 11% | 35,8% |
| Unidade | 8,2% | 44,0% |
| Custo de referência | 12,8% | 56,8% |
| Vigência do custo | 11,7% | 68,5% |
| Histórico | 9% | 77,5% |
| Status | 7% | 84,5% |
| Ações | 15,5% | **100,0%** |

**Máquinas e equipamentos** (`/recursos-produtivos`):

| Coluna | Largura | Acumulado |
|---|---|---|
| Recurso produtivo | 13% | 13,0% |
| Tipo | 8,8% | 21,8% |
| Fabricante / modelo | 12,9% | 34,7% |
| Capacidade | 9,2% | 43,9% |
| Custo hora-máquina | 13,3% | 57,2% |
| Vigência do custo | 11,7% | 68,9% |
| Histórico | 8,8% | 77,7% |
| Status | 6,8% | 84,5% |
| Ações | 15,5% | **100,0%** |

Validação executada no navegador, na mesma sessão das capturas:

| Métrica | Materiais e insumos | Máquinas e equipamentos |
|---|---|---|
| Cabeçalhos truncados (`scrollWidth > clientWidth`) | **0 de 9** | **0 de 9** |
| Largura da coluna "Ações" | 190 px | 190 px |
| Área interna de `.table-actions` | 154 px | 154 px |
| Altura de `.table-actions` / linhas de botões | 32 px / **1** | 32 px / **1** |
| Largura da tabela (`table-layout: fixed`) | 1.228 px | 1.228 px |

Cabeçalhos como "Custo de referência", "Vigência do custo" e "Custo hora-máquina" aparecem completos, e o resumo de histórico ("1 registro" / "2 registros") permanece em linha única.

**Observação técnica:** o `scrollWidth` do container do grid excede a largura da tabela em 12 px (Materiais) e 37 px (Recursos). A causa **não** são as colunas: os botões de ícone carregam um rótulo de tooltip absolutamente posicionado (`IconActionButton`, `scrollWidth` de 71–101 px dentro de um botão de 46 px). É comportamento pré-existente do componente compartilhado, sem efeito visual em sistemas com scrollbar do tipo overlay (macOS, ambiente das capturas) e sem impacto de legibilidade. Não há truncamento em nenhuma coluna.

---

## 4. Evidências de homologação

Pasta: `docs/reports/evidence/GRAF-BASE-02.2/` — 8 capturas 1600 × 1000, geradas em uma **única execução** (sessão autenticada real, dados HML da §0.3).

| # | Arquivo | Tela | O que comprova | Situação |
|---|---|---|---|---|
| 01 | `01-menu-recursos-produtivos.png` | Dashboard com a sidebar | Grupo **Recursos produtivos** expandido com os filhos "Materiais e insumos" e "Máquinas e equipamentos"; bloco "Áreas disponíveis" lista ambos os acessos | **OK** |
| 02 | `02-materiais-listagem.png` | `/materiais` | Abas internas (`cpanel-tab`) "Materiais e insumos" / "Categorias"; filtros (busca, Categoria, Tipo, Unidade, Status, Atualizar); grid com 9 colunas sem truncamento; ações em uma linha; paginação "10 / página" | **OK** |
| 03 | `03-materiais-formulario.png` | `/materiais/{id}` | Formulário de edição carregado do banco (HML-BASE01, categoria Papéis HML, unidade Folha); faixa de custo atual "1,859 · vigência 20/10/2026 · 1 registro(s) de histórico" | **OK** |
| 04 | `04-materiais-categorias.png` | `/materiais/categorias` | Aba "Categorias" ativa com destaque preenchido; grid com contagem de materiais vinculados ("1 material"), status e ações | **OK** |
| 05 | `05-recursos-listagem.png` | `/recursos-produtivos` | Grid de 9 colunas: HML-BASE02, tipo "Impressão digital", "Ricoh · Pro C7200", "3.600 impressões por hora", custo 192,40, vigência 20/10/2026, "2 registros", Status "Ativo", três ações em linha | **OK** |
| 06 | `06-recursos-formulario.png` | `/recursos-produtivos/{id}` | Formulário com faixa de custo atual (192,40) e blocos Identificação / Equipamento (Ricoh, Pro C7200, série HML-OOO2); ações "Histórico de custo" e "Voltar" | **OK com ressalva cosmética** (§7.1) |
| 07 | `07-recursos-historico-custo.png` | `/recursos-produtivos/{id}/custos` | Histórico append-only somente leitura: 185,75 → 192,40 (+3,58%) e o registro inicial (anterior "–"), ambos com responsável e data; aviso de que nenhum valor é sobrescrito | **OK** |
| 08 | `08-perfis-matriz-permissoes.png` | `/perfis/{id}` | Cabeçalho da matriz (Módulo/Funcionalidade, **Visualizar**, **Registrar**, **Editar**, **Excluir**) visível junto ao grupo "Recursos produtivos" e aos filhos "Materiais e insumos", "Categorias de materiais" e "Máquinas e equipamentos", todos com os escopos marcados | **OK** |

---

## 5. Verificação técnica

### 5.1 Suítes de teste (ambiente isolado, execução serial)

Comando: `bash infrastructure/tests/run-suites.sh suites`

| Etapa | Resultado | Duração |
|---|---|---|
| `unit` | **EXIT=0** — 19 testes, 288 asserções | 5s |
| `feature` | **EXIT=0** — 153 testes, 2.491 asserções | 34s |
| `full` (suíte completa) | **EXIT=0** — 172 testes, 2.779 asserções | 44s |
| `ProductiveMenuIntegrationTest` (execução focada, mesma infraestrutura isolada) | **EXIT=0** — 6 testes, 44 asserções, incluindo os 2 novos cenários de entitlement | 5s |
| Resumo | `steps_failed=0`, `suite_exit=0` | — |

Nenhuma migração, seed ou comando foi executado nos bancos de desenvolvimento pelo runner de testes; o run de migrations citado na §2.1 foi um passo de provisionamento deliberado do ambiente de homologação.

### 5.2 Frontend

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | **exit 0** (sem erros) |
| `npm run build` (`next build`, Next.js 14.2.3) | **Sucesso** — 42 rotas compiladas |
| Rotas produtivas no build | `/materiais` 6,24 kB · `/materiais/categorias` 6,51 kB · `/materiais/[id]` 1,01 kB · `/materiais/[id]/custos` 4,63 kB · `/materiais/novo` · `/recursos-produtivos` 5,69 kB · `/recursos-produtivos/[id]` 1,03 kB · `/recursos-produtivos/[id]/custos` 4,53 kB · `/recursos-produtivos/novo` |
| Único aviso | `Browserslist: caniuse-lite is outdated` (informativo, herdado do projeto; não afeta o build) |

### 5.3 Banco de dados (dev)

| Verificação | Resultado |
|---|---|
| `php artisan migrate:status` (7 migrations produtivas) | Todas `Ran` (§2.1) |
| `available_services` | 0 linhas — cenário de catálogo vazio (SPEC GRAF-SAN-EXEC-01) |
| `modules` (`productive*`) | 4 registros ativos e permissionáveis, rotas conforme §2.1 |
| `group_module_permissions` do perfil **Administrador** | `productive`, `productive.materials`, `productive.material_categories` e `productive.resources` com `can_view = can_create = can_update = can_delete = 1` |
| `material_cost_history` | 1 registro (`previous_cost = null` → `1,8590`) |
| `productive_resource_cost_history` | 2 registros (`null` → `185,7500`; `185,7500` → `192,4000`), nenhum sobrescrito |

---

## 6. Rastreabilidade — requisito → correção → evidência

| Requisito GRAF-BASE-02.2 | Correção / artefato | Evidência | Teste |
|---|---|---|---|
| Grupo visível no menu real | Migrations de provisionamento executadas (§2.1) | 01 | `test_menu_endpoint_returns_productive_group_for_authorized_administrator` |
| Filhos navegáveis e "Categorias" como aba interna | Rotas `/materiais` e `/recursos-produtivos`; categorias sem rota | 01, 02, 04 | `test_core_module_seeder_provisions_productive_group_with_navigable_children` |
| Permissões concedíveis pela matriz | `PermissionService` sem gating indevido (§3.1) | 08 | `test_permission_matrix_exposes_productive_scopes_without_entitlement_catalog` |
| Gating por entitlement preservado | `PermissionService` (§3.1) | — | `test_permission_matrix_keeps_entitlement_gating_for_catalog_modules` |
| Listagens legíveis, sem truncamento | Larguras rebalanceadas (§3.3) | 02, 05 | — (verificação visual + medição no navegador) |
| Cadastro/edição refletindo o banco | Formulários existentes + dados HML | 03, 06 | `ProductiveResourcesModuleTest` / `MaterialsModuleTest` |
| Histórico de custo append-only | `recordCostHistory()` (GRAF-BASE-02) | 07 | `ProductiveResourcesModuleTest` |
| Suíte verde | — | §5.1 | todas |

---

## 7. Pendências, ressalvas e recomendações

### 7.1 Ressalvas cosméticas (não bloqueantes)

- **Cabeçalho do formulário de recurso produtivo (captura 06):** o grupo de ações do topo ("Super Agente · EM BREVE", "Histórico de custo", "Voltar") quebra em duas linhas em viewport de 1600 px porque `Voltar` é um botão com rótulo textual mais largo. O conteúdo não é cortado e o formulário permanece integralmente funcional; trata-se de ajuste de layout do cabeçalho compartilhado, recomendado para a próxima etapa de refinamento visual (não alterado aqui para não introduzir mudança de padrão fora do escopo de integração).
- **Ordenação da tabela de histórico (captura 07):** o botão de reordenar aparece isolado na barra de ferramentas, já que a tela não tem busca/filtros. Funcional, porém com espaço vazio à esquerda; ajuste estético opcional.
- **Tooltips dos botões de ação (componente compartilhado):** o rótulo do tooltip do `IconActionButton` é absolutamente posicionado e infla o `scrollWidth` do container do grid (§3.3). Não há efeito visual com scrollbar overlay; em sistemas com scrollbar clássico pode surgir uma barra horizontal residual nas grades produtivas. Correção definitiva exige ajuste no componente global de tooltip (fora do escopo desta tarefa).

### 7.2 Recomendações

1. **Versionar a SPEC GRAF-BASE-02.2** em `docs/specs/` — hoje o texto de referência existe apenas em comentários de código (`SPEC GRAF-BASE-02.2 §8`), como já observado no relatório da GRAF-BASE-02.
2. **Provisionamento como pré-requisito de homologação:** incluir `php artisan migrate` (migrations-core) no checklist de subida de ambiente; a causa raiz do defeito §2.1 foi justamente um ambiente sem as migrations do domínio produtivo.
3. **Regressão visual automatizada:** as larguras percentuais do `DataGrid` continuam manuais. Avaliar um teste de layout (Playwright com verificação de `scrollWidth` por célula) para impedir reincidência de truncamento.
4. **Alinhamento de entitlement:** manter `MenuService` e `PermissionService` com a mesma regra; se o catálogo de serviços voltar a ser populado, os dois cenários de teste da §3.2 protegem a simetria.

### 7.3 Fora de escopo (não executado)

- Nenhuma alteração em GRAF-BASE-03 ou em módulos de produção (apontamento, manutenção, depreciação).
- Nenhum commit/push foi realizado nesta etapa; as alterações permanecem no working tree.

---

## 8. Arquivos alterados nesta etapa

| Tipo | Caminho | Alteração |
|---|---|---|
| Backend | `backend/app/Modules/Permissions/Services/PermissionService.php` | Simetria de entitlement na matriz de permissões (§3.1) |
| Teste | `backend/tests/Feature/ProductiveMenuIntegrationTest.php` | Novo arquivo com 6 cenários de integração menu/permissões (2 novos nesta etapa) |
| Frontend | `frontend/app/(main)/materiais/page.tsx` | Larguras das 9 colunas rebalanceadas para 100% (§3.3) |
| Frontend | `frontend/app/(main)/recursos-produtivos/page.tsx` | Larguras das 9 colunas rebalanceadas para 100% (§3.3) |
| Evidências | `docs/reports/evidence/GRAF-BASE-02.2/*.png` | 8 capturas de homologação |
| Documento | `docs/reports/GRAF-BASE-02.2-relatorio-integracao-homologacao.md` | Este relatório |

Migrations, seeders e serviços produtivos foram implementados na GRAF-BASE-02 e **não** sofreram alteração de código nesta etapa — apenas execução do fluxo oficial de migrations no ambiente de desenvolvimento (§2.1).

---

## 9. Conclusão

**Classificação: HOMOLOGADO (APTO), com três ressalvas cosméticas não bloqueantes (§7.1).**

- O agrupador **Recursos produtivos** está operacional no ambiente de desenvolvimento: menu, listagens, formulários, categorias, histórico de custo e matriz de permissões, todos com dados reais e evidência visual.
- O defeito de integração que impedia o Administrador de conceder as permissões produtivas foi corrigido com simetria entre menu e matriz, e a correção está coberta por dois cenários de teste que também garantem que o gating por entitlement **não** foi afrouxado.
- As duas listagens ficaram sem truncamento de cabeçalho, sem quebra do bloco de ações e com soma de larguras exata em 100%.
- Suítes `unit`/`feature`/`full` verdes (172 testes, 2.779 asserções, `steps_failed=0`), `tsc --noEmit` e `next build` sem erros.

**Encerramento:** tarefa concluída. A GRAF-BASE-03 **não** foi iniciada, conforme delimitação.

---

## Anexo A — Comandos de reprodução

```bash
# 1. Provisionamento do ambiente de homologação (migrations-core)
docker exec gpros_grafica_dev_backend php artisan migrate
docker exec gpros_grafica_dev_backend php artisan migrate:status

# 2. Suítes de teste (ambiente isolado, execução serial)
bash infrastructure/tests/run-suites.sh suites

# 3. Validação do frontend
cd frontend && npx tsc --noEmit && npm run build
```

As capturas foram produzidas por automação de Chrome headless via CDP (`Page.captureScreenshot`) com sessão autenticada por `POST /api/v1/auth/login` e injeção do token em `localStorage`, diretamente contra a API de desenvolvimento.

