# GRAF-COM-B1-FE-02 — Regras de custo na configuração comercial do item

**Entrega:** `GRAF-COM-B1-FE-02`
**Objeto:** seção **“Regras de custo”** no workspace
`/configuracoes-comerciais/{id}` — listagem (`CB1-E09`), cadastro
(`CB1-E10`, criar/editar) e estado (`CB1-E11`, ativar/inativar) das regras de
custo comercial, consumindo `/api/v1/commercial/cost-rules` com o escopo
`commercial.cost_rules`.
**Tipo:** implementação de **frontend** + homologação em navegador real (CDP).
**Data:** 17/11/2026 · **Rodada válida:** QA final `EXIT=0` (21/21 verificações) e,
no **FIX-01**, **45/45 verificações com dados reais** (`EXIT=0`).
**Alteração de backend nesta fase:** **nenhuma** (a superfície HTTP já existia).
**Migration criada:** **nenhuma**. **Migration aplicada:** as **2 já versionadas**
foram aplicadas na base de dev no FIX-01 (§13.1). **Commit/push/deploy de
código:** não executados.
**Veredito (R1, vigente):** **HOMOLOGADA COM DADOS REAIS** — `POST`/`PUT`/`PATCH`
exercitados em navegador real, persistência conferida no MySQL, isolamento por
`company_id` provado e base restaurada (43 tabelas idênticas em contagem e
checksum). Ver §13 e §14.
**Veredito R0 (histórico):** concluído na fronteira de apresentação, com **1
bloqueio de ambiente herdado** — a base `gpros_grafica_dev` não tinha as duas
tabelas de regras (`item_cost_effect_rules`, `item_cost_effect_rule_options`),
então `GET /commercial/cost-rules` respondia **500** em dev. **Bloqueio
resolvido no FIX-01** (§13.1). **2 defeitos** de produto foram encontrados e
corrigidos no R0 (§7); **5 defeitos de instrumento** no FIX-01 (§13.7).

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-FE-02-relatorio.md` |
| Revisão | **R1** — FIX-01: homologação funcional com dados reais (R0 = emissão, com QA por interceptação) |
| Produto alterado | **frontend** (`configuracoes-comerciais/`, `lib/`, `services/`, `tests/`, `package.json`) — no R0; **nada** no FIX-01 |
| Backend / migration / seeder / permissão | **não tocados** (no FIX-01 apenas as **2 migrations já versionadas** foram aplicadas na base de dev) |
| Roteiro | `docs/reports/evidence/GRAF-COM-B1-FE-02/gpros-fe02-qa.mjs` (R0, com interceptação) · `docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/gpros-fe02fix01-homolog.mjs` (R1, sem interceptação) |
| Saída da rodada válida | R0: `fe02-qa.json` + `fe02-qa-run.md` (21/21) · **R1: `fix01-homolog.json` (45/45, dados reais)** |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-FE-02/` (8 capturas + 4 documentos) · `docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/` (12 capturas + 13 documentos) |
| Veredito vigente | **§14 — FE-02 homologada com dados reais (R1)** |

## 1. Entregáveis — mapa de leitura

| # | Entregável | Onde está |
|---|---|---|
| 1 | O que foi entregue, arquivo por arquivo | §2 |
| 2 | Contrato consumido e decisões de tela (29 chaves, `is_active` só por `PATCH`) | §3 |
| 3 | Comportamento de permissão (consulta × escrita) e de erro | §4 |
| 4 | Validação executada: unidade, tipos, build, navegador real | §5 |
| 5 | Medição da rodada (21 verificações, 8 capturas) | §6 |
| 6 | Defeitos encontrados e corrigidos | §7 |
| 7 | Ambiente: a lacuna das migrations e como o roteiro conviveu com ela | §8 |
| 8 | Contenção (sem escrita, sem migration, sem commit) | §9 |
| 9 | Pendências com ID, próxima implementação e status vs. meta 24/11/2026 | §10–§12 |


## 2. O que foi entregue

| Arquivo | Papel | Tamanho |
|---|---|---|
| `frontend/lib/itemCostRule.ts` | **núcleo puro**: tipos do contrato, vocabulário fechado, estado do formulário, montagem do payload de 29 chaves, leitura do erro, resumo pt-BR de condição/efeito, ordenação por precedência | 1.134 linhas |
| `frontend/app/(main)/configuracoes-comerciais/ItemCostRulesSection.tsx` | seção da tela: escopo da versão, grade (`DataGrid`), formulário (`CostRuleForm`), inativar/ativar, estados de permissão e de erro | 1.380 linhas |
| `frontend/services/itemConfigurationService.ts` | `listCostRules`, `createCostRule`, `updateCostRule`, `updateCostRuleStatus` sobre `/commercial/cost-rules` | 222 linhas |
| `frontend/tests/itemCostRule.test.mjs` | `node:test` do núcleo puro (payload, validação local, erro HTTP, resumos) | 732 linhas |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | **única alteração em arquivo existente** do produto: importa e renderiza a seção no detalhe da configuração | 2 pontos |
| `frontend/package.json` | script `test:item-cost-rule` | 1 linha |

