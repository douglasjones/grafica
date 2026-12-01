# GRAF-COM-B1-UI-READY-01 — relatório de estudo

**SPEC de origem:** `GRAF-COM-B1-UI-READY-01` — definição do **primeiro fluxo
vertical de frontend** do Comercial B1, mapeando **decisões de UX aprovadas** e
**contratos de API existentes** em um ponto de partida implementável.
**Data:** 17 de novembro de 2026.
**Natureza:** **estudo e recomendação** — nenhuma linha de código, migration,
dependência ou configuração foi criada ou alterada; o único artefato desta fase
é este relatório.
**Escopo tocado:** `docs/reports/GRAF-COM-B1-UI-READY-01-relatorio.md`.
**Fora do escopo (respeitado):** `backend/`, `frontend/`, migrations, seeders,
dependências, B2, B3, pesquisa de UX nova, redesenho de navegação, commit,
push, deploy ou build.
**Veredito:** **STOP na implementação** — o primeiro fluxo está **identificado**
(Fluxo **A**, configuração de item comercial), mas **não é implementável** sem
uma decisão gerencial: a única UX escrita para o Comercial B1 foi **ratificada
na forma negativa** (`D-UX-01 = b`, ARQ-02 §5.2.2, linha 1322), que **proíbe
qualquer ponto de entrada**, inclusive a ponte que hospedaria essa tela.
**Primeiro fluxo recomendado (condicionado):** **A — Configuração de item
comercial** (`/configuracoes-comerciais/**`, `CB1-E01`…`CB1-E06`), com o caminho
de desbloqueio em §7.3 e o plano pronto em §8.

| Campo | Valor |
| --- | --- |
| Fase de origem | B1 (Comercial) — pós F1…F6, antes de B2 |
| Contrato de referência | `GRAF-COM-B1-ARQ-02` **R7** |
| UX de referência | `GRAF-COM-B1-UX-01` (proposta) — §9 do próprio relatório |
| Decisões ratificadas de UX | **apenas** `D-UX-01 = b` (R5, §5.2.2) |
| Fluxos candidatos avaliados | **4** (A, B, C, D) — §4.1 |
| Endpoints que consomem os fluxos | **17** endpoints / **16** ids `CB1-E01`…`CB1-E16` |
| Telas existentes de Comercial no frontend | **0** |
| Itens de menu de Comercial publicados | **0** (três escopos com `route = NULL`) |
| Decisão necessária para iniciar | **1** (`D-UX-01`/`D-UX-02`) + **1** errata (§7.2) |
| Implementação | **não iniciada** (STOP) |

---

## 1. Objeto e método

### 1.1 Perguntas que este estudo responde

1. **Qual** fluxo vertical de frontend pode começar hoje, consumindo apenas
   API existente e UX já decidida?
2. **Quais telas** ele exige e **quais endpoints** cada tela consome?
3. **Quais dependências** são reais (medidas no código) e quais são apenas
   percebidas?
4. **Qual** é o primeiro fluxo recomendado, com critério de aceite verificável?

### 1.2 Fontes consultadas

| Fonte | O que foi extraído |
| --- | --- |
| `GRAF-COM-B1-ARQ-02.md` (R7) — §5.2 (1262–1294), §5.2.2 (1320–1326), §5.6 (1493–1720), §5.6.8 (1697–1720), §5.7 (1740–1767), §8.2/§8.5/§8.6, §9.6, §13.8 (2671–2675), §19 | inventário `CB1-E01`…`CB1-E16`, permissões por operação, `D-UX-01 = b`, “sem tela nesta fase”, gates `T-HM-01`…`T-HM-05` |
| `GRAF-COM-B1-UX-01-relatorio.md` (9-nov-2026) | fluxo-alvo × fluxo-ponte (42–69), wireframe (73–100), **estados** (113–129), **permissões → interface** (133–140), §9 (207–226) |
| `Commercial/Routes/api.php` | **37** rotas; blocos `configurations` (8), `cost-rules` (4), `pricing-policies` (5) |
| `ItemConfigurationController.php` | `permissions()` (73–86), `options()` (92–103) + `index`/`store`/`show`/`update`/`preview`/`copy` |
| `ItemCostRuleController.php` | **não** existe `permissions()`; `index`/`store`/`update`/`updateStatus` (62–143) |
| `ItemConfigurationIndexRequest.php` | filtros `catalog_item_id` + `status` (regras em `:36-37`, aplicação em `:61-66`) — a retomada de rascunho da UX-01 é suportada |
| `TechnicalSheetVersionPresenter.php` | `stages[].id` (156), `resources[].id` (196), `materials[].id` (220) — os alvos de regra existem em API de leitura |
| `migrations-core/2026_11_04_1200*` (M-A/M-B), `2026_11_11_1200*`/`1201*`/`1202*` (M-C) | três escopos com `route = NULL` → nenhum item de menu |
| `frontend/` (rotas, `services/`, `lib/contextualNavigation.ts`, `components/ui/`) | **0** telas comerciais, **0** serviços comerciais, alvos contextuais restritos a 3 rotas |
| `F4-HTTP-01` (F4-HTTP-P03), `F6-B-01`, `F7-H2` | dependência da tela do gestor; “consumo pela tela: **nenhum**”; H2 é prova de **motor**, não de superfície |

