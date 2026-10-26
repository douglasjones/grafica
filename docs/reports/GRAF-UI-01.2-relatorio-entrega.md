# GRAF-UI-01.2 — QA funcional do shell de navegação e correção do overflow da área central

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-UI-01.2 — QA funcional do shell autenticado (`/meu-trabalho`), correção do deslocamento/overflow da área central e preservação da navegação responsiva, **sem redesenho**
**Ambiente de validação:** Next.js em `http://127.0.0.1:8090` + Chrome headless controlado por CDP (driver próprio, `node` 22) · sessão real de `Administrador de Teste` na empresa `GPROS Gráfica (Teste)`
**Data:** 19/10/2026 · **Idioma:** português do Brasil (pt-BR)
**Branch / HEAD:** `main` / `49f17ee` — **inalterados** (nenhum commit, push ou `git add`)
**Natureza das ações:** correção de **2 arquivos CSS** do shell (`AppShell.module.css`, `Sidebar.module.css`). Nenhum arquivo de backend, rota, contrato, migration, componente TSX ou teste automatizado foi alterado; nenhuma dependência foi adicionada.
**Tratamento de informação sensível:** credenciais de teste foram lidas de `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) e **não** constam neste documento.

---

## 0. Controle do documento — contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md` |
| CLI aplicada | `codegraph` 1.4.1 (Node 22) |
| Sincronização | `codegraph sync` executado antes das consultas; índice reportado como atualizado |
| Consultas realizadas | `AppLayout` / `AppShell` / `Sidebar` (shell autenticado e navegação), `PageHeader` / `Card` / `MeuTrabalhoPage` e `ui-kit.css` (`.main`, `--sidebar-w`) |
| Retorno usado | `AppLayout` compõe `AppShell` + `AppHeader` + `Sidebar` e renderiza `<main id="conteudo" class="main">`; `Sidebar` consome `LayoutContext`; o ui-kit define `.main { margin-left: var(--sidebar-w); width: calc(100vw - var(--sidebar-w)); … }` |
| Limite do índice | O CodeGraph não indexa o CSS compilado do Next. A prova do seletor com hash (causa raiz) foi obtida no **CSSOM do navegador** e no CSS servido, não pelo índice |

**Ferramentas do CodeGraph utilizadas:** `codegraph sync` (1) e `codegraph explore` (consultas por shell/navegação/ui-kit, via CLI). Leitura direta e comandos de terminal foram usados apenas para complementar CSS, build e medições.

---

## 1. Objetivo, escopo e limites

**Objetivo:** validar funcionalmente o shell de navegação do GPROS Gráfica e corrigir o defeito de **deslocamento horizontal e overflow da área central** em `/meu-trabalho`, mantendo o comportamento responsivo (menu fixo, recolhimento, gaveta ≤1024px, foco e teclado).

| Restrição | Situação nesta execução |
|---|---|
| Não redesenhar telas nem componentes | ✅ apenas CSS do shell; nenhum markup/TSX alterado |
| Não desenvolver módulos funcionais | ✅ nenhum módulo criado ou alterado |
| Não alterar backend, rotas, contratos ou migrations | ✅ `backend/` intocado |
| Não alterar dados/seeders | ✅ nenhum seeder executado ou modificado |
| Não introduzir dependências novas | ✅ `package.json` inalterado |
| Não realizar commit/push | ✅ HEAD permanece `49f17ee` |
| Corrigir apenas defeitos reproduzidos | ✅ D1 e D2 reproduzidos por medição e corrigidos; D3/D4/D5 reproduzidos e **apenas documentados** (exigem decisão de design/dados) |

**Fora do escopo (registrado em §7):** tooltip do modo recolhido, item de menu com rota inexistente e página 404 fora do shell.

---

## 2. Ambiente e método

