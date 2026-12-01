# GRAF-UX-COM-B1-IMP-03 — Relatório de entrega (onda W3)

A **manutenção** das regras de custo deixa de competir com o **fluxo principal** de
`/configuracoes-comerciais/<id>`: a área nasce **recolhida**, só carrega quando alguém a abre, a
listagem passa a começar pela **descrição funcional** e o cadastro passa a ser **três grupos
numerados** na ordem em que a decisão é tomada. A prévia de custo (W2) permanece primária e
**intocada**. Nenhuma linha de backend foi tocada.

| Item | Valor |
| --- | --- |
| SPEC | **GRAF-UX-COM-B1-IMP-03** — onda **W3** |
| Produto | GPROS Gráfica (`/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`) |
| Fase entregue | **W3** (manutenção secundária das regras de custo) |
| Revisão deste documento | **R0** (entrega) |
| Data | 19/11/2026 |
| Natureza da mudança | **somente frontend** — sem backend, sem API, sem rota, sem migration, sem dependência |
| Veredito | **CONCLUÍDO** — **12/12** verificações em navegador real, **32/32** testes de unidade, `tsc` **0**, `next build` **0** |
| Commit | **nenhum** (pendência `P-W3-05`) |

---

## 1. Problema e decisão

**Antes.** A área “Regras de custo” era um bloco **aberto** logo abaixo do formulário de medidas da
configuração. Três consequências práticas:

1. **competia com o fluxo principal** — quem só queria **consultar custo** atravessava tabela e
   formulário de manutenção, embora nada ali fosse necessário para pedir a prévia;
2. **carregava sozinha** — a listagem de regras (e o contexto da ficha técnica: versão e opções)
   era buscada na montagem da tela, mesmo para quem nunca abriria a manutenção;
3. **começava pelo metadado** — as colunas abriam por `Código`/`Precedência`/`Condição`/`Efeito`, e
   o cadastro era **uma grade única** de campos, sem a ordem natural “o que é → quando vale → o que
   altera”.

**Depois (W3).** A mesma área (`#cost-rules-section`) passa a ser **secundária e recolhível**:

1. **recolhida por padrão** — `#cost-rules-toggle` com `aria-expanded="false"`/`aria-controls`, e o
   painel (`#cost-rules-panel`) com `hidden`; o cabeçalho da área explica o que ela faz e diz que
   **consultar o custo não exige abri-la**;
2. **zero requisição em repouso** — os dois efeitos de carga (`loadRules` e `loadContext`) começam
   com `if (!isPanelOpen) return`, então nada de rede sai até a área ser aberta;
3. **listagem funcional** — `Regra` · `Quando se aplica` · `O que altera` · `Situação` · `Ações`,
   com `código … · precedência …` rebaixado a **metadado do nome**;
4. **cadastro em três grupos** — `1 Identificação` · `2 Quando aplicar` · `3 O que alterar`, cada um
   com marcador, título e explicação, e todos os campos condicionais nascendo **dentro do grupo
   certo**.

A decisão central continua sendo de **responsabilidade**: a tela **não calcula**, **não revalida** o
contrato e **não muda** payload, precedência ou efeitos (`CB1-E10`). W3 é **apresentação** — o texto
de tela saiu do componente para o módulo puro `lib/itemCostRule.ts`, de modo que a cópia possa ser
testada em `node:test` e o componente não invente frase.

---

## 2. O que foi entregue

### 2.1 Área secundária, recolhida e sob demanda

`frontend/app/(main)/configuracoes-comerciais/ItemCostRulesSection.tsx` (1.522 linhas):

| Peça | Comportamento |
| --- | --- |
| `#cost-rules-section` | cartão único da manutenção, no rodapé da coluna de dados |
| `#cost-rules-toggle` | `aria-expanded={isPanelOpen}`, `aria-controls="cost-rules-panel"`, chevron **antes** do rótulo (`ChevronRightIcon` recolhida / `ChevronDownIcon` aberta) e texto **“Abrir manutenção”** / **“Recolher manutenção”** |
| `#cost-rules-maintenance-hint` | **recolhida**: como consultar custo sem abrir; **aberta**: a nota de precedência (`COST_RULE_PRECEDENCE_NOTE`) |
| `#cost-rules-panel` | `hidden={!isPanelOpen}` + `.cost-rules-panel[hidden] { display: none; }` — recolher **não vaza** conteúdo nem “altura fantasma” |
| `#cost-rules-refresh` / `#cost-rules-create` | só existem **com a área aberta**; “Nova regra” continua exigindo `canWrite` e formulário fechado |
| `#configuration-cost-rules` | atalho do cabeçalho (W2) e deep link: um efeito lê `location.hash` na montagem **e** escuta `hashchange`, abrindo a área sem tocar em dado |

