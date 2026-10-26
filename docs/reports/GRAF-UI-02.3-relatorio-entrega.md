# GRAF-UI-02.3 — Relatório de execução

**Produto:** GPROS Gráfica
**Entrega:** Entrada global do Super Agente, entradas contextuais e painel informativo
**Data:** 20/10/2026
**Status:** Implementado e validado; **sem commit/push**
**Escopo da etapa:** 02.3 apenas (sem IA, sem backend, sem chat)

---

## 1. Objetivo entregue

O **Super Agente** passa a existir como entrada de interface, sempre marcado com o selo **"Em breve"**:

- **Entrada global** no cabeçalho do shell autenticado (`AppHeader`), visível em todas as telas internas;
- **Entradas contextuais** em `/meu-trabalho`, `/usuarios` e `/configuracoes`, junto ao cabeçalho de cada página;
- **Painel central informativo** compartilhado pelas duas entradas, explicando que o recurso ainda não está disponível e apresentando o contexto da entrada (modo, rota e título da página);
- **Acessibilidade completa** do diálogo: foco inicial no painel, contenção de foco (`Tab`/`Shift+Tab`), fechamento por `Escape`, botão de fechar, botão "Entendi" e clique no fundo, bloqueio de rolagem do documento e devolução do foco ao gatilho de origem.

Nada é enviado ou executado: esta etapa é **somente de interface**. Não há chamada de IA, requisição HTTP, leitura de `localStorage`/`sessionStorage`, histórico de conversa ou coleta de dados de tela.

---

## 2. Arquivos efetivamente alterados

### 2.1 Criados

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `frontend/lib/superAgent.ts` | 77 | Fonte única do recurso: nome público, rótulo de status, id do painel, normalização de rota, truncamento do título e montagem do contexto |
| `frontend/components/super-agent/SuperAgentTrigger.tsx` | 80 | Gatilho compartilhado pelos modos `global` e `contextual` |
| `frontend/components/super-agent/SuperAgentPanel.tsx` | 217 | Diálogo central informativo (portal, foco, `Escape`, bloqueio de rolagem, restauração de foco) |
| `frontend/components/super-agent/SuperAgent.module.css` | 340 | Estilos do gatilho, do selo e do painel (tokens `--gpros-*`, responsividade, `prefers-reduced-motion`) |

### 2.2 Modificados

| Arquivo | Alteração realizada |
| --- | --- |
| `frontend/components/layout/AppHeader.tsx` | import do `SuperAgentTrigger` e uma única entrada `mode="global"` na área de ações do cabeçalho (arquivo ainda não versionado, criado em etapa anterior do shell; aqui recebeu apenas essa integração) |
| `frontend/app/(main)/meu-trabalho/page.tsx` | entrada contextual no `actions` do `PageHeader` (1 ponto) |
| `frontend/app/(main)/usuarios/page.tsx` | entrada contextual no bloco `header-actions` da página (1 ponto) |
| `frontend/app/(main)/configuracoes/page.tsx` | entrada contextual no bloco `header-actions` da página (1 ponto) |
| `frontend/styles/ui-kit.css` | `.header-actions` passa a usar `flex-wrap: wrap` (uma linha), para o gatilho conviver com os botões existentes em telas estreitas |

> **Preservação de alterações locais:** o working tree já continha alterações não commitadas de etapas anteriores (página de Meu Trabalho, `AppHeader`, `DataGrid`, abas de Configurações, remoções de telas em outros módulos). Todas foram mantidas intactas; a intervenção desta etapa nesses arquivos é estritamente a descrita acima.

### 2.3 Não alterados (confirmado)

Backend, banco, migrations, seeders, permissões, `navigation.ts`, `Sidebar`, `PageHeader`, `DataGrid`, `Tabs`, `authRedirect.ts`, serviços e contratos de API, dependências (`package.json` intocado), Docker/compose e demais projetos do workspace.

---

## 3. Implementação

### 3.1 `lib/superAgent.ts`

- `SUPER_AGENT_NAME = 'Super Agente'`, `SUPER_AGENT_STATUS_LABEL = 'Em breve'` e `SUPER_AGENT_PANEL_ID = 'super-agent-panel'` — constantes únicas usadas pelo gatilho e pelo painel (sem textos duplicados).
- `normalizeSuperAgentRoute(pathname)` — devolve **apenas o caminho**: descarta query string e hash, remove barras finais e cai em `/` para valores vazios ou não internos. É o que garante que `?from=%2Fmeu-trabalho&tab=cnpjs` **não** entre no contexto.
- `normalizePageTitle(pageTitle)` — colapsa espaços, limita a 80 caracteres (com reticências) e usa `Página atual` como fallback.
- `buildSuperAgentContext({ mode, pathname, pageTitle })` — devolve exatamente `{ mode, route, pageTitle }`; nenhum outro campo é coletado.
- `superAgentModeLabel(mode)` — `Nesta tela` (contextual) ou `Global`.