| Item | Detalhe |
|---|---|
| Aplicação | Next.js (App Router) servida em `http://127.0.0.1:8090`; backend Laravel respondendo em `/api/v1` |
| Autenticação | Login **real** via `POST /api/v1/auth/login` (sem mock), sessão com `Administrador de Teste` |
| Driver de UI | Chrome headless via **CDP** (`/tmp/gpros-ui-qa.mjs` e scripts auxiliares) — o repositório **não** possui Playwright/Cypress |
| Medições | `getBoundingClientRect()`, `getComputedStyle()`, `document.scrollingElement`, `elementFromPoint()`, varredura de `document.styleSheets` |
| Viewports | 1440×900 (expandido e recolhido), 1024×800, 1023×800, 768×900, 390×844; 1440×500 para exercitar o cabeçalho fixo |
| Teclado | `Tab` (30 passos na gaveta), `Escape`, verificação de foco ativo e de `aria-hidden` |
| Evidências | capturas de tela numeradas em `/tmp/gpros-ui-qa/` (temporárias, fora do repositório) e JSONs de medição `report.json`, `verify.json`, `fix-sim.json` |

---

## 3. Defeitos reproduzidos

### D1 — Área central deslocada e overflow horizontal (bloqueante, corrigido)

| Viewport | Estado | `<main>` x | `margin-left` | largura | borda direita | Overflow do documento |
|---|---|---|---|---|---|---|
| 1440 | expandido | **548** | 260px | 1180 | 1728 | **288px** (1728 × 1440) |
| 1440 | recolhido | **348** | 260px | 1180 | 1528 | **88px** (1528 × 1440) |
| 1024 | gaveta fechada | **260** | 260px | 764 | 1024 | 0, porém faixa morta de 260px |
| 1023 | gaveta fechada | **260** | 260px | 763 | 1023 | 0, porém faixa morta de 260px |
| 768 | gaveta fechada | 0 | 0 | 768 | 768 | 0 (já correto) |
| 390 | gaveta fechada | 0 | 0 | 390 | 390 | 0 (já correto) |

**Efeitos observados em 1440px** (evidência `01-desktop-1440.png`):
- conteúdo começava em **x=588** em vez de 328 (288 do menu + 40 de padding);
- o 3º cartão do resumo terminava em **x=1688**, com 248px fora da viewport — rótulo “Funcionalidades liberadas”, valor “3” e o texto do hint apareciam cortados;
- o texto do estado vazio de “Atividades atribuídas” era cortado na borda direita;
- havia rolagem horizontal de 288px, embora `.main` tenha `overflow-x: hidden` (o transbordo ocorria no documento).

**Em 1024/1023px** (evidência `03-1024-fechado.png`): a gaveta fechada deixava uma faixa morta de 260px à esquerda e comprimia o conteúdo para 764px; ao abrir a gaveta, ela cobria o início do conteúdo, que continuava deslocado.

**Em 768/390px** o layout já estava correto — o ui-kit possui um reset de `.main` apenas em `max-width: 768px`, o que mascarava o defeito no mobile e o expunha de 769px a 1440px.

### D2 — Botão de recolhimento cortado ao meio (visual, corrigido)

- Medição no desktop recolhido: `aside` de 0 a **88px**; botão de **28px** posicionado de **73 a 101px** → **13px (46%) recortados** por `.sidebar { overflow: hidden }`.
- **Hit-testing comprovado:** com o recorte restaurado em runtime (`overflow: hidden`), `elementFromPoint(95, 92)` — metade externa do botão — retornava **`main`**, enquanto `elementFromPoint(80, 92)` retornava o **botão**. Ou seja, a metade cortada não era pintada nem clicável. Com a correção (`overflow: visible`), ambos os pontos retornam o botão.
- Visível nas evidências `01-desktop-1440.png`, `02-desktop-1440-recolhido.png` e `08-desktop-recolhido-hover.png`: apenas um semicírculo na borda do menu.
- Evidência de medição: `/tmp/gpros-ui-qa/hit-test.mjs` (saída: `hitOutsideClip_hidden_x95 = "main"`, `hitOutsideClip_hidden_x80 = "button"`).

### D3 — Tooltip do modo recolhido invisível (visual, documentado — não corrigido)

