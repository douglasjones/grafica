# GRAF-UX-COM-B1-IMP-01 — Relatório de entrega (onda W1)

Entrada contextual de `/configuracoes-comerciais/nova?item=<id>`: **duas ações explícitas** —
continuar um rascunho existente **sem criar nada** ou preencher um registro **independente**.

| Item | Valor |
| --- | --- |
| SPEC | **GRAF-UX-COM-B1-IMP-01** — onda **W1** |
| Produto | GPROS Gráfica (`/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`) |
| Fase entregue | **W1** (organização da entrada contextual) |
| Revisão deste documento | **R0** (entrega) |
| Data | 19/11/2026 |
| Natureza da mudança | **somente frontend** — sem backend, sem API, sem rota, sem migration, sem dependência |
| Veredito | **CONCLUÍDO** — 11/11 verificações em navegador real, 53/53 testes de unidade, `tsc` 0, `next build` 0 |
| Commit | **nenhum** (pendência `P-W1-06`) |

---

## 1. Problema e decisão

**Antes.** A tela abria direto no formulário “Medidas e características” de um **novo** rascunho, sem
mostrar que o item já tinha configurações salvas. O gestor que voltava para ajustar uma configuração
existente preenchia de novo e criava **mais um** registro — no item medido nesta rodada isso
significaria um **9º** rascunho em vez de continuar o `#18`.

**Depois (W1).** A **mesma rota** passa a ter duas ações explícitas, em abas
(`components/ui/Tabs` — o componente padrão da plataforma, sem estilo paralelo):

1. **Configurações salvas** — lista os rascunhos reais do item, identifica cada um por
   identificador, data de criação, ficha técnica fixada, medidas e características, mostra o
   **resumo** do registro selecionado e oferece **“Continuar configuração”**
   (rota `/configuracoes-comerciais/<id>`, mesmo registro) e **“Ver detalhes atualizados”**
   (consulta individual **só sob demanda**);
2. **Preencher nova** — formulário de um registro **independente**, com aviso de que nada é
   gravado até o clique em **“Criar rascunho”**.

A aba inicial é decidida **pelo dado**: item com rascunhos abre em “Configurações salvas”; item sem
rascunhos abre em “Preencher nova”, com o aviso de que a gravação é explícita.

---

## 2. O que foi entregue

| Arquivo | Tipo | Conteúdo |
| --- | --- | --- |
| `frontend/app/(main)/configuracoes-comerciais/SavedItemConfigurationsPanel.tsx` | novo (388 linhas) | Grade `DataGrid` de 6 colunas (**Configuração · Criado em · Ficha técnica fixada · Medidas · Características · Ações**), ação `Ver resumo` por linha, cartão `#configuration-summary-<id>` (identificador, criação, ficha fixada, medidas, área do servidor, características com dica de procedência) e as duas ações `#configuration-continue-<id>` / `#configuration-details-<id>` |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | alterado (983 linhas) | `Tabs` com `CREATE_VIEW_TABS`, estado `createView` (`saved` \| `new`), carregamento da listagem (`loadDrafts`) no modo criação, **portão de renderização** `mode === 'edit' \|\| createView === 'new'` para o formulário, reuso de `itemConfigurationService.list/get` (nenhum método novo no serviço) |
| `frontend/lib/itemConfiguration.ts` | alterado (1.041 linhas) | Cópias e derivações puras do W1: rótulo da ficha fixada (`configurationPinnedSheetLabel`), avisos de cada aba, resumo/prévia de características, rótulos de aba e de ação |
| `frontend/tests/itemConfiguration.test.mjs` | alterado (785 linhas) | Casos **W1-1 … W1-6** (ver §5) |

> Ressalva de rastreabilidade: o módulo comercial inteiro está **não rastreado** pelo git (criado em
> fases anteriores, sem commit). “Novo”/“alterado” acima é relativo ao **início desta fase**:
> `SavedItemConfigurationsPanel.tsx` não existia antes do W1; os outros três já existiam e foram
> editados.

**Não houve**: CSS novo (as abas usam `Tabs.module.css`; `ui-kit.css` não recebeu nada do W1),
serviço novo, rota nova, campo novo em payload, alteração de `itemConfigurationService.ts`,
migration, dependência (`frontend/package.json` só contém os scripts de teste herdados de fases
anteriores — diff conferido) ou qualquer arquivo de `backend/`.

### 2.1 Comportamento por caminho

