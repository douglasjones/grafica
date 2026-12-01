# GRAF-COM-B1-FE-01 — workspace de configuração comercial do item (frontend)

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-FE-01
**Produto:** GPROS Gráfica · **Data:** 17 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `20e2c6b` · **Commit nesta rodada:** não · **Push/deploy:** não

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Entregar a **superfície de tela** do item comercial: ação **"Configurar"** no catálogo (com portão de permissão) e **workspace de configuração escopado ao item**, consumindo `CB1-E01`…`CB1-E06` |
| Tipo de entrega | **Frontend apenas** — 5 arquivos novos, 1 componente de tela novo, 1 serviço HTTP, 1 módulo puro, 1 rota de criação, 1 rota de edição, 1 ação de catálogo, 1 suíte de teste, 1 script npm |
| `backend/` | **não** tocado (nenhum controller, request, rota, model, migration, seeder, dependência) |
| Migration | **não** |
| Dependência nova | **não** (`@heroicons/react` e `node --test` já estavam em uso) |
| `CB1-E07` (prévia) / `CB1-E08` (cópia) | **fora do escopo** — as rotas existem no backend e **não** são chamadas por esta tela |
| B2 (tela do gestor), E07/E08 | **não iniciados** |
| Commit / push / deploy | **não** |
| Veredito | **CONCLUÍDO (R0)** — `tsc --noEmit` exit 0, `next build` exit 0 (51 rotas), 45/45 testes novos, 81/81 do runner compartilhado, 3 controles negativos sensíveis |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-FE-01/GRAF-COM-B1-FE-01-evidencias.md` (E-01…E-10) |

## §1 — Objetivo e escopo

### 1.1 O que foi pedido

Implementar a **SPEC `GRAF-COM-B1-FE-01`**: dar ao usuário com permissão a
possibilidade de **configurar um item do catálogo** — medidas e características
comerciais — em uma tela própria, **sem** tocar no backend. O incremento é a
porta de entrada do custo comercial por item (o motor L3 já consome essas
configurações nos orçamentos), e o pré-requisito declarado da tela do gestor
(B2) é outro: aqui é o **usuário operacional**.

### 1.2 O que foi entregue

1. **Ação "Configurar" na listagem do catálogo**, visível apenas quando o
   servidor confirma `view` em `CB1-E01` **e** o item está `active`.
2. **Workspace de configuração** (`ItemConfigurationWorkspace`), um componente
   para os dois modos:
   - `create` em `/configuracoes-comerciais/nova?item=<id>`;
   - `edit`/retomada em `/configuracoes-comerciais/<id>`.
3. **Núcleo puro** em `lib/itemConfiguration.ts`: tipos do contrato, escalas
   decimais, montagem do payload substitutivo, ancoragem do `422`, leitura de
   `403`/`404`/`409` e os motivos de bloqueio que a tela antecipa.
4. **Cliente HTTP** em `services/itemConfigurationService.ts` para `CB1-E01`…
   `CB1-E06` (e **nenhuma** função para `preview`/`copy`).
5. **Suíte de testes** `tests/itemConfiguration.test.mjs` (45 casos) + script
   `npm run test:item-configuration`.

### 1.3 O que **não** foi feito (limites explícitos)

- **Exclusão/arquivamento de configuração**: não existe `DELETE` em L2 (§5.1,
  `D-3` da `D-UX-02`) e a tela **não** anuncia a ação.
- **Prévia de custo (`CB1-E07`)** e **cópia (`CB1-E08`)**: fora do incremento
  (`H-1`); as rotas `POST /{id}/preview` e `POST /{id}/copy` existem no backend
  e **não** são chamadas — o serviço nem as declara.
- **Qualquer cálculo de valor**: `area_m2` é derivado no servidor e apenas
  exibido; nenhuma fórmula, margem ou preço entra na tela (`DA-03`).
- **Regra de custo (`CB1-E09`/`CB1-E11`)**, **tela do gestor (B2)**, **backend**,
  **migration**, **dependência**, **build de produção publicado** (o `next
  build` foi executado só como verificação), **commit/push/deploy**.

## §2 — Contrato consumido (conferido no código, não presumido)

Rotas lidas em `backend/app/Modules/Commercial/Routes/api.php:116-147` e
respostas em `QuoteItemConfigurationPresenter`.

| Contrato | Rota | Como a tela usa |
| --- | --- | --- |
| `CB1-E01` | `GET /api/v1/commercial/configurations/permissions` | Habilita **visualizar**, **criar** e **salvar**; um `403` do middleware vira conjunto vazio (nem a listagem anuncia a ação) |
| `CB1-E02` | `GET …/options` | Resolve o item e traz **atributos/opções**; é a fonte do `value_type` de cada controle e do `active_versions_count` |
| `CB1-E03` | `GET …?catalog_item_id=…&status=draft&per_page=100` | Lista os **rascunhos deste item** ("retomar" em vez de duplicar) |
| `CB1-E04` | `POST …` | Cria o rascunho e **pina a versão ativa** no servidor; a tela redireciona com confirmação sobrevivente à navegação |
| `CB1-E05` | `GET …/{id}` | Hidrata medidas, escolhas salvas e o estado atual da versão fixada |
| `CB1-E06` | `PUT …/{id}` | Salva com **payload completo** (substitutivo) |
| — (`E01`) | `403` | Mensagem de permissão + portão de habilidade, sem inventar ação |
| — (`E05`) | `404 configuration.not_found` / `item_not_found` | "Não existe mais ou pertence a outra empresa" |
| — (`E06`) | `409 configuration.locked` | Explica o vínculo com orçamento e **recarrega** o estado real |
| — (`E06`) | `422 errors.<campo>` | Ancora no controle certo: `attribute:<id>` e `width_m`/`height_m` |

**Envelope de lista**: `{ data: [...], meta: { current_page, per_page, total,
last_page, from, to } }` — o serviço devolve `emptyConfigurationMeta()` quando
`meta` falta, em vez de quebrar a tela.

## §3 — Arquitetura da entrega

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `frontend/lib/itemConfiguration.ts` | 722 | **Núcleo puro** (sem React, sem HTTP): tipos de `E01`…`E06`, `parseMeasureInput`/`parseNumberInput` (escala `decimal(12,4)`/`(15,4)`, vírgula aceita, separador de milhar recusado), `buildItemConfigurationPayload`, `initialConfigurationValues`, `mapChoiceFieldErrors`, `describeConfigurationError`, `configurationLockReason`, `configurationCreationBlockReason`, `pinnedVersionNotice`, rótulos |
| `frontend/services/itemConfigurationService.ts` | 122 | Cliente HTTP de `E01`…`E06`, no estilo de `services/catalogService.ts` (sem `company_id`; `PUT` sempre completo) |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | 866 | **Composição de tela**: carregamento (habilidades → opções → detalhe/rascunhos), formulário, cartão do item, grids, avisos, submissão e leitura somente-leitura |
| `frontend/app/(main)/configuracoes-comerciais/nova/page.tsx` | 48 | Rota de criação (`?item=`), `Suspense` + `PageSkeleton` |
| `frontend/app/(main)/configuracoes-comerciais/[id]/page.tsx` | 48 | Rota de edição/retomada, `Suspense` + `PageSkeleton` |
| `frontend/tests/itemConfiguration.test.mjs` | 641 | 45 testes do núcleo puro (`node --test`) |
| `frontend/app/(main)/catalogo/page.tsx` | +44/−3 | Ação **"Configurar"** com portão `commercial.configurations.view` + `item.status === 'active'`; coluna de ações 11% → 13%, características 14% → 12% |
| `frontend/package.json` | +3/−1 | `npm run test:item-configuration` (mesmo runner e flags do `test:super-agent`) |

**Separação de responsabilidade**: nada de regra no JSX. O componente só
compõe; decisão de formato, escala, ancoragem de erro e motivo de bloqueio vive
no `lib`, que é o que a suíte testa sem navegador.

## §4 — Decisões de UX e regras aplicadas

### 4.1 Portão de permissão é **do servidor**, não da tela

`commercial.configurations` é escopo **próprio**: ter `catalogo.*` não implica
poder configurar. A ação do catálogo só aparece com `view` confirmado por
`CB1-E01`; falha na consulta (`403`) resolve para conjunto vazio em vez de
transformar o catálogo em tela de erro. No workspace, `create`/`update`
desabilitam o envio e a tela explica **qual** permissão falta.

### 4.2 `PUT` é substitutivo — três consequências explícitas

1. O corpo vai **sempre completo** (`choices` inteiro, `width_m`/`height_m`
   sempre declarados; `null` é o único jeito de limpar a medida).
2. Atributo opcional vazio é **omitido**; atributo obrigatório vazio bloqueia o
   envio com erro local (o servidor recusaria com `choice_type_mismatch`).
3. Se o item **não** puder ser resolvido em `CB1-E02` (inativo, sem ficha de
   versão única, de outra empresa) a tela fica **somente leitura**: salvar
   apagaria as escolhas gravadas. O aviso diz exatamente isso.

### 4.3 Bloqueios antecipados (não esperam o `409`)

- **Vínculo com orçamento**, **arquivada** e **status não-rascunho**:
  `configurationLockReason` decide, nesta ordem, e o formulário fica em leitura.
- **Criação** só é oferecida quando o item tem **exatamente uma** versão ativa
  (`active_versions_count === 1`); com 0 ou 2+ a tela mostra o motivo e a
  instrução — ela **não escolhe** versão (adivinhar mudaria o custo de todos os
  orçamentos do item).
- **Versão fixada deixou de ser a ativa**: aviso informativo (a versão da
  configuração **não** muda, por contrato).

### 4.4 Nada é calculado na tela

`area_m2` vem do servidor e é **exibida**; medidas e características são dado de
entrada. Não há custo, margem ou preço em nenhum ponto do workspace.

### 4.5 Erros ancorados no controle que o usuário pode corrigir

`422` do Laravel chega como `choices.<índice>.<campo>`; a tela traduz o índice
para o **atributo submetido** naquela posição (`submittedAttributeIds`) e ancora
em `attribute:<id>`. A chave `choices` sem índice não é mapeada — vira mensagem
geral, porque não identifica controle. `width_m`/`height_m` já chegam prontos.

### 4.6 Tudo em português e sem promessa falsa

Datas em `dd/mm/aaaa hh:mm`, decimais com vírgula **só** para exibir (o campo
continua com ponto e aceita vírgula na digitação), rótulos vindos do contrato
(`status_label` quando existe) e `Sim/Não` traduzido do `boolean`.


## §5 — Testes automatizados

`frontend/tests/itemConfiguration.test.mjs` — **45 casos**, `node --test`, sem
dependência nova (o Node 22 lê o `.ts` direto, como já fazia com
`lib/superAgentDemo.ts`).

| Grupo | Casos | O que prova |
| --- | --- | --- |
| Payload (`P1`–`P16`) | 16 | Criação envia `catalog_item_id` e o `PUT` **não**; medida em branco vira `null`; opcional vazio é omitido; obrigatório vazio, zero, 5ª casa, texto > 255 e opção estrangeira bloqueiam com a mensagem certa; `boolean`/`number` negativos; tipo desconhecido; ordem de `submittedAttributeIds` |
| Decimais (`D1`–`D8`) | 8 | Vírgula aceita, ponto+vírgula recusado, limite de 6 inteiros/4 casas, zero, expoente, `decimalToInput` e formatação pt-BR (apresentação) |
| Hidratação (`I1`–`I4`) | 4 | `CB1-E05` → controle por tipo; `false` preservado; opção ausente não inventa valor |
| Erros HTTP (`E1`–`E8`) | 8 | `403`/`404`/`409`/`422` classificados sem tradução cruzada; `code` e `errors` preservados; ancoragem `choices.<índice>`; chave sem índice e índice fora do payload ignorados; simetria de `attribute:<id>` |
| Habilidades/bloqueios (`S1`–`S9`) | 9 | `E01` ausente ⇒ nada anunciado; vínculo > status na precedência; 0/1/2+ versões ativas; aviso de versão não-ativa; rótulos/selos; leitura da escolha salva |

Cobrem exatamente o que **não** precisa de navegador; o caminho HTTP ponta a
ponta continua sem teste automatizado de UI (ver `P-02`).

## §6 — Validações executadas

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Tipos | `npx tsc --noEmit` | **exit 0**, 0 bytes de saída |
| Build (inclui ESLint) | `npx next build` | **exit 0**, `✓ Compiled successfully`, `✓ Generating static pages (41/41)`, **51 rotas** (49 + as 2 novas) |
| Testes novos | `npm run test:item-configuration` | **45/45**, `fail 0` |
| Regressão do runner | `npm run test:super-agent` | **81/81**, `fail 0` |
| Reexecução no estado final | `npm run test:item-configuration` + `tsc` | **45/45** e **exit 0** |
| Build no estado final | `npx next build` (após as últimas edições da tela) | **exit 0**, 51 rotas, 0 avisos |

Evidências E-01…E-04 e E-08 em
`docs/reports/evidence/GRAF-COM-B1-FE-01/GRAF-COM-B1-FE-01-evidencias.md`.

`npx next lint` avulso foi **abandonado**: neste repositório ele abre o prompt
interativo de configuração inicial do ESLint e não termina sem entrada. O lint
continua sendo exercido **dentro** do build (`Linting and checking validity of
types`), que passou sem avisos.

## §7 — Controles negativos (o teste não é tautológico)

Três mutações independentes em `lib/itemConfiguration.ts`, cada uma revertida
com SHA-256 idêntico (`d721bd8a…4fb3`) e `diff` vazio:

| NC | Mutação | Falhas observadas |
| --- | --- | --- |
| **NC-1** | `MAX_TEXT_LENGTH` 255 → 10 | **1** (`P1`) |
| **NC-2** | `parseMeasureInput` devolve o texto cru (sem `padDecimal`) | **3** (`P1`, `D2`, `D4`) |
| **NC-3** | `mapChoiceFieldErrors` ancora sempre no primeiro atributo | **2** (`E5`, `E6`) |

Após as três restaurações: **45/45** e `tsc` **exit 0** (E-08).

## §8 — Contenção de escopo

- **`backend/`**: nenhum arquivo alterado por esta fase — sem controller, request,
  rota, model, service, migration, seeder, `composer.json` ou dependência. O
  *working tree* tem **21 `M` + 32 `??`** herdados de fases anteriores
  (pricing policy, provisionamento, regras de custo); nenhum deles tem mtime
  desta fase (a fase trabalhou entre 10:47 e 11:07, e os únicos arquivos do
  `backend/` com data de hoje são de 08:14–08:27, anteriores).
- **`frontend/`**: 6 arquivos da fase (5 novos + 1 alterado) e `package.json`;
  as demais entradas de `git status` são **herdadas** de entregas anteriores não
  commitadas (fichas técnicas R13 F2/F3, super-agent, `ui-kit.css`).
- **Sem** commit, push, deploy ou publicação de build.
- **`CB1-E09`/`CB1-E11` (regra de custo)**, **`CB1-E07`/`CB1-E08`**, **B2** e
  **F5/F6/F7** permanecem **não iniciados**.

## §9 — Pendências

| ID | Pendência |
| --- | --- |
| `P-01` | **Sem rodada de QA em navegador (CDP)** nesta entrega: o workspace foi validado por tipos, build e núcleo puro, mas nenhum roteiro dirigido leu a tela real (permissão negada, `409`, `422`, retomada de rascunho). Recomendado antes da homologação. |
| `P-02` | **Sem teste automatizado de UI** no `frontend` (não há runner de componente); a cobertura de tela é a do build + revisão. Mesma lacuna registrada em `F3-R02`/`F2-R05` das fases anteriores. |
| `P-03` | **`/configuracoes-comerciais` sem listagem própria**: a tela existe apenas nas rotas `nova` e `[id]`, alcançadas pelo catálogo. Uma entrada de menu/listagem depende de decisão de produto (navegação comercial ampliada), não desta spec. |
| `P-04` | **Itens inativos ou sem ficha de versão única não aparecem em `CB1-E02`**: a ação "Configurar" fica oculta e o usuário não recebe explicação no catálogo (o motivo só aparece se ele chegar à rota por URL direta). Melhorar isso exige ou ampliar `options` no backend ou uma dica no catálogo — decisão de contrato. |
| `P-05` | **Nenhuma ação de arquivamento/exclusão** na tela: coerente com §5.1 (sem `DELETE`), mas a configuração vinculada nunca sai de `draft` por aqui — o encerramento (`archive`) segue pendência de contrato. |
| `P-06` | **`git status` com 273 entradas** (13 `M` + 9 `??` no `frontend/`, 21 `M` + 32 `??` no `backend/`, mais `docs/`), todas herdadas de fases anteriores não commitadas: separar o commit desta fase antes de publicar. |
| `P-07` | **Sem evidência de dados reais**: não foi executada nenhuma chamada ao ambiente de dev nesta rodada; o contrato foi conferido **no código** (rotas e presenter). |

## §10 — Declarações

1. **Nenhum** arquivo do `backend/` foi criado, alterado ou removido.
2. **Nenhuma** migration, seeder, dependência, configuração de infraestrutura ou
   variável de ambiente foi tocada.
3. **Nenhum** commit, push, deploy ou build publicado.
4. As validações da §6 foram **executadas** nesta rodada no estado final dos
   arquivos (não são estimativas), e os controles negativos da §7 foram
   revertidos com hash conferido.
5. A tela **não** chama `preview` (`CB1-E07`) nem `copy` (`CB1-E08`) e **não**
   calcula nenhum valor monetário.
6. `frontend/` é o único diretório de produto alterado nesta fase.

