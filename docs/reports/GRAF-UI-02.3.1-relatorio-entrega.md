# GRAF-UI-02.3.1 — Relatório de entrega

**Produto:** GPROS Gráfica
**Entrega:** Correção da camada do painel do Super Agente (`z-index` 1400 → 1150)
**Data:** 20/10/2026
**Status:** Implementado e validado; **sem commit/push**
**Escopo:** exclusivamente a camada do overlay do Super Agente + correção documental de GRAF-UI-02.3

---

## 1. Objetivo

Aplicar a decisão final da Engenharia sobre o empilhamento do painel do Super Agente: o `.overlay` passa a usar **`z-index: 1150`**, posicionado **acima** do cabeçalho (`900`), da gaveta (`1000`) e do menu do `SearchableSelect` (`1100`), e **abaixo** do bloqueio de autenticação (`--gpros-z-auth-gate: 1200`).

O valor anterior (`1400`) contradizia o próprio relatório de 02.3, que afirmava “abaixo do `auth-gate` `1200`” — na prática, o painel poderia pintar **acima** do bloqueio de autenticação.

---

## 2. Alteração aplicada

### 2.1 Arquivo modificado (única alteração de código)

| Arquivo | Propriedade | Valor anterior | Valor novo |
| --- | --- | --- | --- |
| `frontend/components/super-agent/SuperAgent.module.css` | `.overlay` → `z-index` | `1400` | **`1150`** |

Trecho final (linhas 79-93):

```css
.overlay {
  position: fixed;
  inset: 0;
  /* GRAF-UI-02.3.1 — camada entre SearchableSelect (1100) e o bloqueio de
     autenticação (--gpros-z-auth-gate: 1200), acima do header (900) e da
     gaveta (1000). Valor local ao módulo, sem token global nesta etapa. */
  z-index: 1150;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--gpros-space-4);
  overflow-y: auto;
  background: var(--gpros-bg-overlay);
  animation: superAgentOverlayIn 0.16s ease-out;
}
```

Nenhuma outra propriedade do componente foi tocada. Nenhum token global foi criado.

### 2.2 Escala de camadas vigente (verificada no código)

| Camada | Valor | Origem |
| --- | --- | --- |
| Cabeçalho | `900` | `--gpros-z-header` (`ui-kit.css` §18) / `AppHeader.module.css` |
| Backdrop da gaveta | `999` | `--gpros-z-drawer-backdrop` |
| Gaveta lateral | `1000` | `--gpros-z-drawer` / `Sidebar.module.css` |
| Menu do `SearchableSelect` | `1100` | `SearchableSelect.module.css:42` |
| **Painel do Super Agente** | **`1150`** | **`SuperAgent.module.css` (GRAF-UI-02.3.1)** |
| Bloqueio de autenticação | `1200` | `--gpros-z-auth-gate` / `AuthGuard.module.css` |
| Skip link | `3000` | `--gpros-z-skip-link` / `AppShell.module.css` |

---

## 3. Correção do relatório GRAF-UI-02.3

Duas afirmações incorretas foram corrigidas em `docs/reports/GRAF-UI-02.3-relatorio-entrega.md`.

| Local | Antes | Depois |
| --- | --- | --- |
| §3.5 (linha 95) | “`overlay` com `z-index: 1400`, acima do cabeçalho/drawer do shell e abaixo das camadas de bloqueio de autenticação” | “`overlay` com `z-index: 1150` (corrigido em GRAF-UI-02.3.1; o valor original era `1400`), acima do cabeçalho (`900`), da gaveta (`1000`) e do menu do `SearchableSelect` (`1100`), e **abaixo** do bloqueio de autenticação (`--gpros-z-auth-gate: 1200`)” |
| §6 (linha 183) | “o overlay usa `z-index: 1400` (acima do header `900` e do drawer `1000`, abaixo do `auth-gate` `1200`… `skip-link` `3000`)” | “o overlay usa `z-index: 1150` desde a correção GRAF-UI-02.3.1 (antes `1400`) … abaixo do `auth-gate` `1200` (`--gpros-z-auth-gate`) e do `skip-link` `3000` (`--gpros-z-skip-link`)”, mantendo a decisão de não consumir a escala `--gpros-z-*` |