- Com o menu recolhido, ao passar o mouse no primeiro item, o balão estilizado (`.collapsed .navLink::after`, alimentado por `data-tooltip`) atinge `opacity: 1` (confirmado via `getComputedStyle(el, '::after')`), mas **não aparece** (`08-desktop-recolhido-hover.png`).
- Causa: o tooltip é `position: absolute; left: calc(100% + 12px)` dentro do link, e é recortado por **dois** contêineres: `.sidebar` (`overflow: hidden`) e `.nav` (`overflow-y: auto; overflow-x: hidden`, cujo eixo X passa a `auto` por regra de CSS).
- **Atenção:** os links de menu declaram também `title={isCollapsedDesktop ? item.name : undefined}` (`Sidebar.tsx`), então o navegador ainda exibe o tooltip **nativo** após o atraso padrão. O defeito é a perda do balão **estilizado** (imediatista e consistente com o design), não a ausência total de rótulo.
- Corrigir exige renderizar o tooltip fora do contêiner de rolagem (portal) ou trocar a estratégia (ex.: manter apenas o `title` nativo) — mudança de estrutura/design, portanto **fora do escopo “sem redesenho”**. Proposta em §7.

### D4 — Item “Dashboard” do menu leva a uma rota inexistente (funcional/dados, documentado)

- O menu é montado a partir de `GET /api/v1/me/modules`. O item `Dashboard` retorna `route: "/comercial/clientes"`.
- Clicar no item (tanto no menu quanto em “Acessos rápidos”) navega para `/comercial/clientes` → **404 “This page could not be found.”**, renderizado **fora do shell** (fundo escuro, sem cabeçalho/menu) — evidência `09-1024-pos-navegacao-gaveta.png`.
- A rota não existe no frontend atual; o módulo Comercial/Clientes foi removido do produto (arquivos deletados no working tree). O defeito é de **dado de menu/seeder**, não do shell, e não foi introduzido por esta correção.

### D5 — Página 404 sem identidade do produto (baixa, documentado)

- A 404 é a padrão do Next.js: fundo escuro, tipografia e idioma diferentes do restante do produto e sem shell. Impacto de percepção/qualidade; não bloqueia o fluxo.

---

## 4. Causa raiz comprovada

### 4.1 D1 — CSS Module escopando uma classe global do ui-kit

O ui-kit define a `.main` global:

```css
/* frontend/styles/ui-kit.css */
.main {
  margin-left: var(--sidebar-w);              /* 260px */
  width: calc(100vw - var(--sidebar-w));      /* 1180px em 1440 */
  padding: var(--sp-xl) 40px;
  overflow-x: hidden;
}
```

O shell já desloca o conteúdo por `.shell` (`margin-left: 288px` ou `88px`) e tentava neutralizar o offset local com:

```css
/* frontend/components/layout/AppShell.module.css — ANTES */
.shell .main { margin-left: 0; width: 100%; max-width: 100%; … }
```

Como o arquivo é um **CSS Module**, o build reescreveu o seletor para:

```
.AppShell-module__R3Ra8G__shell .AppShell-module__R3Ra8G__main
```

O DOM, porém, é `<main id="conteudo" className="main">` (classe **global**, não hasheada). Logo, a regra **nunca casou** — comprovado pela varredura de `document.styleSheets` e por `getComputedStyle(main).marginLeft === "260px"`. O resultado era a soma dos dois offsets: 288 (shell) + 260 (ui-kit) = **548px**, com `width: 1180px` fixa em `100vw`, estourando a viewport em 288px.

Em 1024px o shell zera o próprio `margin-left`, mas o `margin-left: 260px` do ui-kit permanecia — daí a faixa morta e a largura de 764px.

### 4.2 D2/D3 — Recorte do menu lateral

`.sidebar` é `position: fixed` com `overflow: hidden` para conter o conteúdo durante a animação de largura. Esse recorte atinge:
- o botão de recolhimento, posicionado em `right: -14px` (proposital: “alça” para fora da coluna);
- o tooltip do modo recolhido, que nasce fora da caixa do link.

