# GRAF-UX-03 — F4 (CRIAÇÃO CONTEXTUAL NA FICHA TÉCNICA) — RELATÓRIO CONSOLIDADO

## 0. Controle do documento

| Item | Valor |
| --- | --- |
| SPEC | `docs/reports/GRAF-UX-03-proposta-simplificacao.md` — §5.9 (F4), P-4.2, P-4.2-4, CA-UX-16 e CA-UX-17 |
| Fases cobertas | **F4** (criação contextual), **F4.R1** (modal controlado + foco pós-criação), **F4.R2** (validação do aviso de descarte), **F4.R3** (encerramento técnico) |
| Escopo desta consolidação | verificação de foco após criação contextual, registro de DP-07/DP-08, limpeza controlada e encerramento técnico |
| Fora de escopo | novas funcionalidades, backend, migrations, contratos de API, build |
| Situação | **CONCLUÍDO — pronto para homologação do Gerente.** Sem commit, sem push, sem deploy |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas

- **CodeGraph (MCP)** — uma consulta direcionada
  (`codegraph_explore` sobre `TechnicalSheetStageCard` / criação contextual /
  foco `stage-operation`, `stage-resource`, `stage-material`) para localizar os
  ids dos campos que recebem o item criado. Conforme a SPEC da rodada, **não**
  houve exploração global, `init`, `index` nem `sync`.
- Leitura direta complementar, limitada aos arquivos do fluxo
  (`TechnicalSheetStageCard.tsx`, `TechnicalSheetVersionEditor.tsx`,
  `SearchableSelect.tsx`), ao roteiro `gpros-ux03-f4-qa.mjs` e aos relatórios
  F4/R1/R2.

### 0.2 Ambiente

| Item | Valor |
| --- | --- |
| URL | `http://localhost:8090` — `api/v1/health` **200**, `/login` **200** (stack de desenvolvimento já em execução; nada foi reiniciado) |
| Navegador | Chrome headless via CDP próprio, viewport **1600 × 1000** |
| Login | credenciais reais de desenvolvimento (`~/.config/gpros-grafica-core/core-credentials.json`) |
| Alvo | ficha `HML04B-407447`, rascunho `43`, etapa `stage-26` |
| Saída da rodada | `docs/reports/evidence/GRAF-UX-03/f4-r3-qa.json` |

Nenhum serviço foi iniciado ou parado, nenhuma migration executada, nenhum
build rodado.

---

## 1. Funcionalidades implementadas (F4 / F4.R1)

1. **Gatilho de criação no ponto de uso** (`P-4.2`): cada etapa da ficha oferece
   `+ Nova operação`, `+ Novo recurso`, `+ Novo material` e, na linha de material,
   `+ Nova categoria` — sem sair da ficha técnica.
2. **Modais integrados ao rascunho** (`EmbeddedFormModal` + `useModalEscape`):
   o formulário abre **sobre** a versão em edição; rótulo digitado, ordem e
   quantidade de etapas e o estado “alterações não salvas” permanecem intactos.
3. **Pilha de dois e três níveis** (operação → processo; material → categoria):
   `Esc` fecha apenas o topo e devolve o foco ao gatilho que abriu aquele nível.
4. **Vínculo automático com a etapa de origem**: a operação fica selecionada na
   etapa; o recurso ocupa o recurso principal vazio ou entra como linha nova
   (INV-08 preservado); o material ocupa a primeira linha vazia (ou entra no fim)
   herdando a unidade cadastrada; mensagem explícita
   “criada e já selecionada/vinculada nesta etapa”.
5. **Foco no campo que recebeu o item** (`F4.R1`): `setFocusAfterCreate` no
   editor aplica `focus()` em `requestAnimationFrame`, após o desmonte do modal e
   depois que `useModalEscape` devolve o foco ao gatilho; sem o campo no DOM, o
   foco é abandonado silenciosamente e o vínculo permanece.
6. **Saída segura do modal** (`P-4.2-4`, `F4.R1`): sair com dados digitados abre
   “Descartar preenchimento” com **Continuar editando** / **Descartar
   alterações**; sem digitação o fechamento é imediato. `Esc` no aviso é
   interpretado como “Continuar editando”.
7. **CA-UX-16** — permissão negada deixa de produzir 403 e vira orientação no
   lugar do botão, com o caminho de solicitação de acesso.
8. **CA-UX-17** — versão ativa (somente leitura) não desenha nenhum gatilho de
   criação.
9. **DP-08** — rótulo “Operações e acabamentos” no `h1`, breadcrumb, menu e
   configuração estrutural.

Arquivos de produto envolvidos (F4/F4.R1, já existentes — **nada alterado nesta
rodada**):

