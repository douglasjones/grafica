# GRAF-BASE-03 — AUDITORIA DE ADERÊNCIA FUNCIONAL (PROCESSOS E OPERAÇÕES PRODUTIVAS)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Auditoria | **GRAF-BASE-03** — aderência funcional da camada de processos e operações produtivas ao escopo aprovado para gráfica/comunicação visual e à integração contratual com a **GRAF-BASE-04** |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Repositório | `<repo>` — branch `main`, HEAD `49f17ee` (`infra(grafica): consolida ambiente Docker definitivo`), árvore de trabalho com 257 entradas não commitadas |
| Natureza | **Somente leitura.** Nenhum arquivo de aplicação, migration, seeder, `.env`, container ou banco foi criado/alterado; nenhum `migrate`/`db:seed`/suíte mutável/`commit`/`push`/`deploy` foi executado. O único artefato gravado é **este relatório** |
| Data | 20/10/2026 |
| Objetivo | Verificar, com evidência de arquivo+linha, (i) o que a BASE-03 **entrega** de fato, (ii) se o cadastro está **padronizado e orientado** para uso real de gráfica/comunicação visual, (iii) se os **cenários produtivos típicos** do segmento são representáveis e (iv) se o modelo **sustenta o contrato da GRAF-BASE-04** (fichas técnicas e roteiros, fabricação e instalação) sem correção estrutural |
| Documentos de referência | `GRAF-BASE-03-relatorio-entrega.md`, `GRAF-BASE-04A-definicao-funcional.md`, `GRAF-BASE-04B0-contrato-tecnico.md`, `GRAF-BASE-02.1-relatorio-entrega.md` (recursos e custo fixo de preparação) |
| Fora do escopo desta auditoria | Implementar correções; recalcular custo (04.C); executar homologação em navegador; alterar migrations/seeders; avaliar mérito comercial do modelo |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-03-auditoria-aderencia.md`), em pt-BR, consolidado em **um único relatório** |
| **Veredito** | **ADERENTE COM AJUSTES** — escopo funcional entregue e coerente; modelo sustenta os quatro cenários e o contrato da BASE-04. Há **4 achados de criticidade média** (B-01, B-02, B-03 e D-01), **5 baixos** e **3 informativos**, nenhum bloqueante. Detalhamento e proposta corretiva nas §6 e §7 |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `codegraph status` (CLI) | **✓ Index is up to date** — 348 arquivos, 4.604 nós, 9.191 arestas; 209 `php`, 92 `tsx`, 37 `ts`, 5 `js`; DB `node:sqlite` com WAL |
| `codegraph explore "ProductiveOperationService ProductiveProcessService ProductiveOperationPresenter ProductiveProcessController ProductiveOperationController" --max-files 8` | **68 símbolos em 6 arquivos.** Blast radius confirmado: `ProductiveOperationService` e `ProductiveOperationPresenter` têm 2 callers cada (`ProductiveOperationController`); `ProductiveProcessService` tem 2 callers (`ProductiveProcessController`); `ProductiveProcessController` tem 1 caller (`Routes/api.php`); `productiveProcessService` (frontend) tem 1 caller (`processos-produtivos/page.tsx`) |
| Ressalva sobre o indicador de testes do índice | O CodeGraph informa *"no covering tests found"* para os serviços e controllers. Isso **não** significa ausência de cobertura: a cobertura é feita por testes de **feature HTTP** (`backend/tests/Feature/ProductiveProcessesModuleTest.php`, 19 métodos), que o índice não mapeia como teste de unidade do símbolo |
| Complementos convencionais | `read_files`, `search_codebase`, `grep`/`sed`/`wc`/`ls` e `git rev-parse`/`git status` (todos somente leitura) |

### 0.2 Método e limitações

1. **Descoberta** iniciada pelo CodeGraph (`status` + `explore`), conforme regra do workspace; leitura direta usada para confirmar cada afirmação em arquivo+linha.
2. **Escopo funcional** confrontado com os 6 critérios de aceite declarados em `GRAF-BASE-03-relatorio-entrega.md` §1 e com o que o próprio relatório classifica como fora de escopo (§9.4).
3. **Padronização** verificada na cadeia request → serviço → índice de banco → tela (normalização, unicidade, mensagens, hints).
4. **Cenários** confrontados um a um com os catálogos reais de recursos (`ProductiveResource::TYPES`) e materiais (`Material::UNITS`), sem pressupor campos inexistentes.
5. **Integração** confrontada com `04.A` §5.2/§5.5/§6 e com as regras normativas `R-01..R-16`, com o modelo físico (§3, §4) e com o contrato de opções (§5.11) da `04.B0`.
6. **Limitação registrada:** a suíte automatizada **não foi executada** nesta auditoria (natureza somente leitura). A evidência de teste citada é (i) o resultado registrado no relatório de entrega (196 testes / 3.221 asserções) e (ii) a contagem independente de **19 métodos** em `ProductiveProcessesModuleTest.php` (`grep -c "public function test_"`).
7. **Limitação registrada:** a árvore de trabalho tem 257 entradas não commitadas; as conclusões refletem o **estado em disco** auditado, não um commit publicado.

### 0.3 Veredito executivo

A BASE-03 **cumpre o escopo aprovado**. A cadeia `categoria → processo → operação → (recursos, materiais)` está implementada de ponta a ponta, multiempresa, sem exclusão física, com permissões separadas, navegação própria, `DataGrid` e abas no padrão do produto. O modelo é **capaz** de representar os quatro cenários de gráfica/comunicação visual examinados (impressão digital, fachada em ACM, letreiro luminoso, adesivação veicular) e **sustenta** o contrato da BASE-04 sem migration nova na BASE-03.

Os ajustes encontrados são de **padronização e completude de cadastro**, não de arquitetura:

| # | Ajuste | Onde corrigir | Criticidade |
|---|---|---|---|
| 1 | Processo não expõe **Descrição** e **Observações** na interface (campos existem na API, na busca e no grid) | BASE-03 (frontend) | Média |
| 2 | **Nome** de processo/operação não tem **chave de unicidade** (nem coluna normalizada) → duplicidade semântica; a categoria é única, mas não colapsa espaço interno | BASE-03 (serviço + banco) | Média |
| 3 | `quantity` de recurso/material e `run_time_minutes` **sem base declarada e sem orientação de UI** | BASE-03 (UI) + decisão registrada | Média |
| 4 | Status do **processo** não acompanha a operação no payload → 04.B pode aceitar operação de processo inativo em etapa nova | 04.B (validação) ou BASE-03 (campo aditivo) | Média |
| 5 | Relatório de entrega recomenda derivar custo de `setup/run` "sem nova migration", em contradição com 04.A §6.2/§6.3 e 04.B R-04 | Documentação | Baixa |

---

## 1. Escopo aprovado × escopo entregue

Critérios de aceite declarados na entrega (`GRAF-BASE-03-relatorio-entrega.md` §1), conferidos um a um:

| # | Critério declarado | Implementação encontrada | Evidência | Situação |
|---|---|---|---|---|
| 1 | Três cadastros independentes, multiempresa, **sem exclusão física**, inativação por `PATCH .../status` | 3 grupos de rota com 7 endpoints cada (**21 rotas**), sem `DELETE`; `company.context` em todos os grupos | `ProductiveProcesses/Routes/api.php:26-108`; `SoftDeletes` em `Models/ProductiveProcess.php:22`, `ProductiveOperation.php:26`, `ProductiveProcessCategory.php:22` | **Atendido** |
| 2 | **Categoria**: nome único por empresa sem diferenciar caixa, normalizado no serviço, com contagem de processos na listagem | `assertUniqueName` com `LOWER(TRIM(name))` (comparação `utf8mb4_unicode_ci`, indiferente a caixa e acento); índice único `(company_id, name)`; `processes_count` no presenter | `Services/ProductiveProcessCategoryService.php:241-249`; `2026_10_20_190000_create_productive_process_categories_table.php:35-37`; `Presenters/ProductiveProcessCategoryPresenter.php:28-29` | **Atendido** (ressalva B-02: espaço interno não é colapsado) |
| 3 | **Processo**: código único por empresa em maiúsculas, categoria opcional ativa da empresa, `sequence ≥ 1` | `prepareForValidation` + `normalizeCode` (`mb_strtoupper`) + `assertUniqueCode`; índice `(company_id, code)`; `resolveCategory` recusa categoria de outro tenant/inativa | `Requests/StoreProductiveProcessRequest.php:35-36,82-95`; `Services/ProductiveProcessService.php:299-317,269-297`; `...190100_...:45` | **Atendido** |
| 4 | **Operação** subordinada a processo; código único **no processo**; no máximo 1 recurso principal; unidade do material herdada; tempos decimais | `assertUniqueCode($companyId,$processId,$code)`; `syncResources` limita principal; `syncMaterials` herda unidade; decimais viajam como string | `Services/ProductiveOperationService.php:614-632,389-466,468-534`; `Presenters/ProductiveOperationPresenter.php:41-76` | **Atendido** |
| 5 | Navegação interna `Recursos produtivos > Processos de produção` e `Operações e acabamentos`, idempotente, sem permissão de exclusão | Migration idempotente com `productive.processes` e `productive.operations`; permissões herdadas; sem `delete` | `2026_10_20_190500_provision_productive_processes_navigation.php:27-38`; `Routes/api.php` (nenhuma rota `delete`) | **Atendido** |
| 6 | Três cadastros operáveis **somente pela interface** (listar, filtrar, criar, editar, inativar, reativar) com `DataGrid` e abas internas | `DataGrid` nas três listagens, `Tabs` no padrão `cpanel-tabs`, filtros de busca/status/categoria/processo | `frontend/app/(main)/processos-produtivos/page.tsx:386-440,514-522,585`; `processos-produtivos/categorias/page.tsx:335-380,442-451,497`; `operacoes-produtivas/page.tsx:596-660,799` | **Atendido com ressalva B-01** (Descrição/Observações de processo não têm input) |

**Fora de escopo declarado e confirmado como não executado** (`GRAF-BASE-03-relatorio-entrega.md` §9.4): cálculo de custo da operação, versionamento de roteiros, tempos por quantidade, capacidade por operação, importação/exportação. Nenhum desses artefatos existe no módulo (verificado em `Services/`, `Routes/api.php` e nas três telas).

**Não há dado de demonstração semeado:** `grep` em `backend/database/seeders/` não retorna nenhuma referência a `ProductiveProcess`/`productive_process`; os registros de homologação foram criados pela própria interface (`GRAF-BASE-03-relatorio-entrega.md` §0.3). Consequência de produto: empresa nova nasce com catálogo produtivo **vazio** e sem template (ver B-05).


---

## 2. Seção A — modelo e arquitetura produtiva

**Resultado: ADERENTE.** O modelo é exatamente o que a engenharia de processo exige para gráfica: uma cadeia de três níveis com satélites de consumo, sem entidades redundantes e sem acoplamento ao orçamento.

| Elemento | Implementação | Evidência | Avaliação |
|---|---|---|---|
| Nível 1 — categoria | `productive_process_categories` (`name`, `description`, `status`, `company_id`) | `...190000_create_productive_process_categories_table.php:27-37` | Adequado; categoria é **classificação**, não etapa |
| Nível 2 — processo | `productive_processes` (`code`, `name`, `description`, `sequence`, `status`, categoria opcional) | `...190100_create_productive_processes_table.php:34-45` | Adequado; `sequence` representa o encadeamento macro |
| Nível 3 — operação | `productive_operations` (`code`, `name`, `sequence`, `setup_time_minutes`, `run_time_minutes`, `status`) + FK obrigatória para processo | `...190200_create_productive_operations_table.php:35-53` | Adequado; a operação é o vocabulário executável |
| Satélite — recurso | `productive_operation_resources` (`quantity`, `is_primary`, unique operação+recurso) | `...190300_create_productive_operation_resources_table.php:28-41` | Adequado; mais de um recurso por operação com **um** principal |
| Satélite — material | `productive_operation_materials` (`quantity`, `unit` opcional, unique operação+material) | `...190400_create_productive_operation_materials_table.php:28-41` | Adequado; unidade herda do material |
| Multiempresa | `company_id` em todas as tabelas; escopo por `company.context` e `forCompany()` nas consultas | `ProductiveProcesses/Routes/api.php:26-108`; `Services/ProductiveProcessService.php:75-83` | Adequado |
| Ciclo de vida | `status active/inactive` + `SoftDeletes`, **sem rota `DELETE`** | `Models/ProductiveProcess.php:22`, `Models/ProductiveOperation.php:26`, `Models/ProductiveProcessCategory.php:22` | Adequado ao princípio “inativa, não exclui” |
| Auditoria | 9 chamadas de `auditLogService->log` (created/updated/status_changed nos três cadastros) | `Services/*.php` (`grep -c` = 9) | Adequado |
| Contrato de saída | Decimais como string (`setup` 2 casas, `run`/`quantity` 4 casas), rótulos de tipo e unidade no payload | `Presenters/ProductiveOperationPresenter.php:41-76,98-151` | Adequado; evita perda de precisão e duplicação de domínio no frontend |
| Autorização | `module.permission:productive.processes` (categorias/processos) e `productive.operations` (operações), com `view/create/update` | `Routes/api.php:29-107` | Adequado; **sem** habilidade `delete`, coerente com a ausência de exclusão |
| Navegação | `productive.processes` → `/processos-produtivos`; `productive.operations` → `/operacoes-produtivas` | `...190500_provision_productive_processes_navigation.php:27-38` | Adequado e idempotente |
| Ordenação | Listagem de processos: `sort` (default `sequence`) + `id`; relação `processo->operations`: `sequence` + `id`; listagem de operações: `sort` (default `sequence`) + `id` | `Services/ProductiveProcessService.php:58-69`; `Services/ProductiveOperationService.php:69-86`; `Models/ProductiveProcess.php:72` | Adequado (ver B-04 sobre o default de `sequence`) |

**Notas da seção A (não são divergências):**

- **A-01** — A categoria é **opcional** (`nullable`, `nullOnDelete` em `...190100_...:30-33`). Processo sem classificação é permitido. Decisão coerente (categoria é agrupamento, não pré-requisito), mas relatórios por categoria terão um grupo “sem categoria”.
- **A-02** — Uma operação pertence a **exatamente um** processo (FK obrigatória em `...190200_...:35-37`). Operação reutilizada em dois processos (ex.: “Corte” em “Fachada ACM” e em “Letreiro”) precisa ser duplicada. Comportamento já analisado e aceito em `GRAF-BASE-04A` §6.1, com mitigação de rotulagem `código · nome` nos seletores (`frontend/services/productiveProcessService.ts:297-307`).
- **A-03** — Não há campo de unidade de tempo: `setup_time_minutes` e `run_time_minutes` são sempre **minutos**. Adequado ao motor de custo e à UI (`formatMinutes`).


---

## 3. Seção B — cadastro, padronização e orientação de uso

### 3.1 Normalização efetiva (request → serviço → banco)

| Campo | Tratamento real | Evidência | Lacuna |
|---|---|---|---|
| `categoria.name` | `trim` no request e no serviço; unicidade por `LOWER(TRIM(name))` com colação `utf8mb4_unicode_ci` | `Requests/StoreProductiveProcessCategoryRequest.php:64-80`; `Services/ProductiveProcessCategoryService.php:100,149,241-249`; `config/database.php:55` | Comparação já é indiferente a caixa **e acento**; **não** colapsa espaço interno; persiste a forma digitada |
| `categoria.description` | `trim`; vazio → `null` | idem | — |
| `processo.code` | `trim` + `mb_strtoupper` **antes** da validação; regex `^[A-Z0-9][A-Z0-9._-]*$` | `Requests/StoreProductiveProcessRequest.php:35-36,82-95`; `Services/ProductiveProcessService.php:299-301` | Nenhuma; minúsculas são aceitas e convertidas |
| `processo.name` | somente `trim` | `Requests/StoreProductiveProcessRequest.php:40,90-93`; `Services/ProductiveProcessService.php:117,174` | **Sem** normalização de caixa/acento/espaço e **sem** unicidade |
| `processo.description` / `notes` | `trim` (API); limites 500 / 2000 | `Requests/StoreProductiveProcessRequest.php:41,49,90-93` | **Não há input na interface** (B-01) |
| `operacao.code` | `trim` + `mb_strtoupper` antes da validação | `Requests/StoreProductiveOperationRequest.php:41,122-127`; `Services/ProductiveOperationService.php:578-580` | Nenhuma |
| `operacao.name` | somente `trim` | `Services/ProductiveOperationService.php:173,247` | **Sem** normalização e **sem** unicidade |
| `operacao.setup_time_minutes` | `numeric ≥ 0`, normalizado em 2 casas | `Services/ProductiveOperationService.php:583-587` | Semântica correta na UI (“fixo por execução”) |
| `operacao.run_time_minutes` | `numeric ≥ 0`, normalizado em 4 casas; `null` permitido | idem; `Presenters/ProductiveOperationPresenter.php:53-55` | **“Por unidade” sem declarar a unidade** (B-03) |
| `vinculo.quantity` (recurso) | `numeric > 0`, 4 casas, default 1 | `...190300_...:35`; `Services/ProductiveOperationService.php:454`; `Requests/StoreProductiveOperationRequest.php:60` | **Sem** base declarada e **sem** hint na tela (B-03) |
| `vinculo.quantity` (material) | `numeric > 0`, 4 casas, default 1 | `...190400_...:35`; `Services/ProductiveOperationService.php:525`; `Requests/StoreProductiveOperationRequest.php:64` | idem |
| `vinculo.unit` (material) | validada contra `Material::UNITS`; **herda** a unidade do material quando omitida | `Requests/StoreProductiveOperationRequest.php:65-68`; `Services/ProductiveOperationService.php:527` | Adequado |

### 3.2 Unicidade — o que o banco e o serviço garantem

| Escopo | Índice de banco | Validação de serviço | Teste que fixa o comportamento |
|---|---|---|---|
| Categoria: `(company_id, name)` | `productive_process_categories_company_name_unique` (`...190000_...:35-37`) | `assertUniqueName` — `LOWER(TRIM(name))`, inclui soft-deleted | `test_category_name_is_unique_per_company_but_reusable_across_companies` |
| Processo: `(company_id, code)` | `productive_processes_company_code_unique` (`...190100_...:45`) | `assertUniqueCode` (código já em maiúsculas) | `test_process_code_is_unique_per_company_and_reusable_across_companies` |
| Operação: `(company_id, productive_process_id, code)` | `productive_operations_company_process_code_unique` (`...190200_...:51-53`) | `assertUniqueCode($companyId, $processId, $code)` | `test_operation_code_is_unique_within_process_and_reusable_in_another_process` |
| Vínculo: `(operation, resource)` / `(operation, material)` | `..._operation_resource_unique` / `..._operation_material_unique` | `distinct` no request + normalização no serviço | `test_operation_update_resyncs_links_removing_omitted_ones` |
| **Nome de processo** | **não existe** | **não existe** | — |
| **Nome de operação** | **não existe** | **não existe** | — |

### 3.3 Duplicidade semântica tolerada hoje

| Situação | Permitida? | Consequência |
|---|---|---|
| `Impressão offset` e `Impressao offset` — **nome de processo** | **Sim** | Não há chave de unicidade por nome: dois processos distintos no grid e nos relatórios |
| `Impressão  Offset` (espaço duplo) — **nome de processo** | **Sim** | Duplicidade visual praticamente idêntica |
| `Pré-Impressão` e `Pre-Impressao` — **categoria** | **Não** | Bloqueado pela comparação `LOWER(TRIM())` sob colação `utf8mb4_unicode_ci` (caixa e acento indiferentes) |
| `Pré-Impressão` e `Pre Impressao` (espaço no lugar do hífen) — **categoria** | **Sim** | Pontuação e espaço interno são significativos |
| Mesmo código de operação em processos diferentes | **Sim, por projeto** | Biblioteca fragmentada; o custo permanece correto porque a ficha referencia o `id` (`GRAF-BASE-04A` §6.1) |
| Operações com nomes iguais e códigos diferentes no mesmo processo | **Sim** | Ambiguidade operacional; sem impacto no custo |


### 3.4 Orientações de UI presentes e ausentes

| Tela | Campo | Orientação atual | Avaliação |
|---|---|---|---|
| Categorias | Nome | sem hint | Aceitável (campo simples) |
| Categorias | Descrição | placeholder “Detalhe o escopo desta categoria dentro do fluxo produtivo.” | Adequada |
| Categorias | Status | “Inativar a categoria não altera o status dos processos vinculados.” | **Exemplar** |
| Processos | Código | “Letras, números, ponto, hífen e sublinhado.” | Adequada (não menciona a conversão para maiúsculas, mas o grid exibe o valor convertido) |
| Processos | Nome | sem hint e sem exemplo de padrão | Fraca |
| Processos | Categoria | “Apenas categorias ativas ficam disponíveis para novos vínculos.” | **Exemplar** |
| Processos | Ordem de execução | “Sequência sugerida para ordenar as etapas no fluxo produtivo.” | **Incorreta na prática**: o campo nasce vazio e o serviço grava `1` (B-04) |
| Processos | Descrição / Observações / Status | **não existem na tela** | **Lacuna** (B-01) |
| Operações | Processo | “O código da operação é único dentro do processo selecionado.” | **Exemplar** |
| Operações | Tempo de preparação | “Tempo fixo de setup por execução da operação.” | **Exemplar** |
| Operações | Tempo de execução | “Tempo variável por unidade; aceita até 4 casas decimais.” | Parcial: “unidade” de quê? (B-03) |
| Operações | Quantidade (recurso) | **sem hint** | **Lacuna** (B-03) |
| Operações | Quantidade (material) | **sem hint** | **Lacuna** (B-03) |
| Operações | Unidade (material) | opção “Unidade do material” | Adequada |
| Operações | Status | “Inativar a operação não remove os vínculos já cadastrados.” | **Exemplar** |
| Operações | Lista vazia de vínculos | “A operação pode ser cadastrada sem recursos…” / “…o consumo pode ser informado depois…” | **Exemplar** |
| Processos | Busca | “Buscar por código, nome ou descrição...” | **Incorreta**: a descrição nunca é preenchida pela UI (B-01) |

### 3.5 Personalização por empresa

| Aspecto | Situação |
|---|---|
| Isolamento por empresa | **Completo** (contexto de empresa, `forCompany` e FKs por `company_id`) |
| Liberdade de nomenclatura | **Completa** (código e nome livres dentro das regras) |
| Catálogo inicial / template | **Inexistente**: nenhum seeder cria categorias/processos/operações; empresa nova começa vazia |
| Clonagem / importação / exportação | **Inexistente** e declarada fora de escopo (`GRAF-BASE-03-relatorio-entrega.md` §9.4) |
| Tipos de recurso e unidades de material | **Enums globais** (`ProductiveResource::TYPES`, `Material::UNITS`); a empresa não cria tipos próprios — usa o mais próximo ou `other` |

### 3.6 Achados da seção B

| ID | Achado | Evidência | Impacto | Criticidade |
|---|---|---|---|---|
| **B-01** | Processo expõe `description` e `notes` na API, na busca (`applySearch`) e no grid, mas **o modal não tem inputs** para os dois campos; o `payload` envia ambos (sempre vazios na criação) e o formulário também não oferece `status` | `frontend/app/(main)/processos-produtivos/page.tsx:52-63,134` (estado), `:289-296` (payload), `:397` (grid exibe descrição), `:535` (busca por descrição), `:646-780` (modal com código, nome, categoria e ordem); backend: `Services/ProductiveProcessService.php:247-261` (busca por descrição) | Usuário é induzido a buscar por campo que não consegue preencher; perde-se o registro de escopo/observação da etapa; assimetria com Categoria e Operação, que têm descrição/observações/status no formulário | **Média** |
| **B-02** | Nome de processo e de operação **não têm chave de unicidade nem normalização persistida**; a categoria é única por `LOWER(TRIM(name))` sob colação indiferente a caixa/acento, mas não colapsa espaço interno | `...190100_...:34-45` e `...190200_...:38-53` (só `code` é único); `Requests/StoreProductiveProcessRequest.php:40,90-93`; `Services/ProductiveProcessCategoryService.php:241-249`; `config/database.php:55` | Duplicidade semântica silenciosa em processos/operações; nomes com espaçamento/caixa/acento divergentes convivem; a padronização fica dependente da disciplina do usuário. **Atenção:** a indiferença a acento/caixa é da colação MySQL — um teste em SQLite não a reproduz, por isso a correção deve normalizar em PHP | **Média** |
| **B-03** | `quantity` (recurso e material) e `run_time_minutes` são cobrados sem **base declarada** e sem hint; a tela pede apenas “Quantidade” | `frontend/app/(main)/operacoes-produtivas/page.tsx:1099` e `:1203` (inputs sem hint), `:1006` (hint do tempo); `GRAF-BASE-04A` §6.2 classifica o risco (por folha × por milheiro = 1.000×) | Erro de leitura do campo por quem cadastra; **não** contamina o custo desde que a 04.B mantenha a precedência da etapa (R-04) | **Média** |
| **B-04** | `sequence` nasce vazio na tela e o serviço grava `1` quando omitido; não há sugestão de “próxima ordem”; o hint promete “sequência sugerida” | `...processos-produtivos/page.tsx:750-760`; `Services/ProductiveProcessService.php:119`; `Services/ProductiveOperationService.php:175` | Vários registros empatados em `1`; o desempate cai para `id` (ordem de cadastro), contrariando a expectativa de fluxo | **Baixa** |
| **B-05** | Não há catálogo inicial nem template por segmento (offset, digital, comunicação visual); a empresa cria tudo do zero | `backend/database/seeders/` sem referência a `productive_process`; `GRAF-BASE-03-relatorio-entrega.md` §9.4 | Curva de implantação alta e padronização heterogênea entre empresas | **Baixa** (produto) |
| **B-06** | Código de operação único **por processo** (não por empresa) | `...190200_...:51-53`; `GRAF-BASE-04A` §6.1 | Biblioteca fragmentada; decisão **consciente e documentada**, com mitigação de rótulo `código · nome`. **Não é bug** | **Informativa** |


---

## 4. Seção C — cenários produtivos reais de gráfica/comunicação visual

**Resultado: ADERENTE (capacidade do modelo) com lacunas transversais conhecidas e registradas.** Nos quatro cenários, a cadeia `categoria → processo → operações → recursos/materiais` é suficiente para descrever o roteiro. As lacunas apontadas **não impedem** o cadastro; elas se dividem entre decisões conscientemente adiadas (`04.B` P-B0-10, P-1) e itens que pertencem à 04.B/04.C, não à BASE-03.

Catálogos reais extraídos do código: tipos de recurso `prepress`, `digital_printing`, `offset_printing`, `large_format`, `cutting`, `finishing`, `binding`, `other` (`ProductiveResource.php:47-89`); unidades de material `unit`, `sheet`, `ream`, `kilogram`, `gram`, `liter`, `milliliter`, `linear_meter`, `square_meter` (`Material.php:96-121`).

### 4.1 Cenário 1 — Cartão de visita / impressão digital

| Etapa | Operação (código) | Recursos | Materiais | Cobertura |
|---|---|---|---|---|
| Pré-impressão | `PRE-IMP` — conferência de arquivo | recurso `prepress` | — | **Completa** |
| Impressão | `IMP-DIG` — impressão 4×4 | recurso `digital_printing` | papel couché 300g (`sheet`) | **Completa** |
| Corte | `CORTE` — corte final | recurso `cutting` (guilhotina) | — | **Completa** |
| Acabamento | `LAM-FOSCA` — laminação fosca | recurso `finishing` (laminadora) | BOPP fosco (`square_meter`) | **Completa** |
| Embalagem | `EMB` — embalagem | — (operação sem recurso é permitida) | caixa (`unit`) | **Completa** |

Representa o fluxo real de uma gráfica digital sem adaptação forçada. Limitação: `run_time_minutes` não declara “por folha” nem “por milheiro” (C-01); a informação só existe no nome/hint da operação.

### 4.2 Cenário 2 — Fachada em ACM (comunicação visual)

| Etapa | Operação (código) | Recursos | Materiais | Cobertura |
|---|---|---|---|---|
| Medição/projeto | `MED-PROJ` — levantamento em campo | — | — | **Completa** (deslocamento no `run_time`) |
| Preparação de arquivo | `PRE-IMP` — adequação de arquivo | recurso `prepress` | — | **Completa** |
| Corte/usinagem | `CORTE-ACM` — corte e usinagem | recurso `cutting` (router) | chapa ACM (`square_meter`) | **Completa** |
| Impressão do adesivo | `IMP-ADES` — impressão de vinil adesivo | recurso `large_format` | vinil adesivo (`square_meter`) | **Completa** |
| Aplicação | `APLIC-ADES` — aplicação de adesivo | recurso `finishing` | vinil + transfer (`square_meter`) | **Completa** |
| Estrutura | `MONT-ESTR` — montagem de estrutura | recurso `other` (equipe/solda) | perfis metálicos (`linear_meter`) | **Completa** |
| Instalação | `INSTAL` — instalação em campo | recurso `other` (equipe, com `hourly_cost`) | — | **Completa com ressalva** |

**Ressalva:** nada no modelo distingue “fabricação” de “instalação” (C-04). A distinção existe apenas no nome/rótulo da operação; a 04.B resolve o mesmo tema no nível da **etapa** (`label` + `is_outsourced`), o que é suficiente para o custo. Também não há perda/quebra de chapa (C-02) — a 04.B registra perda **na etapa** (P-1).


### 4.3 Cenário 3 — Letreiro luminoso (letra caixa + LED)

| Etapa | Operação (código) | Recursos | Materiais | Cobertura |
|---|---|---|---|---|
| Projeto | `PROJ-ELET` — projeto elétrico/estrutural | recurso `prepress` | — | **Completa** |
| Fabricação da caixa | `CORTE-DOBRA` — corte e dobra de chapa | recurso `cutting` | chapa galvanizada (`square_meter`) | **Completa** |
| Pintura | `PINTURA` — pintura eletrostática | recurso `finishing` | tinta em pó (`kilogram`) | **Completa** |
| Elétrica | `MONT-LED` — montagem de LED e fonte | recurso `other` (bancada) | módulos LED (`unit`), fonte (`unit`) | **Completa** |
| Teste | `TESTE-LED` — teste e revisão | recurso `other` | — | **Completa** |
| Instalação | `INSTAL` — instalação e energização | recurso `other` (equipe) | cabo (`linear_meter`) | **Completa** |
| Terceirizado (ex.: galvanização) | `GALV-TERC` — galvanização terceirizada | — | — | **Parcial** |

**Ressalva:** a operação terceirizada só pode ser representada **como etapa do roteiro**; custo declarado e fornecedor textual vivem na 04.B (`is_outsourced`, `outsourced_cost`, `outsourced_cost_basis`, `outsourced_supplier_name` — `04.B0` §3.5). É coerente com a fronteira dos módulos, mas significa que a BASE-03, isolada, não sabe quanto custa uma etapa terceirizada.

### 4.4 Cenário 4 — Adesivação/envelopamento veicular

| Etapa | Operação (código) | Recursos | Materiais | Cobertura |
|---|---|---|---|---|
| Medição | `MED-VEIC` — medição e fotos do veículo | — | — | **Completa** |
| Impressão | `IMP-VINIL` — impressão de vinil | recurso `large_format` | vinil (`square_meter`), tinta (`milliliter`) | **Completa** |
| Laminação | `LAM-VINIL` — laminação protetora | recurso `finishing` | laminado (`square_meter`) | **Completa** |
| Recorte | `REC-PLOT` — recorte de plotter | recurso `cutting` | — | **Completa** |
| Aplicação | `APLIC-VEIC` — aplicação no veículo | recurso `finishing` | — | **Completa** |
| Acabamento | `ACAB-BORDA` — acabamento de bordas | — | — | **Completa** |
| Inspeção | `INSP-FINAL` — inspeção e entrega | — | — | **Completa** |

**Ressalva:** o esforço real é por metro quadrado aplicado, enquanto `run_time_minutes` é “por 1 unidade-base” do item (C-01). A 04.B resolve com `base_unit` e fatores explícitos (R-04/R-05); a BASE-03 permanece agnóstica, o que é correto — só não deve ser usada como fonte de pré-preenchimento (P-B0-10).

### 4.5 Lacunas transversais dos cenários

| ID | Lacuna | Afeta | Onde é resolvida | Situação |
|---|---|---|---|---|
| **C-01** | Tempo/quantidade sem **base declarada** (“por unidade” genérico) | Todos os 4 | `04.B` R-04 (`base_quantity`/`base_unit`) e P-B0-10 (não pré-preencher) | **Adiada conscientemente** |
| **C-02** | Sem **perda/quebra** por etapa | ACM, vinil, letreiro | `04.B` P-1 (perda na etapa) | Fora da BASE-03 |
| **C-03** | **Mão de obra** sem tipo próprio de recurso | Instalação, montagem | Contornável com recurso `other` + `hourly_cost` | **Contornável** |
| **C-04** | Operação sem **fase** (fabricação/instalação/terceirizada) | Fachada, letreiro | `04.B` etapa com `label` + `is_outsourced` | Fora da BASE-03 |
| **C-05** | Operação não se liga a **item** (por design) | Todos | `04.B` `technical_sheet_stages` | Correto |
| **C-06** | Operação pertence a **um** processo → duplicação em cenários multi-processo | Letreiro, elementos | `04.A` §6.1 (aceito), rótulo `código · nome` | **Decisão registrada** |
| **C-07** | Apenas **um** recurso principal por operação | Cenários com 2 máquinas em paralelo | `is_primary` é descritivo; `quantity` cobre o volume | **Suficiente** |


---

## 5. Seção D — integração contratual com a GRAF-BASE-04

**Resultado: ADERENTE / COMPATÍVEL.** O contrato da 04.B referencia a BASE-03 por `productive_operation_id` e lê `productive_resources`/`materials`; a BASE-03 **não precisa de nenhuma alteração estrutural** para a 04.B começar. As lacunas encontradas (D-01 e D-02) são de **payload/contrato**, com correção aditiva e barata.

### 5.1 O que a 04.B exige da BASE-03 × o que a BASE-03 entrega

| Requisito da 04.B | Evidência na 04.B | O que a BASE-03 entrega | Evidência na 03 | Situação |
|---|---|---|---|---|
| Operação como **vocabulário** da etapa (id, código, nome) | §8.1, linha 1665 (“Operação de qualquer processo ativo da empresa; sem default persistido”) | `id`, `code`, `name`, `process_id`, `process_name` | `Presenters/ProductiveOperationPresenter.php:31-76` | **Atendido** |
| Operação de **processo ativo** | §8.1 (linha 1665) + R-08 (“todas as referências … ativas e da mesma empresa”) | `options` lista apenas processos ativos; `resolveProcess` recusa processo inativo em **novo** vínculo; `show`/`index` não informam o status do processo | `Services/ProductiveOperationService.php:92-99,360-382`; presenter sem `process_status` | **Parcial** (D-01) |
| R-08: referências ativas e da mesma empresa na **ativação** | R-08 (`04.B0:149`) | `status` explícito no payload; escopo de empresa garantido por `company.context`/`forCompany` (o `company_id` não é exposto) | `Services/ProductiveOperationService.php:360-382`; `Presenters/…:31-76` | **Atendido** (a 04.B deve validar o *processo* — D-01) |
| R-09: inativação posterior **não invalida** versão ativa | R-09 (`04.B0:150`) | Inativação por status, sem exclusão física | `Models/*.php:22,26`; rotas sem `DELETE` | **Atendido** |
| Recursos com `type`/`type_label` e `capacity_unit_label` no seletor | §5.11 (linhas 1344-1373) | `type`, `type_label`, `hourly_cost`; **`capacity_unit`/`speed_unit` são selecionados e descartados** | `Services/ProductiveOperationService.php:102-124`; `Presenters/…:98-122` | **Parcial** (D-02) |
| Materiais com `unit`/`unit_label`/`reference_cost` | §5.11 | `unit`, `unit_label`, `reference_cost`; unidade herdada no vínculo | `Services/…:126-137`; `Presenters/…:124-142` | **Atendido** |
| Nenhuma conversão automática de unidade | R-05 | Herda a unidade do material, **não converte** | `Services/ProductiveOperationService.php:527` | **Atendido** |
| Exclusão física impossível | R-10/R-13 | Sem `DELETE`; soft delete | `Routes/api.php` | **Atendido** |
| Mesma empresa em todas as leituras | R-12 | `company.context` + `forCompany` | `Routes/api.php:26-108` | **Atendido** |

### 5.2 Confronto com a 04.A (definição funcional)

| Decisão da 04.A | Como a BASE-03 se posiciona | Situação |
|---|---|---|
| §5.2 — opção **2**: etapa com parâmetros **autoritativos**, operação como biblioteca | A operação permanece catálogo genérico com tempos e vínculos padrão; a 03 não consome nem calcula custo | **Compatível** |
| §5.2 — “valor da operação é referência padrão, usada para **pré-preencher**” | A 04.B **adia** o pré-preenchimento (P-B0-10) porque a base de tempo da operação não é declarada | **Divergência documental** (D-05) |
| §5.5 — terceirização com `outsourced_cost` **na etapa** | A 03 não tem campo de terceirização e **não precisa ter**: o custo é da etapa | **Compatível** |
| §6.1 — operação pertence a um processo; duplicação aceita | Mantido exatamente assim | **Compatível** (A-02) |
| §6.2 — ambiguidade de `quantity`/tempo | A 03 mantém a ambiguidade; a 04.B a resolve na etapa (R-04) e proíbe pré-preencher | **Compatível com ressalva** (B-03/C-01) |
| §6.6 — ausência de referência bidirecional item ↔ produção | A 03 não referencia `catalog_items`; a ligação nasce na ficha (04.B) | **Compatível** |


### 5.3 Risco identificado na fronteira

O ponto mais sensível **não é estrutural**: é a possibilidade de uma ficha técnica referenciar operação cujo **processo** esteja inativo. A 04.B exige “operação de qualquer processo ativo”, mas R-08 só verifica se a **operação** está ativa. Se a validação da 04.B consultar apenas `productive_operations.status`, uma operação ativa de processo inativo passaria na ativação.

- **Na interface:** risco baixo, porque o seletor da 04.B deverá listar apenas processos ativos.
- **Via API:** risco real, porque o payload envia apenas `productive_operation_id`.
- **Correção preferível (lado da 04.B, custo zero na 03):** validar `productive_operations` ⋈ `productive_processes` com `status = active` na ativação.
- **Alternativa aditiva na 03 (sem migration):** expor `process_status` em `toArray`/`options`; desnecessária se a 04.B fizer o *join*.

### 5.4 Achados da seção D

| ID | Achado | Evidência | Impacto | Responsável | Criticidade |
|---|---|---|---|---|---|
| **D-01** | O payload de operação **não informa o status do processo**; R-08 valida apenas a operação | `Presenters/ProductiveOperationPresenter.php:31-76`; `04.B0:149,1665` | Ficha nova pode referenciar operação de processo inativo se a 04.B não fizer *join* | 04.B (validação) | **Média** |
| **D-02** | `capacity_unit` e `speed_unit` são **selecionados e não devolvidos** em `options`; a 04.B §5.11 espera `capacity_unit` + `capacity_unit_label` no seletor de recurso | `Services/ProductiveOperationService.php:102-124`; `Presenters/ProductiveOperationPresenter.php:98-122`; `04.B0:1359-1363` | *Dead select* na 03; se a 04.B reutilizar as opções da 03, o rótulo de capacidade não vem | 03 (+04.B constrói o próprio endpoint) | **Baixa** |
| **D-03** | FKs de **referência** em `productive_operation_resources`/`_materials` e a FK de categoria usam `cascadeOnDelete`/`nullOnDelete`, enquanto a 04.B usa `restrictOnDelete` | `...190300_...:32-34`, `...190400_...:32-34`, `...190100_...:30-33`; `04.B0:578-592` | Diferença **deliberada e documentada**; risco residual somente por exclusão física fora da API (impossível pelas rotas) | 03 (documentação) | **Informativa** |
| **D-04** | `GRAF-BASE-03-relatorio-entrega.md` §9.3 recomenda derivar custo de setup/execução “sem nova migration”; a 04.A §5.2 e a 04.B (R-04, P-B0-10) determinam que o **parâmetro da etapa é autoritativo** | `GRAF-BASE-03-relatorio-entrega.md` §9.3; `04.A` §5.2; `04.B0:145,1853` | Orientação divergente pode induzir dupla contagem na 04.C | Documentação (03) | **Baixa** |
| **D-05** | A 04.A §5.2 prevê pré-preenchimento a partir da operação; a 04.B **adia** (P-B0-10) | `04.A` §5.2; `04.B0:1853` | Divergência entre documentos; o comportamento implementado (não pré-preencher) é o mais seguro | Documentação (04.A) | **Baixa** |
| **D-06** | Índice de operações limita `per_page` a 100; não é fonte adequada de seletor em empresas grandes | `Requests/ProductiveOperationIndexRequest.php:30` | Nenhum: a 04.B deve usar `options` (sem paginação) ou consultar os modelos | 04.B | **Informativa** |

### 5.5 Veredito da integração

**Compatível sem correção estrutural.** A BASE-03 entrega o vocabulário, o status e o multiempresa que a 04.B exige; a 04.B já assume custo, terceirização, perda e base de tempo. As duas ações necessárias são **aditivas de baixo custo**: D-01 se resolve no lado da 04.B (validação por *join*), e D-02 se resolve expondo o rótulo de capacidade na 03 ou dispensando as opções da 03 na 04.B — nenhuma das duas exige migration.


---

## 6. Matriz consolidada de divergências

| ID | Divergência | Origem | Criticidade | Responsável | Correção proposta | Impacto se não corrigir |
|---|---|---|---|---|---|---|
| **B-01** | Descrição/Observações de processo sem input na interface (e busca prometendo descrição) | BASE-03 frontend | **Média** | Engenharia (03) | Adicionar campos ao modal e ajustar placeholder | Perda de informação de escopo; busca enganosa |
| **B-02** | Nome de processo/operação sem chave de unicidade nem normalização persistida | BASE-03 backend/dados | **Média** | Engenharia (03) | Normalizar em PHP + validar unicidade + (opcional) coluna/índice normalizado | Duplicidade semântica crescente |
| **B-03** | `quantity` e `run_time_minutes` sem base declarada e sem orientação na UI | BASE-03 frontend (+04.B) | **Média** | Produto + Engenharia (03) | Hints explícitos (“por 1 unidade da operação”, “por lote”) + registro da limitação | Erro de cadastro; custo errado **se** a 04.B prefillar |
| **D-01** | Status do processo ausente do payload; R-08 só valida a operação | Integração 03 ↔ 04.B | **Média** | Engenharia (04.B) | *Join* `operations ⋈ processes` na ativação; opcionalmente expor `process_status` | Ficha com etapa de processo inativo |
| **B-04** | `sequence` default `1` sem sugestão; hint promete sugestão | BASE-03 frontend | **Baixa** | Engenharia (03) | Pré-preencher “próxima ordem” e corrigir hint | Ordenação empírica por `id` (ordem de cadastro) |
| **B-05** | Sem catálogo/template inicial por segmento | Produto | **Baixa** | Produto | Catálogo sugerido (não obrigatório) por segmento | Implantação mais lenta |
| **D-02** | `capacity_unit`/`speed_unit` selecionados e descartados em `options` | BASE-03 backend | **Baixa** | Engenharia (03) | Expor `capacity_unit(_label)` ou remover do `select` | *Dead code*; seletor sem rótulo de capacidade |
| **D-04** | Relatório recomenda derivar custo “sem nova migration”, contrariando 04.A/04.B | Documentação 03 | **Baixa** | Documentação | Corrigir §9.3 para “custo é da etapa (04.B/04.C)” | Dupla contagem na 04.C |
| **D-05** | 04.A prevê prefill; 04.B adia (P-B0-10) | Documentação 04.A/04.B | **Baixa** | Documentação | Registrar o adiamento como decisão vigente | Expectativa divergente entre times |
| **B-06** | Código de operação único por processo | Decisão de projeto | **Informativa** | Produto | Nenhuma (já mitigado por rótulo) | — |
| **D-03** | Cascatas em FKs de referência na 03 × `restrict` na 04.B | Decisão documentada | **Informativa** | Engenharia (03) | Nenhuma; manter nota no código/relatório | — |
| **D-06** | `per_page` máx. 100 no índice de operações | API 03 | **Informativa** | Engenharia (04.B) | Usar `options`/modelos, não o índice paginado | Nenhum |

**Distribuição:** 0 bloqueantes · 0 não aderentes · 4 médias · 5 baixas · 3 informativas.


---

## 7. Proposta corretiva consolidada (única, sequenciada e **não implementada**)

> **Nada desta seção foi executado.** A auditoria é somente leitura; a execução depende de aprovação.

### Pacote 1 — Completude e orientação do cadastro (BASE-03, frontend)

| Item | Ação | Arquivo-alvo | Critério de aceite |
|---|---|---|---|
| 1.1 | Adicionar **Descrição** (500) e **Observações** (2000) ao modal de processo, com contadores | `frontend/app/(main)/processos-produtivos/page.tsx` | Criar/editar processo persistindo os dois campos; grid e busca coerentes |
| 1.2 | Adicionar **Status** ao modal de processo (ou tornar explícito que só se altera pela ação da linha) | idem | Comportamento consistente com Categoria e Operação |
| 1.3 | Hint de `run_time_minutes`: “tempo por 1 unidade produzida da operação — a base por item é definida na ficha técnica” | `frontend/app/(main)/operacoes-produtivas/page.tsx` | Texto visível; nenhuma mudança de contrato |
| 1.4 | Hint/rótulo de `quantity` de recurso e material: “quantas unidades deste recurso/material a operação consome por execução padrão” | idem | Texto visível nos dois blocos |
| 1.5 | Sugerir `sequence` = maior + 1 ao abrir o modal (mantendo editável) | ambos | Hint passa a ser verdadeiro |
| 1.6 | Ajustar placeholder de busca de processos para refletir apenas campos preenchíveis | processos | Nenhuma promessa de campo inexistente |

### Pacote 2 — Padronização de nomes (BASE-03, backend + migration aditiva)

| Item | Ação | Detalhe técnico | Critério de aceite |
|---|---|---|---|
| 2.1 | Normalizar `name` no serviço (trim + colapso de espaços internos + `mb_strtolower`/`Str::ascii` **na comparação**, preservando a grafia digitada para exibição) | `ProductiveProcessService`, `ProductiveOperationService` | “Impressão  Offset” e “Impressao offset” passam a colidir |
| 2.2 | Validar unicidade por nome no escopo correto (empresa para processo; empresa+processo para operação) | requests + serviços | Mensagem clara de duplicidade |
| 2.3 | Índice único **opcional** com coluna normalizada (migration nova em `migrations-core`, aditiva) | `php artisan make:migration` | Sem quebra de dados existentes; reversível |
| 2.4 | Testes de feature para duplicidade com acento/caixa/espaço | `ProductiveProcessesModuleTest` | Cobertura nos dois cadastros |

**Ressalva técnica obrigatória:** a indiferença a acento/caixa hoje vem da colação `utf8mb4_unicode_ci` (`config/database.php:55`). Como a suíte pode rodar em SQLite (`backend/.env.example:24`), a regra **deve** ser implementada em PHP, sem depender da colação.

### Pacote 3 — Fronteira com a BASE-04 (contrato)

| Item | Ação | Onde | Critério de aceite |
|---|---|---|---|
| 3.1 | Na ativação da versão, validar **operação ativa E processo ativo** da mesma empresa | 04.B (`technical_sheet_stages`) | Teste de nova regra; R-08 ampliada para “operação de processo ativo” |
| 3.2 | No endpoint de opções da 04.B, devolver `capacity_unit`/`capacity_unit_label` (e `speed_unit`) do recurso | 04.B §5.11 | Payload conforme contrato |
| 3.3 | (Opcional, se 3.1 não for feito) expor `process_status` em `options`/`toArray` da 03 | 03 | Campo aditivo, sem migration |
| 3.4 | Usar `options` ou consulta direta — nunca o índice paginado — para montar seletores | 04.B | Sem truncamento em >100 operações |

### Pacote 4 — Documentação e registro de decisões

| Item | Ação |
|---|---|
| 4.1 | Corrigir `GRAF-BASE-03-relatorio-entrega.md` §9.3: custo de setup/execução é da **etapa** (04.A §5.2, 04.B R-04); a 03 não é fonte de custo |
| 4.2 | Registrar em `04.A` que o pré-preenchimento foi **adiado** por P-B0-10 |
| 4.3 | Registrar B-06 (código único por processo) e D-03 (cascatas) como decisões conscientes |
| 4.4 | (Produto) Avaliar catálogo/template inicial por segmento — fora do escopo desta correção |

### Ordem recomendada

`Pacote 1` (impacto imediato no usuário) → `Pacote 2` (integridade de dados) → `Pacote 3` (desbloqueia a 04.B com segurança) → `Pacote 4` (documentação, pode correr em paralelo).


---

## 8. Respostas diretas às perguntas da auditoria

| Pergunta | Resposta |
|---|---|
| **A BASE-03 entrega o que foi aprovado?** | **Sim.** 6/6 critérios de aceite verificados, 21 rotas, três cadastros operáveis pela interface, navegação e permissões no padrão do produto, sem exclusão física |
| **O cadastro está padronizado?** | **Parcialmente.** Código é normalizado e único nos escopos corretos; categoria tem unicidade tolerante a caixa/acento. **Nome** de processo/operação não tem chave de unicidade e a categoria não colapsa espaço interno (B-02). `sequence` não é sugerida (B-04) |
| **O cadastro está orientado para uso real?** | **Quase.** Os hints de setup, status, categoria e listas vazias são exemplares; faltam inputs para descrição/observações de processo (B-01) e hints para as quantidades (B-03) |
| **Os cenários de gráfica/comunicação visual são representáveis?** | **Sim, nos quatro cenários** (impressão digital, fachada ACM, letreiro luminoso, adesivação veicular), com recursos e materiais reais do catálogo. As lacunas (base de tempo, perda, fase, terceirização) são **da etapa** e estão endereçadas na 04.B |
| **A BASE-03 sustenta a GRAF-BASE-04?** | **Sim.** Vocabulário, status, multiempresa e vínculos atendem R-08/R-09/R-12. Restam dois ajustes de payload: status do processo (D-01) e capacidade do recurso nas opções (D-02) |
| **É necessário alterar migrations da BASE-03 para a 04.B?** | **Não.** A 04.B referencia por `id` e já assume custo, terceirização e perda. Alterações na 03 são apenas as do Pacote 1/2, independentes da 04 |
| **Existe risco de dupla contagem de custo?** | **Não pela 03**, que não calcula custo. O risco existe se alguém seguir a recomendação do §9.3 do relatório de entrega (D-04) em vez de R-04 |
| **A auditoria alterou algo no sistema?** | **Não.** Apenas este relatório foi criado |

---

## 9. Conclusão

A **GRAF-BASE-03 está aderente ao escopo aprovado e pronta para sustentar a GRAF-BASE-04**, com um conjunto pequeno e bem delimitado de ajustes de padronização e de payload. Não há dívida estrutural: o modelo em três níveis com satélites de consumo é o adequado para gráfica/comunicação visual, o ciclo de vida é coerente com o princípio “inativa, não exclui”, e a separação de responsabilidades com a 04.B (vocabulário aqui, parâmetros e custo lá) está correta e documentada em ambos os lados.

**Veredito final: ADERENTE COM AJUSTES.** Nenhum item classificado como “não aderente” ou bloqueante. Recomenda-se executar o Pacote 1 e o Pacote 2 antes de a 04.B entrar em produção, e resolver D-01 no próprio contrato da 04.B.

### 9.1 Rastreabilidade das evidências

| Fonte | Uso nesta auditoria |
|---|---|
| `backend/database/migrations-core/2026_10_20_190000..190500` | Estrutura, índices, FKs e navegação |
| `backend/app/Modules/ProductiveProcesses/**` (Controllers, Requests, Services, Presenters, Models, Routes) | Regras de normalização, unicidade, status, payload e autorização |
| `backend/app/Modules/ProductiveResources/Models/ProductiveResource.php`, `backend/app/Modules/Materials/Models/Material.php` | Catálogos de tipos e unidades usados nos cenários |
| `backend/tests/Feature/ProductiveProcessesModuleTest.php` (19 métodos) e `ProductiveMenuIntegrationTest.php` | Comportamentos fixados por teste |
| `frontend/app/(main)/processos-produtivos/**`, `frontend/app/(main)/operacoes-produtivas/page.tsx`, `frontend/services/productiveProcessService.ts` | Campos, hints, placeholders, payload e navegação |
| `docs/reports/GRAF-BASE-03-relatorio-entrega.md` | Escopo declarado, critérios de aceite e §9.3 (D-04) |
| `docs/reports/GRAF-BASE-04A-definicao-funcional.md` §5.2/§5.5/§6 | Decisão de modelagem, terceirização e divergências |
| `docs/reports/GRAF-BASE-04B0-contrato-tecnico.md` R-01..R-16, §3.5, §3.11, §5.11, §8.1, P-B0-10 | Contrato de integração e limites |

### 9.2 Como reconferir (somente leitura)

```bash
# 1. Estrutura e índices
grep -n "unique\|foreignId\|decimal" backend/database/migrations-core/2026_10_20_1900*.php

# 2. Normalização e unicidade
grep -n "normalizeCode\|assertUnique\|LOWER(TRIM" -r backend/app/Modules/ProductiveProcesses/Services

# 3. Campos sem input na interface de processos
grep -n "description\|notes\|status" "frontend/app/(main)/processos-produtivos/page.tsx"

# 4. Colação do banco (explica a indiferença a acento/caixa)
grep -n "collation" backend/config/database.php
```

### 9.3 Assinatura

| Item | Valor |
|---|---|
| Auditor | Engenharia de Produto — GPROS Gráfica |
| Data | 20/10/2026 |
| Base auditada | HEAD `49f17ee` + árvore de trabalho (257 entradas não commitadas) |
| Escopo | Somente leitura; nenhuma correção implementada |
| Destinatário | Engenharia (BASE-03 / BASE-04) e Produto |
| Próximo passo sugerido | Aprovar Pacotes 1–4; abrir D-01 no backlog da 04.B e D-02 no da 03 |

---

**Fim do relatório.**