---

## 4. Validação executada

### 4.1 TypeScript

| Comando | Resultado | Evidência |
| --- | --- | --- |
| `npx tsc --noEmit` (em `frontend/`) | sem saída, `TSC_EXIT:0` | `/tmp/gpros-tsc-0231.log` |

> **Ocorrência de medição (não é defeito de código):** a primeira execução foi disparada em paralelo com `next build`, que recria `frontend/.next/types` durante a checagem; o `tsc` abortou com `TS6053` (arquivos `page.ts` de rota temporariamente ausentes). Reexecutado de forma **sequencial** após o build, terminou limpo com `TSC_EXIT:0` e log sem nenhuma linha de erro.

### 4.2 Build de produção

| Comando | Resultado | Evidência |
| --- | --- | --- |
| `npm run build` (Next.js 14.2.3) | `✓ Compiled successfully`, `BUILD_EXIT:0`, sem erro de tipo/lint | `/tmp/gpros-build-0231.log` |

Rotas de interesse no build: `○ /meu-trabalho 4,99 kB`, `○ /usuarios 7,84 kB`, `○ /configuracoes 10 kB`, `○ /dashboard 5,71 kB`.

**Servidor de desenvolvimento preservado:** o build foi executado no host (`.next` local), enquanto o dev server roda no container `gpros_grafica_dev_frontend` com volume próprio de `.next`. Após os testes, o container seguia `Up` e `http://localhost:8090/login` respondia `HTTP 200`. Nenhum `docker restart`, compose ou limpeza foi executado.

### 4.3 Harness de QA direcionado (CDP, sessão real)

Harness `/tmp/gpros-ui-qa/g0231-run.mjs` (login real com credenciais de desenvolvimento lidas de `~/.config/gpros-grafica-core/core-credentials.json`, fora do repositório), executado em `/usuarios` por ser rota com entrada contextual + global.

**Resultado: `TOTAL 18 | PASS 17 | SKIP 1 | FAIL 0`** (`EXIT:0`) — `/tmp/gpros-ui-qa/g0231-run.log`, `/tmp/gpros-ui-qa/g0231/resultado.json`.

| # | Verificação | Medida | Status |
| --- | --- | --- | --- |
| 1 | Login/sessão para o teste | `/meu-trabalho`, `gpros_token` presente | PASS |
| 2 | Abertura do painel contextual 1440 | `dialog` presente, `aria-expanded="true"`, `aria-controls="super-agent-panel"` | PASS |
| 3 | **`z-index` computado do overlay** | **`1150`**, `position: fixed` | PASS |
| 4 | Painel acima do cabeçalho | `1150 > 900` (header computado `900`) | PASS |
| 5 | Sem overflow em 1440 | `scrollWidth 1440 == clientWidth 1440`, `offenders: []`, painel `520×472` em (460,214) | PASS |
| 6 | Foco inicial no painel | `activeInsidePanel: true` | PASS |
| 7 | Regra CSS aplicada do overlay | `.SuperAgent-module__4DsVTG__overlay` → `z-index: 1150` | PASS |
| 8 | `SearchableSelect` abaixo do painel | regra `1100` (verificada no fonte; ver §5) | SKIP |
| 9 | Bloqueio de autenticação acima do painel | token `--gpros-z-auth-gate: 1200` + regra `.AuthGuard-module__K3nlZq__gate` → `var(--gpros-z-auth-gate, 1200)` | PASS |
| 10 | Prova de pintura acima do painel | probe no DOM real em `z-index: 1200` (lido do token) cobre o centro do painel (`elementFromPoint` → probe); removido em seguida, painel intacto | PASS |
| 11 | `Escape` fecha e restaura foco | `dialogCount 0`, foco no gatilho contextual, `body.style.overflow` restaurado (`''`) | PASS |
| 12 | Fechamento por “Entendi” | `dialogCount 0`, foco devolvido ao gatilho | PASS |
| 13 | Fechamento por clique no fundo (entrada global) | `dialogCount 0`, foco devolvido ao gatilho global | PASS |
| 14 | Gaveta em 390px | `#app-sidebar` com `z-index: 1000`, `visibility: visible` | PASS |
| 15 | Painel acima da gaveta | `1150 > 1000` | PASS |
| 16 | Sem overflow em 390 | `scrollWidth 390 == clientWidth 390`, `offenders: []`, painel `374×543` em (8,151), inteiramente visível | PASS |
| 17 | `Escape` + foco em 390 | `dialogCount 0`, foco no gatilho | PASS |
| 18 | Erros de console | `consoleErrors: []` | PASS |

