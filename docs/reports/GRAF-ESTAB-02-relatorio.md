# GRAF-ESTAB-02.D2 — CORREÇÃO PONTUAL DO BLOQUEIO APÓS LOGIN

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-ESTAB-02.D2 — bloqueio permanente em "Entrando no sistema..." após o login |
| Escopo | Frontend Next.js 14 (App Router), arquivo único `frontend/contexts/AuthContext.tsx` |
| Natureza | Correção localizada + validação proporcional ao risco (navegador real e `tsc --noEmit`) |
| Resultado | **CORRIGIDO** — 17/17 verificações aprovadas; `tsc --noEmit` exit 0; nenhum outro arquivo de produto alterado |
| Evidências | `docs/reports/evidence/GRAF-ESTAB-02/gpros-estab-02-d2-qa.mjs`, `d2-qa.json`, `d2-login-valido-apos-redirect.png` |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise

| Item | Resultado |
|---|---|
| CodeGraph (`codegraph_explore` / CLI) | **não executado nesta rodada**, conforme §4 da SPEC (consulta direcionada apenas se surgisse dependência desconhecida) e §4.2 (sem exploração global/reindexação). Nenhuma dependência desconhecida surgiu |
| Superfície de dependência | confirmada por busca convencional: `isTransitioning` só aparece em `AuthContext.tsx`; o único consumidor de `login()` é `app/(auth)/login/page.tsx` — a correção ficou contida em um arquivo |
| Leitura direta | `AuthContext.tsx`, `app/(auth)/login/page.tsx`, `components/shared/AuthGuard.tsx`, `components/ui/LoadingOverlay.tsx`, `lib/authRedirect.ts` |
| Ambiente de teste | `http://127.0.0.1:8090` (nginx → frontend Next em dev / backend Laravel / MySQL do stack `gpros_grafica_dev`, já em execução), Chrome headless via CDP, viewport 1600 × 1000, login real com credenciais de `~/.config/gpros-grafica-core/core-credentials.json` |

---

## 1. Causa-raiz confirmada no código

| # | Ponto | Comportamento anterior |
|---|---|---|
| C1 | `login()` abria a transição e **nunca a fechava** | `setIsTransitioning(true)` na primeira linha; nenhum `setIsTransitioning(false)` no sucesso, no erro nem na exceção |
| C2 | O único fechamento vinha do efeito de validação | `useEffect(..., [pathname, sessionKey, ...])` desligava a transição nos ramos de `/auth/me` — mas, após o login, o token **já estava** em `validatedTokenRef` (gravado dentro do próprio `login`) |
| C3 | Retorno antecipado do cache (`validatedTokenRef.current === storedToken`) | Ao navegar para `/meu-trabalho`, o efeito caía nesse ramo e fazia `return` **sem** `setIsTransitioning(false)` → overlay `position: fixed; z-index: 9999` ativo para sempre |
| C4 | Erro/exceção do login | também deixava `isTransitioning = true` (mesmo bloqueio quando a senha estava errada) |

---

## 2. Correção aplicada (menor alteração suficiente)

Arquivo alterado — **apenas 1**: `frontend/contexts/AuthContext.tsx`.

| # | Alteração | Linhas |
|---|---|---|
| F1 | Corpo de `login()` envolvido em `try { ... } finally { setIsTransitioning(false) }` — libera a transição em **sucesso, erro (422/401) e exceção** | 256–302 |
| F2 | Ramo de retorno antecipado do cache de validação passa a executar `setIsTransitioning(false)` antes do `return`, mantendo o *skip* de `/auth/me` + `/me/modules` | 374–381 |

Comentários no código citam a SPEC (`GRAF-ESTAB-02.D2`) para rastreabilidade.

### 2.1 O que foi preservado (verificado por leitura e por medição)

| Item | Situação |
|---|---|
| Cache `validatedTokenRef` (GRAF-ESTAB-01 §3.1) | intacto — `login`, `switchCompany`, `logout` e o efeito continuam gravando/limpando o mesmo token |
| Redirects (`router.replace` + `resolvePostLoginRedirect`) | intactos (nenhuma linha de `app/(auth)/login/page.tsx` foi tocada) |
| Permissões/menu (`loadMenu` ↔ `/me/modules`) | intactos |
| Contratos de API | intactos (`/auth/login`, `/auth/me`, `/me/modules` com os mesmos payloads) |
| `z-index`, `LoadingOverlay`, estilos, outras telas | não alterados |
| Tratamento de 401/403/rede/5xx e `logout()` | não alterados (o ramo 401 do efeito continua idêntico) |

---

## 3. Validação executada

### 3.1 Verificação estática

| Comando | Resultado |
|---|---|
| `cd frontend && npx tsc --noEmit` | **exit 0** |
| `node --check` no driver CDP | OK |

`next build` **não** foi executado (proibido pela SPEC nesta rodada); nenhum teste de backend foi executado (nada de backend foi alterado).

