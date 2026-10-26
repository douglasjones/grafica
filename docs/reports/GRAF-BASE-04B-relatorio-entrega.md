# GRAF-BASE-04.B — HOMOLOGAÇÃO DAS FICHAS TÉCNICAS (REGRA DE DIMENSÃO R-05/DA-07 E POSIÇÃO OPCIONAL §5.3)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.B — homologar de ponta a ponta **Cadastros técnicos > Fichas técnicas** (`productive.technical_sheets`), com foco na regra de dimensão de unidades de **R-05/DA-07** (`material_unit_factor` e `base_unit_factor`) e no campo **opcional `position`** de variáveis (§5.3) |
| Módulo | `productive.technical_sheets` — rotas `/api/v1/technical-sheets` e telas `/fichas-tecnicas` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-04B-relatorio-entrega.md`) + 16 capturas e o resultado consolidado em `docs/reports/evidence/GRAF-BASE-04.B/` |
| Natureza | Homologação em navegador real + correções pontuais de backend/frontend encontradas no roteiro + testes de regressão + verificação técnica (suítes, `tsc`, `next build`) |
| Resultado | **CONCLUÍDO** — 67/67 verificações de homologação aprovadas; suítes completas verdes (**211 testes, 3.563 asserções**); `tsc --noEmit` exit 0; `next build` exit 0 |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência prevista no `AGENTS.md` |
| `codegraph status` (CLI) | Índice com 345 arquivos, 4.117 nós; apontou **2 arquivos adicionados e 3 modificados** pendentes de sincronização |
| `codegraph sync` (CLI) | `Synced 30 changed files` / `Added: 27, Modified: 3 — 669 nodes in 1.2s` |
| `codegraph explore "TechnicalSheetService syncVariables TechnicalSheetVersionEditor TechnicalSheetStageCard TechnicalSheetVersionPresenter"` | Fluxo confirmado `TechnicalSheetVersionEditor → updateVersion → syncVariables`; 43 símbolos em 2 arquivos; *blast radius*: `TechnicalSheetService` com 2 chamadores em `TechnicalSheetController`, `TechnicalSheetVersionPresenter` com 3 chamadores (`TechnicalSheetController`, `TechnicalSheetPresenter`) e `technicalSheetService` (frontend) com 4 chamadores (`TechnicalSheetVersionEditor`, `[id]/page.tsx`, `nova/page.tsx`, `page.tsx`) |
| Leitura direta / busca convencional | Somente para complementar o índice: JSX do editor e do card de etapa, presenter, serviço, rotas, requests e arquivos de teste |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| API | `http://127.0.0.1:8090/api/v1` (Next.js 14 em dev atrás do nginx do `gpros_grafica_dev_nginx`, proxy para `gpros_grafica_dev_backend`) |
| Banco | MySQL `gpros_grafica_dev_mysql` — migrations de 04.B no lote `[13]` |
| Empresa | GPROS Gráfica (Teste) |
| Usuário | `Administrador de Teste` (perfil **Administrador**), login **real** pela tela `/login` (credenciais lidas de `~/.config/gpros-grafica-core/core-credentials.json`, 0600, fora do repositório) |
| Navegador | Chrome 155 headless controlado por CDP (driver próprio `/tmp/gpros-04b-qa.mjs`, Node 22) |
| Viewports | 1600 × 1000 (deviceScaleFactor 1) e 390 × 844 (deviceScaleFactor 2, `mobile: true`) |
| Testes | Ambiente isolado `gpros-grafica-tests` (MySQL 8.0 exclusivo, sem portas publicadas) via `infrastructure/tests/run-suites.sh all` |

### 0.3 Dados de homologação criados (HML)

| Registro | Conteúdo |
|---|---|
| **HML04B-407447** (id 28) — ficha criada **pela interface** | Item de catálogo `HML04B-ADE` (unidade comercial `unit`/contagem); etapa com operação `HMLF01-N-OP1494329`, recurso `HML-BASE02` (principal) e **dois materiais**: `HML04B-ADESIVO` (`square_meter`, dimensão **área**) e `HML04B-PAPEL` (`sheet`, dimensão **contagem** — mesma dimensão da saída, unidade diferente); variável manual `Quantidade de cores` (tipo texto, valor `4/0`). Versão 1 ativada; versão 2 criada e descartada; histórico final com 1 versão ativa |
| **HML04B-DEL-407447** (id 29) | Ficha criada via API só para o teste de exclusão (nunca ativada) — removida com soft delete e devolvendo `404` na leitura seguinte |
| **HML04B-DIG-407447**, **HML04B-ACM-407447**, **HML04B-LUM-407447**, **HML04B-ADE-407447** (ids 30–33) | Quatro cenários produtivos (digital, ACM, luminoso e adesivação veicular) criados pelo **mesmo contrato do formulário**, todos `pronto para cálculo` e com versão 1 ativada |