> O `SKIP` **não** é falha: o `SearchableSelect` não é importado por nenhuma tela do produto, portanto o CSS do módulo não entra no bundle da rota e não existe elemento para medir no DOM. O valor `1100` foi conferido no código-fonte (§5).

### 4.4 Evidências visuais

| Arquivo | Conteúdo |
| --- | --- |
| `/tmp/gpros-ui-qa/g0231/1440-painel.png` | Painel centralizado a 1440px, acima do cabeçalho, sidebar e conteúdo |
| `/tmp/gpros-ui-qa/g0231/390-painel.png` | Painel a 390px, margem de 8px, contexto em coluna única, sem corte |
| `/tmp/gpros-ui-qa/g0231/390-gaveta.png` | Gaveta aberta a 390px (medição `z-index: 1000`) |

Logs: `/tmp/gpros-tsc-0231.log`, `/tmp/gpros-build-0231.log`, `/tmp/gpros-ui-qa/g0231-run.log`, `/tmp/gpros-ui-qa/g0231/resultado.json`.


---

## 5. Observações e limitações

- **Bloqueio de autenticação × painel:** o `AuthGuard` **substitui** o conteúdo do shell enquanto a sessão não está resolvida, portanto na prática o gatilho e o gate não coexistem na mesma árvore renderizada. A confirmação de que o gate fica acima do painel foi feita por três evidências complementares: token `--gpros-z-auth-gate: 1200`; regra compilada `.AuthGuard-module__K3nlZq__gate → z-index: var(--gpros-z-auth-gate, 1200)`; e probe de empilhamento no DOM real em `1200`, que cobre o centro do painel. Não houve ampliação de escopo para forçar um estado impossível.
- **`SearchableSelect`:** o componente existe em `frontend/components/ui/SearchableSelect.module.css` (`z-index: 1100`, linha 42), mas não é importado por nenhuma tela atual; a comparação de camadas é válida (`1100 < 1150`) e foi registrada como `SKIP` no harness, com verificação no fonte.
- **Cobertura de navegadores:** medições apenas em Chromium (CDP), como nas etapas anteriores.
- **Valor local:** `1150` permanece literal no módulo, sem novo token global — decisão explícita desta etapa.

---

## 6. Conformidade com a ordem de execução

- Alterado **apenas** `z-index` do seletor `.overlay`, de `1400` para `1150`; nenhuma outra propriedade do componente foi tocada.
- Nenhuma mudança em backend, banco, migrations, autenticação, permissões ou shell.
- Nenhum outro componente refatorado; nenhum token global criado; nenhuma limpeza Docker executada.
- Alterações locais pré-existentes preservadas (`git status` mantém o mesmo conjunto anterior de modificações/remoções; `frontend/styles/ui-kit.css` segue como modificação anterior de 02.3).
- **Sem `git add`, commit ou push.**
- Os 82 testes de GRAF-UI-02.3 **não** foram repetidos; a validação cobriu apenas os 8 itens da ordem.

---

## 7. Conclusão

A camada do painel do Super Agente está em **`1150`**, abaixo do bloqueio de autenticação (`1200`) e acima do cabeçalho (`900`), da gaveta (`1000`) e do `SearchableSelect` (`1100`). TypeScript e build passaram sem erros, o painel abre e fecha com `Escape`, botão e clique no fundo devolvendo o foco ao gatilho, não há overflow em 1440/390 e o console está limpo.

**Etapa encerrada. Nenhuma etapa seguinte iniciada.**