### 3.2 Roteiro em navegador real (17/17 aprovadas)

| # | Verificação | Resultado observado |
|---|---|---|
| 1 | Login inválido: mensagem de erro visível | `Credenciais inválidas.` em `.error-text` + diálogo; `POST /auth/login` → **422** |
| 2 | Login inválido: overlay do provider liberado | `provider = false`, nenhum `div` fixo `z-index: 9999` |
| 3 | Login inválido: permite nova tentativa | botão "Entrar" habilitado (`disabled = false`) |
| 4 | Login inválido: permanece em `/login` | `pathname = /login` |
| 5 | Login inválido: status HTTP esperado | 1 requisição `POST /auth/login` → 422 |
| 6 | Login válido: overlay aparece durante o login | `providerSeen = true` (amostragem a cada 80 ms) |
| 7 | Login válido: redireciona sem recarregar a página | `/login` → `/meu-trabalho` em **531 ms** |
| 8 | Login válido: overlay **desaparece sozinho** | `providerClearedAtMs = 418 ms`; após o redirect, `provider = false` e `texts = []` |
| 9 | Login válido: conteúdo renderizado | `h1 = "Meu Trabalho"`, `main` com texto (sem tela bloqueada) |
| 10 | Login válido: sessão gravada | `gpros_token` presente no `localStorage` |
| 11 | Navegação `/meu-trabalho → /catalogo → /clientes` | ambas concluídas, sem overlay |
| 12 | Navegação sem repetir `/auth/me` | **0** requisições nas duas navegações |
| 13 | Navegação sem repetir `/me/modules` | **0** requisições nas duas navegações |
| 14 | Navegação sem overlay preso | `provider = false` nos dois destinos |
| 15 | F5 em rota protegida (`/clientes`): sessão continua válida | `pathname` preservado, `h1 = "Clientes"`, token presente, formulário de login ausente |
| 16 | F5: overlay liberado | `provider = false` |
| 17 | F5: sessão revalidada com sucesso | `/auth/me` → 200 (ver nota 4.1) |

Saída do roteiro: `exit=0`, `summary = { passed: 17, total: 17, failed: [] }`.

### 3.3 Requisições e console

| Métrica | Valor |
|---|---|
| Requisições totais da sessão de medição | 111 |
| `POST /auth/login` | 2 (1 inválido 422 + 1 válido 200) |
| `GET /api/v1/auth/me` | 2 — **todas** na atualização (F5); **zero** nas navegações entre módulos |
| `GET /api/v1/me/modules` | 3 — 1 no login + 2 na atualização (ver nota 4.1) |
| Erros de API inesperados | **0** |
| Erros de console | 1, **esperado**: `Failed to load resource: 422` no teste de senha inválida (passo `login-invalido`) |
| Escritas de negócio | **nenhuma** — só os dois `POST /auth/login` do próprio cenário; nenhum registro criado/alterado |

---

## 4. Riscos remanescentes e observações

### 4.1 `/auth/me` duplicado na atualização (pré-existente, fora do escopo)

No F5 o provider dispara **2** `GET /auth/me` **no mesmo milissegundo** (intervalo medido: 0 ms). É a dupla invocação de efeitos do React StrictMode no `next dev` (dois mounts antes de `validatedTokenRef` ser preenchido) — comportamento anterior a esta correção e que não ocorre no bundle de produção. **Não houve laço**: nas duas navegações internas o cache impediu qualquer chamada. Registrado como pendência de observação, não corrigido aqui para não ampliar escopo.

### 4.2 Janela entre o fim da transição e a pintura do destino

Com a liberação no `finally`, o overlay do provider termina ~113 ms antes de o destino pintar. Nesse intervalo o `AuthGuard` e `app/(main)/loading.tsx` (`PageSkeleton`) cobrem a tela — comportamento esperado da GRAF-ESTAB-01; nenhuma tela em branco foi observada na captura `d2-login-valido-apos-redirect.png`.

### 4.3 Não verificado nesta rodada (por decisão da SPEC)

| Item | Motivo |
|---|---|
| `logout()` e expiração por inatividade | o trecho alterado não toca `logout`/timers; nenhuma evidência de impacto |
| Tratamento de 401 do interceptor | ramo 401 do efeito e `services/api.ts` não foram modificados; a D1 já cobriu o fluxo de sessão invalidada |
| `next build`, suíte PHPUnit/Pest, migrations | proibidos nesta rodada; backend intocado |

### 4.4 Dados de teste

Nenhum registro foi criado, alterado ou removido. O único estado gerado foi o token de sessão do próprio navegador de teste (descartado com o perfil temporário do Chrome).

---

## 5. STOP

Correção aplicada e validada dentro do escopo autorizado. **Sem commit, push, deploy ou migration.** Nenhuma ampliação de escopo foi necessária: a alteração mínima (2 pontos em 1 arquivo) resolveu o bloqueio.