Os registros `HML04B-*` de execuções anteriores foram removidos antes da rodada final (limpeza direta no banco de desenvolvimento), de modo que a base de homologação contém apenas os registros acima.

---

## 1. Escopo homologado e regra de negócio

A homologação fecha os requisitos de 04.B que dependem de comportamento de tela e de persistência:

| Requisito | Regra verificada |
|---|---|
| **R-05 / DA-07** | Fatores de material só existem **dentro da mesma dimensão** de unidade. `material_unit_factor` (conversão material ↔ unidade declarada) e `base_unit_factor` (rendimento da unidade declarada para o lote base) descrevem relações físicas: quando material e saída têm dimensões diferentes, o vínculo é apenas de **consumo** e o fator viaja como `null`. O sistema **nunca** infere fator. |
| **§5.3 (opcional)** | `position` da variável é opcional no contrato; a coluna é `NOT NULL`, portanto a ordem do payload precisa ser materializada (1-based) quando não declarada. |
| **§5.2 (habilidades)** | `view`, `create`, `update` e `delete` são independentes: descartar rascunho e editar versão exigem **`update`**; excluir ficha exige **`delete`** (R-10). |
| **§5.5 / §6.6 / R-10** | Exclusão só para ficha **nunca ativada** (soft delete); versão ativa nunca é excluída; descartar rascunho remove apenas o rascunho e não renumera. |
| **§6.4 / R-16** | Só a versão **ativa** é vigente; ativação é explícita com confirmação; versão ativa é somente leitura; prontidão para cálculo reflete o roteiro real. |

As dimensões vêm do vocabulário de unidades (`UnitVocabulary::DIMENSIONS` / `units[].dimension` em `GET /technical-sheets/options`): `unit`, `thousand`, `sheet` e `ream` pertencem a `count` (contagem); `square_meter` pertence a `area`; `kilogram`/`gram` a `mass`; `liter`/`milliliter` a `volume`; `linear_meter` a `length`.

---

## 2. Correções aplicadas durante a homologação

O roteiro em navegador real expôs quatro defeitos reais. Todos foram corrigidos na origem (backend/frontend), com teste de regressão onde o defeito era de contrato.

### 2.1 Backend — `position` é opcional (§5.3) e assume a ordem do payload

**Sintoma:** a variável criada pelo editor derrubava o `POST/PUT` de versão com **HTTP 500**. O editor não envia `position` (não é campo de tela), a coluna `technical_sheet_variables.position` é `NOT NULL` e o serviço repassava `null`.

**Correção** (`TechnicalSheetService::syncVariables`): quando `position` não vem no payload, o serviço materializa a **ordem de aparição no payload, 1-based**, antes da validação de faixa:

```php
$position = $this->nullableInteger($payload['position'] ?? null);

// A posição é opcional no contrato (§5.3): sem valor declarado a
// variável assume a ordem em que aparece no payload (1-based), que
// é a mesma convenção usada pelo editor da versão.
if ($position === null) {
    $position = $index + 1;
}

if ($position < 0 || $position > 65535) {
    throw ValidationException::withMessages([
        "$key.position" => ['A posição da variável é inválida.'],
    ]);
}
```

Valor declarado continua sendo respeitado (inclusive fora de sequência); apenas a **ausência** passa a ter default determinístico. `position` explícito acima de `65535` ou negativo segue respondendo `422`.

**Regressão:** `test_store_accepts_variables_without_position_and_assigns_payload_order` (`backend/tests/Feature/TechnicalSheetsModuleTest.php`), que envia duas variáveis **sem** `position` e verifica `position` `1` e `2` na resposta, além da persistência.

### 2.2 Frontend — fatores de material somente na mesma dimensão (R-05/DA-07)

**Sintoma:** o editor oferecia “Fator de conversão” e “Fator para o lote base” para material de **dimensão diferente** da saída (ex.: adesivo em `m²` consumido por peça). O backend recusa qualquer fator nesse caso, então o usuário era convidado a preencher um campo que só poderia produzir `422`.

**Correção:**

1. `TechnicalSheetStageCard.tsx` passou a calcular a dimensão a partir do vocabulário (`options.units[].dimension`) e a exibir cada campo **somente** quando material/saída e material/base estão na mesma dimensão:

```ts
const showMaterialFactor =
  materialUnit !== ''
  && row.unit !== ''
  && row.unit !== materialUnit
  && sameDimension(row.unit, materialUnit);
const showBaseFactor =
  baseUnit !== ''
  && row.unit !== ''
  && row.unit !== baseUnit
  && sameDimension(row.unit, baseUnit);
```

2. `TechnicalSheetVersionEditor.tsx` (montagem do payload) garante o espelhamento da regra no envio — fator de dimensão distinta viaja como `null` mesmo que exista valor residual no formulário:

```ts
material_unit_factor:
  sameAsMaterial || !sameDimension(material.unit, materialUnit)
    ? null
    : toDecimalPayload(material.materialUnitFactor),
base_unit_factor:
  sameAsBase || !sameDimension(material.unit, form.baseUnit)
    ? null
    : toDecimalPayload(material.baseUnitFactor),
```

Resultado na homologação: material de dimensão distinta → **0** campos de fator e `null` persistido; material de mesma dimensão com unidade diferente (`sheet` × `unit`) → **exatamente 1** campo (rendimento), valor declarado `4` gravado como `4.000000`.

### 2.3 Frontend — descartar rascunho depende de `update`, não de `delete` (§5.2 / R-10)

**Sintoma:** o botão **Descartar rascunho** era renderizado sob `canDelete`, mas o componente não recebia essa prop (`canDelete` nunca era passado por `[id]/page.tsx`), o que — com `delete:false` no grupo `productive.technical_sheets` — eliminava a ação da tela. Além disso, a regra de negócio de §5.2 é clara: descartar rascunho é operação de **edição de versão**; `delete` governa exclusão de **ficha** (R-10).

**Correção:** condição passou a `version.status === 'draft' && canUpdate && hasOtherVersions`, `canDelete` foi removido das props de `TechnicalSheetVersionEditor.tsx` e do uso em `[id]/page.tsx`.

```tsx
{/* §5.2: descartar rascunho exige `update`, e não `delete` (R-10 é exclusão de ficha). */}
{version.status === 'draft' && canUpdate && hasOtherVersions ? (
  <button type="button" className="btn btn-danger btn-sm" ...>
    <TrashIcon className="bi" /> Descartar rascunho
```

Com isso a ação funciona para quem tem `update` (mesmo sem `delete`) e continua indisponível quando é a **única** versão da ficha — descartar a última versão deixaria a ficha sem versão vigente.

O backend confirma a leitura de §5.2: `DELETE /api/v1/technical-sheets/{id}/versions/{versionId}` exige `module.permission:productive.technical_sheets,update`, enquanto somente `DELETE /api/v1/technical-sheets/{id}` (exclusão de **ficha**) exige `,delete`. A tela passou a refletir exatamente essa matriz.

### 2.4 Navegação contextual — `/fichas-tecnicas` aceita a origem `/meu-trabalho`

`frontend/lib/contextualNavigation.ts`: `/fichas-tecnicas` foi incluído em `CONTEXTUAL_ORIGIN_TARGETS` (destinos autorizados a carregar `?from=%2Fmeu-trabalho`), com o comentário de documentação atualizado. O atalho de “Meu Trabalho” passa a usar `withContextualOrigin(route)` e a listagem de fichas consome o parâmetro:

```ts
const searchParams = useSearchParams();
const contextualOrigin = searchParams.get('from');
...
<ContextualBreadcrumbBar breadcrumb="Fichas técnicas / Cadastros técnicos" origin={contextualOrigin} />
```

O retorno continua restrito: `resolveContextualOrigin` só devolve `/meu-trabalho` quando o valor é caminho interno seguro **e** igual à origem autorizada. As três telas do módulo (`page.tsx`, `nova/page.tsx`, `[id]/page.tsx`) renderizam `ContextualBreadcrumbBar`, então nenhuma rota do módulo ficou sem o padrão.

---

## 3. Cobertura automatizada

`backend/tests/Feature/TechnicalSheetsModuleTest.php` (11 testes) cobre o contrato do módulo e recebeu **1 novo teste** de regressão nesta etapa:

| Teste | Cobertura |
|---|---|
| `test_store_accepts_variables_without_position_and_assigns_payload_order` | Variáveis **sem** `position` são aceitas (§5.3), recebem a ordem do payload (`1`, `2`) na resposta e são persistidas nessa ordem (verificação no banco) |

