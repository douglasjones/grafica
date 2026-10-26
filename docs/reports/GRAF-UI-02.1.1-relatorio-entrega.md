# GRAF-UI-02.1.1 — Separação de Processos e Acessos Rápidos em “Meu Trabalho”

| Campo | Valor |
|---|---|
| Identificador | GRAF-UI-02.1.1 |
| Referências | GRAF-UI-02.1 e GRAF-UX-02 (aprovados) |
| Produto | GPROS Gráfica |
| Escopo | Frontend — página `/meu-trabalho` |
| Status | Executado e validado; **sem commit/push** |
| Data | 20/10/2026 |

---

## 0. Controle do documento — CodeGraph

Consulta obrigatória executada **antes** de qualquer leitura direta:

- `mcp__codegraph.codegraph_explore` **indisponível** nesta sessão (não há ferramenta MCP exposta ao agente). Contingência aplicada conforme AGENTS.md: consulta via CLI.
- `codegraph sync` → `Already up to date`.
- `codegraph explore "MeuTrabalhoPage EmptyState collectMenuShortcuts useMenu shortcuts"` → 35 símbolos em 5 arquivos.

**Blast radius retornado:**

| Símbolo | Dependências | Cobertura |
|---|---|---|
| `EmptyState` (`frontend/components/feedback/EmptyState.tsx:21`) | 1 chamador — `frontend/app/(main)/meu-trabalho/page.tsx` | sem testes |
| `collectMenuShortcuts` (`frontend/lib/navigation.ts:198`) | 2 chamadores — `frontend/app/(main)/meu-trabalho/page.tsx` | sem testes |
| `MenuService` (`backend/app/Modules/Permissions/Services/MenuService.php:8`) | 6 chamadores — `MenuController` | `PermissionsModuleTest.php` |
| `Shortcut` (`frontend/app/(main)/dashboard/page.tsx:16`) | 1 chamador (dashboard legado, fora do escopo) | sem testes |

Consequência prática: **nenhum ajuste em componente compartilhado foi necessário** — `EmptyState` foi apenas consumido com as props opcionais `title`/`icon` já existentes (GRAF-UI-02.1), e `collectMenuShortcuts` permaneceu intacta.

---

## 1. Objetivo

Separar, na página “Meu Trabalho”, o **acompanhamento de processos** dos **acessos às funcionalidades**, preservando todas as melhorias visuais e responsivas aprovadas em GRAF-UI-02.1 (cartões-resumo removidos, empresa ativa no subtítulo, painéis com estados vazios informativos, composição em colunas e responsividade).

Problema corrigido: a seção “Processos” usava a lista de funcionalidades autorizadas como substituta de processos, exibindo contador (“2 funcionalidades”), estado de carregamento, erro, 403 e ausência de funcionalidades dentro do bloco de processos — misturando conceitos distintos.

---

## 2. Ambiente e método

| Item | Detalhe |
|---|---|
| Repositório | `<repo>` |
| Aplicação | `http://127.0.0.1:8090/meu-trabalho` (nginx do projeto Docker `gpros-grafica-dev`) |
| Containers | `gpros_grafica_dev_frontend`, `gpros_grafica_dev_backend`, `gpros_grafica_dev_nginx` — **nenhum comando de Docker executado** (sem build/cleanup/restart) |
| Autenticação do QA | Login **real** em `/login` (`#email`/`#password`), sessão de `Administrador de Teste` na empresa `GPROS Gráfica (Teste)` |
| Driver de QA | Chrome headless via CDP — `/tmp/gpros-ui-qa/gpros-ui-0211.mjs`, `/tmp/gpros-ui-qa/estados-0211.mjs`, `/tmp/gpros-ui-qa/full-0211.mjs` |
| Métricas | `getBoundingClientRect()`, `getComputedStyle()`, `scrollWidth`/`clientWidth`, contagem de nós por seção e captura de tela (viewport e página inteira) |
| Simulações | Interceptação CDP (`Fetch`) de `GET /api/v1/me/modules`: corpo vazio, HTTP 403, HTTP 500 e requisição pendente (loading) — **sem alterar banco, seeders ou permissões** |
| Build | `npm run build` no host (host `frontend/.next` e `frontend/node_modules`), enquanto o dev server usa **volumes Docker** `gpros_grafica_dev_frontend_next` e `..._node_modules` — isolamento verificado (dev respondeu `200` após o build) |

---

## 3. Estrutura final da página

Ordem renderizada (confirmada no DOM: 4 `<section>` com `h2` e `aria-labelledby`):

1. **Pendências** — largura total, estado vazio próprio.
2. **Minhas atividades** — 1ª coluna no desktop, estado vazio próprio.
3. **Processos em acompanhamento** — 2ª coluna no desktop, estado vazio próprio e estático.
4. **Acessos rápidos** — seção independente, abaixo das áreas operacionais, com atalhos reais e todos os estados de menu.