Nada além disso foi alterado: `backend/`, migrations, seeders, permissões,
`ui-kit.css` e demais telas ficaram intactos.

## 3. Contrato consumido e decisões de tela

| Rota | Uso na tela |
|---|---|
| `GET /commercial/cost-rules?catalog_item_id&technical_sheet_version_id&per_page` | lista da versão em foco (envelope `data` + `meta`) |
| `POST /commercial/cost-rules` | “Nova regra” |
| `PUT /commercial/cost-rules/{id}` | “Editar” — corpo **substitutivo** |
| `PATCH /commercial/cost-rules/{id}/status` | “Ativar”/“Inativar” — **único** caminho para `is_active` |

Decisões que valem registro:

1. **Payload sempre completo (29 chaves).** `StoreItemCostRuleRequest::ACCEPTED_KEYS`
   é whitelist fechada e, no `PUT`, chave omitida é **limpa**. A tela envia as 29
   chaves sempre, com `null` no que a condição/efeito escolhidos não usam —
   mandar “só o preenchido” apagaria o resto em silêncio.
2. **`is_active` é somente leitura no corpo.** A grade tem badge `Ativa`/`Inativa`
   e a ação é o `PATCH …/status`; nenhum `PUT` carrega o campo.
3. **A tela é mais estrita que o backend em 2 pontos**, ambos deliberados e
   cobertos por teste: `set_material_consumption` com origem `area` também exige
   `value_quantity` (o applier recusaria a regra), e `add_stage` /
   `has_customer_material` **não** são oferecidos (desabilitado por decisão e
   sem fonte de dados, respectivamente).
4. **Erro 5xx não vira texto de tela** — ver §7.2.
5. **Precedência** vem do servidor na ordem `precedence → id`; a tela sugere a
   próxima livre (`nextCostRulePrecedence`) e não reordena o que veio.
6. **Escopo visível**: a seção declara a versão em foco
   (`v{n} (#{id}) · {item} · {n} regra(s), {n} ativa(s)`) — a regra é por versão
   da ficha (`D-1`), não pela versão ativa do momento.
7. **Grade pelo padrão do produto** (`components/ui/DataGrid`), com busca por
   código, nome, condição, efeito e precedência; colunas Precedência · Código ·
   Regra · Condição · Efeito · Situação · Ações.

## 4. Permissão e erro

| Situação | Comportamento |
|---|---|
| sem `commercial.cost_rules.view` | `#cost-rules-access-denied` (informativo), nenhuma chamada de listagem |
| com `view`, sem `create`/`update` | `#cost-rules-write-denied` (informativo), grade visível, botões de escrita desabilitados |
| falha de contexto (versão/etapas) | `#cost-rules-context-error`, formulário indisponível |
| falha de listagem | `alert-danger` com texto **acionável** (`Falha ao carregar as regras de custo.`), grade e “Nova regra” continuam na tela |
| `422` | mensagem do servidor + `errors.<campo>` ancorados no campo |
| `403`/`404`/`409` | mensagem do servidor (códigos `configuration.*` do catálogo) |

## 5. Validação executada

| Verificação | Comando | Resultado |
|---|---|---|
| Unidade (núcleo puro) | `npm run test:item-cost-rule` | **28/28** testes, 0 falhas (`T-CR-01…T-CR-09d`) |
| Tipos | `npx tsc --noEmit` | `exit=0`, sem saída |
| Build de produção | `npm run build` | `exit=0`, `Compiled successfully`, 41 páginas geradas |
| Navegador real (CDP) | `node …/gpros-fe02-qa.mjs` | **21/21** verificações, `EXIT=0` |
| Lint | `npx eslint …` | **não executável**: o `frontend/` não tem arquivo de configuração do ESLint (`next lint` pediria setup interativo) — pendência `FE02-P03` |

Saídas preservadas em `docs/reports/evidence/GRAF-COM-B1-FE-02/`:
`fe02-qa-run.md` (roteiro) e `fe02-testes-tipos-build.md` (unidade, tipos, build).

## 6. Rodada CDP — o que foi provado

Ambiente: `http://localhost:8090`, Chrome headless, viewport 1600 × 1000, login
real (token `gpros_token`), ficha **28** / versão **35** / item **3**.