Além do `.sidebar`, o `.nav` tem `overflow-y: auto` + `overflow-x: hidden`, que também recorta horizontalmente qualquer filho posicionado para fora.

---

## 5. Correções aplicadas

### 5.1 `frontend/components/layout/AppShell.module.css` — escopo global correto

```css
/*
 * A `.main` do ui-kit é um elemento global (`class="main"`), não um módulo.
 * Sem `:global`, o CSS Module reescreve o seletor para um hash que nunca
 * casa com o DOM — era a causa do conteúdo deslocado em 260px e do overflow
 * horizontal (GRAF-UI-01.2).
 */
.shell :global(.main) {
  margin-left: 0;
  width: 100%;
  max-width: 100%;
  min-height: 0;
  flex: 1;
}

.shell :global(.main):focus {
  outline: none;
}
```

- Compilado como `.AppShell-module__R3Ra8G__shell .main` (classe global preservada) — conferido no CSSOM do navegador.
- Mantém a `padding` e a tipografia do ui-kit; apenas neutraliza o offset e a largura fixa.
- Nenhuma mudança de markup, componente ou breakpoint.

### 5.2 `frontend/components/layout/Sidebar.module.css` — recorte do menu

```css
.sidebar {
  …
  /*
   * Sem recorte: o botão de recolhimento avança 14px para fora da coluna e
   * era cortado ao meio. A navegação tem o próprio recorte vertical.
   * Na gaveta (≤1024px) o recorte é restaurado abaixo.
   */
  overflow: visible;
}

@media (max-width: 1024px) {
  /* Na gaveta o recorte volta a valer (painel fixo sobre o conteúdo). */
  .sidebar { overflow: hidden; }
  …
}
```

- Desktop (≥1025px): a alça de recolhimento passa a ser exibida por inteiro e a área clicável coincide com o desenho.
- Gaveta (≤1024px): comportamento preservado exatamente como antes (`overflow: hidden`).
- `.nav` mantém `overflow-y: auto` (rolagem da navegação) — nenhum item largo foi introduzido.
- Risco de transbordo avaliado: nenhum scroll horizontal apareceu em 1440, 1024, 1023, 768 e 390.

**Arquivos alterados nesta etapa**

| Arquivo | Estado no Git | Natureza |
|---|---|---|
| `frontend/components/layout/AppShell.module.css` | `??` (arquivo não versionado) | correção do seletor `.main` (`:global`) + comentário; as demais regras do arquivo são pré-existentes |
| `frontend/components/layout/Sidebar.module.css` | `M` (já modificado antes desta etapa) | **apenas** `overflow: visible` no desktop e `overflow: hidden` na gaveta; o restante do diff é refatoração pré-existente do menu |

> As demais alterações presentes no working tree (backend, migrations, seeders, outros componentes, incluindo o corpo do `Sidebar.module.css`) são **pré-existentes** desta etapa e não foram tocadas. Esta entrega soma duas edições pontuais de `overflow` e uma de seletor.

---

## 6. Validação pós-correção

### 6.1 Geometria por viewport (medições reais — `verify.json`, `measure-final.mjs`, `check-1023.mjs`)

| Viewport | Estado | `<main>` x | largura | borda direita | Overflow do documento | Cartões |
|---|---|---|---|---|---|---|
| 1440 | expandido | **288** | **1152** | 1440 | **0** | 328 → 1400 (3 colunas, 346,7px) |
| 1440 | recolhido | **88** | **1352** | 1440 | **0** | 128 → 1400 (3 colunas, 413,3px) |
| 1024 | gaveta fechada | **0** | **1024** | 1024 | **0** | 40 → 984 (2 colunas, 464px; 3º na linha seguinte) |
| 1023 | gaveta fechada | **0** | **1023** | 1023 | **0** | — |
| 768 | gaveta fechada | 0 | 768 | 768 | 0 | 16 → 752 (2 colunas, 360px; 3º na linha seguinte) |
| 390 | gaveta fechada | 0 | 390 | 390 | 0 | 16 → 374 (1 coluna, 358px) |