`isPanelOpen` nasce `false` (linha 214) e é a **única** porta das duas cargas:

```ts
useEffect(() => { if (!isPanelOpen) return; void loadRules(); }, [isPanelOpen, loadRules]);
useEffect(() => { if (!isPanelOpen) return; void loadContext(); }, [isPanelOpen, loadContext]);
```

### 2.2 Listagem com colunas funcionais

`COST_RULE_LIST_COLUMNS` fixa a ordem em um só lugar (`Regra`, `Quando se aplica`, `O que altera`,
`Situação`, `Ações`), e a célula da primeira coluna compõe:

- **nome** (`.cost-rule-name`, 600) — a frase que o gestor reconhece;
- **metadado técnico** (`.cost-rule-technical`, `--fs-xs`, tabular): `código TESTE-CUSTO-01 · precedência 1`
  via `costRuleTechnicalLabel`;
- **frases** de condição/efeito em `.cost-rule-statement`, vindas de
  `costRuleConditionSummary`/`costRuleEffectSummary` — texto que já existia, sem sinônimo inventado.

O resumo (`#cost-rules-summary`) usa `costRuleListSummary` — contagens do que o **servidor**
devolveu: `1 regra · 1 ativa(s)` e, quando houver inativas, `… · N inativa(s)`; sem regra,
`Nenhuma regra cadastrada nesta versão.`. A nota fixa `COST_RULE_MAINTENANCE_NOTE` continua ao lado,
lembrando que **inativar mantém histórico** e que cálculo/prévia são do motor.

### 2.3 Cadastro em três grupos, sem perder campo

Cada grupo é um `<section className="form-section-soft cost-rule-step" data-step="…">` com
`aria-labelledby` no `<h4>` do cabeçalho; o cabeçalho (`stepHead`) lê **título, descrição e índice**
de `COST_RULE_FORM_STEPS` — a tela não redige texto de grupo. `costRuleFormStepOf(campo)` diz a qual
grupo a chave pertence, e o teste `W3-02` trava duas propriedades de uma vez:

1. **nenhuma chave** de `CostRuleFormValues` fica fora de grupo;
2. **nenhuma chave** aparece em dois grupos.

Os campos condicionais (característica/opção, faixa, booleano, medida, alvo de etapa/material,
origem da quantidade, unidade, minutos, quantidade do recurso, principal) são renderizados **dentro**
do grupo da sua chave, então trocar condição ou efeito **acrescenta linhas ao grupo certo** sem
mover campo de lugar.

### 2.4 Fonte única de texto no módulo puro

`frontend/lib/itemCostRule.ts` (1.290 linhas, nenhuma dependência de React) ganhou, no fim do
arquivo, o bloco **W3**:

| Export | Papel |
| --- | --- |
| `COST_RULE_SECTION_TITLE` / `COST_RULE_SECTION_PURPOSE` | título e subtítulo da área |
| `COST_RULE_PANEL_CLOSED_HINT` | dica do estado recolhido |
| `COST_RULE_OPEN_LABEL` / `COST_RULE_CLOSE_LABEL` | rótulos do toggle |
| `COST_RULE_PRECEDENCE_NOTE` / `COST_RULE_MAINTENANCE_NOTE` | ordem de aplicação do motor e fronteira “cálculo é do motor” |
| `COST_RULE_FORM_STEPS` / `CostRuleFormStep` / `costRuleFormStepOf` | os três grupos, com `index`, `title`, `description` e `fields` |
| `COST_RULE_LIST_COLUMNS` / `CostRuleListColumnKey` | ordem das colunas em um só lugar |
| `costRuleListSummary` | resumo pt-BR por contagem |
| `costRuleTechnicalLabel` | `código … · precedência …` |

Nada aqui é regra de negócio: são **texto e ordem de apresentação**, testáveis sem navegador.