### 1.3 Ferramentas utilizadas

- **CodeGraph** (`codegraph_explore`): `ItemConfigurationController`,
  `ItemCostRuleController`, `PricingPolicyController`, `ItemConfigurationService`
  e as rotas do Comercial — **49 símbolos / 3 arquivos**; o resultado veio com a
  marca de fonte “*re-read from disk on this call*” (índice atualizado, sem
  necessidade de `codegraph sync`).
- Leitura direta e `grep` para o que o índice não cobre (linhas de contrato no
  `ARQ-02`, tabela de estados da `UX-01`, contagem de rotas).
- `git status --porcelain`: **262** entradas no repositório e **53** em
  `backend/`, **todas herdadas** de fases anteriores (nenhuma desta).

---

## 2. Estado medido (não presumido)

### 2.1 A superfície HTTP do B1 está completa

`grep -c 'Route::(get|post|put|patch|delete)' …/Commercial/Routes/api.php`
→ **37** rotas. As que interessam a este estudo:

| Prefixo | Rotas | Ids de contrato | Escopo de permissão |
| --- | --- | --- | --- |
| `/api/v1/commercial/configurations` | **8** | `CB1-E01`…`CB1-E08` | `commercial.configurations` |
| `/api/v1/commercial/cost-rules` | **4** | `CB1-E09`, `CB1-E10` (2 endpoints), `CB1-E11` | `commercial.cost_rules` |
| `/api/v1/commercial/pricing-policies` | **5** | `CB1-E12`…`CB1-E16` | `commercial.pricing_policies` |

Os outros 20 endpoints são de `customers` (6, prefixo `/api/v1/customers`),
`catalog/items` (7, `/api/v1/catalog/items`) e `catalog/categories` (7,
`/api/v1/catalog/categories`) — módulo comercial legítimo, mas **fora** do escopo
“custo/preço” que o B1 fechou.

### 2.2 O frontend não tem consumidor

| Verificação | Resultado |
| --- | --- |
| Rotas em `frontend/app/(main)/` | `adm`, `catalogo`, `clientes`, `configuracoes`, `cpanel`, `dashboard`, `fichas-tecnicas`, `materiais`, `meu-trabalho`, `operacoes-produtivas`, `perfis`, `processos-produtivos`, `recursos-produtivos`, `usuarios` — **nenhuma** rota comercial |
| `frontend/services/` | 22 serviços; **nenhum** `commercial*` |
| Ação de configuração no Catálogo | **não existe** (a UX-01 a propõe no §1, item 2; nunca implementada) |
| `CONTEXTUAL_ORIGIN_TARGETS` (`frontend/lib/contextualNavigation.ts:25-29`) | `/usuarios`, `/configuracoes`, `/fichas-tecnicas` — **sem** rota comercial |
| Itens de menu | **0**: as migrations M-A/M-B/M-C criam os três escopos com **`route = NULL`**, de propósito, para não publicar menu |

### 2.3 A homologação do B1 já depende de uma tela comercial

`ARQ-02` §13.8, linha **2671** — `T-HM-01`: “**abrir item do catálogo → criar
configuração → `preview` com dados reais**”; linha **2673** — `T-HM-03`:
“bloqueio real do motor (D-2) **exibido no caminho comercial**”. O relatório
`F7-H2` registra que o H2 é “prova de **motor**, não de superfície” (`H2-P05`).
**Consequência:** sem tela, o gate de homologação do B1 não fecha — este estudo
nasce de uma necessidade do contrato, não de preferência de produto.

---

## 3. Decisões de UX — o que está efetivamente ratificado

### 3.1 `D-UX-01 = b` — ratificada e restritiva

`ARQ-02` §5.2.2, linha **1322**:

> “A configuração de item comercial é usada **dentro do processo comercial**
> (orçamento/item — **B2**). **Não** existe ponto de entrada no **Catálogo**:
> nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso
> temporário** em forma de ponte. É a opção **(b)** de `D-UX-01` no
> `GRAF-COM-B1-UX-01`; a ponte descrita naquele relatório fica **rejeitada**
> para este produto.”