| Caminho | Aba inicial | O que aparece | Grava? |
| --- | --- | --- | --- |
| `nova?item=<id com rascunhos>` | **Configurações salvas** | grade com os rascunhos reais + resumo do selecionado; formulário **oculto** | não |
| `nova?item=<id sem rascunhos>` | **Preencher nova** | aviso “O novo preenchimento cria um registro independente. Nada é gravado até você clicar em “Criar rascunho”.” + formulário vazio | não |
| `nova?item=<id>` → aba **Preencher nova** | escolhida pelo usuário | aviso “Este item já tem N configurações salvas. O novo preenchimento cria um registro independente e não altera as existentes.” + formulário vazio | não |
| `/configuracoes-comerciais/<id>` | — | tela de edição **inalterada** (sem abas) | só no salvamento explícito |


---

## 3. Contrato de rede observado

Nenhuma chamada nova foi inventada: a tela usa **os endpoints que já existiam**.

| Método | Rota | Quando | Observação |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | login real do roteiro | **único** método não seguro de toda a sessão |
| `GET` | `/api/v1/commercial/configurations/permissions` | ao abrir a tela | portão de `commercial.configurations.view` |
| `GET` | `/api/v1/commercial/configurations/options` | ao abrir a tela | item + ficha ativa + características |
| `GET` | `/api/v1/commercial/configurations?catalog_item_id=<id>&status=draft&per_page=100` | modo criação | alimenta **Configurações salvas** |
| `GET` | `/api/v1/commercial/configurations/<id>` | **só** no clique em “Ver detalhes atualizados” | `CB1-E05` sob demanda |

Medido na sessão do roteiro: **176 requisições**, **1** método não seguro (`POST /auth/login`),
**0** fora do login.

---

## 4. Homologação em navegador real (CDP)

Roteiro: `docs/reports/evidence/GRAF-UX-COM-B1-IMP-01/gpros-uxcomb1imp01-qa.mjs`
(Chrome headless, viewport **1600 × 1000**, login real com credenciais provisionadas fora do
repositório). A expectativa **não é escrita à mão**: item, identificadores, datas, medidas,
características e ficha fixada são derivados do `GET .../configurations?catalog_item_id=…` real.

Amostra escolhida **pelo dado** (varredura dos 4 itens configuráveis):
item **5** (`HML04B-LUM · Letreiro luminoso em LED (04.B)`) com **8** rascunhos
`#18, #17, #16, #15, #14, #13, #7, #6`; item **6** (`HML04B-ADE · Adesivacao veicular completa`)
com **0**.

| Verificação | O que prova | Resultado |
| --- | --- | --- |
| `V0.login-real` | sessão real (`GET permissions` 200) e formulário preenchido/conferido (2 tentativas por causa da corrida de hidratação) | OK |
| `V1.escolha-pelo-dado-real` | a amostra vem da API: item 5 com 8 rascunhos, item 6 com 0 | OK |
| `V2.duas-acoes-na-entrada` | tablist `aria-label="Configurações salvas e novo preenchimento"` com 2 abas, **salvas** selecionada, formulário ausente | OK |
| `V3.grade-com-conteudo-real` | 6 cabeçalhos idênticos ao contrato, 8 linhas, identificadores na tela = identificadores da API, 0 divergências de conteúdo | OK |
| `V4.resumo-do-registro-selecionado` | `#18`: criado em `18/11/2026 13:10`, ficha `HML04B-LUM-407447 · v1`, medidas `0,8500 × 0,4500 m`, “Nenhuma característica informada” com dica de procedência, linha marcada como selecionada, **0** consultas individuais antes do clique | OK |
| `V5.detalhes-sob-demanda` | **exatamente 1** `GET /configurations/18` (200) **depois** do clique; a dica passa a “Confirmado pela consulta individual desta configuração.” | OK |
| `V6.continuar-abre-o-mesmo-registro` | “Continuar configuração” → `/configuracoes-comerciais/18`, título `Configuração #18`, largura `0.85`, altura `0.45` (mesmos valores da API na escala de 4 casas) | OK |
| `V7.preencher-nova-nao-cria` | aba “Preencher nova” ativa, aviso com o número real de salvas (8), formulário presente e **vazio**, única ação `Criar rascunho`, 0 resumo na tela, **0** métodos não seguros | OK |
| `V8.item-sem-salvas` | item 6 abre em “Preencher nova” com o aviso de não gravação até o clique | OK |
| `R1.nao-escreve-e-dados-preservados` | métodos não seguros fora do login = **0**; lista do item 5 idêntica antes/depois (`18…6`, total 8) e item 6 continua com **0** | OK |
| `R2.console-limpo` | **0** erros de console | OK |