### 2.5 CSS — bloco `[20]` do `ui-kit.css`

69 linhas no fim do arquivo (`styles/ui-kit.css`, 1.849 linhas no total), com cabeçalho de seção
próprio e comentários de intenção:

- `.cost-rules-panel[hidden] { display: none; }` — `hidden` vence o `display` do `.form-card-body`;
- `.cost-rule-name-cell` (coluna, `gap: 2px`, `min-width: 0`), `.cost-rule-name`, `.cost-rule-technical`,
  `.cost-rule-statement`;
- `.cost-rule-step` (ritmo entre grupos, sem margem no primeiro), `.cost-rule-step-head` (linha com
  `gap: 10px`), `.cost-rule-step-index` (círculo de 24 px com `--accent` sobre `--accent-light`).

Nenhum token novo: o bloco usa apenas variáveis já existentes (`--accent`, `--accent-light`,
`--sp-md`, `--sp-sm`, `--fs-xs`, `--fs-sm`, `--fs-md`, `--text-primary`, `--text-tertiary`, `--r-md`).

---

## 3. Contrato de rede observado

A área **não inventa endpoint** e **não** consulta custo. As chamadas que ela faz — e só depois de
aberta — são as de W1/W2:

| Chamada | Quando | Observação |
| --- | --- | --- |
| `GET /api/v1/commercial/cost-rules?…catalog_item_id&technical_sheet_version_id&per_page=100` | ao abrir (`loadRules`) e em “Atualizar” | 1x por abertura |
| `GET /api/v1/technical-sheets/{sheet}/versions/{version}` | ao abrir (`loadContext`) | 1x por abertura; falha degrada em alerta de contexto |
| `GET /api/v1/technical-sheets/options` | ao abrir (`loadContext`, em paralelo) | 1x por abertura |
| `POST`/`PUT` de regra ou de estado | **nenhum** nesta fase | o roteiro não salva nada |

Medido no roteiro: **0** chamadas de regras e **0** de versão com a área recolhida; **1 + 1** ao
abrir; **0** ao recolher; **0** de prévia de custo (`/commercial/configurations/{id}/preview`) em
toda a execução.

---

## 4. Homologação em navegador real (CDP)

Roteiro novo: `docs/reports/evidence/GRAF-UX-COM-B1-IMP-03/gpros-uxcomb1imp03-qa.mjs`
(1.060 linhas, Chrome headless na porta 9383, viewport 1600 × 1000, **login real** com
`admin@gpros-grafica.test`, sem token injetado).

**Expectativas derivadas do dado real, não escritas à mão.** O roteiro varre as configurações
existentes (`GET /commercial/configurations`), lê `technical_sheet.version_id` de cada uma e chama
`GET /commercial/cost-rules` até achar **duas amostras**: uma **com** regra e uma **sem** regra —
`12` (1 regra, item 3, versão 35) e `18` (0 regra, item 5, versão 37). Os textos esperados
(condição, efeito, metadado técnico, resumo) são **reimplementados no próprio driver**
(`stageChoiceLabel`, `decimalLabel`, `costRuleListSummary` local), nunca importados de
`lib/itemCostRule.ts` — de outro modo a verificação seria tautológica.