Os demais dez testes do arquivo cobrem: criação de ficha com versão em rascunho e auditoria; código duplicado e item de catálogo inválido; ativação bloqueada sem etapas; ativação bloqueada com operação inativa e com referências de outra empresa; congelamento da versão ativa com clonagem de conteúdo; substituição da versão vigente e histórico; regras de descarte de rascunho e de exclusão de ficha (R-10); exigência de fator de conversão declarado (R-05/DA-07); filtros, `permissions`, `options` e isolamento por empresa; e enforcement das habilidades no `PATCH status`.

---

## 4. Verificação técnica

### 4.1 Suítes (ambiente isolado, execução serial)

```
infrastructure/tests/run-suites.sh all
unit     EXIT=0 DURATION=12s OK (19 tests, 294 assertions)
feature  EXIT=0 DURATION=21s OK (192 tests, 3269 assertions)
full     EXIT=0 DURATION=20s OK (211 tests, 3563 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

O banco de testes é migrado pelo fluxo oficial (`php artisan migrate --force`, exclusivamente `migrations-core`) e as suítes rodam em containers sem portas publicadas. Log completo: `/tmp/gpros-04b-suites.log`; artefatos do runner em `/private/tmp/gpros-inf-p1/out/`.

### 4.2 Frontend

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | **exit 0**, nenhuma saída — inclusive sem referências residuais a `canDelete` em `TechnicalSheetVersionEditor.tsx` / `[id]/page.tsx` |
| `npx next build` | **exit 0** — `✓ Compiled successfully`, lint + checagem de tipos do build aprovadas, **49 rotas** geradas. Rotas do módulo: `/fichas-tecnicas` (○ Static, 9,63 kB / 134 kB), `/fichas-tecnicas/nova` (○ Static, 7,03 kB / 125 kB) e `/fichas-tecnicas/[id]` (ƒ Dynamic, 15 kB / 136 kB) |

### 4.3 Banco de dados (dev)

`php artisan migrate:status` confirma as sete migrations de 04.B no lote `[13]`:

```
2026_10_21_100000_create_technical_sheets_table ................... [13] Ran
2026_10_21_100100_create_technical_sheet_versions_table ........... [13] Ran
2026_10_21_100200_create_technical_sheet_stages_table ............. [13] Ran
2026_10_21_100300_create_technical_sheet_stage_resources_table .... [13] Ran
2026_10_21_100400_create_technical_sheet_stage_materials_table .... [13] Ran
2026_10_21_100500_create_technical_sheet_variables_table .......... [13] Ran
2026_10_21_100600_provision_technical_sheets_navigation ........... [13] Ran
```

Nenhuma migration nova foi necessária nesta etapa: as correções ficaram em serviço (backend) e em componentes/montagem de payload (frontend), sem alteração de schema.

---

## 5. Homologação em navegador real

Driver CDP próprio (`/tmp/gpros-04b-qa.mjs`, Node 22 + Chrome 155 headless), sessão real de `Administrador de Teste` na empresa GPROS Gráfica (Teste), login pela tela `/login`. Resultado consolidado gravado em `docs/reports/evidence/GRAF-BASE-04.B/resultado-homologacao.json`: **67/67 verificações aprovadas, `failed = 0`**, sem erros de runtime no console.

O driver foi endurecido nesta etapa para não dar falso positivo: espera por convergência (polling de condição) em vez de `sleep`, registra qualquer resposta de API com status ≥ 400 e falha o roteiro nesse caso, e passou a validar herança/descarte pelo **detalhe da versão** (`GET /technical-sheets/{id}/versions/{versionId}`), porque o resumo do histórico expõe apenas `stages_count`.

### 5.1 Contrato e preparação dos dados (1–7)

| # | Verificação | Resultado |
|---|---|---|
| 1 | Tela de login renderizada (`title="Gpros - SaaS"`) | PASS |
| 2 | Login real pela interface (`tentativas=1`, rota `/meu-trabalho`) | PASS |
| 3 | `§5.1 GET /technical-sheets/permissions` responde habilidades — `{"view":true,"create":true,"update":true,"delete":false}` | PASS |
| 4 | `§5.2 GET /technical-sheets/options` entrega itens, operações, recursos, materiais, unidades e atributos — `{"items":4,"operations":8,"resources":3,"materials":5,"units":11,"attributes":0}` | PASS |
| 5 | `§5.1 GET /technical-sheets` lista fichas com meta de paginação (`total=0`) | PASS |
| 6 | Dados de apoio suficientes: item `HML04B-ADE`, operação `HMLF01-N-OP1494329`, recurso `HML-BASE02`, material `HML04B-ADESIVO` | PASS |
| 7 | Dados cobrem **as duas dimensões**: `HML04B-ADESIVO` (`square_meter`, área), `HML04B-PAPEL` (`sheet`, contagem) e saída `HML04B-ADE` (`unit`, contagem) | PASS |

### 5.2 Listagem e cadastro (8–14)

| # | Verificação | Resultado |
|---|---|---|
| 8 | Listagem de fichas técnicas renderizada (`/fichas-tecnicas`) | PASS |
| 9 | Menu lateral expõe a entrada `/fichas-tecnicas` (migration `100600`) — `{"exists":true,"text":"Fichas técnicas","visible":true}` | PASS |
| 10 | Listagem usa o **DataGrid** com as colunas do contrato: `Ficha, Produto, Situação, Versão, Etapas, Cálculo, Atualização, Ações` | PASS |
| 11 | Formulário de nova ficha aberto (`/fichas-tecnicas/nova`) | PASS |
| 12 | Unidade de saída assume a unidade comercial do item (§5.3) — `item.unit = unit`, `base_unit = unit` | PASS |
| 13 | Fator comercial **não** é exigido quando a saída mantém a unidade do item (DA-07) — campo invisível | PASS |
| 14 | Ficha criada pela interface e redirecionada ao detalhe (`id=28`) | PASS |

### 5.3 Editor de versão e regra de dimensão (15–30)

| # | Verificação | Resultado |
|---|---|---|
| 15 | `§5.4` detalhe expõe versão 1 em rascunho com aptidão falsa (`ready=false`) | PASS |
| 16 | Detalhe expõe as abas **Visão geral**, **Versão** e **Histórico** | PASS |
| 17 | Visão geral aponta a pendência de roteiro ausente (R-16) — “A versão não possui etapas.” | PASS |
| 18 | Aba Versão abre o editor do rascunho | PASS |
| 19 | Botão **Adicionar etapa** disponível no rascunho | PASS |
| 20 | Etapa adicionada ao roteiro | PASS |
| 21 | Recurso exigido adicionado à etapa | PASS |
| 22 | Primeiro recurso marcado como principal automaticamente | PASS |
| 23 | Material consumido adicionado à etapa | PASS |
| 24 | **Material de dimensão distinta não pede rendimento** — `HML04B-ADESIVO` `square_meter` (área) × saída `unit` (contagem) → **0** campos de fator | PASS |
| 25 | Fator material/unidade não é pedido quando a unidade coincide (DA-07) → **0** campos | PASS |
| 26 | Segundo material adicionado ao roteiro (`HML04B-PAPEL`) | PASS |
| 27 | **Material de mesma dimensão com unidade diferente exige rendimento** — `sheet` (contagem) × `unit` (contagem) → **exatamente 1** campo | PASS |
| 28 | Variável adicionada ao rascunho | PASS |
| 29 | Variável manual preenchida — nome `Quantidade de cores`, origem `manual`, tipo `text`, valor `4/0` (cenário que antes respondia **500** por causa de `position`) | PASS |
| 30 | Antes de salvar a versão continua sem etapas (`stages_count=0`), confirmando que `PUT` substitui o documento | PASS |

### 5.4 Persistência e prontidão (31–37)

| # | Verificação | Resultado |
|---|---|---|
| 31 | Salvar rascunho retorna confirmação na interface — “Versão atualizada com sucesso.” | PASS |
| 32 | `§5.6 PUT` persiste etapa, recurso, materiais e variável — `stages=1 recursos=1 materiais=2 variaveis=1` | PASS |
| 33 | **Rendimento declarado é gravado na escala da coluna e nunca inventado na dimensão distinta** — outra dimensão `null`; mesma dimensão `4.000000` para o valor declarado `4` | PASS |
| 34 | Decimais gravados como declarados, na escala da coluna (§3.11) — `setup_cost=25.5000`, `material_qty=1.0500` | PASS |
| 35 | Campos não declarados permanecem **nulos, nunca zero** — `material_unit_factor=null`, `notes=null` | PASS |
| 36 | Versão fica pronta para cálculo após declarar etapa completa (`blockers=[]`) | PASS |
| 37 | Editor exibe o selo **Pronto para cálculo** | PASS |

### 5.5 Ativação, histórico e versionamento (38–49)

| # | Verificação | Resultado |
|---|---|---|
| 38 | Ativação pede confirmação explícita (**Ativar versão**) | PASS |
| 39 | `§6.4 PATCH status` ativa a versão e ela passa a ser a vigente (`current=32`) | PASS |
| 40 | Versão ativada registra data de ativação (`2026-10-21T11:36:54-03:00`) | PASS |
| 41 | Versão ativa é apresentada em **somente leitura** | PASS |
| 42 | Aba Histórico lista as versões da ficha (`v1` presente) | PASS |
| 43 | Histórico exibe situação, prontidão para cálculo e data de ativação (`Ativa`, `Sim`) | PASS |
| 44 | Criação de nova versão pede confirmação (**Nova versão**) | PASS |
| 45 | `§6.2 POST /versions` cria a versão 2 em rascunho **preservando** a ativa (`["2:draft","1:active"]`) | PASS |
| 46 | Nova versão **herda** etapa, materiais e variável da versão de origem (`stages=1 materiais=2 variaveis=1`) | PASS |
| 47 | Versão clonada preserva o rendimento declarado e **não inventa** o da dimensão distinta — `[[HML04B-ADESIVO,null],[HML04B-PAPEL,"4.000000"]]` | PASS |
| 48 | Descarte do rascunho pede confirmação — botão **Descartar rascunho** presente (após a correção de §2.3) e acionado | PASS |
| 49 | `§6.6 DELETE` da versão rascunho remove **apenas** o rascunho (`["1:active"]`) | PASS |

### 5.6 Exclusão de ficha e habilidades (50–56)

| # | Verificação | Resultado |
|---|---|---|
| 50 | `§5.3 POST /technical-sheets` cria ficha descartável para o teste de exclusão (`id=29`) | PASS |
| 51 | Ação **Excluir** respeita a habilidade `delete` do grupo (R-13) — `habilidade=false`, nenhuma ação exposta | PASS |
| 52 | `DELETE` sem a habilidade responde **403** (permissão efetiva no backend) | PASS |
| 53 | Com a habilidade habilitada, a ação **Excluir** aparece na linha da ficha | PASS |
| 54 | Exclusão pede confirmação (**Excluir ficha técnica**) | PASS |
| 55 | `§5.5 DELETE` remove a ficha nunca ativada (`GET` posterior = **404**, soft delete) | PASS |
| 56 | Ficha com versão ativada **não** pode ser excluída — **409** com “Ficha com versão já ativada não pode ser excluída.” | PASS |

### 5.7 Layout compacto (57–58, 66)

| # | Verificação | Resultado |
|---|---|---|
| 57 | Listagem compacta sem rolagem horizontal — `scrollWidth 390 / innerWidth 390`, `overflow=false` | PASS |
| 58 | Detalhe compacto sem rolagem horizontal | PASS |
| 66 | Detalhe do cenário em compacto sem rolagem horizontal | PASS |

### 5.8 Cenários produtivos completos (59–65)

| # | Verificação | Resultado |
|---|---|---|
| 59 | Quatro cenários criados pelo contrato do formulário — `DIG` id 30, `ACM` id 31, `LUM` id 32, `ADE` id 33 (todos `201`) | PASS |
| 60 | Cenários ficam prontos para cálculo **sem fator inventado** (R-05/R-16) — `ready=true`, `blockers=[]` nos quatro | PASS |
| 61 | `§6.4` cada cenário tem a versão ativada com sucesso (`200`, `active`) | PASS |
| 62 | Cenário `HML04B-DIG-407447` abre no detalhe com a versão ativa | PASS |
| 63 | Cenário `HML04B-ACM-407447` abre no detalhe com a versão ativa | PASS |
| 64 | Cenário `HML04B-LUM-407447` abre no detalhe com a versão ativa | PASS |
| 65 | Cenário `HML04B-ADE-407447` abre no detalhe com a versão ativa | PASS |

### 5.9 Runtime (67)

| # | Verificação | Resultado |
|---|---|---|
| 67 | Nenhum erro de runtime no console durante o roteiro (`[]`) e nenhuma resposta de API ≥ 400 registrada pelo logger | PASS |

---

## 6. Evidências visuais

`docs/reports/evidence/GRAF-BASE-04.B/` (16 capturas + resultado consolidado):

| Arquivo | Conteúdo |
|---|---|
| `01-cadastro-ficha.png` | Formulário de nova ficha com unidade de saída herdada do item e ausência do fator comercial |
| `02-detalhe-visao-geral-pendente.png` | Detalhe da ficha com versão 1 em rascunho, abas e pendência de roteiro (R-16) |
| `03-editor-etapa-recurso-material-variavel.png` | Editor do rascunho com etapa, recurso principal, os dois materiais e a variável — mostra que o material de dimensão distinta **não** exibe campos de fator, enquanto o de mesma dimensão exibe apenas o rendimento |
| `04-versao-pronta-para-calculo.png` | Versão com selo **Pronto para cálculo** |
| `05-versao-ativa-somente-leitura.png` | Versão ativa em somente leitura |
| `06-historico-versoes.png` | Aba Histórico com situação, prontidão e data de ativação |
| `07-nova-versao-rascunho.png` | Versão 2 em rascunho convivendo com a versão 1 ativa |
| `08-rascunho-descartado.png` | Após o descarte: apenas a versão 1 permanece |
| `09-listagem-apos-exclusao.png` | Listagem após a exclusão da ficha descartável (sem o registro `HML04B-DEL-407447`) |
| `10-compacto-listagem.png` | Listagem em 390 px sem rolagem horizontal |
| `11-compacto-detalhe-versao.png` | Detalhe/versão em 390 px sem rolagem horizontal |
| `12-cenario-dig.png` · `12-cenario-acm.png` · `12-cenario-lum.png` · `12-cenario-ade.png` | Os quatro cenários produtivos com a versão ativa aberta no detalhe |
| `13-cenario-adesivacao-compacto.png` | Cenário de adesivação em 390 px sem rolagem horizontal |
| `resultado-homologacao.json` | Resultado consolidado do roteiro (`ranAt`, `sheetId`, `passed`, `failed`, `results[]`) |

---

## 7. Rastreabilidade — requisito → implementação → evidência

| Requisito | Implementação | Evidência |
|---|---|---|
| **R-05/DA-07** — fator só na mesma dimensão | `TechnicalSheetStageCard.tsx` (exibição condicionada por `units[].dimension`) + `TechnicalSheetVersionEditor.tsx` (payload envia `null` fora da mesma dimensão) + validação no `TechnicalSheetService` | Verificações 24, 25, 27, 33, 47; captura `03-editor-etapa-recurso-material-variavel.png` |
| **R-05** — sistema nunca infere fator | Fator só é gravado quando declarado; `material_unit_factor` fica `null` quando não se aplica | Verificações 33 e 35 (`material_unit_factor=null`) |
| **§3.11** — escala decimal da coluna | Casts `decimal` nos modelos + `toDecimalPayload` no frontend | Verificação 34 (`4.000000`, `25.5000`, `1.0500`) |
| **§5.3** — `position` opcional | `TechnicalSheetService::syncVariables` materializa a ordem do payload (1-based) | Teste `test_store_accepts_variables_without_position_and_assigns_payload_order`; verificação 29 (variável manual salva sem 500) |
| **§5.2 / R-10** — habilidades independentes | `canUpdate` para descartar rascunho; `canDelete` apenas para excluir ficha | Verificações 48–56 |
| **§5.5 / R-10** — exclusão só de ficha nunca ativada | `TechnicalSheetService::delete` (soft delete + guarda de versão ativada) | Verificações 55 e 56 (`404` e `409`) |
| **§6.2 / §6.6** — ciclo de versões | `POST /versions` (clona) e `DELETE /versions/{id}` (só rascunho) | Verificações 45–49 |
| **§6.4 / R-16** — vigência e prontidão | `PATCH /versions/{id}/status` + `TechnicalSheetReadinessService` | Verificações 36–43, 60 e 61 |
| **R-13** — permissão efetiva no backend | Middleware `module.permission:productive.technical_sheets,{ability}` por rota | Verificações 3, 51 e 52 (`403`) |
| **Padrão de grid** | Listagem em `DataGrid` | Verificação 10 |
| **Navegação interna por abas** | `cpanel-tabs` / `cpanel-tab` no detalhe (Visão geral / Versão / Histórico) | Verificação 16 |
| **Navegação contextual** | `CONTEXTUAL_ORIGIN_TARGETS` + `ContextualBreadcrumbBar` nas três telas | Seção 2.4 |

---

## 8. Achados, ressalvas e recomendações

### 8.1 Defeitos encontrados e corrigidos

| # | Defeito | Gravidade | Correção |
|---|---|---|---|
| 1 | `POST/PUT` de versão com variável sem `position` respondia **500** (coluna `NOT NULL`) | Alta — bloqueava o editor | Default determinístico pela ordem do payload (§2.1) + teste de regressão |
| 2 | Editor pedia fator de conversão/rendimento para material de **dimensão distinta**, que o backend recusa | Média — convite ao erro | Gating por dimensão na tela e no payload (§2.2) |
| 3 | **Descartar rascunho** dependia de `canDelete` (prop nunca passada) e sumia com `delete:false` | Média — fluxo de §6.6 inacessível | Passou a exigir `canUpdate` + `hasOtherVersions` (§2.3) |
| 4 | `/fichas-tecnicas` não aceitava a origem contextual de “Meu Trabalho” | Baixa — navegação | Inclusão em `CONTEXTUAL_ORIGIN_TARGETS` (§2.4) |

**Nenhum dos quatro defeitos chegou a gerar dado inconsistente**: a ficha `HML04B-407447` foi persistida e revalidada após as correções, e as versões clonadas preservaram exatamente os fatores declarados.

### 8.2 Ajustes no próprio roteiro de QA

O driver CDP também precisou de correções, todas para **eliminar falso positivo** (e não para contornar defeito de produto):

- espera por convergência em vez de `sleep` fixo;
- logger de respostas de API com status ≥ 400, que falha o roteiro;
- navegação para o editor compacto com `?tab=versao`;
- verificação de herança/descarte via **detalhe da versão**, pois o resumo do histórico traz apenas `stages_count`;
- cliques em botões de confirmação passaram a esperar o elemento existir antes de acionar.

### 8.3 Ressalvas (não bloqueantes)

- O grupo `productive.technical_sheets` está provisionado com `delete:false` para o perfil de teste; por isso o roteiro habilita a habilidade **temporariamente** para validar a exclusão e a devolve ao estado original ao final (o `403` é verificado antes, com a habilidade desligada).
- `attributes = 0` em `GET /options`: o item `HML04B-ADE` não possui características de catálogo, então o caminho “variável com origem em atributo” não foi exercitado nesta rodada — o caminho `manual` foi (e era justamente o que expunha o defeito de `position`).
- As capturas usam Chrome headless; a conferência visual foi feita sobre os PNGs gerados, sem interação manual.
- O driver de QA vive em `/tmp` (fora do versionamento) e é reprodutível pelos comandos do Anexo A.

### 8.4 Fora de escopo (não executado)

- Motor de cálculo de custo (04.C) — nenhuma tela ou contrato de cálculo foi tocado.
- Reordenação manual de variáveis na interface (`position` foi validado apenas como opcional no contrato).

---

## 9. Arquivos desta entrega

| Arquivo | Alteração |
|---|---|
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | `position` opcional com default pela ordem do payload (§5.3) |
| `backend/tests/Feature/TechnicalSheetsModuleTest.php` | Novo teste `test_store_accepts_variables_without_position_and_assigns_payload_order` |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` | Fatores de material condicionados à mesma dimensão (R-05/DA-07) |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | Payload espelha a regra de dimensão; descarte de rascunho sob `canUpdate`; prop `canDelete` removida |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | Remoção do uso de `canDelete` no editor de versão |
| `frontend/lib/contextualNavigation.ts` | `/fichas-tecnicas` como destino autorizado da origem contextual |
| `docs/reports/GRAF-BASE-04B-relatorio-entrega.md` | Este relatório |
| `docs/reports/evidence/GRAF-BASE-04.B/` | 16 capturas + `resultado-homologacao.json` |

