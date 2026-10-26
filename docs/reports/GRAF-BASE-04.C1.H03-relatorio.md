# GRAF-BASE-04.C1.H03 — SELETOR DE VERSÕES DA FICHA TÉCNICA: “ESTRUTURA APTA”, NÃO “PRONTA PARA CÁLCULO”

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.C1.H03 — eliminar o resíduo **H01-F01** (texto “· pronta para cálculo” no seletor da aba **Versão**) sem alterar o comportamento de seleção |
| Módulo | `productive.technical_sheets` — aba **Versão** de `/fichas-tecnicas/[id]` (`frontend/app/(main)/fichas-tecnicas/[id]/page.tsx`) |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Correção de vocabulário na interface** (2 arquivos) + homologação em navegador real. Nenhuma regra, contrato de API, banco, migration, commit ou deploy |
| Entregável | Este relatório + roteiro CDP, JSON de resultado e 8 capturas em `docs/reports/evidence/GRAF-BASE-04.C1.H03/` |
| Resultado | **6/6 verificações e 35/35 asserções aprovadas** em navegador real (1600 × 1000), **0 escritas**, `tsc --noEmit` exit 0 |
| Veredito | **CONCLUÍDO** — o seletor descreve apenas a condição estrutural e continua trocando de versão exatamente como antes |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "READINESS_READY_LABEL READINESS_READY_SHORT_LABEL technicalSheetReadinessCopy TechnicalSheetVersionEditor version selector"` | Vocabulário compartilhado e seus consumidores; confirmou que `READINESS_READY_LABEL` é a **fonte única** do texto de aptidão e que o seletor de versões era o **único** ponto ainda com literal próprio |
| *Blast radius* retornado | `READINESS_READY_LABEL` → `[id]/page.tsx` (card da Visão geral), `TechnicalSheetVersionEditor` (selo do editor); `READINESS_READY_SHORT_LABEL` → coluna do grid de versões; nenhum outro consumidor do texto no seletor |
| Indicador de atualização | Índice **atualizado** (sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `[id]/page.tsx` (markup do `<select id="version-selector">`), `technicalSheetReadinessCopy.ts`, `TechnicalSheetVersionEditor.tsx` (selo `#version-readiness-badge`), `TechnicalSheetCostPanel.tsx` (mensagem D-2), `services/technicalSheetService.ts` (contrato `calculation_ready`/`status_label`) |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql`, base `gpros_grafica_dev` — consultado apenas por `SELECT` para escolher as fichas de prova |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` (`admin@gpros-grafica.test`, token em `localStorage.gpros_token`) |
| Navegador | Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1`, Node 22.22.3 |
| Rede | Nenhum mock: o único erro HTTP é o **422 real** do motor de custo (D-2), usado como contraprova |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-BASE-04.C1.H03/gpros-base04c1h03-qa.mjs` | Roteiro CDP (login real) com 6 verificações; a expectativa de cada opção é derivada da **API real** (`GET /technical-sheets/{id}` → `versions[].calculation_ready`), não escrita à mão |
| `evidence/GRAF-BASE-04.C1.H03/h03-qa.json` | Resultado consolidado (6 verificações, 35 asserções, expectativa da API, chamadas, erros, capturas) |
| `evidence/GRAF-BASE-04.C1.H03/01-…` a `08-…png` | 8 capturas: seletor (rascunho e versão apta), bloqueio D-2, versão pendente, listagem e Visão geral |

---

## 1. Escopo

| # | Item | Situação |
|---|---|---|
| 1 | Trocar o literal “· pronta para cálculo” do seletor por vocabulário que diga apenas **estrutura apta** | ✅ |
| 2 | Não alterar o comportamento de seleção (quais versões aparecem, qual é escolhida, o que abre em somente leitura) | ✅ V4 |
| 3 | Não acrescentar sufixo a versões com pendência estrutural (comportamento anterior preservado) | ✅ V1/V3 |
| 4 | Provar, com dados reais, que o texto do seletor acompanha `calculation_ready` da API | ✅ V1/V2 |
| 5 | Provar que a nova descrição não contradiz o bloqueio por **custo zero** (D-2) | ✅ V2 |
| 6 | Provar que nada foi escrito no banco e nenhum contrato de API mudou | ✅ V6 |