| # | Verificação | O que foi medido |
| --- | --- | --- |
| V0 | `login-e-permissoes` | `POST /auth/login` 200 (token em `localStorage`) e `GET /commercial/configurations/permissions` 200 — o endpoint devolve `cost_rules: null`, e a área não depende dele: `canWrite` nasce de `accessDenied`/`writeDenied` + contexto (versão resolvida) |
| V1 | `amostras-pelo-dado-real` | `/commercial/configurations/options` 200 (4 itens); 14 configurações lidas; amostra com regra = 12 (1 regra) e sem regra = 18 (0) |
| V2 | `area-recolhida-por-padrao-sem-requisicao` | `aria-expanded="false"`, `aria-controls="cost-rules-panel"`, `panelHidden = true`, `panelDisplay = "none"`, altura 0 px, hint de recolhida presente, **0** chamadas de regras e **0** de versão |
| V3 | `abrir-carrega-uma-vez-sem-escrever` | 1 chamada de regras, 1 de versão, resumo `1 regra · 1 ativa(s)`, **0** escrita |
| V4 | `colunas-funcionais-com-dado-real` | cabeçalhos `Regra · Quando se aplica · O que altera · Situação · Ações` na ordem esperada; 1 linha com nome, `código TESTE-CUSTO-01 · precedência 1`, `Sempre` e a frase do efeito **idênticos** ao esperado |
| V5 | `recolher-sem-requisicao` | painel volta a `hidden`, **0** chamada de regras |
| V5 | `atalho-do-cabecalho-abre-a-area` | atalho `#configuration-cost-rules` presente; clique abre a área e o `hash` fica `#configuration-cost-rules` |
| V5 | `atalho-nao-escreve` | **0** requisição não segura no caminho do atalho |
| V6 | `versao-sem-regra-mostra-vazio` | configuração 18: recolhida antes de abrir, resumo `Nenhuma regra cadastrada nesta versão.`, grade vazia com `Nenhuma regra de custo cadastrada para esta versão.`, **0** escrita |
| V7 | `cadastro-em-tres-grupos` | grupos `identification → application → effect`, índices `1/2/3`, rótulos `cost-rule-create-step-*`, **3/2/1** campos inicialmente; após condição `attribute_option_is` → **3/4/1** com `Característica` e `Opção comparada` no grupo 2; após efeito `set_material_consumption` → **3/4/4** com `Material alvo`, `Origem da quantidade` e `Quantidade consumida` no grupo 3; **0** campo fora de seção, **0** grupo sem `data-step`, **0** rótulo duplicado, **0** escrita |
| V8 | `cancelar-fecha-sem-gravar` | “Cancelar” fecha o formulário, a área continua aberta com “Nova regra” e resumo; **0** escrita |
| V9 | `higiene-da-execucao` | **219** requisições; **0** escritas fora de `POST /auth/login`; **0** chamadas de prévia de custo; **0** erro de console não esperado (o filtro do driver reconhece `401`/`422` como esperados); **1** resposta `401` registrada — ver `F-W3-01` em §6.1 |

**Veredito do roteiro: `APROVADO` — 12/12 verificações, `EXIT=0`.**

9 capturas em `docs/reports/evidence/GRAF-UX-COM-B1-IMP-03/`: `01-w3-area-recolhida`,
`02-w3-area-aberta`, `03-w3-listagem-colunas`, `04-w3-area-recolhida-de-novo`,
`05-w3-atalho-do-cabecalho`, `06-w3-versao-sem-regra`, `07-w3-cadastro-tres-grupos`,
`08-w3-cadastro-condicao-campos`, `09-w3-cadastro-efeito-campos` — mais `w3-qa.json` e
`w3-qa-run.log`. Conferência visual das três decisivas: `01` (área recolhida com a dica e sem
tabela), `03` (tabela com `Regra / Quando se aplica / O que altera / Situação / Ações` e o metadado
sob o nome) e `07` (três grupos numerados `1 Identificação`, `2 Quando aplicar`, `3 O que alterar`).
Em hashes: `01 = 04` (mesmo estado recolhido) e `02 = 03 = 05` (área aberta na mesma rolagem),
justificado em `P-W3-07`.

Nenhum dado de teste foi criado, alterado ou removido: o roteiro **só** lê, e as duas únicas ações de
escrita no DOM são locais (abrir/recolher a área e abrir/cancelar o formulário).

---

## 5. Testes de unidade e verificações estáticas

| Verificação | Comando | Resultado |
| --- | --- | --- |
| unidade do módulo puro | `npm run test:item-cost-rule` | **32 testes / 32 pass / 0 fail** · `duration_ms 127,3` no log (`w3-tests.log`); **reexecução final** após o relatório: **32/32** em 116 ms · `EXIT=0` |
| tipos | `npx tsc --noEmit` | **0** erro · `EXIT=0` |
| build de produção | `npm run build` | **`✓ Compiled successfully`** · **51** rotas listadas · `EXIT=0` |
| sintaxe do roteiro | `node --check gpros-uxcomb1imp03-qa.mjs` | OK |

Os testes **W3** acrescentados a `frontend/tests/itemCostRule.test.mjs` (890 linhas no total):

