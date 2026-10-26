# GRAF-UX-03 — F4.R2 (VALIDAÇÃO FINAL CONTROLADA DOS MODAIS)

## 0. Controle do documento

| Item | Valor |
| --- | --- |
| SPEC | `docs/reports/GRAF-UX-03-proposta-simplificacao.md` — §5.9 (F4), P-4.2-4 e CA-UX-16 |
| Fase | **F4.R2** — validação final controlada das correções da F4.R1 (sem alteração de código de produto) |
| Escopo | confirmar em navegador real: aviso de descarte com `Esc`, "Continuar editando", "Descartar alterações", fechamento imediato sem digitação, foco devolvido ao gatilho certo e pilha de modais sobrevivendo ao aviso |
| Fora de escopo | novas funcionalidades, backend, migrations, contratos de API |
| Situação | **CONCLUÍDO — pronto para homologação.** Sem commit, sem push, sem deploy |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

O MCP `codegraph` não estava disponível nesta sessão; a análise foi feita por
leitura direta dos arquivos envolvidos no fluxo de modais (registro da
contingência):

- `frontend/app/(main)/operacoes-produtivas/OperationForm.tsx`
- `frontend/app/(main)/processos-produtivos/ProcessForm.tsx`
- `frontend/app/(main)/recursos-produtivos/ResourceForm.tsx`
- `frontend/app/(main)/materiais/MaterialForm.tsx`
- `frontend/components/ui/AlertDialog.tsx`, `frontend/components/ui/EmbeddedFormModal.tsx`
- `frontend/hooks/useModalEscape.ts`

Leitura essa que evitou duas asserções falsas no roteiro: (a) `Esc` com o aviso
aberto é tratado como **"Continuar editando"** (`closeForm`/`requestClose` →
`continueEditing`), não como fechamento do aviso; (b) a ordem sugerida de
operação entra no *baseline* (`OperationForm.tsx:327-329`), então abrir o modal
de operação limpo e sair na hora **não** pode pedir confirmação.

### 0.2 Ambiente de homologação

| Item | Valor |
| --- | --- |
| Stack | `docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml` (containers `running`: nginx, frontend, backend, mysql, redis, worker, scheduler) |
| URL | `http://localhost:8090` — `api/v1/health` **200**, `/login` **200** |
| Navegador | Chrome headless via CDP próprio, viewport **1600 × 1000** |
| Login | credenciais reais de desenvolvimento (`~/.config/gpros-grafica-core/core-credentials.json`) |
| Roteiro | `docs/reports/evidence/GRAF-UX-03/gpros-ux03-f4-qa.mjs` (cenários da F4 + cenários F4.R1/R2) |
| Saída | `docs/reports/evidence/GRAF-UX-03/f4-r2-qa.json` (capturas desligadas nesta rodada; `QA_CAPTURE=1` as reemite) |

### 0.3 Dados de homologação: o que foi lido, o que foi escrito

Nada foi gravado no produto. Os quatro `POST` usados para provar a criação
contextual (operação, recurso, categoria de material e material) foram
**respondidos no navegador** por `Fetch.fulfillRequest`, e a negação de
permissão foi **injetada na resposta** de `/productive-operations/permissions`.
Conferência na base ao final:

| Consulta | Resultado |
| --- | --- |
| `productive_operations WHERE code LIKE 'QA-F4%'` | 0 |
| `productive_resources WHERE code LIKE 'QA-F4%'` | 0 |
| `materials WHERE code LIKE 'QA-F4%'` | 0 |
| `technical_sheet_versions WHERE notes LIKE '%QA%'` | 0 |
| `unexpectedWrites` (logger do roteiro) | `[]` |

---

## 1. Resultado do roteiro

**16 verificações / 110 asserções booleanas — 16 aprovadas, 0 reprovadas.**
`consoleErrors = 0`, `apiErrors = 0`, `unexpectedWrites = 0`, `injectedRequests = 4`
(todos respondidos no navegador). Alvo: ficha `HML04B-407447` (rascunho 43,
etapa `stage-26`).

| # | Verificação | Asserções | Resultado |
| --- | --- | --- | --- |
| 1 | `gatilhosNoPontoDeUso` | 8 | aprovada |
| 2 | `modalOperacaoSobreRascunho` | 5 | aprovada |
| 3 | `pilhaDeDoisNiveis` | 5 | aprovada |
| 3b | `pilhaComAvisoDeDescarte` **(F4.R1/R2)** | 16 | aprovada |
| 4 | `operacaoCriadaVinculaEtapa` | 6 | aprovada |
| 5 | `recursoCriadoVinculaEtapa` | 6 | aprovada |
| 6 | `materialComCategoria` | 9 | aprovada |
| 7 | `materialCriadoVinculaEtapa` | 7 | aprovada |
| 8 | `escComAlteracaoPedeConfirmacao` **(F4.R1/R2)** | 9 | aprovada |
| 8b | `continuarEditandoPreserva` **(F4.R1/R2)** | 6 | aprovada |
| 8c | `descartarAlteracoesFecha` **(F4.R1/R2)** | 8 | aprovada |
| 8d | `fechamentoSemAlteracaoImediato` **(F4.R1/R2)** | 9 | aprovada |
| 9 | `permissaoNegadaViraOrientacao` | 5 | aprovada |
| 10 | `leituraSemCriacao` | 3 | aprovada |
| 11 | `dp08RotuloAtualizado` | 4 | aprovada |
| 12 | `regressaoSeletorAgrupado` | 4 | aprovada |

## 2. O que cada cenário novo provou (P-4.2-4)