| ID | Verificação | Resultado |
|---|---|---|
| V0 | login real e cenário com versão fixada | OK |
| V1 | seção renderizada na tela existente + escopo igual ao da API | OK |
| V2 | grade igual à API (códigos, ordem) | OK |
| V2 | condição e efeito em pt-BR (`Sempre`, `12,5 min`, `entre 0,5 e 2`, `(1)`) | OK |
| V2 | situação de cada regra (`Ativa`/`Inativa`) | OK |
| V2 | contagem de ativas no escopo (`2 regra(s), 1 ativa(s)`) | OK |
| V3 | formulário abre **sem** escrever; efeito vazio sem campos de alvo | OK |
| V4 | `measure_between` → campos de medida e faixa | OK |
| V5 | `attribute_option_is` → característica e opção | OK |
| V6 | `set_run_time` → etapa alvo e minutos | OK |
| V7 | `add_resource` → etapa, recurso, quantidade e “principal” | OK |
| V8 | salvar vazio → 4 mensagens locais + alerta, **sem** chamar a API | OK |
| V9 | cancelar fecha e devolve a grade | OK |
| V10 | falha do backend vira aviso legível e a tela **não** quebra | OK |
| R1 | nenhuma escrita de negócio | OK (0) |
| R1 | sem erro de API inesperado (fora dos passos de ambiente) | OK |
| R1 | sem erro de console (fora dos passos de ambiente) | OK |

8 capturas: `01-secao-regras-de-custo.png` … `08-falha-de-leitura-do-backend.png`.