| Teste | Trava o quê |
| --- | --- |
| `W3-01` | a listagem mostra a **descrição funcional** antes de código/precedência (ordem de `COST_RULE_LIST_COLUMNS`, metadado rebaixado) |
| `W3-02` | o cadastro em três grupos cobre **todo** campo de `CostRuleFormValues`, **sem repetir** nenhum |
| `W3-03` | o resumo conta ativas/inativas **sem inventar valor** (singular/plural, sufixo de inativas, caso vazio) |
| `W3-04` | a cópia da área recolhida **não promete** recálculo nem escrita automática |

---

## 6. Defeitos, controles negativos, contenção e pendências

### 6.1 Defeitos e achados desta fase

| # | Defeito / achado | Tratamento |
| --- | --- | --- |
| `D-1` | as 9 capturas da primeira rodada saíram **praticamente idênticas** (a maioria com o mesmo MD5): o viewport ficava no topo da configuração e a área de regras está no rodapé | `capture(name, selector)` passou a rolar o alvo até o topo (`scrollIntoView` + desconto de 90 px do cabeçalho fixo) e a **falhar** se o alvo não existisse; o conjunto passou a ter **6 hashes distintos** para 9 capturas — só `01 = 04` (recolhida, capturada antes e depois) e `02 = 03 = 05` (aberta, mesma rolagem) coincidem, e isso é estado, não defeito de captura (`P-W3-07`) |
| `D-2` | no primeiro controle negativo o roteiro **abortou** em V7 e não gravou resultado — o defeito sumia e sobrava só o *stack trace* | `flush()` instalado em `uncaughtException`/`unhandledRejection`: grava `w3-qa.json` com `aborted { step, reason }`, as verificações já medidas e veredito `REPROVADO` |
| `D-3` | durante o controle negativo o *dev server* ainda servia o módulo antigo (HMR) e o resultado aparecia **verde** | o roteiro passou a ser disparado após espera de recompilação e cada controle negativo foi conferido pela **lista de falhas**, não pelo exit code isolado |
| `F-W3-01` | **1** resposta `401` em `GET /commercial/cost-rules?…` na etapa `api-expectativa`, registrada em `steps.apiRetries` (`attempt 1`); o helper `api()` repete em `401`/`5xx` e a mesma chamada voltou `200`, então **o dado da amostra não foi afetado**. O `401` fica em `apiErrors`, mas **V9 não exige `apiErrors` vazio** — a higiene hoje cobre escrita, prévia e console, não erro de servidor na área autenticada | registrado como pendência `P-W3-06`; **não** é falha de produto (a chamada é do próprio driver, fora da tela) |

### 6.2 Controles negativos (o artefato **não** é tautológico)

| Controle | Mutação temporária | Resultado | Restauração |
| --- | --- | --- | --- |
| **NC-1** | `isPanelOpen` nasce `true` (área aberta por padrão) | **5 falhas**: `V2`, `V3`, `V5.recolher-sem-requisicao`, `V5.atalho-do-cabecalho-abre-a-area`, `V6` — e **abortou** em `V7` (4/9 aprovadas), porque o clique no toggle passou a **fechar** a área | `shasum -a 256` voltou a `148afc9ac0db87a703b1918432fdd32cd116ecb83acc89a8e957fd8f4aa9be21`; `diff` com o backup **vazio** |
| **NC-2** | `notes` saiu do grupo `identification` e entrou em `application` em `COST_RULE_FORM_STEPS` | **1 falha, exatamente a esperada**: `V7.cadastro-em-tres-grupos` (11/12) — o campo apareceu fora da seção do próprio `data-step` | `shasum -a 256` voltou a `1bcc1453f926b9fc00cdc203d31c1c059f8af4d9b7a134cdc7139cb08ec2342c`; `diff` **vazio** |

Depois das duas restaurações o roteiro foi **reexecutado no estado final**: `APROVADO` 12/12,
`EXIT=0`. Evidências: `w3-qa-nc1.json`, `w3-qa-nc1.log`, `w3-qa-nc2.json`, `w3-qa-nc2.log`.

### 6.3 Contenção — o que **não** mudou

| Arquivo | Estado |
| --- | --- |
| `ItemConfigurationWorkspace.tsx` (prévia de custo W2) | **intocado** — mtime 19/11 08:13, anterior a toda a edição de W3 |
| `lib/itemConfiguration.ts` | **intocado** — mtime 19/11 08:02 |
| `lib/itemConfigurationPreview.ts`, `services/itemConfigurationService.ts` | **intocados** |
| `backend/**` | **nenhuma** linha tocada nesta fase: `find backend -newermt '2026-11-19 00:00'` → **0 arquivos**; os **33 `??` + 21 `M`** de `backend` são herdados de fases anteriores (F4-HTTP, GRAF-COM-B1, etc.) |
| migrations, seeders, `composer.json`/`package.json` | **nenhum** arquivo criado ou alterado |