### 3.2 `SuperAgentTrigger.tsx`

- Um único componente para os dois modos (`mode: 'global' | 'contextual'`), recebendo `pageTitle` opcional.
- Semântica do botão: `type="button"`, `aria-haspopup="dialog"`, `aria-expanded` refletindo o estado e `aria-controls={SUPER_AGENT_PANEL_ID}` **somente quando aberto**.
- `title="Super Agente — Em breve"` como dica visual adicional; o texto acessível do gatilho é o rótulo + selo, e no modo contextual há um complemento `sr-only` ("nesta tela").
- `data-super-agent-entry={mode}` — atributo estável usado pelos testes (global no cabeçalho, contextual nas páginas).
- `triggerRef` é repassado ao painel para devolver o foco ao botão de origem no fechamento.
- Troca de rota fecha o painel (`previousPathname`), evitando exibir contexto de outra tela.
- Nenhum `fetch`, `localStorage` ou efeito de rede.

### 3.3 `SuperAgentPanel.tsx`

- Renderizado por `createPortal` em `document.body` (fora do empilhamento do layout), com `role="dialog"`, `aria-modal="true"`, `aria-labelledby` e `aria-describedby`.
- Efeito de montagem: guarda o elemento previamente focado e o `overflow` do `body`, aplica `overflow: hidden`, foca o painel (`tabIndex={-1}`) e registra o listener de teclado em fase de captura.
- `Escape` fecha (`preventDefault` + `stopPropagation`); `Tab`/`Shift+Tab` percorrem apenas os focáveis do painel e dão a volta nas extremidades.
- Cleanup: restaura o `overflow` original e devolve o foco ao gatilho (`returnFocusRef`), com fallback para o elemento que estava focado antes da abertura.
- Botão de fechar com `aria-label="Fechar painel do Super Agente"`, botão "Entendi" no rodapé e fechamento por clique no fundo — o `mousedown` do fundo faz `preventDefault()` para o navegador não mover o foco ao `body` antes do fechamento (o que quebraria a devolução de foco).
- Conteúdo: título "Super Agente" + selo "Em breve", parágrafo de indisponibilidade, bloco "Contexto desta entrada" com as três linhas (`Modo`, `Tela`, `Título`) e nota explícita de que nenhum conteúdo da tela é capturado ou enviado.

### 3.4 Integrações

- **Global (`AppHeader`):** `<SuperAgentTrigger mode="global" pageTitle={pageName ?? area} />` como primeiro item de `styles.actions`; usa o nome da página já resolvido pelo cabeçalho (ex.: "Configurações").
- **Contextual (`/meu-trabalho`):** no `actions` do `PageHeader`, com `pageTitle="Meu Trabalho"`.
- **Contextual (`/usuarios`):** primeiro item do `header-actions`, antes de "Exportar" e "Novo usuário".
- **Contextual (`/configuracoes`):** único item do `header-actions` do cabeçalho da página; convive com as abas (`?tab=`) sem interferir na navegação existente.

### 3.5 Estilos e responsividade

- Gatilho em formato pílula, `min-height: 36px`, ícone `SparklesIcon`, rótulo e selo com `text-transform: uppercase`; estados de `hover` e `:focus-visible` explícitos (contorno de 2px com offset).
- Painel com `max-width: 520px`, `max-height: calc(100dvh - 32px)`, cabeçalho/corpo/rodapé separados e animação curta de entrada; `prefers-reduced-motion` desativa as animações.
- `@media (max-width: 720px)`: o rótulo do gatilho vira `sr-only` (a entrada fica ícone + selo, ~117px de largura) — o nome acessível permanece completo.
- `@media (max-width: 480px)`: painel com margem de 8px e contexto em coluna única.
- `overlay` com `z-index: 1150` (corrigido em **GRAF-UI-02.3.1**; o valor original desta entrega era `1400`), acima do cabeçalho (`900`), da gaveta (`1000`) e do menu do `SearchableSelect` (`1100`), e **abaixo** do bloqueio de autenticação (`--gpros-z-auth-gate: 1200`) definido em `ui-kit.css`.

---

## 4. Validação executada

### 4.1 TypeScript e build

| Comando | Resultado | Evidência |
| --- | --- | --- |
| `npx tsc --noEmit` (em `frontend/`) | sem saída, `TSC_EXIT:0` | `/tmp/gpros-tsc-023b.log` |
| `npm run build` (Next.js 14.2.3) | `BUILD_EXIT:0`, nenhum erro/warning de lint no log | `/tmp/gpros-build-023b.log` |