Em larguras menores que 1100px, as seções empilham nessa mesma ordem.

```
Pendências                      (100%)
┌──────────────────────────────────────────────┐
│ Nenhuma pendência no momento                 │
└──────────────────────────────────────────────┘
Minhas atividades (50%)        Processos em acompanhamento (50%)
┌──────────────────────────┐  ┌────────────────────────────────┐
│ Nenhuma atividade ...    │  │ Nenhum processo em acompanha...│
└──────────────────────────┘  └────────────────────────────────┘
Acessos rápidos                                     2 funcionalidades
┌──────────────────────────────────────────────┐
│ [Usuários →] [Configurações →]               │
└──────────────────────────────────────────────┘
```

## 4. Alterações por arquivo

| Arquivo | Tipo | Alteração |
|---|---|---|
| `frontend/app/(main)/meu-trabalho/page.tsx` | página (único arquivo de código alterado) | (a) `Atividades` → **“Minhas atividades”**; (b) seção `Processos` → **“Processos em acompanhamento”**, agora com painel estático e sem qualquer estado de menu; (c) nova seção **“Acessos rápidos”** fora do `columnGrid`, reunindo contador, atalhos e os estados de carregamento/403/erro/ausência de funcionalidades; (d) import do ícone `RectangleStackIcon` para o novo estado vazio de processos |
| `frontend/app/(main)/meu-trabalho/page.module.css` | estilos | **Nenhuma alteração** — as classes existentes (`.section`, `.sectionHeader`, `.columnGrid`, `.panel`, `.panelBody`, `.panelList`, `.shortcutGrid`, `.sectionHint`) já atendiam à nova composição |

**Componentes compartilhados:** não modificados. `EmptyState` foi usado com as props opcionais já existentes (`title`, `icon`); `ErrorState` e `Loading` reutilizados sem mudança; alternância de estados usa `useAuth` (`menuState`, `menuErrorReason`, `reloadMenu`) como antes.

**Estado no Git:** HEAD `49f17ee` (`main`) — inalterado. `frontend/app/(main)/meu-trabalho/` continua **não rastreado** (`??`), condição pré-existente do workspace. Nenhum `git add`, commit ou push. As demais entradas de `git status` (backend, componentes de shell e exclusões antigas) são anteriores a esta tarefa e **não foram tocadas**.

---

## 5. Regras funcionais

### 5.1 Processos em acompanhamento

| Regra | Implementação | Evidência |
|---|---|---|
| Título “Nenhum processo em acompanhamento” | `EmptyState title` | DOM: `Nenhum processo em acompanhamento` |
| Mensagem “Os processos dos módulos operacionais aparecerão aqui quando estiverem disponíveis” | `EmptyState message` (texto literal da especificação) | DOM: idêntico |
| Não usar a lista de funcionalidades como substituta | Seção sem `collectMenuShortcuts` e sem `shortcutGrid` | `shortcutCount = 0` em todos os cenários |
| Sem contador fictício | Nenhum `sectionHint` na seção | `hint = null` nos 4 viewports e nos 4 cenários |
| Sem erro/permissão de menu na seção | Nenhuma referência a `menuState`/`menuErrorReason` | `hasLoading=false`, `hasError=false`, `hasRetry=false` mesmo com 403/500/pendente |

### 5.2 Acessos rápidos

| Regra | Implementação | Evidência |
|---|---|---|
| Usar `collectMenuShortcuts` e permissões existentes | `useMemo(() => collectMenuShortcuts(menu), [menu])` | 2 atalhos reais para o perfil de teste |
| Dashboard oculto (GRAF-UI-01.4) | `collectMenuShortcuts` aplica `filterNavigationItems` (`HIDDEN_NAVIGATION_SLUGS = ['dashboard']`) | Atalhos retornados: `/usuarios` e `/configuracoes` |
| Links reais | `<Link href={shortcut.route}>` | `Usuários → /usuarios`, `Configurações → /configuracoes` |
| Rotas inexistentes | nenhum link para o dashboard | ambas as rotas têm `page.tsx` em `frontend/app/(main)/` |
| Estados preservados | loading (`role="status"`), 403 (`Acesso não liberado`), erro + `Tentar novamente`, vazio (`Nenhuma funcionalidade liberada`) | §6.4 |
| Contador só com atalhos | `{hasShortcuts ? <span className={styles.sectionHint}>…</span> : null}` | “2 funcionalidades” com atalhos; `hint = null` no cenário vazio |

## 6. Validação

### 6.1 Tipagem

```
$ cd frontend && npx tsc --noEmit
TSC_EXIT=0
```