**C1 — `Esc` com dados digitados pede confirmação.** Material novo preenchido
(`name = "Material descartado (Esc)"`, foco no próprio campo) e `Esc`: abriu
`Descartar preenchimento` com a mensagem específica *"Os dados deste material
ainda não foram salvos…"*, os dois botões (`Continuar editando` /
`Descartar alterações`), o modal **continua aberto** e o texto digitado foi
mantido.

**C2 — "Continuar editando" preserva.** Botão clicado → aviso fechado, modal
aberto, `name` ainda `Material descartado (Esc)`, foco devolvido ao campo `name`
e rascunho da ficha intacto.

**C3 — "Descartar alterações" fecha sem gravar.** Novo `Esc` reabriu o aviso
(confirmando que o formulário segue sujo) e o clique em `Descartar alterações`
fechou o modal, com **0** `.modal-backdrop.show`, foco de volta ao gatilho
`stage-create-material-stage-26`, nenhuma linha nova em materiais da etapa e
nenhum `POST` de material.

**C4 — Sem digitação, fecha na hora.** Operação, recurso e material abertos e
fechados com `Esc` sem digitar nada: nenhum aviso apareceu, cada um fechou no
primeiro `Esc`, o foco voltou para o respectivo gatilho
(`stage-create-{operation,resource,material}-stage-26`), o rótulo do rascunho
(`Etapa QA F4 (não salva)`) e a contagem de etapas (1) seguiram iguais.

**C5 — Pilha operação → processo sobrevive ao aviso.** Com operação aberta,
"+ Novo processo" + nome digitado + `Esc`: o aviso entrou **no topo**
(`3` backdrops, títulos `Nova operação`, `Novo processo produtivo`,
`Descartar preenchimento`), com a mensagem específica do processo. `Esc` de novo
= "Continuar editando" (aviso fecha, os dois modais ficam, foco em
`process_name`); novo `Esc` reabre o aviso; "Continuar editando" pelo botão
repete o efeito com foco no campo; e só o clique em "Descartar alterações"
fechou o processo — a operação por baixo permaneceu aberta, com foco em
`operation-create-process` e o rascunho da ficha preservado.

**C6 — Criação contextual (regressão).** Operação, recurso, material e
categoria continuam nascendo já vinculados à etapa (4 `POST`s interceptados),
inclusive o segundo nível material → categoria.

**C7 — Rascunho da ficha preservado.** O rótulo digitado sobreviveu a **todas**
as aberturas, avisos e descartes dos modais; `Salvar rascunho` nunca foi
clicado.

**C8 — Regressões vizinhas.** Permissão negada continua virando orientação
(CA-UX-16), a versão ativa em leitura não desenha gatilho de criação, DP-08
segue com "Operações e acabamentos" em `h1`/menu/breadcrumb e o seletor
agrupado do F3 continua com 8 operações nos mesmos grupos da API.

## 3. Verificação técnica

| Comando | Resultado |
| --- | --- |
| `node --check docs/reports/evidence/GRAF-UX-03/gpros-ux03-f4-qa.mjs` | OK |
| `npx next build` (cópia isolada em `/tmp/ux03-f4r2-build`, `node_modules` por symlink, para não sobrescrever o `.next` do servidor de desenvolvimento) | `✓ Compiled successfully`; *Linting and checking validity of types* sem apontamentos; `✓ Generating static pages (40/40)`; **49 rotas**; `BUILD_EXIT:0` |

`tsc --noEmit` não foi reexecutado porque **nenhum arquivo de produto foi
alterado** nesta rodada — a etapa *Linting and checking validity of types* do
`next build` cobre a checagem de tipos e passou.

## 4. Arquivos alterados nesta rodada

| Arquivo | Mudança |
| --- | --- |
| `docs/reports/evidence/GRAF-UX-03/gpros-ux03-f4-qa.mjs` | cenário 8 dividido em `8`, `8b`, `8c` e `8d`; novo cenário `3b` (pilha com aviso); `SHEET_STATE` passou a expor `discardDialog` (título, mensagem, botões) e `modals.dialogCount`; helpers `focusById` e `clickDialogButton`; capturas desligadas por padrão (`QA_CAPTURE=1` reemite); saída em `f4-r2-qa.json` |
| `docs/reports/evidence/GRAF-UX-03/f4-r2-qa.json` | **novo** — evidência desta rodada (o `f4-qa.json` da F4 foi preservado) |
| `docs/reports/GRAF-UX-03-F4R2-relatorio.md` | **novo** — este relatório |

Nenhum arquivo de código de produto foi tocado. Nenhum processo de QA ficou
rodando (Chrome do roteiro encerrado, cópia de build em `/tmp` removida).

## 5. Situação para homologação

**CONCLUÍDO — pronto para homologação.** As correções da F4.R1 no fluxo de
modais se sustentam em navegador real: sair com dados pede confirmação
específica por formulário, "Continuar editando" (por botão **ou** por `Esc`)
devolve o foco ao campo digitado, "Descartar alterações" é a única saída que
descarta, fechar sem digitar continua imediato nos três formulários, o foco
volta sempre ao gatilho correto e a pilha operação → processo não é desmontada
pelo aviso. Sem commit, sem push, sem deploy; sem dados de teste na base.

## 6. Limitações declaradas

1. O aviso de descarte (`AlertDialog`) não tem tratamento de `Esc` próprio: quem
   responde ao `Esc` é o formulário, que o interpreta como "Continuar editando".
   Comportamento provado e coerente, mas registrado aqui como desenho atual.
2. A rodada não reemitiu capturas de tela (as da F4 continuam valendo); os
   vereditos vêm do estado do DOM lido a cada passo e gravado em `f4-r2-qa.json`.
3. O roteiro usa um rascunho existente (`draftId 43`) e responde os `POST`s no
   navegador — portanto prova o comportamento de interface, não a persistência
   de operação/recurso/material (essa já é coberta pelos testes de backend).
