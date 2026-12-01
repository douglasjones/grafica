# GRAF-COM-B1-E08 — “Copiar para rascunho” (`POST /commercial/configurations/{id}/copy`)

**Data:** 18/11/2026 · **Escopo:** `CB1-E08` no workspace de configurações comerciais — **sem** alteração de backend, migration, schema ou dependência.

## Entregue
- `frontend/lib/itemConfiguration.ts`: `COPY_ACTION_LABEL`, `configurationCopyBlockReason` (exige `create`; o estado da origem **não** bloqueia, pois o servidor só a lê), `configurationCopyConfirmation` (`P-B1-19`/`D-B1-09`: rascunho novo, origem intacta, versão/opções revalidadas, regras de custo **não** copiadas), `copiedConfigurationMessage`, `readCopiedConfiguration` (corpo fora do contrato → `null`) e `configurationCopyFailureMessage` (`403/404/409/422` com “Nenhum rascunho foi criado.”; falha de rede não afirma rollback).
- `frontend/services/itemConfigurationService.ts`: `copyConfiguration(id)` com leitura estrita do `201`.
- `ItemConfigurationWorkspace.tsx`: botão `#configuration-copy` sob `canCopy`, `AlertDialog` de confirmação, trava `isCopying`, flash + `router.push` para o rascunho, erro na faixa do formulário e efeito de flash dependente de `[configurationId]` (navegação dentro da mesma rota dinâmica).
- `frontend/tests/itemConfigurationCopy.test.mjs` (T-CP-01…23) + script `npm run test:item-configuration-copy`.

## Verificação
- Testes: cópia **23/23**, `itemConfiguration` **45/45**, `preview` **17/17**; `npx tsc --noEmit` **exit 0**; `next build` **exit 0** (compiled successfully, 49 rotas).
- CDP real (`evidence/GRAF-COM-B1-E08/gpros-e08-qa.mjs`, login real, 1600×1000): **7/7 verificações · 42/42 asserções · EXIT=0** — V1 ação disponível sem chamada; V2 confirmação + cancelar sem requisição; **V3 cópia HTTP real** origem `#1` → rascunho **`#12`** (`draft`, mesmas medidas/escolhas, `linked_to_quote_item = 0`, origem com `updated_at` intacto, item 3 com 6 configurações); V4 `409 version.not_active` e V5 `422 cost.blocked` publicando as pendências do motor (respostas injetadas, contagem do item inalterada); V6 sem `create` o botão não é renderizado; R1 nenhuma escrita além do login e das cópias, `consoleErrors = 0`.
- Banco (SELECT): `#1` inalterada (`updated_at 2026-11-17 12:48:23`), `#12` criada em 18/11 08:46; evidências = 6 capturas + `e08-qa.json` + `e08-qa-run.log`.

## Pendências
- **E08-P01** o DEV ganhou os rascunhos `#8`–`#12` das execuções desta homologação (rota/tela sem exclusão): limpar à mão ou aceitar como dado de QA.
- **E08-P02** `409`/`422`/`sem create` foram provados por `Fetch.fulfillRequest` (o DEV não produz esses desfechos sem escrever); `409`/`422` do `copy` seguem sem teste de backend nesta fase.
- **E08-P03** não há teste de tela em CI (só o de `lib`); **E08-P04** commit/push pendentes.