| Arquivo | Papel |
| --- | --- |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` | gatilhos contextuais no ponto de uso |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | vínculo com a etapa e foco pós-criação |
| `frontend/app/(main)/operacoes-produtivas/OperationForm.tsx`, `page.tsx` | modal controlado + rótulo DP-08 |
| `frontend/app/(main)/processos-produtivos/ProcessForm.tsx`, `page.tsx` | pilha operação → processo |
| `frontend/app/(main)/recursos-produtivos/ResourceForm.tsx` | modal controlado de recurso |
| `frontend/app/(main)/materiais/MaterialForm.tsx` | modal controlado de material + categoria |
| `frontend/components/ui/EmbeddedFormModal.tsx` | casca do modal embutido |
| `frontend/hooks/useModalEscape.ts` | `Esc`, devolução de foco e aviso |
| `frontend/styles/ui-kit.css` | `.contextual-create-*` |

---

## 2. Evidências das fases

| Fase | Artefato | Resultado |
| --- | --- | --- |
| **F4** | `evidence/GRAF-UX-03/f4-qa.json` | **12/12** verificações, **67** asserções, 10 capturas (`30-…` a `39-…`); `consoleErrors = 0`, `apiErrors = 0`, `unexpectedWrites = 0` |
| **F4.R1** | código marcado `GRAF-UX-03-F4.R1` + validação dentro do R2 | aviso de descarte por formulário e foco pós-criação; validado em `f4-r2-qa.json` (cenários `3b`, `8`, `8b`, `8c`, `8d`) |
| **F4.R2** | `evidence/GRAF-UX-03/f4-r2-qa.json` + `GRAF-UX-03-F4R2-relatorio.md` | **16/16** verificações, **110** asserções, `Esc`/“Continuar editando”/“Descartar alterações”, pilha sobrevivendo ao aviso, foco de volta ao gatilho certo |
| **F4.R3** (esta) | `evidence/GRAF-UX-03/f4-r3-qa.json` | **16/16** verificações, **113** asserções (**+3 de foco**), `consoleErrors = 0`, `apiErrors = 0`, `unexpectedWrites = 0`, `injectedRequests = 4` |

Observação de rastreabilidade: a F4 e a F4.R1 não tiveram relatório próprio —
a validação das duas ficou registrada em `GRAF-UX-03-F4R2-relatorio.md`, que este
documento consolida. Não há duplicação de relatórios extensos.

---

## 3. Verificação de foco após criação (F4.R3) — **APROVADA**

Pergunta da rodada: após criar **operação**, **recurso** e **material** pelo
modal contextual, `document.activeElement.id` é o campo da etapa que recebeu o
item?

| Item criado | Campo da etapa (`id`) | `document.activeElement.id` | Veredito |
| --- | --- | --- | --- |
| Operação (`QA-F4-INJ`) | `stage-operation-stage-26` | `stage-operation-stage-26` | **aprovado** |
| Recurso (`QA-F4-REC`) | `stage-resource-resource-31` (linha principal que recebeu o recurso) | `stage-resource-resource-31` | **aprovado** |
| Material (`QA-F4-MAT`) | `stage-material-material-32` (linha que recebeu o material) | `stage-material-material-32` | **aprovado** |

Leitura complementar registrada no JSON:

- `focus.text` mostra o item recém-criado selecionado
  (ex.: `Material QA F4 (injetado) QA-F4-MAT ▾`), provando que o foco cai no
  campo **já preenchido**, não no gatilho;
- `focus.insideModal = false` nos três casos — o foco está na ficha, não sobrou
  dentro do modal fechado;
- `modalClosed = true`, `rowAdded/linkedToStage = true` e
  `focusOnCreatedField = true` na mesma leitura, sem esperas adicionais além do
  passo já existente do roteiro.

Método: os quatro `POST` (`/productive-operations`, `/productive-resources`,
`/material-categories`, `/materials`) foram **respondidos no navegador** por
`Fetch.fulfillRequest`, e a entidade fictícia foi anexada à resposta de
`/technical-sheets/options`; `unexpectedWrites = []` confirma que **nenhum dado
de desenvolvimento foi criado, alterado ou descartado**. As asserções foram
acrescentadas às verificações 4, 5 e 7 do roteiro existente
(`gpros-ux03-f4-qa.mjs`), sem cenário novo e sem tocar em código de produto.

---

## 4. Decisões técnicas

### DP-07 — Navegação contextual (alteração dispensada)

A criação contextual passa a usar **modais integrados à ficha técnica**: não há
navegação para `/operacoes-produtivas`, `/recursos-produtivos` ou `/materiais`,
portanto **não é necessária alteração em `CONTEXTUAL_ORIGIN_TARGETS`**
(`frontend/lib/contextualNavigation.ts`, hoje `/usuarios`, `/configuracoes` e
`/fichas-tecnicas`). A dispensa estava condicionada a duas provas, ambas obtidas:

| Condição | Evidência |
| --- | --- |
| O fluxo preserva o rascunho | rótulo `Etapa QA F4 (não salva)` e contagem de etapas idênticas depois das três criações; `Salvar rascunho` nunca clicado |
| O retorno ao contexto de origem é correto | após cada criação o foco volta ao **campo da própria etapa** na ficha (`stage-operation-stage-26`, `stage-resource-resource-31`, `stage-material-material-32`), sem sair da versão em edição e sem `POST` persistido |

`?from=%2Fmeu-trabalho` continua restrito ao retorno do Meu Trabalho para as
rotas já autorizadas; a criação embutida não propaga origem porque não navega.

### DP-08 — Nomenclatura “Operações e acabamentos” (confirmada)

| Camada | Evidência |
| --- | --- |
| Frontend | `frontend/app/(main)/operacoes-produtivas/page.tsx` — título, breadcrumb (`Recursos produtivos / Operações e acabamentos`) e `h1` |
| Menu / configuração estrutural | `CoreModuleSeeder` (`productive.operations` → “Operações e acabamentos”) e `migrations-core/2026_10_20_190500_provision_productive_processes_navigation.php` (`order 5`, rota `/operacoes-produtivas`) |
| Contrato coberto por teste | `backend/tests/Feature/ProductiveProcessesModuleTest.php` asserta slug, nome, rota e ordem |
| Navegador real | verificação `dp08RotuloAtualizado` (F4/R2/R3) — menu, `h1` e breadcrumb com o mesmo texto |

Conclusão registrada: **nomenclatura padronizada; nenhuma migration adicional é
necessária**, e nenhuma foi criada nesta rodada.

---

## 5. Limpeza controlada

| Artefato | Ação | Justificativa |
| --- | --- | --- |
| `frontend/scripts/f4-refactor-process-page.py` | **removido** | script de refatoração pontual com cortes por número de linha fixo, já aplicado ao código; nenhuma referência no repositório |
| `frontend/scripts/f4-assemble-operation-form.py` | **removido** | idem (recorte de `page.tsx` para montar `OperationForm`), referência zero |
| `frontend/scripts/f4-refactor-operations-page.py` | **removido** | idem; o diretório `frontend/scripts/` ficou vazio e foi removido |
| `docs/reports/evidence/GRAF-UX-03/f4-discovery-debug.json` | **removido** | saída de diagnóstico da descoberta que falhou (`{"message": "Não autenticado."}`); o roteiro só o recria se a descoberta falhar novamente |
| `37-f4-esc-cancela-sem-gravar.png` | **renomeada** para `37b-f4-esc-cancela-sem-gravar.png` | corrige a numeração duplicada `37-*`; arquivo **preservado** (é byte-idêntico a `36-f4-material-criado-na-etapa.png`, captura repetida da F4) |

`37-f4-permissao-negada-orienta.png`, `38-…` e `39-…` foram mantidas com a
numeração atual. Nenhuma outra limpeza foi feita no repositório.

### 5.1 Arquivos alterados nesta rodada

| Arquivo | Mudança |
| --- | --- |
| `docs/reports/evidence/GRAF-UX-03/gpros-ux03-f4-qa.mjs` | 3 asserções `focusOnCreatedField` (verificações 4, 5 e 7), leitura de `focus`/`focusTarget`/`createdFieldId`, saída em `f4-r3-qa.json`, notas e cabeçalho |
| `docs/reports/evidence/GRAF-UX-03/f4-r3-qa.json` | **novo** — evidência desta rodada (`f4-qa.json` e `f4-r2-qa.json` preservados) |
| `docs/reports/GRAF-UX-03-F4-relatorio.md` | **novo** — este relatório consolidado |
| `AGENTS.md` | um registro resumido no histórico |

Nenhum arquivo de código de produto foi tocado; nenhuma migration, build, suíte
ou teste de backend foi executado.

---

## 6. Limitações e pendências

1. **Persistência não é provada aqui**: os `POST` são respondidos no navegador,
   então a rodada valida comportamento de interface; a gravação real de
   operação/recurso/material segue coberta pelos testes de backend.
2. **Capturas não reemitidas**: o roteiro grava imagens apenas com
   `QA_CAPTURE=1`; as capturas `30-…` a `39-…` (mais `37b-…`) continuam válidas
   e os vereditos do R3 vêm do DOM lido a cada passo.
3. **`Esc` no aviso de descarte** é tratado pelo formulário (equivalente a
   “Continuar editando”); o `AlertDialog` não tem handler próprio de `Esc` —
   desenho atual, registrado desde o R2.
4. **Foco pós-criação é tolerante a falha**: até 24 quadros de tentativa; se o
   cartão/linha não estiver no DOM (camada recolhida), o vínculo e a mensagem
   permanecem e o foco é abandonado sem erro.
5. **Verificação técnica desta rodada**: apenas `node --check` no roteiro. Por
   restrição explícita não houve `tsc`, build ou suíte; a última verificação
   registrada é a do R2 (`next build` exit 0, 49 rotas, tipos válidos).
6. **Homologação visual do Gerente** segue pendente; nada foi commitado.

---

## 7. Situação final

**CONCLUÍDO — pronto para homologação.** A F4 está encerrada tecnicamente: a
criação contextual de operação, recurso e material devolve o foco ao campo da
etapa que recebeu o item (3/3 aprovados), DP-07 e DP-08 estão registradas, a
limpeza controlada foi feita sem perda de evidência e o roteiro reexecutou
**16/16 verificações / 113 asserções** sem erro de console, sem erro de API e
sem escrita no produto (`unexpectedWrites = []`).