- O 3º cartão em 1440 termina em **1400px**, respeitando o gutter de 40px — antes terminava em 1688px.
- O estado vazio de “Atividades atribuídas” passou a ser exibido por inteiro (`10-fix-1440-expandido.png`).
- Cabeçalho: `position: sticky`, `x` do shell correto e `y=0` ao rolar — validado em 1440×500 (`scrollY=120`, `headerY=0`).
- Empresa ativa no cabeçalho e identificação do usuário permanecem visíveis e alinhadas em todos os breakpoints (sem redesenho).

### 6.2 Gaveta, foco e teclado (390 / 768 / 1023 / 1024)

| Verificação | Resultado |
|---|---|
| Abrir pelo botão “Abrir menu de navegação” | ✅ painel em `x=0`, `width=320`, `visibility: visible` |
| Foco inicial | ✅ “Fechar menu” |
| `Tab` (30 passos) | ✅ todos os focos permaneceram dentro da gaveta (sem escapar para o conteúdo) |
| `Escape` | ✅ gaveta em `x=-320`, `visibility: hidden`, `aria-hidden="true"`, foco devolvido a “Abrir menu de navegação” |
| Bloqueio de rolagem do fundo | ✅ `body.style.overflow = "hidden"` ao abrir e restaurado a `""` ao fechar |
| Clique em link da gaveta | ✅ rota mantida (`/meu-trabalho`), gaveta fechada, foco movido para `#conteudo`, scroll do body restaurado |
| Scroll horizontal | ✅ ausente em todos os breakpoints |
| Persistência do recolhimento | ℹ️ **não persiste** entre recargas (após reload em 1440: `aside` volta a 288px e o rótulo a “Recolher menu lateral”). Comportamento condizente com `LayoutContext` (“somente em memória de sessão”) |