**11/11 verificações · veredito APROVADO**, em **três execuções consecutivas** no estado final do
código (a última em 19/11/2026 10:48 UTC, `EXIT=0`), com as capturas e o `w1-qa.json` regravados a
cada execução.

Capturas (mesma pasta, 1600 × 1000): `01-aba-configuracoes-salvas.png`,
`02-resumo-do-registro.png` (dica “Lido da listagem…”), `03-detalhes-atualizados.png`
(dica “Confirmado pela consulta individual…”), `04-continuar-o-mesmo-registro.png`
(`Configuração #18`, campos `0.85`/`0.45`), `05-preencher-nova.png` (aba nova + aviso das 8
configurações), `06-item-sem-salvas.png` (item 6, aviso de não gravação). Dados brutos em
`w1-qa.json`; saídas em `w1-qa-run.log`, `w1-tsc.log` e `w1-next-build.log`
(`*.log` é ignorado pelo `.gitignore:62`, então ficam só na pasta local).

---

## 5. Testes de unidade (frontend)

```
cd frontend && node --test tests/itemConfiguration.test.mjs
# tests 53 · pass 53 · fail 0 · duration_ms 131,5
```

Casos do W1 (dentro do arquivo):

| Caso | O que trava |
| --- | --- |
| `W1-1` | característica salva é dita com o atributo e o valor **reais** |
| `W1-2` | prévia da listagem mostra conteúdo real e resume apenas o excedente |
| `W1-3` | dois rascunhos do mesmo item são distinguíveis por **id e data** |
| `W1-4` | o aviso do novo preenchimento **não** promete alterar o que existe |
| `W1-5` | as duas ações **não** compartilham rótulo e a retomada **não** cria |
| `W1-6` | a ficha fixada é dita **uma única vez**, com ou sem código |

---

## 6. Verificações estáticas

| Comando | Resultado |
| --- | --- |
| `node --check` no roteiro CDP | OK |
| `npx tsc --noEmit` (`frontend/`) | **exit 0** |
| `npx next build` (`frontend/`) | **`BUILD_EXIT=0`**, 41 páginas estáticas geradas, **51 rotas**; `/configuracoes-comerciais/nova` estática e `/configuracoes-comerciais/[id]` dinâmica |
| `curl` de disponibilidade após o build | `/login` 200, `/configuracoes-comerciais/nova?item=5` 200, `/api/v1/auth/me` 401 (sem token, esperado) |

---

## 7. Defeitos encontrados e tratados nesta fase

| ID | Onde | Descrição | Tratamento |
| --- | --- | --- | --- |
| `D-W1-01` | **roteiro CDP** (não é produto) | O `V7` clicava em “Preencher nova” **antes** de a listagem responder; como a aba inicial é decidida **depois** da listagem, o clique era desfeito e a tela voltava para “Configurações salvas” → **falso negativo** | o roteiro passou a esperar a **grade preenchida** (não o cartão) e a repetir o clique até o formulário aparecer (até 4 tentativas), com o motivo documentado no código |
| `D-W1-02` | **roteiro CDP** | As capturas `02` e `03` saíam idênticas: o cartão de resumo é renderizado **abaixo** da grade, fora da primeira dobra em 1600 × 1000 | `scrollIntoView({ block: 'center' })` no cartão antes de cada captura; as imagens passaram a mostrar a dica “Lido da listagem…” e, depois, “Confirmado pela consulta individual…” |
| `D-W1-03` | **produto (limpeza)** | `useMemo` importado e **não usado** em `ItemConfigurationWorkspace.tsx` (o `tsconfig` não tem `noUnusedLocals`, então nada acusava) | import removido; `tsc` 0, 53/53 testes e 11/11 verificações reexecutados **depois** da remoção |

Nenhum defeito de comportamento do W1 foi encontrado pela homologação: as duas falhas de execução
foram do próprio roteiro (corrida de hidratação/listagem e enquadramento da captura), e a terceira
foi uma sobra de import.

---

## 8. Contenção — o que **não** mudou

- `backend/`: **nenhum arquivo** tocado nesta fase (as 54 entradas de `git status` em `backend/` são
  herdadas de entregas anteriores, não commitadas).
- Nenhuma **migration**, nenhum schema, nenhum seeder.
- Nenhuma **rota**, controller, request, service ou presenter novo: `itemConfigurationService.list`
  e `.get` já existiam e foram apenas **reutilizados**.
- Nenhuma **dependência**: o diff de `frontend/package.json` só contém os scripts `test:*` de fases
  anteriores.