A `UX-01` havia condicionado tudo a essa resposta (linha **217**): “**se
qualquer uma for negativa, a primeira entrega passa a ser B2-dependente**”. A
resposta foi negativa para a ponte.

### 3.2 `D-UX-02` — aberta, e hoje inócua

`D-UX-02` (rascunho sem orçamento) **nunca foi respondida** — segue como
`UX-01-P02` (linha 226). Sob `D-UX-01 = b` ela **não bloqueia nada**: sem ponte
não nasce rascunho órfão. Tornar-se-ia bloqueante de novo se `D-UX-01` fosse
reaberta para `(a)`, porque **não há rota HTTP de descarte**: o
`ItemConfigurationService` tem transição `draft → archived` (`archive()` em
`:336`) mas
**nenhuma rota a expõe** — `configurations` tem 8 rotas e nenhuma é `PATCH
/{id}/status`.

### 3.3 A UX-01 não cobre 2 dos 8 endpoints do próprio fluxo

`grep -n 'preview' GRAF-COM-B1-UX-01-relatorio.md` → **0 ocorrências**. A UX-01
foi escrita em 9-nov-2026 e afirma (linha 129): “não há botão *Calcular* […] a
única escrita oferecida chama-se **Salvar rascunho**”. A **F5** entregou
`CB1-E07` (`POST /{id}/preview`) e `CB1-E08` (`POST /{id}/copy`) **no mesmo dia**.
Portanto: `E07` e `E08` **não têm UX escrita** — nem estados, nem rótulos, nem
tratamento de `blockers`. Isso não bloqueia o fluxo mínimo (§8, incrementos
I-1…I-4), mas impede declarar a UX do fluxo “completa”.

### 3.4 Não existe UX alguma para regras de custo e política de preço

| Recurso | UX escrita | Menu | Contrato |
| --- | --- | --- | --- |
| Regras de custo (`E09`…`E11`) | **nenhuma**; `ARQ-02` §5.6.8 (1701) diz que as rotas existem “para que **B2** seja construída sobre ele”; `F4-HTTP-P03` registra a dependência da “tela do gestor (B2)” | `route = NULL` | completo |
| Política de preço (`E12`…`E16`) | **nenhuma**; `ARQ-02` §5.7, linha **1767**: “**Sem tela nesta fase**” (`P-B1-23`) | `route = NULL` | completo |

### 3.5 Síntese da §3

O conjunto de decisões de UX **ratificadas** não habilita **nenhuma** tela
comercial: a única decisão formalizada (`D-UX-01 = b`) **fecha** a porta da única
tela que possui especificação escrita; as outras duas telas possíveis **não têm
especificação**. A `UX-01` em si continua “**PROPOSTA ENTREGUE — AGUARDANDO
ENGENHARIA E GERENTE**” (linha 14) — nenhum relatório posterior registra aceite
formal do documento; a R5 apenas “**confirma** a decisão de UX já tomada” para
`D-UX-01` (linha 145).

---

## 4. Matriz tela × API

### 4.1 Fluxos candidatos

| # | Fluxo | Telas que exige | UX escrita | Origem do usuário | Situação |
| --- | --- | --- | --- | --- | --- |
| **A** | **Configuração de item comercial** (workspace) | `/configuracoes-comerciais/nova` + `/configuracoes-comerciais/[id]` | **sim** (UX-01 §1–§5), exceto `preview`/`copy` | item (Catálogo, ponte) **ou** item do orçamento (B2) | **UX proposta + entrada proibida** |
| **B** | **Gestão de regras de custo** (gestor) | lista + formulário de regra | **não** | menu próprio ou aba de Configurações | **só API** |
| **C** | **Política de preço** (gestor) | lista + política + versões | **não** | menu próprio ou aba de Configurações | **só API**; contrato diz “sem tela nesta fase” |
| **D** | **Configuração dentro do orçamento** (B2) | item do orçamento → ação “Configurar” | **não** (B2 não tem SPEC nem UX) | orçamento | **inexistente** (sem rota `/quotes`, sem model, sem tabela) |

### 4.2 Endpoints existentes × fluxo consumidor × cobertura de UX