**Diff da fase** (`git status --porcelain`, só o que W3 produziu):

```
 M frontend/styles/ui-kit.css                     (+69 linhas — bloco [20]; o resto do diff é o bloco [19] de W2)
?? frontend/app/(main)/configuracoes-comerciais/  (ItemCostRulesSection.tsx, 1.522 linhas)
?? frontend/lib/itemCostRule.ts                   (1.290 linhas)
?? frontend/tests/                                (itemCostRule.test.mjs, 890 linhas)
?? docs/reports/evidence/GRAF-UX-COM-B1-IMP-03/   (roteiro, 9 PNGs, 3 JSON, 6 log)
?? docs/reports/GRAF-UX-COM-B1-IMP-03-relatorio.md
```

A árvore inteira chega a **269 `??` + 39 `M`**, herdados das entregas não commitadas anteriores
(W1, W2 e fases de backend) — a separação do commit é a pendência `P-W3-05`.

### 6.4 Pendências

| ID | Pendência |
| --- | --- |
| `P-W3-01` | **Sem runner de teste de componente**: a cobertura automatizada é do módulo puro (`node:test`, 32 testes) + o roteiro CDP; não há teste de render do React no projeto |
| `P-W3-02` | Homologação medida **só em 1600 × 1000**; 1280/1366 não foram capturados |
| `P-W3-03` | `*.log` é **gitignored** (`.gitignore:62`): `w3-qa-run.log`, `w3-qa-nc1.log`, `w3-qa-nc2.log`, `w3-tests.log`, `w3-tsc.log` e `w3-next-build.log` ficam **locais**, como nas fases W1/W2 |
| `P-W3-04` | Com a área aberta, a manutenção continua **no rodapé** da coluna de dados (posição definida em W2); não foi movida nem transformada em modal |
| `P-W3-05` | **Commit pendente**: `feat(commercial): torna a manutenção das regras de custo secundária na configuração (GRAF-UX-COM-B1-IMP-03 W3)` |
| `P-W3-06` | **V9 deveria exigir `apiErrors` vazio** (fora de `POST /auth/login`): a condição atual cobre escrita, prévia e console, e o `401` de `F-W3-01` passaria em silêncio |
| `P-W3-07` | `02`, `03` e `05` têm o **mesmo hash**: os três capturam a área aberta na mesma rolagem, então a captura “colunas” não destaca a tabela; um recorte (`clip`) resolveria sem nova rodada de produto |

---

## 7. Declarações

1. **Escopo cumprido.** W3 entregou o que a SPEC pede: manutenção **secundária e recolhível**, com
   carga **sob demanda**, listagem por **descrição funcional** e cadastro em **três grupos** — sem
   tocar na prévia de custo (W2), no motor, no contrato `CB1-E10` ou na API.
2. **Nada de backend.** Nenhum controller, service, presenter, request, model, rota, migration,
   seeder, `composer.json` ou `package.json` foi criado ou alterado nesta fase.
3. **Nenhuma escrita de dado.** O roteiro observou **219** requisições, **0** não seguras fora de
   `POST /auth/login`, **0** chamadas de prévia de custo e **0** erro de console não esperado; o
   único `401` registrado é do próprio driver (`F-W3-01`), não da tela.
4. **Evidência íntegra.** 12/12 verificações com expectativa **derivada do dado real** e
   reimplementada no driver; dois controles negativos seletivos (NC-1 derruba a área recolhida,
   NC-2 derruba **só** o agrupamento) e restauração provada por `shasum -a 256` + `diff` vazio.
5. **Estado final verificado.** Testes **32/32**, `tsc` **0** erro, `next build` **0**
   (`Compiled successfully`, 51 rotas), `node --check` OK e roteiro **APROVADO** reexecutado depois
   das restaurações.
6. **Sem commit, push, deploy ou build publicado.** A entrega fica no *working tree*, como as fases
   anteriores; próxima ação é a **homologação do Gerente** e a decisão de commit (`P-W3-05`).