- Nenhum **CSS** do W1: as abas usam `components/ui/Tabs` + `Tabs.module.css` e a grade usa
  `DataGrid` — os dois padrões obrigatórios do produto.
- Tela de **edição** (`/configuracoes-comerciais/<id>`) inalterada; o formato de payload de
  `POST`/`PUT` não mudou.
- Sem `commit`, `push`, `deploy` ou `migration` aplicada.

---

## 9. Pendências

| ID | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| `P-W1-01` | Em “Preencher nova”, o cartão do item mostra **“Ficha técnica —”** mesmo quando o item **tem** versão ativa. Medido no payload real de `/commercial/configurations/options`: itens **3** e **5** vêm com `technical_sheet.code` e `.name` **nulos** (item 5 → `version_id 37`, `version_label v1`, `code null`) e os itens **4** e **6** vêm com `technical_sheet: null` (`active_versions_count` 4 e 2); a tela só exibe `code` | cosmético/informativo — o vínculo é decidido no servidor | exige **campo no payload** (backend, ex.: `code`/`name`) ou exibir `version_label`; comportamento **herdado** da fase anterior (não alterado pelo W1) |
| `P-W1-02` | Item com **2 versões ativas** (item 6) mostra **dois** avisos simultâneos: o bloqueio do servidor (“O item tem 2 versões ativas de ficha técnica. Deixe apenas uma ativa para criar a configuração.”) e o aviso da aba de novo preenchimento | baixo | decidir se o aviso da aba deve ser omitido quando a criação já está bloqueada |
| `P-W1-03` | O resumo é renderizado **abaixo** da grade; em 1600 × 1000 exige rolagem | médio (descoberta) | avaliar cartão lateral/sticky em fase de UX |
| `P-W1-04` | A navegação por **teclado** nas abas não foi exercitada pelo roteiro (`Tabs` expõe `role="tab"`, mas esta rodada só clicou) | baixo | acrescentar verificação de `Tab`/setas/`Enter` em rodada dedicada |
| `P-W1-05` | Não existe runner de teste de **componente** no frontend: os 53 casos são de funções puras (`lib/`) | médio | avaliar harness de componente antes de telas mais complexas |
| `P-W1-06` | *Working tree* com **304** entradas não commitadas (24 em `frontend/`, 54 em `backend/`, 224 em `docs/reports/`) | alto para rastreabilidade | separar o commit do W1; sugestão de mensagem: `feat(commercial): separa configurações salvas do novo preenchimento na configuração do item (GRAF-UX-COM-B1-IMP-01 W1)` |
| `P-W1-07` | Evidências `*.log` não são versionáveis (`.gitignore:62`) | baixo | manter `.json` + `.png` versionados e o `.log` como apoio local |

---

## 10. Estado do repositório no fechamento

| Item | Estado |
| --- | --- |
| Arquivos do W1 | 1 **criado** (`SavedItemConfigurationsPanel.tsx`, 388 linhas) + 3 **editados** (`ItemConfigurationWorkspace.tsx` 983, `lib/itemConfiguration.ts` 1041, `tests/itemConfiguration.test.mjs` 785) — todos sob `frontend/` e **não rastreados** pelo git (fase anterior sem commit) |
| Evidências | `docs/reports/evidence/GRAF-UX-COM-B1-IMP-01/` — roteiro + 6 capturas + `w1-qa.json` (+3 `.log` locais) |
| `backend/` | intocado nesta fase |
| Migrations / seeders / dependências | nenhuma / nenhum / nenhuma |
| Commit / push / deploy | **não realizados** |
| Suíte de backend | **não executada** — nada de backend mudou nesta fase |
| Ondas seguintes | não iniciadas |

---

## 11. Declarações

1. A entrega é **somente frontend** e cobre **apenas** a onda **W1** (organização da entrada
   contextual); nenhuma outra onda foi iniciada.
2. As duas ações são distinguíveis por rótulo próprio e por conteúdo: **Configurações salvas**
   identifica o registro real e retoma **o mesmo** id; **Preencher nova** cria um registro
   independente, e **nada** é gravado antes do salvamento explícito.
3. A homologação não criou, alterou nem removeu **nenhum dado**: a única chamada não segura da
   sessão foi o `POST /auth/login`, e a lista de rascunhos do item medido ficou **idêntica**
   antes/depois (8 ids, mesma ordem).
4. A consulta individual (`CB1-E05`) só acontece **sob demanda**: 0 chamadas antes do clique e
   exatamente 1 por clique.
5. `tsc --noEmit` e `next build` fecham em **0**, e o roteiro CDP fecha **APROVADO** em três
   execuções consecutivas no estado final do código.