| Id | Método | Rota | Permissão (`module.permission`) | Fluxo | Tela que consome | UX escrita |
| --- | --- | --- | --- | --- | --- | --- |
| `E01` | `GET` | `/commercial/configurations/permissions` | `commercial.configurations,view` | A | ambas (habilidades) | **sim** (UX-01 §4) |
| `E02` | `GET` | `/commercial/configurations/options` | idem | A | `nova` (itens + atributos/opções) | **sim** (UX-01 §1) |
| `E03` | `GET` | `/commercial/configurations` | idem | A | `nova` (retomada `catalog_item_id` + `status=draft`) | **sim** (UX-01 §3) |
| `E04` | `POST` | `/commercial/configurations` | `…,create` | A | `nova` (salvar rascunho) | **sim** |
| `E05` | `GET` | `/commercial/configurations/{id}` | `…,view` | A | `[id]` (detalhe + escolhas + medidas) | **sim** |
| `E06` | `PUT` | `/commercial/configurations/{id}` | `…,update` | A | `[id]` (salvar rascunho) | **sim** |
| `E07` | `POST` | `/commercial/configurations/{id}/preview` | `…,update` | A | `[id]` (prévia de custo) | **não** (F5 posterior à UX-01) |
| `E08` | `POST` | `/commercial/configurations/{id}/copy` | `…,create` | A | `[id]` (copiar para versão nova) | **não** |
| `E09` | `GET` | `/commercial/cost-rules` | `commercial.cost_rules,view` | B | lista (filtros item/versão, `per_page` ≤ 100) | **não** |
| `E10` | `POST` | `/commercial/cost-rules` | `…,create` | B | formulário (criar) | **não** |
| `E10` | `PUT` | `/commercial/cost-rules/{id}` | `…,update` | B | formulário (substituição **integral**) | **não** |
| `E11` | `PATCH` | `/commercial/cost-rules/{id}/status` | `…,update` | B | linha (ligar/desligar) | **não** |
| `E12` | `GET` | `/commercial/pricing-policies/permissions` | `commercial.pricing_policies,view` | C | lista | **não** |
| `E13` | `GET` | `/commercial/pricing-policies` | idem | C | lista | **não** |
| `E14` | `GET` | `/commercial/pricing-policies/{id}` | idem | C | detalhe (versões) | **não** |
| `E15` | `POST` | `/commercial/pricing-policies` | `…,create` | C | criar política + versão 1 | **não** |
| `E16` | `POST` | `/commercial/pricing-policies/{id}/versions` | `…,update` | C | nova versão | **não** |

### 4.3 Cobertura de UX por fluxo

| Fluxo | Endpoints | Com UX escrita | Cobertura |
| --- | --- | --- | --- |
| **A** | 8 | 6 (`E01`…`E06`) | **75%** — faltam `E07`/`E08` |
| **B** | 4 | 0 | **0%** |
| **C** | 5 | 0 | **0%** |
| **D** | 0 (não existem) | 0 | — |

### 4.4 Dependências reais por fluxo (medidas)

| Fluxo | Dependência | Estado |
| --- | --- | --- |
| **A** | escopo `commercial.configurations` provisionado | **existe** (M-A/M-B, F3) |
| **A** | catálogo de itens/atributos/opções | **existe** — vem em `E02`; **não** exige o Catálogo no frontend |
| **A** | componentes de UI | **existem**: `DataGrid`, `PageHeader`, `PageSkeleton`, `AlertDialog`, `EmptyState`/`ErrorState`, `EmbeddedFormModal`, `Button`/`Badge`, `flashMessage` |
| **A** | **ponto de entrada navegável** | **não existe e está proibido** (`D-UX-01 = b`) |
| **A** | rota de descarte de rascunho | **não existe** (só serviço) → depende de `D-UX-02` |
| **A** | backend novo | **nenhum** |
| **B** | escopo `commercial.cost_rules` | **existe** (M-A/M-B) |
| **B** | `GET /permissions` para anunciar habilidades | **não existe** (`ItemCostRuleController` não tem `permissions()`) |
| **B** | `GET /cost-rules/{id}` para editar por id | **não existe** — edição só a partir da linha da lista (`E09`) |
| **B** | alvos de regra (etapa/link de material) | vêm de `GET /technical-sheets/{id}/versions/{versionId}` (`stages[].id`, `materials[].id`) → **exige** `productive.technical_sheets,view` para um gestor comercial (decisão de permissão) |
| **B** | insumos de valor (`value_material_id`/`value_resource_id`) | `GET /api/v1/materials` (`productive.materials,view`) e `GET /api/v1/productive-resources` (`productive.resources,view`) — existem, mas em **outros** escopos |
| **B** | item de menu | **não existe** (`route = NULL`) |
| **C** | escopo `commercial.pricing_policies` | **existe** (M-C, F6-B) |
| **C** | catálogo de itens para `item_markups[].catalog_item_id` | `GET /api/v1/catalog/items` (existe; escopo `commercial.catalog`) — **não** há `/options` em `pricing-policies` |
| **C** | item de menu / tela | **não existe**, e o contrato diz “sem tela nesta fase” |

---

## 5. Critérios de seleção e resultado

Critérios (derivados do que a SPEC exige — UX aprovada, API existente, sem
decisão nova, contribuição para concluir o B1):