---

## 10. Conclusão

**Veredito: CONCLUÍDO.**

- Regra de dimensão de **R-05/DA-07** homologada de ponta a ponta: material de dimensão distinta não pede fator e é persistido como `null`; material de mesma dimensão com unidade diferente pede **apenas** o rendimento, e o valor declarado é gravado exatamente como informado (`4` → `4.000000`), inclusive após clonagem de versão.
- `position` opcional (§5.3) deixou de derrubar a gravação de versão e passou a assumir a ordem do payload, com teste de regressão.
- Fluxos de versão de §6.2/§6.4/§6.6 verificados em navegador real: criação de versão, ativação com confirmação, versão ativa somente leitura, histórico e descarte de rascunho.
- Verificação técnica sem pendências: **211 testes / 3.563 asserções** verdes, `tsc --noEmit` exit 0 e `next build` exit 0 (49 rotas).
- Roteiro de homologação: **67/67 PASS**, sem erros de console e sem respostas de API ≥ 400.

Fica apenas a recomendação de, em etapa futura, cobrir o caminho “variável com origem em atributo de catálogo” quando houver item com características cadastradas — hoje inexistente na base de homologação.

---

## Anexo A — Comandos de reprodução

```bash
# 1. Suítes no ambiente isolado (MySQL 8.0 exclusivo, execução serial)
infrastructure/tests/run-suites.sh all

# 2. Frontend
cd frontend
npx tsc --noEmit
npx next build

# 3. Homologação em navegador real (Chrome headless + CDP, sessão real)
node /tmp/gpros-04b-qa.mjs
# resultado: docs/reports/evidence/GRAF-BASE-04.B/resultado-homologacao.json
#           docs/reports/evidence/GRAF-BASE-04.B/*.png
```