---

## 2. Causa e correção

### 2.1 Causa

`TechnicalSheetReadinessService` (04.B §4.6 / R-16) responde **apenas** aptidão estrutural: confirma que os dados declarados bastam para calcular e **não** avalia `reference_cost` do material nem `hourly_cost` do recurso — essa segunda condição pertence ao motor de custo (04.C1, D-2) e só aparece no **422** de `GET /technical-sheets/{id}/versions/{version}/cost`.

A correção **A01** levou o vocabulário correto (`Estrutura apta`) ao card da Visão geral, ao selo do editor e à coluna do grid de versões, mas o seletor de versões manteve um literal próprio:

```
v{item.version} · {item.status_label} · pronta para cálculo   ← resíduo H01-F01
```

Resultado: na mesma tela, o seletor prometia cálculo enquanto o painel de custo exibia o **422** de custo zero — exatamente a contradição que a A01 tinha eliminado.

### 2.2 Correção (2 arquivos)

| Arquivo | Alteração |
|---|---|
| `frontend/app/(main)/fichas-tecnicas/technicalSheetReadinessCopy.ts` | Novo export `READINESS_READY_SELECTOR_SUFFIX = ' · ' + READINESS_READY_LABEL.toLowerCase()` — o sufixo **deriva** do rótulo único (minúsculas porque o seletor monta texto corrido `v{n} · {situação}`, evitando abrir frase no meio do rótulo) |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | Importa o novo export e troca o literal por `{item.calculation_ready ? READINESS_READY_SELECTOR_SUFFIX : ''}`; versão com pendência estrutural continua **sem sufixo** |

Nada mais mudou no componente: `value`, `onChange`, `handleVersionChange`, deep link `?tab=versao&version=`, resolução da versão padrão (DP-02), `is_editable`/somente leitura e o `key={version.id}` do editor permanecem idênticos.

### 2.3 Vocabulário resultante

| Contexto | Texto | Fonte |
|---|---|---|
| Seletor, versão estruturalmente apta | `v1 · Ativa · estrutura apta` | `READINESS_READY_SELECTOR_SUFFIX` |
| Seletor, versão com pendência | `v2 · Rascunho` | sem sufixo |
| Selo do editor / card da Visão geral | `Estrutura apta` | `READINESS_READY_LABEL` |
| Coluna do grid de versões | `Apta` | `READINESS_READY_SHORT_LABEL` |

---

## 3. Verificações executadas (navegador real)

Roteiro `gpros-base04c1h03-qa.mjs`, `exit=0`, **6/6 verificações e 35/35 asserções**.

| # | Verificação | Como foi provado | Resultado |
|---|---|---|---|
| **V1** | Seletor usa “estrutura apta” e preserva a versão com pendências | Ficha 30 (`HML04B-DIG-407447`) tem as **duas** situações no mesmo seletor; texto de cada opção comparado com o derivado da API | ✅ 7/7 |
| **V2** | Estrutura apta **com custo zero**: o seletor não promete e o painel bloqueia (D-2) | Ficha 33 (`HML04B-ADE-407447`, v1 id 38 `calculation_ready = true`): clique em **Calcular custo** devolve **422 real** | ✅ 9/9 |
| **V3** | Versão com pendência estrutural mantém selo e checklist | Ficha 30 / v2 (id 44, `version.no_stages`) | ✅ 4/4 |
| **V4** | Fluxo de seleção preservado (v2 → v1 → v2) | Troca pelo `change` real do próprio `<select>`, com espera do ciclo de render do React | ✅ 8/8 |
| **V5** | Nenhuma promessa de cálculo visível no módulo | Listagem `/fichas-tecnicas` e aba **Visão geral** | ✅ 3/3 |
| **V6** | Homologação somente leitura | Contagem de métodos não seguros, erros de API/console | ✅ 4/4 |