### 6.2 Build de produção (isolado do dev server)

```
$ cd frontend && npm run build      # log: /tmp/gpros-build-0211.log
✓ Compiled successfully
  Linting and checking validity of types ...
├ ○ /meu-trabalho                        4.93 kB         126 kB
+ First Load JS shared by all            87.1 kB
EXIT=0
```

Isolamento comprovado: o dev server monta `frontend/` como `/app`, mas `.next` e `node_modules` vêm de **volumes Docker** (`gpros_grafica_dev_frontend_next`, `..._node_modules`); o build no host escreve apenas em `frontend/.next` local. Após o build, `http://127.0.0.1:8090/login` respondeu **200** e os logs do container seguiram servindo requisições normalmente.

### 6.3 QA autenticado responsivo (`g211-out.json`)

Sessão real (`Administrador de Teste` · `GPROS Gráfica (Teste)`), `4` seções em **todos** os viewports:

| Viewport | Grid (Atividades/Processos) | Pendências | Minhas atividades | Processos em acompanhamento | Acessos rápidos | Overflow |
|---|---|---|---|---|---|---|
| 1440×900 | `528px 528px` (2 col.) | y=235 · 1072px · h=194 | y=478 · 528px · h=194 | y=478 · 528px · h=194 | y=721 · 1072px · h=86 · “2 funcionalidades” | não (1440/1440) |
| 1024×800 | `944px` (**1 col.**) | y=227 · 944px · h=194 | y=470 · 944px · h=194 | y=713 · 944px · h=194 | y=956 · 944px · h=86 · “2 funcionalidades” | não (1024/1024) |
| 768×900 | `736px` (1 col.) | y=238 · 736px · h=194 | y=481 · 736px · h=194 | y=724 · 736px · h=194 | y=967 · 736px · h=86 · “2 funcionalidades” | não (768/768) |
| 390×844 | `358px` (1 col.) | y=258 · 358px · h=215 | y=522 · 358px · h=194 | y=765 · 358px · h=215 | y=1029 · 358px · h=150 · “2 funcionalidades” | não (390/390) |

- Em 1440, “Minhas atividades” e “Processos em acompanhamento” terminam **na mesma base** (`bottom = 705`) — alinhamento preservado de GRAF-UI-02.1.
- Em 390, “Acessos rápidos” tem `h=150` (dois cartões empilhados) e o contador passa a ficar abaixo do título (regra `≤720px`).
- Atalhos: **somente** em “Acessos rápidos” (`totalShortcuts = 2`; `shortcutCount = 0` nas três demais seções).

### 6.4 Cenários de menu (interceptação de `GET /api/v1/me/modules`)

| Cenário | Pendências | Minhas atividades | Processos em acompanhamento | Acessos rápidos |
|---|---|---|---|---|
| Resposta `{ "data": [] }` | inalterado | inalterado | inalterado (`Nenhum processo em acompanhamento`) | `hint = null`, 0 atalhos, `Nenhuma funcionalidade liberada` |
| HTTP 403 | inalterado | inalterado | inalterado | `Acesso não liberado` + mensagem de permissão, sem botão de nova tentativa |
| HTTP 500 | inalterado | inalterado | inalterado | `Não foi possível carregar as funcionalidades do seu perfil.` + `Tentar novamente` (`hasRetry = true`) |
| Requisição pendente (loading) | inalterado | inalterado | inalterado | `role="status"` com “Carregando suas funcionalidades...”, `hint = null` |

Em todos os cenários: **0 atalhos fora de “Acessos rápidos”** e **nenhuma** mensagem de erro/permissão em “Processos em acompanhamento” — confirma o requisito 7 da especificação.

### 6.5 Console e overflow

- `consoleErrors: []` em todos os viewports e cenários (sem `Runtime.exceptionThrown` e sem `console.error`).
- `scrollWidth == clientWidth` em 1440, 1024, 768 e 390 — nenhum overflow horizontal.

## 7. Retrocompatibilidade, acessibilidade e preservação de GRAF-UI-02.1

**Preservação das melhorias aprovadas**
- Cartões-resumo continuam ausentes (`summaryCard = 0`).
- Subtítulo mantém a empresa ativa: “Olá, Administrador de Teste. Empresa ativa: GPROS Gráfica (Teste). Este é o seu ponto de partida no GPROS Gráfica.”
- Estados vazios mantêm ícone circular + título + mensagem (`max-width: 52ch`, `line-height: 1.5`).
- Composição em duas colunas no desktop com painéis de mesma altura (194px / base 705px) e empilhamento em 1 coluna abaixo de 1100px.
- Todo o CSS reaproveitado: `page.module.css` **não foi alterado** nesta entrega.