| # | Critério | Como foi verificado |
| --- | --- | --- |
| **C1** | Existe **UX escrita** cobrindo as telas do fluxo | `grep`/leitura da `UX-01` e do `ARQ-02` |
| **C2** | A **API existe e está homologada** para todas as operações das telas | rotas + testes das fases F3-CF/F4/F5/F6-B |
| **C3** | Não exige **decisão nova** (produto, UX ou navegação) | `D-UX-01`, `D-UX-02`, `P-B1-23`, `route = NULL` |
| **C4** | Contribui para **concluir o B1/B2** (não é trabalho lateral) | §13.8 (`T-HM-01`/`T-HM-03`), `F4-HTTP-P03` |

| Fluxo | C1 | C2 | C3 | C4 | Resultado |
| --- | --- | --- | --- | --- | --- |
| **A** — configuração de item | ✔ 6/8 | ✔ 8/8 | ✘ **entrada proibida** (`D-UX-01 = b`) | ✔ fecha `T-HM-01`/`T-HM-03` | **3/4 — único candidato viável** |
| **B** — regras de custo | ✘ 0/4 | ✔ 4/4 | ✘ UX + menu + `/permissions` | ✔ pedido por `F4-HTTP-P03` | 2/4 |
| **C** — política de preço | ✘ 0/5 | ✔ 5/5 | ✘ UX + menu + contrato diz “sem tela” | ~ indireto | 1/4 |
| **D** — dentro do orçamento (B2) | ✘ | ✘ (não há API de orçamento) | ✘ (B2 sem SPEC) | ✔ (destino correto) | 1/4 |

**Leitura do resultado.** Nenhum fluxo passa nos quatro critérios. O fluxo **A**
é o único reprovado por **um** critério, e o critério é uma **decisão**, não uma
lacuna de engenharia: todo o resto (telas desenhadas, estados, permissões,
endpoints, ausência de backend novo) está pronto. Os fluxos B e C reprovam em
**UX** (zero escrito) e em **navegação** (escopos sem menu) — implementá-los
exigiria *desenhar* telas novas, o que a SPEC veda.

---

## 6. PRIMEIRO FLUXO RECOMENDADO

> **Fluxo A — Configuração de item comercial**, na ordem
> **`E01`/`E02` → `E03`/`E04` (criar/retomar) → `E05`/`E06` (abrir/editar) →
> `E07` (prévia)**, consumido por duas telas
> (`/configuracoes-comerciais/nova` e `/configuracoes-comerciais/[id]`) sob o
> escopo `commercial.configurations`, **hospedado no processo comercial**
> (nunca como área administrativa).
> **Condição de início:** uma decisão do Gerente (§7.3) — hoje o fluxo está
> **bloqueado por contrato**, não por falta de prontidão.

### 6.1 Por que A, e não B/C/D

1. **Único fluxo com UX escrita** (75% dos endpoints; 100% do núcleo
   criar/abrir/editar). B e C começariam do zero de desenho.
2. **Único fluxo sem backend novo**: as 8 rotas existem, o escopo está
   provisionado e as fases F3-CF/F4/F5 os homologaram.
3. **Fecha pendência aberta do contrato**: `T-HM-01` e `T-HM-03` (§2.3) são
   gates do B1 que pressupõem exatamente esse caminho.
4. **Custo de reversão baixo**: são 2 rotas de frontend + 1 serviço, sem tocar
   menu, sem tocar permissões, sem alterar o Catálogo além de uma ação.
5. **B e C não são “o primeiro” por natureza**: são telas de **gestor**
   (parâmetros), e o próprio contrato as coloca como consumo do B2
   (`§5.6.8`/`P-B1-23`). Começar por elas inverteria a ordem que o `ARQ-02`
   fixou (§19).

### 6.2 Incrementos propostos (para rodar após o desbloqueio)

| # | Incremento | Endpoints | Saída verificável |
| --- | --- | --- | --- |
| **I-1** | Abrir configuração existente em **somente leitura** (deep link) | `E01`, `E05` | tela renderiza item/ficha/medidas/características; 404 → “Configuração não encontrada”; 403 → “Acesso não liberado” |
| **I-2** | **Criar** e **retomar** rascunho | `E02`, `E03`, `E04` | `POST` 201 → `/configuracoes-comerciais/{id}`; bloco “Rascunhos deste item” via `E03?catalog_item_id&status=draft` |
| **I-3** | **Editar** rascunho | `E06` | 200 com estado do servidor; 409 `configuration.locked` → faixa somente leitura; 422 ancorado por campo |
| **I-4** | **Prévia** de custo | `E07` | envelope do motor exibido; `calculation_blockers` (D-2) visível; erro 422 de quantidade sem `blockers` |
| **I-5** | **Copiar** para versão nova _(opcional)_ | `E08` | `P-B1-19`: independente do `preview`, sem prévia na resposta |