### 3.1 Expectativa derivada da API (não escrita à mão)

```json
{
  "sheetMixedVersions": [
    { "id": 44, "version": 2, "status": "draft",  "statusLabel": "Rascunho", "calculationReady": false },
    { "id": 35, "version": 1, "status": "active", "statusLabel": "Ativa",    "calculationReady": true  }
  ],
  "sheetAptZeroCostVersions": [
    { "id": 38, "version": 1, "status": "active", "statusLabel": "Ativa",    "calculationReady": true  }
  ],
  "expectedSelectorTexts": ["v2 · Rascunho", "v1 · Ativa · estrutura apta"]
}
```

O seletor renderizado devolveu **exatamente** `["v2 · Rascunho", "v1 · Ativa · estrutura apta"]` — igualdade por `JSON.stringify`, ou seja, nenhuma diferença de espaço, caixa ou pontuação.

### 3.2 Contraprova D-2 (ficha 33)

| Leitura | Valor real |
|---|---|
| Opções do seletor | `["v1 · Ativa · estrutura apta"]` |
| Selo da Visão geral | `Estrutura apta` |
| Mensagem do painel | `O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).` |
| HTTP | `GET /api/v1/technical-sheets/33/versions/38/cost?quantity=1` → **422** |
| Totais exibidos | nenhum (`#cost-totals` ausente) |

É a prova de que a nova descrição (“estrutura apta”) **não** vira promessa de custo: a estrutura está apta e o custo continua bloqueado por D-2, sem contradição entre as duas mensagens na mesma tela.

### 3.3 Comportamento de seleção preservado (V4)

| Passo | Estado do seletor | Requisições `GET …/versions/{id}` | Editor |
|---|---|---|---|
| Abrir `?tab=versao&version=44` | `44` | `44` | rascunho editável, selo `1 pendência(s)` |
| Trocar para v1 | `35` | … `35` | `Versão 1 · Ativa — somente leitura. Para alterar, crie uma nova versão.`, sem botão **Salvar rascunho**, selo `Estrutura apta` |
| Trocar de volta para v2 | `44` | … `44` | editável novamente, sem faixa de leitura, selo `1 pendência(s)` |

Texto das opções ao final das três trocas: `["v2 · Rascunho", "v1 · Ativa · estrutura apta"]` — inalterado, provando que o sufixo não é recalculado nem perdido na troca.

### 3.4 Não escrita e ausência de promessa no módulo

| Item | Resultado |
|---|---|
| `POST`/`PUT`/`PATCH`/`DELETE` após o login | **0** |
| Erros de API inesperados | **0** |
| Erros de console | **1**, o `422` esperado do motor de custo (contraprova D-2) |
| Chamadas a `/cost` | **1** (`quantity=1`, ficha 33) |
| Listagem `/fichas-tecnicas` | 5 linhas, nenhuma ocorrência de “pronto/pronta para cálculo” |
| Aba **Visão geral** | nenhuma ocorrência de “pronto/pronta para cálculo” |

---

## 4. Evidências

Diretório `docs/reports/evidence/GRAF-BASE-04.C1.H03/`:

| Captura | Conteúdo |
|---|---|
| `01-seletor-versao-estrutura-apta.png` | Aba **Versão** na ficha 30 com o rascunho v2 selecionado (`v2 · Rascunho`, sem sufixo) |
| `02-ficha-33-seletor-versao.png` | Ficha 33 (só versão apta) na aba **Versão** |
| `03-ficha-33-estrutura-apta-custo-zero.png` | Painel **Custo estimado** com o bloqueio D-2 e sem totais |
| `04-versao-pendente-estrutural.png` | Selo `1 pendência(s)` + checklist da v2 |
| `05-selecao-versao-apta-somente-leitura.png` | **Seletor exibindo `v1 · Ativa · estrutura apta`** + faixa de somente leitura (evidência visual principal) |
| `06-selecao-de-volta-rascunho.png` | Retorno ao rascunho editável |
| `07-listagem-sem-promessa.png` | Grid de fichas sem promessa de cálculo |
| `08-visao-geral-sem-promessa.png` | Card de aptidão da Visão geral com `Estrutura apta` |