### 6.3 Build e tipagem

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` | ✅ exit 0 (reexecutado após a revisão final do CSS) |
| `npm run build` (`next build`) | ✅ exit 0 — rota `/meu-trabalho` gerada; nenhum aviso de CSS inválido |
| Seletor compilado no CSSOM | ✅ `.AppShell-module__R3Ra8G__shell .main` com `margin-left: 0; width: 100%; max-width: 100%; min-height: 0; flex: 1` |
| Backend/rotas/contratos | ✅ nenhum arquivo alterado |

### 6.4 Rastreabilidade das evidências

| Evidência | Arquivo |
|---|---|
| Antes — 1440 expandido (cartões cortados) | `01-desktop-1440.png` |
| Antes — 1440 recolhido | `02-desktop-1440-recolhido.png` |
| Antes — 1024/1023 com faixa morta | `03-1024-fechado.png`, `03-1023-fechado.png` |
| Antes — gaveta aberta/escape (390/768/1023/1024) | `04-*-gaveta-aberta.png`, `05-*-gaveta-escape.png` |
| Simulação da correção (runtime) | `06-desktop-1440-fix-simulado.png`, `07-1024-fix-simulado.png` |
| Botão recortado / tooltip invisível | `08-desktop-recolhido-hover.png` |
| Rota de menu com 404 | `09-1024-pos-navegacao-gaveta.png` |
| Depois — 1440 expandido / recolhido | `10-fix-1440-expandido.png`, `11-fix-1440-recolhido.png` |
| Depois — 1024 (gaveta aberta/fechada) e 390 | `12-fix-1024-gaveta.png`, `14-fix-1024-fechado.png`, `13-fix-390.png` |
| Depois — confirmação final (pós-revisão e build) | `15-final-1440-expandido.png`, `16-final-1440-recolhido.png` |
| Medições | `report.json` (antes), `verify.json` (depois), `fix-sim.json` (simulação) |
| Hit-testing do botão recortado | `hit-test.mjs` (com/sem recorte), `measure-final.mjs` (cartões em 768/390/1024 e persistência do recolhimento) |

> As imagens e JSONs estão em `/tmp/gpros-ui-qa/` (temporários). Não foram versionados por não fazerem parte do padrão de entrega do repositório.

---


## 7. Pendências, riscos e propostas

| ID | Item | Situação | Proposta (não executada) |
|---|---|---|---|
| P1 | Tooltip do menu recolhido (D3) | Reproduzido; **não corrigido** — exige mudança estrutural. O `title` nativo permanece como fallback | Renderizar o tooltip em um portal fora do contêiner de rolagem (ou padronizar o `title` nativo). Requer decisão de design/UX; não é correção de overflow |
| P2 | Item “Dashboard” → `/comercial/clientes` (404) | Reproduzido; **não corrigido** — dado de menu | Ajustar a rota da funcionalidade `dashboard` no seeder/administração para uma rota existente (`/dashboard`) **ou** ocultar funcionalidades cuja rota não esteja implementada. Ticket próprio (backend/dados) |
| P3 | 404 padrão do Next, fora do shell | Reproduzido; **não corrigido** | Criar `not-found.tsx` com identidade GPROS e shell, mantendo o padrão de navegação |
| P4 | Persistência do estado recolhido entre recargas | Comportamento atual: **não persiste** (`LayoutContext` mantém o estado apenas em memória de sessão) | Avaliar persistência em `localStorage` como melhoria de conveniência, sem alterar o padrão visual |
| R1 | `overflow: visible` no menu desktop | Mitigado | O `.nav` mantém rolagem própria; nenhum scroll horizontal apareceu em 5 viewports. Em caso de regressão, reverter apenas essa regra (o recorte da gaveta é independente) |

**Rollback:** o retorno ao estado anterior é feito revertendo os dois trechos de CSS de §5 (nenhum dado, rota ou dependência envolvida).

---

## 8. Roteiro de QA manual (Gerente)

1. **Login:** acessar `http://127.0.0.1:8090`, autenticar com o usuário de teste e confirmar o destino `/meu-trabalho`.
2. **Desktop 1440px:** conferir que o conteúdo começa imediatamente à direita do menu (respiro de 40px), que os **três cartões** do resumo aparecem por inteiro (incluindo “Funcionalidades liberadas” e o texto “Conforme as permissões do seu perfil”) e que **não existe barra de rolagem horizontal**.
3. **Recolher o menu:** clicar na alça circular na borda do menu (deve aparecer **inteira**, não cortada). O conteúdo deve expandir, os três cartões continuarem visíveis e nenhum scroll horizontal surgir. Clicar novamente para expandir.
4. **1024px:** redimensionar a janela; a gaveta deve estar fechada e o conteúdo ocupar a largura toda (`x=0`). Abrir pelo botão do cabeçalho, percorrer com `Tab` (o foco não deve sair da gaveta), pressionar `Escape` (fecha e devolve o foco ao botão) e clicar em “Meu Trabalho” (fecha, navega e leva o foco ao conteúdo).
5. **768px e 390px:** confirmar empilhamento dos cartões, gaveta funcional e ausência de rolagem horizontal.
6. **Pendências conhecidas:** ao clicar em “Dashboard” (menu ou acesso rápido), a rota `/comercial/clientes` retorna 404 — comportamento **anterior** a esta correção e registrado em §7/P2.

---

## 9. Encerramento

### 9.1 Declaração de conclusão

- **D1 (bloqueante) corrigido e validado**: área central alinhada ao shell em 1440 (expandido/recolhido) e largura total em 1024/1023, sem overflow horizontal e sem cartões cortados.
- **D2 corrigido e validado**: alça de recolhimento integralmente visível e clicável.
- **D3, D4 e D5 reproduzidos e documentados**, com proposta em §7 — não implementados por exigirem decisão de design/dados ou por saírem do escopo “sem redesenho”.
- **Sem regressões observadas** na gaveta, no foco/teclado, no bloqueio de rolagem e no cabeçalho fixo.
- `tsc` e `next build` concluídos com sucesso.

**A etapa encerra aqui.** Nenhum commit, push ou `git add` foi realizado; HEAD permanece `49f17ee` em `main`.

### 9.2 Ferramentas do CodeGraph utilizadas

`codegraph sync` (1 execução) e `codegraph explore` via CLI (MCP indisponível — contingência registrada em §0).