`E07`/`E08` não têm UX escrita (§3.3): em I-4/I-5 o desenho da prévia e do botão
de cópia é **decisão de UX nova** e deve ser registrada antes de codificar (ou
o fluxo para em I-3).

### 6.3 Critério de aceite proposto (verificável, sem inventar regra)

| # | Critério | Como se prova |
| --- | --- | --- |
| **AC-1** | Nenhuma entrada nova de menu ou de “Acessos rápidos” | `route = NULL` nos três escopos + `CONTEXTUAL_ORIGIN_TARGETS` inalterado (3 rotas) |
| **AC-2** | Catálogo **não** ganha aba/lista/contador | inspeção da tela do Catálogo + diff de `catalogo/page.tsx` limitado a uma ação de linha |
| **AC-3** | Habilidades vêm de `E01`; sem inferência local | perfil só-`view` → tela somente leitura; perfil sem `view` → estado “Acesso não liberado” |
| **AC-4** | Retomada funciona com os filtros reais | `E03?catalog_item_id={id}&status=draft` aceito (`ItemConfigurationIndexRequest:36-37`) |
| **AC-5** | Erros do servidor não são “corrigidos” na tela | 409/422/404 reproduzidos por roteiro CDP com resposta injetada |
| **AC-6** | Zero escrita indevida | `unexpectedWrites = 0`, `consoleErrors = 0` (padrão `GRAF-ESTAB-01`/`GRAF-BASE-04.*`) |
| **AC-7** | `tsc --noEmit` e `next build` exit 0 | comandos do repositório |

---

## 7. Impedimento exato e STOP

### 7.1 Os dois fatos que bloqueiam

| # | Fato | Fonte |
| --- | --- | --- |
| **F-1** | A única origem navegável do workspace (ação contextual no item do Catálogo) está **expressamente proibida**: “nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário em forma de ponte**” | `ARQ-02` §5.2.2, linha **1322** (`D-UX-01 = b`, ratificada na R5) |
| **F-2** | A origem “correta” (item do orçamento) **não existe no produto**: não há rota `/quotes`, não há model/tabela de orçamento e o B2 não tem SPEC nem UX | B2 não iniciado; árvore de rotas do módulo (37 rotas) sem `quotes` |

Logo: a tela pode ser **construída**, mas não pode ser **alcançada**. Construir
uma tela sem entrada navegável seria reintroduzir a ponte por outro nome — o que
`F-1` veda explicitamente.

### 7.2 Contradição interna a registrar (`C-UI-01`)

O próprio contrato **pressupõe** o caminho que a R5 proibiu:

| Documento | Texto |
| --- | --- |
| `ARQ-02` §13.8, linha **2671** (`T-HM-01`) | “**abrir item do catálogo** → criar configuração → `preview` com dados reais” |
| `ARQ-02` §13.8, linha **2673** (`T-HM-03`) | “bloqueio real do motor (D-2) **exibido no caminho comercial**” |
| `ARQ-02` §5.2.2, linha **1322** (`D-UX-01 = b`) | “**nenhuma** ação de linha […] no **Catálogo**” |

As duas coisas não podem ser verdadeiras ao mesmo tempo. Enquanto a contradição
não for resolvida por errata, **`T-HM-01` é inexecutável** e o gate de
homologação do B1 fica aberto por construção — não por falta de código.

### 7.3 As duas hipóteses de desbloqueio (decisão do Gerente)

| Hipótese | O que decide | Efeito | Custo | Risco |
| --- | --- | --- | --- | --- |
| **H-1 — reabrir `D-UX-01` para `(a)`**, com escopo **estreito**: **uma** ação de linha “Configurar” no item do Catálogo que **navega** (sem aba, sem lista, sem contador, sem área administrativa) **+** responder `D-UX-02` na mesma decisão | produto/UX (1 ato, 2 decisões) | desbloqueia **imediatamente** o fluxo A (I-1…I-3) **sem backend novo** | **1** decisão gerencial + **1** errata no `ARQ-02` (§5.2.2 + `I-25`) | reintroduz rascunho sem orçamento (mitigável só com rota de descarte, que não existe — §3.2); reabre decisão dada como encerrada |
| **H-2 — manter `D-UX-01 = b`** e esperar o **B2** | nada a decidir agora | fluxo A fica **parado** até existir orçamento | **SPEC + UX + API de B2** (não existem) | B1 termina **sem** contrapartida de interface; `T-HM-01`/`T-HM-03` continuam inexecutáveis; o investimento de UX-01 fica ocioso |

Recomendação técnica (**não** decisão): **H-1**, porque é o único caminho que
converte contrato já entregue em produto utilizável sem criar backend e sem
inventar UX — e porque a alternativa deixa o B1 fechado por fora e aberto por
dentro (API homologada, nenhum consumidor).