**Retrocompatibilidade**
- Nenhum componente compartilhado alterado; `EmptyState`, `ErrorState`, `Loading`, `Button` e `Link` usados exatamente como antes.
- `collectMenuShortcuts`, `filterNavigationItems` e `HIDDEN_NAVIGATION_SLUGS` intactos — o Dashboard permanece oculto.
- Sem dependências novas, sem alteração de backend/banco/migrations/seeders/permissões e sem mudança no shell global.

**Acessibilidade**
- Um `h1` (“Meu Trabalho”) e quatro `h2` únicos — `meu-trabalho-pendencias`, `meu-trabalho-atividades`, `meu-trabalho-processos`, `meu-trabalho-acessos` — cada `<section>` com `aria-labelledby` apontando para o próprio título.
- Ícones dos estados vazios decorativos (`aria-hidden="true"`), sem ruído para leitores de tela.
- Carregamento anunciado por `role="status"` + `aria-live="polite"`.
- Atalhos como links reais, com `:focus-visible` (outline de 2px) preservado.

**Responsividade**
- ≥1101px: 2 colunas; ≤1100px: 1 coluna (validado em 1024, 768 e 390).
- ≤720px: cabeçalho de seção empilha título e contador; `shortcutGrid` em coluna única.
- Nenhum overflow horizontal em nenhum viewport testado.

---

## 8. Pendências e observações

| # | Item | Tipo | Observação |
|---|---|---|---|
| P1 | “Pendências” e “Minhas atividades” sem fonte de dados | funcional | Seguem como estado vazio intencional (sem números fictícios), como em GRAF-UI-02.1 |
| P2 | “Processos em acompanhamento” sem fonte de dados | funcional | Placeholder estático conforme §4 da especificação; a futura fonte deve alimentar apenas esta seção, sem reutilizar a lista de funcionalidades |
| P3 | Contador “2 funcionalidades” no rótulo de “Acessos rápidos” | produto | O número está correto em relação a `collectMenuShortcuts`; se desejado, o rótulo pode virar “2 atalhos” em ajuste de copy |
| P4 | Sem testes automatizados de UI no repositório | qualidade | Validação feita por CDP + build; sugestão de smoke test quando houver pipeline de testes de frontend |
| P5 | ESLint sem configuração versionada | qualidade | `next lint` é interativo e criaria configuração nova; fora do escopo |

---

## 9. Encerramento

### 9.1 Declaração de conclusão

- Estrutura obrigatória entregue: **Pendências → Minhas atividades → Processos em acompanhamento → Acessos rápidos**, com empilhamento na mesma ordem em telas menores.
- “Processos em acompanhamento” não depende mais do menu: sem contador, sem loading, sem erro e sem 403.
- Todos os atalhos e estados de menu ficaram restritos a “Acessos rápidos”.
- `npx tsc --noEmit` → `TSC_EXIT=0`; `npm run build` → `EXIT=0` (`/meu-trabalho` 4,93 kB / 126 kB), com dev server preservado.
- Nenhuma alteração de backend, banco, Docker, shell global ou dependências; nenhum `git add`/commit/push (HEAD `49f17ee`).

**A execução encerra aqui.** GRAF-UI-02.2 **não** foi iniciado.

### 9.2 Ferramentas do CodeGraph utilizadas

`codegraph sync` e `codegraph explore` (CLI), conforme contingência registrada em §0.

---

## 10. Evidências (temporárias, fora do repositório)

| Arquivo | Conteúdo |
|---|---|
| `/tmp/gpros-ui-qa/gpros-ui-0211.mjs` | driver CDP: login real, 4 viewports, medições por seção, interceptação de `/me/modules` |
| `/tmp/gpros-ui-qa/g211-out.json` | medições por viewport + cenário de menu vazio + erros de console |
| `/tmp/gpros-ui-qa/g211-1440-full.png` | página inteira em 1440 — as quatro seções |
| `/tmp/gpros-ui-qa/g211-1024-full.png` | página inteira em 1024 — seções empilhadas |
| `/tmp/gpros-ui-qa/g211-768-full.png` | página inteira em 768 |
| `/tmp/gpros-ui-qa/g211-390-full.png` | página inteira em 390 |
| `/tmp/gpros-ui-qa/g211-1440-sem-funcionalidades.png` | menu vazio: apenas “Acessos rápidos” muda |
| `/tmp/gpros-ui-qa/estados-0211.mjs`, `/tmp/gpros-ui-qa/g211-estados.json` | cenários loading / 403 / 500 |
| `/tmp/gpros-ui-qa/g211-estado-hold.png`, `g211-estado-forbidden.png`, `g211-estado-server.png` | capturas dos três estados |
| `/tmp/gpros-build-0211.log` | log completo do `npm run build` |