**A expectativa não é escrita à mão**: o roteiro injeta um corpo idêntico ao de
`ItemCostRulePresenter::paginated()` (2 regras, 1 ativa) e confere a grade
**contra esse corpo**, mais o texto que a tela deriva dele (nome de recurso
resolvido da versão: *“Acrescentar Impressora digital HML (1) em etapa #2”*).

## 7. Defeitos encontrados e corrigidos nesta rodada

### 7.1 O roteiro contava a linha de “nenhuma regra” como registro (D-1)

`DataGrid` renderiza uma linha de `emptyMessage` quando não há dados; a
primeira versão da verificação `V2` comparava `tbody tr` com o total da API e
falhava com `0` regras. Correção no **roteiro** (não no produto): a expectativa
passou a derivar do corpo injetado e o caso vazio deixou de ser ambíguo.

### 7.2 A tela mostrava a exceção do servidor em `5xx` (D-2 — corrigido no produto)

Com a base de dev sem as tabelas, o `GET` devolve **500** e o `message` do
Laravel (SQLSTATE + trecho da consulta) aparecia **dentro do alerta da tela** —
vazamento de interno e texto inútil para o usuário.

Correção em `lib/itemCostRule.ts` (`describeCostRuleError`):

- `5xx` → `message` recebe o **fallback** acionável (`Falha ao carregar as
  regras de custo.`);
- o texto original passa a `serverMessage` (diagnóstico, **nunca** renderizado);
- novo `isServerFailure` para quem quiser distinguir a falha interna;
- `4xx` mantém o comportamento anterior (mensagem do servidor + `errors.<campo>`);
- falha sem resposta (rede) mantém a mensagem lançada, como antes.

Cobertura: novo teste **`T-CR-08d`** (500 com SQLSTATE e 503 sem JSON) e a
verificação **V10** passou a exigir que o alerta **não** contenha `SQLSTATE` e
mostre o texto acionável. Antes: `alert = "SQLSTATE[42S02]…"`; depois:
`alert = "Falha ao carregar as regras de custo."`.


## 8. Ambiente — lacuna herdada, medida e contornada (R0)

> **Estado em R1 (FIX-01):** a lacuna descrita abaixo foi **resolvida** — as duas
> migrations foram aplicadas na base de dev e o roteiro foi refeito **sem**
> interceptação (§13). Esta seção fica como registro histórico do R0.

`gpros_grafica_dev` tinha **2 migrations pendentes** desta funcionalidade
(`2026_11_05_120200_create_item_cost_effect_rules_table`,
`2026_11_05_120300_create_item_cost_effect_rule_options_table`) e **nenhuma** das
duas tabelas. Medição reproduzível em
`docs/reports/evidence/GRAF-COM-B1-FE-02/ambiente-dev-migrations.md`.

Isso **não** é defeito de código: a superfície HTTP de backend existe e tem
testes (`backend/tests/Feature/ItemCostRuleHttpTest.php`,
`ItemCostRuleListStatusTest.php`); é a base de dev que está atrás do
repositório. Aplicar migration em dev é ato de deploy e **não** foi feito aqui.

Para homologar a apresentação sem depender da base, o roteiro:

1. faz o `GET` real **uma vez** e registra `steps.ambiente` (status 500 +
   mensagem + lista das 2 migrations pendentes) — não é falha de tela;
2. habilita `Fetch.enable` só para `/commercial/cost-rules` e responde a
   listagem com o corpo de 2 regras (nada é gravado);
3. no fim desabilita a interceptação, recarrega e prova (**V10**) que a falha
   real do backend vira aviso legível.

Consequência no R0: a **escrita real** (`POST`/`PUT`/`PATCH`) não pôde ser
exercitada ponta a ponta — era `FE02-P01`/`FE02-P02`, **ambas fechadas no FIX-01**
(§13).

## 9. Contenção (R0)

> **Estado em R1 (FIX-01):** houve escrita real **autorizada e limpa** — 2 regras
> criadas, editadas e removidas, mais o token da sessão, com restauração provada
> (§13.6). A tabela abaixo descreve apenas o R0.

| Item | Estado |
|---|---|
| Escrita de negócio no banco | **0** (`businessWrites = []`; `POST`/`PUT`/`PATCH` de regra não foram chamados) |
| Backend alterado | **não** |
| Migration / seeder / permissão | **não** |
| CSS/tema | **não** (`ui-kit.css` intocado) |
| Commit / push / deploy | **não** |
| Credenciais | lidas de `~/.config/gpros-grafica-core/core-credentials.json`, nunca impressas |

## 10. Pendências

| ID | Descrição | Bloqueia? |
|---|---|---|
| ~~**FE02-P01**~~ | ~~Aplicar as 2 migrations de regras na base de dev~~ | **FECHADA no FIX-01** (§13.1) |
| ~~**FE02-P02**~~ | ~~Repetir o roteiro sem injeção após `FE02-P01`~~ | **FECHADA no FIX-01** (45/45, §13.2) |
| **FE02-P03** | `frontend/` não tem configuração de ESLint — `npx eslint` e `next lint` não executam; definir se o projeto adota lint no frontend | não |
| ~~**FE02-P04**~~ | ~~O roteiro usa injeção para a listagem~~ | **FECHADA no FIX-01** (listagem real medida) |
| **FE02-P05** | Suíte de backend não reexecutada nesta fase (mudança é só de frontend); `phpunit` local sem env de testes aponta para SQLite inexistente | não |
| **FE02-P06** | Árvore com **288** entradas não commitadas (`39 M` + `249 ??`, das quais só **3** desta fase) — separar o commit | não |
| **FIX01-P01…P07** | Pendências abertas pela homologação com dados reais | ver §13.10 |

## 11. Próxima implementação

1. ~~**Aplicar `FE02-P01`** e rodar `FE02-P02`~~ — **feito no FIX-01** (§13):
   a funcionalidade está homologada com dados reais.
2. **B2 (tela do gestor)** já tem o insumo que faltava: a seção entrega
   listagem + cadastro + estado com o vocabulário fechado do motor.
3. Revisar com o Gerente os 2 pontos em que a tela é **mais estrita** que o
   backend (§3.3) — hoje eles impedem cadastrar regra que o applier recusaria,
   mas são decisão de produto.
4. Ampliar o cenário do FIX-01 para um item **com atributo** (`attribute_option_in`
   / `option_ids`), hoje não exercitado (`FIX01-P02`).

## 12. Status vs. meta de 24/11/2026

| Frente | Estado em 17/11/2026 |
|---|---|
| Núcleo L3 de custo (F1) | concluído em fase anterior |
| Superfície HTTP de regras (`CB1-E09`/`E10`/`E11`) | existente, com testes de backend |
| **Tela de regras de custo (esta fase)** | **homologada com dados reais** no FIX-01 (45/45): criar, editar, inativar/reativar e segunda regra com condição de medida |
| Tela do gestor (B2) | não iniciada |
| `preview` / F5 / F6 / F7 | não iniciados |

**Risco para a meta:** `FE02-P01` (migration em dev/deploy) **deixou de ser
risco** — foi executado no FIX-01 com backup e restauração provados. O que resta
não é bloqueio: `FIX01-P02` (cenário com atributo/`option_ids`) e `FE02-P06`
(commit).

## 13. FIX-01 — homologação funcional com dados reais (R1)

**Escopo da rodada:** executar `FE02-P01` (aplicar as 2 migrations na base de
desenvolvimento) e, com a base pronta, refazer `FE02-P02`/`FE02-P04` **sem
interceptação**: `POST` → grade → `PUT` → `PATCH status` → grade, com leitura
direta das tabelas. Nenhuma linha de código de produto foi alterada nesta
rodada — o que mudou é o **ambiente de dev** e a **qualidade do roteiro**.

| Campo | Valor |
|---|---|
| Roteiro | `docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/gpros-fe02fix01-homolog.mjs` (38 KB) |
| Saída | `fix01-homolog.json` (43 KB) + `fix01-homolog-run.log` |
| Resultado | **45/45 verificações `OK`** · 13 requisições não-`GET` · 10 capturas |
| Cenário | configuração **1** · item **3** (`HML04B-DIG`) · versão **35** (v1, ativa) · etapa **28** |
| Banco | `gpros_grafica_dev` (container `gpros_grafica_dev_mysql`) |
| Interceptação de rede | **nenhuma** (`interception: false`) |

### 13.1 Ambiente — o ato de deploy da rodada

| Passo | Execução | Prova |
|---|---|---|
| Backup lógico | `mysqldump` → `~/.config/gpros-grafica-core/backups/gpros_grafica_dev-pre-FE02FIX01-20261117-160907.sql` | SHA-256 `6a77835e1241fc9a068fec415ba5be0a29c2a37ab7144f4f747c609dba7bb992` gravado ao lado (`.sha256`) |
| Restore verificado | restore em schema de conferência | **46/46** tabelas com contagem **e** `CHECKSUM TABLE` idênticos → backup é utilizável |
| Migrations | `php artisan migrate --path=…` das 2 migrations pendentes | `fix01-migrate.log`; `migrations` **100 → 102**; as 2 tabelas nascem **vazias** |
| Baseline da API | `fix01-api-baseline.mjs` → `fix01-api-baseline.json` | `GET` da configuração, da listagem (vazia) e da versão registrados **antes** de qualquer escrita |

Checksums por tabela antes/depois: `fix01-dev-before.tsv` (46 linhas, capturado
antes do deploy) e `fix01-dev-after.tsv` (48 linhas, conferido ao fim).

### 13.2 As 45 verificações, por etapa

| Etapa | Verificações | O que fica provado |
|---|---|---|
| `V0` (1) | `login-real-na-tela` | sessão real pelo formulário; rota protegida **estável** fora de `/login` (o driver espera a rota parar de oscilar — o *flash* de autenticação dava falso negativo) |
| `V1` (2) | `configuracao-real-carregada`, `linha-de-base-sem-regras` | cenário derivado da **API real** (item 3 / versão 35 / 0 regras) — nada escrito à mão |
| `V2` (4) | `secao-renderizada`, `escopo-fixa-a-versao-da-configuracao`, `sem-erro-de-acesso-ou-contexto`, `botao-de-criacao-disponivel` | seção “Regras de custo”, escopo dizendo **v1 (#35) · nenhuma regra cadastrada**, sem `#cost-rules-access-denied`/`#cost-rules-write-denied`, botão **Nova regra** presente após `contextReady` |
| `V3` (4) | `formulario-de-criacao-aberto`, `etapas-da-versao-disponiveis`, `campos-preenchidos`, `post-real-201` | formulário abre com as etapas **reais** da versão; `POST /commercial/cost-rules` responde **201** |
| `V4` (3) | `regra-na-grade-da-tela`, `persistida-na-api`, `escopo-atualizado` | `FIX01-A` aparece na grade e a listagem real passa a ter **1** item; escopo passa a “1 regra(s), 1 ativa(s)” |
| `V5` (6) | `formulario-de-edicao-hidratado`, `put-real-200`, `formulario-fechou-apos-salvar`, `alteracao-persistida-na-api`, `alteracao-visivel-na-grade`, `sem-duplicacao-de-linha` | `PUT /commercial/cost-rules/8` **200**, nome/notas/tempo alterados (`12.5` → `18.75` min), **sem** criar segunda linha |
| `V6` (7) | `inativar-pela-tela`, `patch-real-200`, `estado-persistido-inativa`, `escopo-conta-a-inativa`, `reativar-pela-tela`, `estado-persistido-ativa`, `patch-de-status-e-idempotente-no-uso` | `PATCH …/status` **200** nos dois sentidos, `is_active` conferido **na API** (não só na tela), escopo recalculando ativas, `PUT` não mexendo em estado |
| `V7` (5) | `campos-de-medida-disponiveis`, `post-real-201-da-segunda-regra`, `condicao-de-medida-persistida`, `grade-com-duas-regras-em-precedencia`, `escopo-com-duas-ativas` | segunda regra com `condition_type = measure_between` (`area_m2` 0,5–2) e efeito `set_setup_time`; grade ordenada por precedência (10 → 20) |
| `V8` (10) | sondas negativas | ver §13.5 |
| `V9` (2) | `estado-final-com-duas-regras`, `sem-erro-de-console-inesperado` | 2 regras ativas na tela **e** na API; nenhum erro de console fora dos 4xx esperados das sondas |

### 13.3 Persistência real (leitura direta no MySQL)

`fix01-linhas-persistidas.tsv` (capturado com as regras no banco, antes da limpeza):

| id | `company_id` | item | versão | etapa | `code` | `precedence` | `condition_type` | `effect_type` | valor | `is_active` | `created_by`/`updated_by` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | **2** | 3 | 35 | 28 | `FIX01-A` | 10 | `always` | `set_run_time` | `value_minutes` **18.7500** | 1 | 2 / 2 |
| 9 | **2** | 3 | 35 | 28 | `FIX01-B` | 20 | `measure_between` (`area_m2` 0.5000–2.0000) | `set_setup_time` | `value_minutes` **8.0000** | 1 | 2 / 2 |

Leituras que sustentam a homologação:

- `POST` devolveu `value_minutes` **`12.5000`** (o `12.5` enviado é normalizado
  em 4 casas pelo decimal do MySQL) — o roteiro passou a comparar com essa
  forma, e não com `'12.5'`.
- O `PUT` deixou `updated_at` de `FIX01-A` posterior ao `created_at`
  (`16:46:40` → `16:46:47`), confirmando alteração real, **sem** nova linha.
- `item_cost_effect_rule_options` ficou em **0** — as duas regras não usam
  `option_ids`, coerente com o contrato (`attribute_option_in` exigiria atributo
  do item, que este cenário não tem).
- `created_by`/`updated_by = 2` (o usuário da sessão real), provando a
  instrumentação de auditoria do model.

### 13.4 Isolamento por empresa

| Sonda | Resultado | Leitura |
|---|---|---|
| `company_id` no **corpo** do `POST` | **422** — “A empresa vem do contexto da requisição e não pode ser informada no corpo.”, erro em `company_id` | o cliente não escolhe a empresa |
| `company_id` na **query** da listagem | requisição aceita, listagem **inalterada** (as mesmas 2 regras da empresa da sessão) | query não é autoritativa |
| Coluna `company_id` dos registros criados | **2** em ambos | o valor vem do contexto da requisição |
| Resíduo de uma rodada abortada | `FIX01-A` `id=1` gravado com `company_id=2` (`fix01-linhas-antes-da-limpeza.tsv`) | mesma conclusão, antes de qualquer ajuste do roteiro |

### 13.5 Sondas negativas (V8) — 10/10 sem persistir nada

| Sonda | Esperado | Obtido |
|---|---|---|
| `code` duplicado | 422 | **422** `configuration.rule_code_duplicated` · erro em `code` |
| `precedence` duplicada | 422 | **422** `configuration.rule_precedence_duplicated` · erro em `precedence` |
| `company_id` no corpo | 422 | **422** · erro em `company_id` |
| `is_active` no corpo | 422 | **422** · erro em `is_active` |
| chave desconhecida (`status`) | 422 | **422** · erro em `status` |
| `PUT` de regra inexistente | 404 | **404** `configuration.rule_not_found` |
| `PATCH status` de regra inexistente | 404 | **404** `configuration.rule_not_found` |
| `per_page` acima do teto | 422 | **422** “O limite por página é de 100 registros.” · erro em `per_page` |
| `company_id` na query | ignorado | listagem inalterada |
| Nada persistiu | 2 regras | `codesAfterProbes = ["FIX01-A","FIX01-B"]` |

O roteiro confirma, ao fim das sondas, que a listagem continua com **exatamente
2** códigos — nenhuma sonda criou `FIX01-C…F` nem alterou estado.

### 13.6 Restauração e contenção

Limpeza feita **somente** pelo que a própria execução criou (`createdInThisRun =
[8, 9]`), mais o token de sessão do login (`personal_access_tokens.id = 3845`,
`fix01-tokens-da-sessao.tsv`).

Diff de `CHECKSUM TABLE` + contagem (`fix01-dev-before.tsv` → `fix01-dev-after.tsv`):

| Tabela | Antes | Depois | Explicação |
|---|---|---|---|
| `item_cost_effect_rules` | *(não existia)* | `0` / `0` | tabela criada pela migration, **vazia** após a limpeza |
| `item_cost_effect_rule_options` | *(não existia)* | `0` / `0` | idem |
| `migrations` | 100 | 102 | as 2 migrations do deploy |
| `audit_log` | 166 | 184 | **+18** registros *append-only* da própria homologação (login + escritas) |
| `cache` | 24 | 24 | mesma contagem, checksum diferente: valor de cache do Laravel é volátil |
| **demais 43 tabelas** | — | **idênticas** | contagem **e** checksum iguais, incluindo `sessions`, `users`, `groups`, `group_module_permissions` e toda a base técnica |

`personal_access_tokens` voltou a **0** após a remoção do token do roteiro.
Conclusão: **nenhum dado de negócio** foi criado, alterado ou apagado fora das
duas tabelas desta funcionalidade.

| Item de contenção | Estado |
|---|---|
| Código de produto (backend/frontend) | **não alterado** (`find` por `*.php`/`*.ts`/`*.tsx` com mtime da rodada: **0 arquivos**) |
| Migrations/seeder/permissão criados | **nenhum** (apenas aplicação das 2 já versionadas) |
| Build / suíte executados | **não** (nada executável mudou) |
| Commit / push / deploy de código | **não** |
| Dados de teste remanescentes | **0** (regras, opções e token removidos) |
| Interceptação de rede | **0** (`Fetch.enable` não usado) |

### 13.7 Defeitos encontrados na própria rodada (todos no roteiro, nenhum no produto)

| ID | Sintoma | Causa | Correção |
|---|---|---|---|
| **FIX01-D1** | `POST` nunca saía; nenhum 201; validação client-side “Selecione a etapa alvo do efeito” | o helper de etapas pegava `options[0]`, que é o **placeholder** (`value=""`), não uma etapa real | passou a descartar opções com `value` vazio e a exigir etapa não-placeholder antes de submeter |
| **FIX01-D2** | todas as verificações que leem a API falhavam (`V1`, `persistida-na-api`, `estado-persistido-*`, `V7`) | o roteiro lia `configuration.technical_sheet_version_id`, **inexistente**: o payload real expõe `technical_sheet.version_id` | derivação corrigida para `technical_sheet.version_id` (com fallback) |
| **FIX01-D3** | `V2.botao-de-criacao-disponivel` falhava só na primeira leitura da seção | `canWrite` depende de `contextReady`; ler a seção antes de `/technical-sheets/{id}/versions/{v}` e `/technical-sheets/options` dá falso negativo | o roteiro espera o botão aparecer (30 s) antes de medir |
| **FIX01-D4** | `V0.login-real-na-tela` intermitente, com token presente e `pathname = /login` | *flash* de autenticação: a rota oscila por um instante enquanto a sessão é validada | espera a rota **estabilizar** fora de `/login` (duas leituras consecutivas iguais) |
| **FIX01-D5** | execução anterior abortava sem gravar `fix01-homolog.json` | o resumo imprimia `check.detail` mesmo quando `undefined` | impressão condicional + handler `uncaughtException`/`unhandledRejection` que grava o JSON parcial (`abortedAt`, `abortError`) |

Nenhum destes exigiu mudança em `frontend/` ou `backend/`: em todos os casos a
tela/API já fazia o certo e o **roteiro media errado** — o que reforça o valor
do FIX-01 como correção de instrumento, não de produto.

### 13.8 Escritas reais observadas (13 requisições não-`GET`)

| Método | Rota | Status |
|---|---|---|
| `POST` | `/api/v1/auth/login` | 200 |
| `POST` | `/api/v1/commercial/cost-rules` | **201** |
| `PUT` | `/api/v1/commercial/cost-rules/8` | **200** |
| `PATCH` | `/api/v1/commercial/cost-rules/8/status` | **200** |
| `PATCH` | `/api/v1/commercial/cost-rules/8/status` | **200** |
| `POST` | `/api/v1/commercial/cost-rules` | **201** |
| `POST` | `/api/v1/commercial/cost-rules` | 422 (sonda: código) |
| `POST` | `/api/v1/commercial/cost-rules` | 422 (sonda: precedência) |
| `POST` | `/api/v1/commercial/cost-rules` | 422 (sonda: `company_id`) |
| `POST` | `/api/v1/commercial/cost-rules` | 422 (sonda: `is_active`) |
| `POST` | `/api/v1/commercial/cost-rules` | 422 (sonda: chave desconhecida) |
| `PUT` | `/api/v1/commercial/cost-rules/999999` | 404 (sonda) |
| `PATCH` | `/api/v1/commercial/cost-rules/999999/status` | 404 (sonda) |

### 13.9 Evidências

`docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/` (25 arquivos: 12 capturas + 13 documentos):

- **roteiro e saída**: `gpros-fe02fix01-homolog.mjs`, `fix01-homolog.json`, `fix01-homolog-run.log`;
- **capturas (10)**: `01-secao-vazia-antes-da-criacao.png`, `02-formulario-preenchido.png`, `03-regra-criada-na-grade.png`, `04-edicao-preenchida.png`, `05-regra-editada-na-grade.png`, `06-regra-inativa.png`, `07-regra-reativada.png`, `08-segunda-regra-preenchida.png`, `09-duas-regras-na-grade.png`, `10-estado-final.png`;
- **ambiente/deploy**: `fix01-migrate.log`, `fix01-api-baseline.mjs`, `fix01-api-baseline.json`;
- **banco**: `fix01-dev-after.tsv`, `fix01-linhas-persistidas.tsv`, `fix01-linhas-antes-da-limpeza.tsv`, `fix01-tokens-da-sessao.tsv`;
- **diagnóstico histórico**: `fix01-diag-criar.mjs`, `fix01-diag-criar.json`, `fix01-diag-run.log`, `01-diag-formulario.png`, `02-diag-apos-submit.png` — **obsoleto**: escrito antes da correção de `FIX01-D1` (usa `options[0]`) e com o código `FIX01-A` fixo, por isso **não** serve como evidência de aceite; fica apenas como rastro da investigação.

Cópia de trabalho do script de checksums: `~/.config/gpros-grafica-core/backups/fix01-checksums.py`
(versão em Python, com `COUNT(*)` em uma única consulta e `CHECKSUM TABLE` em
lote — a versão `.sh` não separa a lista de tabelas neste shell).

### 13.10 Pendências abertas pela FIX-01

| ID | Descrição | Bloqueia? |
|---|---|---|
| **FIX01-P01** | `audit_log` de dev ficou com **+18** registros da homologação (*append-only*; não removidos de propósito) | não |
| **FIX01-P02** | O cenário cobre 1 configuração / 1 item **sem atributos**: `attribute_option_in` e `option_ids` não foram exercitados (dependem de item com atributo e opção) | não (é outro cenário) |
| **FIX01-P03** | A limpeza é **manual** (IDs de `createdInThisRun` + token): o roteiro não se auto-limpa | não |
| **FIX01-P04** | Sem prova de concorrência (duas criações simultâneas com o mesmo `code`) nem de `precedence` duplicada sob corrida | não |
| **FIX01-P05** | O login do roteiro cria `personal_access_tokens`; rodadas futuras precisam remover o token para manter o ambiente limpo | não |
| **FIX01-P06** | `fix01-diag-criar.mjs` permanece no diretório de evidências como histórico; **não deve ser executado** (ver §13.9) | não |
| **FIX01-P07** | Árvore de trabalho com **288** entradas não commitadas (`39 M` + `249 ??`); **3** são desta fase (`docs/reports/GRAF-COM-B1-FE-02-relatorio.md` + os 2 diretórios de evidência) e **285** são herdadas (`backend` 54, `frontend` 23, `docs` 207, `AGENTS.md` 1) — separar o commit e commitar **apenas** relatório + evidências desta fase | não |

## 14. Veredito R1

**FE-02 HOMOLOGADA COM DADOS REAIS.** Com as 2 migrations aplicadas na base de
desenvolvimento (ato de deploy autorizado nesta rodada, com backup verificado e
restauração provada), o roteiro sem interceptação executou **45/45** verificações
em navegador real (Chrome headless + CDP, 1600 × 1000):

- **criar** (`POST` **201**), **editar** (`PUT` **200**, alteração persistida e
  visível, sem duplicar linha), **inativar/reativar** (`PATCH` **200** nos dois
  sentidos, estado conferido na API) e **segunda regra com condição de medida**
  (`measure_between`, efeito `set_setup_time`) — tudo gravado em
  `item_cost_effect_rules` com `company_id` da sessão;
- **isolamento por empresa** provado por três caminhos (`company_id` no corpo →
  422; na query → ignorado; coluna gravada = empresa da sessão);
- **10 sondas negativas** com os códigos de erro do catálogo, **sem** persistir
  nada;
- **restauração**: 43 tabelas idênticas em contagem **e** checksum; os únicos
  deltas são os esperados (2 tabelas novas vazias, 2 migrations, `audit_log`
  *append-only*, `cache` volátil) e o token de sessão foi removido.

`FE02-P01`, `FE02-P02` e `FE02-P04` ficam **fechadas**. O veredito anterior de
“concluído na apresentação, com rodada de dados reais pendente” sobe para
**funcionalidade homologada**. `FE02-P03` (sem lint no frontend), `FE02-P05`
(suíte de backend não reexecutada) e `FE02-P06` (commit) permanecem como estavam,
somadas às pendências `FIX01-P0x` acima. Nenhum arquivo de produto foi alterado,
nenhum commit/push/deploy de código foi feito e nenhuma interceptação de rede foi
necessária.

### 14.1 Encerramento da rodada

| Campo | Valor |
|---|---|
| Execução válida | `generatedAt` **2026-11-17T19:46:20Z** → `finishedAt` **2026-11-17T19:46:54Z** (16:46 no fuso local), duração **34 s** |
| Backup de baseline | `~/.config/gpros-grafica-core/backups/gpros_grafica_dev-pre-FE02FIX01-20261117-160907.sql` |
| SHA-256 do baseline | `6a77835e1241fc9a068fec415ba5be0a29c2a37ab7144f4f747c609dba7bb992` (conferido em `…sql.sha256`) |
| Checksums antes/depois | `fix01-dev-before.tsv` (46 linhas) · `fix01-dev-after.tsv` (48 linhas) — **43 idênticas**, 3 divergentes esperadas, 2 novas vazias |
| Estado final do banco | `item_cost_effect_rules` = **0** · `item_cost_effect_rule_options` = **0** · `personal_access_tokens` = **0** |