### 7.4 O que **não** foi feito sem decisão

- **Nenhuma** tela, rota, serviço ou componente criado.
- **Nenhuma** alteração em menu, `CONTEXTUAL_ORIGIN_TARGETS`, Catálogo,
  permissões ou migrations.
- **Nenhuma** decisão de UX tomada por conta própria (nem `D-UX-02`, nem
  navegação, nem desenho de telas de gestor).

### 7.5 STOP formal

**Implementação não iniciada.** O impedimento é **de decisão**, com fonte
identificada (§7.1) e duas saídas descritas (§7.3). Nada mais pode avançar sem
que o Gerente escolha H-1 ou H-2; e, se escolher H-1, a errata `C-UI-01` (§7.2)
deve ser emitida no mesmo ato para que `T-HM-01` volte a ser executável.

---

## 8. Se a decisão for H-1: plano de execução (pronto para rodar)

Nada abaixo foi executado. É o plano mínimo, na ordem de menor risco.

| Passo | Arquivo (novo/alterado) | Conteúdo |
| --- | --- | --- |
| 1 | `frontend/services/commercialConfigurationService.ts` **(novo)** | tipos (`ConfigurationAbilities`, `ConfigurationOption`, `Configuration`, `Choice`, medidas como **string**), `permissions()`, `options()`, `index({catalog_item_id,status,page,per_page})`, `show(id)`, `create(payload)`, `update(id,payload)` — mesmo padrão de `technicalSheetService.ts` (tipos no próprio serviço, decimais em string, `company_id` nunca enviado) |
| 2 | `frontend/app/(main)/configuracoes-comerciais/[id]/page.tsx` **(novo)** | I-1: `PageHeader` + trilha “Comercial / Catálogo / {item} / Configuração”, cartão 1 (item + ficha, leitura), cartão 2 (medidas), cartão 3 (características), resumo lateral; estados de 404/403/409/422 da UX-01 §3 |
| 3 | `frontend/app/(main)/configuracoes-comerciais/nova/page.tsx` **(novo)** | I-2: seleção do item (`?item=`), confirmação da versão pinada, bloco “Rascunhos deste item” (`E03`), `POST` (`E04`) e redirect para `[id]` |
| 4 | edição (na mesma tela do passo 2) | I-3: `PUT` (`E06`), `AlertDialog` “Descartar alterações?”, `flashMessage` de confirmação na volta |
| 5 | `frontend/app/(main)/catalogo/page.tsx` **(alterado)** | **apenas** a ação de linha “Configurar” (`IconActionButton`) + botão secundário no item — sem aba, sem lista, sem contador (AC-2) |
| 6 | validação | `tsc --noEmit`, `next build`, roteiro CDP com `Fetch.fulfillRequest` para 409/422/404, `unexpectedWrites = 0` |

**Sem** backend, **sem** migration, **sem** dependência nova, **sem** item de
menu, **sem** entrada em `CONTEXTUAL_ORIGIN_TARGETS`.

---

## 9. Se o Gerente preferir começar por B (regras de custo): pré-requisitos medidos

Registrado para que a decisão seja tomada com o custo real à vista. O fluxo B
**não** é um “CRUD trivial” sobre API pronta:

| # | Lacuna medida | Consequência |
| --- | --- | --- |
| **B-1** | **Não existe `GET /cost-rules/permissions`** | a tela não tem como anunciar habilidades; restaria esconder ações por tentativa/erro (403) ou ler `/me/modules` no cliente — decisão de engenharia nova |
| **B-2** | **Não existe `GET /cost-rules/{id}`** | editar por id não é possível; a edição depende da linha da listagem (`E09`), com `catalog_item_id` **e** `technical_sheet_version_id` conhecidos |
| **B-3** | `PUT` é **substituição integral** com **23 colunas condicionais** (§5.6.3) | o formulário precisa montar o corpo **completo** do tipo de destino; `null` e “ausente” são indistinguíveis — nada de `PATCH` improvisado na tela |
| **B-4** | Alvos vêm de outro escopo (`productive.technical_sheets,view`) | ou o gestor comercial recebe esse escopo, ou a tela não consegue escolher etapa/material — **decisão de permissão** |
| **B-5** | `route = NULL` no escopo `commercial.cost_rules` | não há menu nem rota de frontend definida; abrir tela exige decisão de **navegação** (menu próprio ou aba em `/configuracoes`) |
| **B-6** | **Zero UX escrita** | colunas, filtros, agrupamento, estados, rótulos e o tratamento de `option_ids` (que **não** está no payload normalizado — `CostRuleValidator:617-618`, arquivo em `backend/app/Modules/Commercial/Services/CostRuleValidator.php`) teriam de ser desenhados |