Rotas afetadas no build: `○ /configuracoes 10 kB / 135 kB`, `○ /meu-trabalho 4,99 kB / 130 kB`, `○ /usuarios 7,84 kB / 126 kB`.

### 4.2 Harness de QA (Chrome DevTools Protocol, sessão real)

Harness `/tmp/gpros-ui-qa/g023-run.mjs`: login real com credenciais de desenvolvimento (lidas de `~/.config/gpros-grafica-core/core-credentials.json`, fora do repositório), navegação nas três telas e verificação por `Runtime.evaluate`.

**Resultado final: `TOTAL 82 | PASS 82 | FAIL 0`** (`/tmp/gpros-ui-qa/g023-run-5.log`, `resultado.json` com `consoleErrors: []`).

| Página | Verificações |
| --- | --- |
| `/meu-trabalho` | 26 |
| `/usuarios` | 26 |
| `/configuracoes` | 28 (inclui convivência com abas e retorno contextual de 02.2) |
| `/dashboard` (controle: nenhuma entrada contextual) | 1 |
| login | 1 |

Cobertura por grupo:

- **Presença das entradas:** `header` (global) e `main` (contextual) em cada tela; `/dashboard` confirma **apenas** a global.
- **Conteúdo do painel:** `Modo`, `Tela` e `Título` corretos por modo (ex.: `Global` + `/usuarios` + `Usuários`; `Nesta tela` + `/configuracoes` + `Configurações da Empresa`).
- **Semântica/ARIA:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby` resolvendo para "Super Agente", `aria-describedby` presente, portal em `body`, overlay cobrindo a viewport, `aria-expanded`/`aria-controls` no gatilho correto (o outro permanece `false`).
- **Rolagem:** `body.style.overflow = 'hidden'` com o painel aberto, roda do mouse não desloca documento nem `main`, e o valor original é restaurado no fechamento.
- **Foco:** foco inicial no painel; `Tab` cicla `Fechar painel → Entendi → Fechar painel → …`; `Shift+Tab` cicla no sentido inverso; foco devolvido ao gatilho de origem (contextual ou global) após fechar.
- **Caminhos de fechamento:** `Escape` (contextual e global), botão de fechar, botão "Entendi" e clique no fundo — todos resultam em painel ausente do DOM.
- **Privacidade:** rede monitorada durante abertura/fechamento → **zero requisições**; nenhum `access_token`, JWT, e-mail ou query string no texto renderizado.
- **Responsividade:** 1440, 1024, 768 e 390 — `scrollWidth === clientWidth`, nenhum elemento estourando a viewport; painel visível e íntegro a 390px.
- **Regressão 02.2:** em `/configuracoes?from=%2Fmeu-trabalho` o retorno continua presente e, após trocar de aba (`?from=…&tab=cnpjs`), o contexto do painel segue em `/configuracoes` (query descartada).

### 4.3 Medições relevantes

| Verificação | Medida |
| --- | --- |
| Gatilho a 1024px | `215×36` (cabeçalho e página), sem overflow |
| Gatilho a 768px | `215×36`, sem overflow |
| Gatilho a 390px | `117×36` (ícone + selo; rótulo apenas acessível) |
| Painel a 1440px | `520×472`, centralizado |
| Painel a 390px | `374×543`, dentro da viewport |
| Overflow horizontal | `scrollWidth == clientWidth` em 1440/1024/768/390 nas três telas |

### 4.4 Console e runtime

Nenhum erro de console na execução final (`consoleErrors: []`). Não houve exceção, `warning` de chave, hidratação ou acessibilidade durante o fluxo completo.

### 4.5 Evidências

- Screenshots: `/tmp/gpros-ui-qa/g023/` — `meu-trabalho-1440-contextual.png`, `meu-trabalho-390-contextual.png`, `meu-trabalho-390-fechado.png`, `usuarios-1440-contextual.png`, `usuarios-1440-global.png`, `usuarios-390-contextual.png`, `usuarios-390-fechado.png`, `configuracoes-1440-contextual.png`, `configuracoes-390-contextual.png`, `configuracoes-390-fechado.png`.
- Logs: `/tmp/gpros-ui-qa/g023-run-5.log`, `/tmp/gpros-ui-qa/g023/resultado.json`, `/tmp/gpros-build-023b.log`, `/tmp/gpros-tsc-023b.log`.

---

## 5. Ocorrência técnica durante a validação (não é regressão desta entrega)

Na primeira execução do harness apareceram **dois avisos de hidratação** restritos a `/meu-trabalho` e `/usuarios`:

```
Warning: Prop `title` did not match. Server: null Client: "Super Agente — Em breve"
```

Investigação, em ordem:

1. `curl` direto no servidor de desenvolvimento mostrou que o HTML SSR dessas duas rotas trazia o botão **sem** o atributo `title`, enquanto `/configuracoes` já o trazia.
2. Os arquivos de pré-renderização em `frontend/.next/server/app/*.html` eram de uma compilação anterior (08:03), sem o atributo — mas o HTML servido era diferente desses arquivos, ou seja, vinha do servidor em execução.
3. `touch` nos arquivos das páginas não invalidou o cache do servidor.
4. `docker restart gpros_grafica_dev_frontend` resolveu: as três rotas passaram a responder com `title` no SSR (`title=1`), e uma navegação nova em navegador real registrou `erros de console: []`.

Conclusão: **cache stale do servidor de desenvolvimento** (`next dev --turbo`, Turbopack) para os shells estáticos das duas rotas, e não um defeito do componente. Nenhuma linha de código foi alterada por causa disso; o `next build` de produção compila a partir do código-fonte e inclui o atributo normalmente (build validado na seção 4.1).

---

## 6. Limitações e observações

- **Sem IA nesta fase:** o painel é puramente informativo. Não há chat, streaming, histórico, prompt, backend ou contrato de API — nem previsão deles nesta entrega.
- **Estado por entrada:** cada gatilho tem seu próprio `useState`; abrir o painel contextual não abre o global e vice-versa. É o comportamento pretendido para esta etapa e não há contexto global compartilhado.
- **Sem persistência e sem telemetria:** nenhuma preferência, `localStorage`, cookie ou evento de analytics é gravado; o harness confirma zero requisições.
- **Selo fixo:** `SUPER_AGENT_STATUS_LABEL = 'Em breve'` é constante. Liberar o recurso exigirá troca desse rótulo e substituição do painel por uma experiência real.
- **Empilhamento:** o overlay usa `z-index: 1150` desde a correção **GRAF-UI-02.3.1** (antes `1400`). A camada fica acima do header `900`, da gaveta `1000` e do menu do `SearchableSelect` `1100`, e abaixo do `auth-gate` `1200` (`--gpros-z-auth-gate`) e do `skip-link` `3000` (`--gpros-z-skip-link`). O valor é local ao módulo, não consome a escala `--gpros-z-*` de `ui-kit.css` (decisão mantida: sem novos tokens globais nesta etapa).
- **Cobertura de navegadores:** a validação automatizada foi executada apenas em Chromium (CDP). O fallback de restauração de foco cobre navegadores que não focam botões ao clique (ex.: Safari no macOS), mas Firefox e Safari não foram medidos nesta etapa.
- **Sem suíte de testes no repositório:** o frontend não possui suíte automatizada instalada; o harness de QA é externo (`/tmp/gpros-ui-qa`) e não faz parte do código versionado.
- **`title` nativo:** usado apenas como dica visual adicional, sem tooltip customizada — evita dependência nova e mantém o texto acessível no próprio botão.

---

## 7. Conformidade com a ordem de execução

- Escopo restrito a **frontend** e a esta etapa: backend, banco, migrations, seeders, permissões, rotas de API, Docker/compose e dependências permaneceram intocados.
- Reaproveitamento do que já existe: `SparklesIcon`/`XMarkIcon`/`InformationCircleIcon` (Heroicons já no projeto), tokens `--gpros-*`, classes `btn btn-primary`, `PageHeader`, `header-actions` e o retorno contextual de 02.2.
- Nenhum grid ou tabela ad hoc foi criado (não há listagem nesta entrega) e nenhum padrão de abas foi duplicado.
- Única alteração em CSS global: `flex-wrap: wrap` em `.header-actions` (uma linha), necessária para a entrada conviver com os botões das páginas em telas estreitas.
- Etapa encerrada **sem commit e sem push**, conforme combinado; o working tree mantém as demais alterações locais pré-existentes.

### Verificação de impacto (CodeGraph)

`codegraph sync` (índice atualizado: 3 arquivos adicionados, 4 modificados) seguido de `codegraph explore "SuperAgentTrigger, SuperAgentPanel"` confirmou o desenho final:

- `SuperAgentTrigger` — **4 chamadores**, exatamente os esperados: `AppHeader` (global), `meu-trabalho/page.tsx`, `usuarios/page.tsx` e `configuracoes/page.tsx` (contextuais);
- `SuperAgentPanel` é usado apenas pelo `SuperAgentTrigger` (nenhum uso duplicado);
- constantes e tipos de `lib/superAgent.ts` são consumidos somente pelos dois componentes do recurso;
- nenhuma referência órfã e nenhum consumidor fora do escopo desta etapa.