`h03-qa.json` guarda a expectativa da API, o texto lido de cada opção, as transições de estado, as requisições e os erros — todas as asserções com `actual`/`expected`.

---

## 5. Validações técnicas

| Comando | Ambiente | Resultado |
|---|---|---|
| `node --check gpros-base04c1h03-qa.mjs` | host (Node 22.22.3) | **OK** |
| `node gpros-base04c1h03-qa.mjs` | host, Chrome headless + CDP | **exit 0** — 6/6 verificações, 35/35 asserções |
| `npx tsc --noEmit` | `gpros_grafica_dev_frontend` (`/app`) | **exit 0** (sem erros) |
| `grep -rniE "pront[ao] para (o )?c[áa]lculo" frontend --include='*.tsx' --include='*.ts'` | host | **3 ocorrências, todas em comentários** que documentam a remoção (A01/H01); **nenhuma** em texto renderizado |

Não houve `next build`, suíte PHPUnit, migration, commit, push ou deploy nesta rodada: a alteração é de texto de interface e foi validada por tipagem e por navegador real.

### 5.1 Notas de método do roteiro

- A **expectativa do texto** de cada opção é calculada em Node a partir do contrato da API (`v{n} · {status_label}` + sufixo quando `calculation_ready`), e não copiada da tela — o roteiro falharia se o componente voltasse a divergir do backend.
- A troca de versão usa o `setter` do `HTMLSelectElement` + `change` real; o valor é lido **após** o ciclo de render do React (ler dentro do `dispatchEvent` devolveria o valor controlado anterior). Isso foi descoberto na primeira execução (uma asserção de V4 falhou com `["44","44","35"]`) e corrigido no roteiro, sem tocar no produto.
- A faixa de somente leitura é detectada pela frase `somente leitura. Para alterar`, que existe **apenas** no editor — o `form-hint` sob o seletor também menciona “somente leitura” e produziria falso positivo.
- Nenhuma requisição foi interceptada: os estados de aptidão, pendência e bloqueio D-2 vêm do backend real.

---

## 6. Riscos, limites e pendências

| # | Item | Situação |
|---|---|---|
| R1 | O texto do seletor só reflete `calculation_ready`; custo continua fora dele | **Esperado** — é exatamente o escopo de D-2; o painel de custo declara a segunda condição |
| R2 | Versões com pendência estrutural seguem **sem** sufixo (não dizem “pendente”) | Decisão de escopo: a H03 corrige apenas a promessa indevida; a coluna do grid continua com `Pendente` |
| R3 | Cobertura automatizada de interface | O roteiro CDP é artefato de homologação versionado; não há teste e2e no CI para este texto |
| R4 | `next build` não executado | `tsc --noEmit` cobriu tipos; build fica para a rodada de entrega, se solicitado |
| R5 | Homologação numérica do motor de custo | **Continua impedida** (E-01 do H01): depende de autorização para cadastrar custo em material vinculado — fora do escopo da H03 |

---

## 7. Veredito

**CONCLUÍDO** — o resíduo H01-F01 foi eliminado: o seletor da aba **Versão** agora diz `v1 · Ativa · estrutura apta` (vocabulário derivado da fonte única), não promete cálculo, mantém o comportamento de seleção idêntico e não contradiz o bloqueio real por custo zero (D-2), comprovado com **6/6 verificações e 35/35 asserções** em navegador real, **0 escritas** no banco e `tsc --noEmit` exit 0.

Aguardando homologação. Sem commit.