**Veredito para B:** tecnicamente *possível*, contratualmente *não autorizado*
nesta fase — `ARQ-02` §5.6.8 diz que as rotas existem para o **B2**, e o
`F4-HTTP-P03` registra a dependência da “tela do gestor (B2)”.

---

## 10. Riscos

| # | Risco | Mitigação |
| --- | --- | --- |
| **R-1** | Construir a tela sem entrada navegável (“deep link only”) e chamar isso de entrega | é a ponte com outro nome — vetada por `D-UX-01 = b`; por isso o STOP |
| **R-2** | Reabrir `D-UX-01` sem responder `D-UX-02` | rascunho órfão sem descarte (não há rota `archive`); as duas decisões devem ser tomadas no mesmo ato |
| **R-3** | Implementar `preview`/`copy` “no embalo” | `E07`/`E08` não têm UX escrita (§3.3) e `P-B1-19` exige que sejam operações **independentes** |
| **R-4** | Começar por B/C para “mostrar algo” | inverte a ordem do `ARQ-02` (§19), cria UX nova e exige decisão de navegação — três violações de uma vez |
| **R-5** | Declarar o B1 homologado sem tela | `T-HM-01`/`T-HM-03` continuam abertos; o `F7-H2` já registra que H2 é prova de motor, não de superfície |

---

## 11. Pendências

| Id | Pendência | Responsável | Efeito |
| --- | --- | --- | --- |
| **UI-READY-P01** | Decidir **H-1** ou **H-2** (§7.3), e responder `D-UX-02` se H-1 | Gerente | **bloqueia** todo o frontend do B1 |
| **UI-READY-P02** | Errata **`C-UI-01`**: alinhar `T-HM-01`/`T-HM-03` (§13.8) com `D-UX-01 = b` (§5.2.2) | Engenharia + Gerente | sem ela, `T-HM-01` é inexecutável mesmo após H-1 |
| **UI-READY-P03** | UX de `E07` (`preview`) e `E08` (`copy`) — estados, rótulos e tratamento de `blockers` | UX + Gerente | limita o fluxo a I-3 até ser escrito |
| **UI-READY-P04** | Rota de descarte de configuração (`draft → archived`, serviço existe, HTTP não) | Gerente (escopo) | impede descartar rascunho pela tela; agrava-se sob H-1 |
| **UI-READY-P05** | `GET /cost-rules/permissions` e `GET /cost-rules/{id}` (lacunas B-1/B-2) | Engenharia | pré-requisito de qualquer tela de regras (fluxo B) |
| **UI-READY-P06** | Aceite formal do documento `UX-01` (segue “aguardando engenharia e gerente”, linha 14) | Gerente | a UX do fluxo A é, hoje, **proposta**; só `D-UX-01 = b` foi ratificada |
| **UI-READY-P07** | Working tree com **262** entradas antes deste relatório (**263** com ele; 53 em `backend/`, 18 em `frontend/`), todas herdadas | Engenharia | separar o commit do B1 antes de abrir o frontend |

---

## 12. Declarações

- **Nenhum** arquivo de `backend/` ou `frontend/` foi criado, alterado ou
  removido nesta fase; nenhuma migration, seeder, dependência, configuração ou
  permissão foi tocada.
- **Nenhuma** suíte, build ou roteiro foi executado — nada executável mudou;
  a medição foi feita por leitura, `grep`, `git status` e CodeGraph.
- **Nenhum** commit, push, deploy ou aplicação de migration.
- **Nenhuma** decisão de produto, UX ou navegação foi tomada por inferência:
  onde o contrato não decidiu (`D-UX-02`, `preview`/`copy`, telas de gestor), o
  texto foi registrado como **pendência**, não como escolha.
- O banco de desenvolvimento **não** foi consultado nem alterado.
- Este relatório é o **único** artefato produzido.

---

## 13. Rastreabilidade rápida

| Pergunta | Resposta curta | Onde |
| --- | --- | --- |
| Quantas telas comerciais existem hoje? | **0** | §2.2 |
| Quantos endpoints o B1 tem? | **17** endpoints / **16** ids | §2.1, §4.2 |
| Qual fluxo tem UX? | **A** (6 de 8 endpoints) | §4.3 |
| Qual fluxo tem menos dependências? | **A** (zero backend) | §4.4 |
| Por que não começar? | `D-UX-01 = b` proíbe a entrada; B2 não existe | §7.1 |
| O que desbloqueia? | decidir **H-1** (com `D-UX-02`) e emitir `C-UI-01` | §7.3, §11 |
| Primeiro fluxo recomendado | **A — configuração de item comercial** | §6 |
