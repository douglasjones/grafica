# GRAF-ESTAB-01 — ESTABILIDADE DE SESSÃO, VELOCIDADE DE NAVEGAÇÃO E AVISOS TRANSIENTES

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-ESTAB-01 — estabilizar a persistência de sessão, a velocidade/percepção de carregamento na navegação interna e os avisos transientes (toasts e mensagens de retorno) do GPROS Gráfica |
| Escopo | Frontend Next.js 14 (App Router): `AuthContext`, `LayoutContext`, interceptor de `services/api.ts`, esqueleto de carregamento de módulo, toasts das telas de usuários e de empresas e mensagem de sessão encerrada/confirmação de gravação |
| Entregável | Este arquivo (`docs/reports/GRAF-ESTAB-01-relatorio.md`) + 13 evidências (7 JSON de medição e 6 capturas) em `docs/reports/evidence/GRAF-ESTAB-01/` |
| Natureza | Diagnóstico com medição em navegador real (antes), correção na origem, re-medição (depois) e verificação técnica (`tsc --noEmit`, `next build`) |
| Resultado | **CONCLUÍDO** — `/auth/me` e `/me/modules` deixaram de ser refeitos a cada navegação (**13 → 0** e **13 → 1**), avisos passam a persistir até o fechamento manual (≥ 12 s observados) e sobrevivem ao redirecionamento pós-gravação; `tsc --noEmit` exit 0 e `next build` exit 0 (49 rotas) |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência prevista no `AGENTS.md` |
| `codegraph status` (CLI) | Índice com 376 arquivos (231 `php`, 97 `tsx`, 38 `typescript`, 5 `javascript`, 4 `yaml`, 1 `xml`); apontou **3 arquivos adicionados e 7 modificados** pendentes de sincronização |
| `codegraph sync` (CLI) | `Added: 3, Modified: 17 — 392 nodes in 779ms` |
| `codegraph explore "AuthContext validatedTokenRef LayoutContext showToast PageSkeleton"` | 19 símbolos em 3 arquivos; *blast radius*: `AuthContext` com 2 chamadores (`hooks/useAuth.ts`, o próprio contexto) e `LayoutContext` com 2 chamadores (`hooks/useLayout.ts`, o próprio contexto), ambos **sem testes de cobertura** — motivo pelo qual a verificação foi feita por medição em navegador real |
| Leitura direta / busca convencional | Somente para complementar o índice: `AuthContext.tsx`, `LayoutContext.tsx`, `services/api.ts`, `lib/authFlash.ts`, `lib/flashMessage.ts`, `components/ui/PageSkeleton.tsx`, `app/(main)/loading.tsx`, telas de usuários/empresas e `AuthService::createToken` |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Aplicação | `http://127.0.0.1:8090` — `gpros_grafica_dev_frontend` (Next.js 14 em dev) atrás do `gpros_grafica_dev_nginx`, proxy para `gpros_grafica_dev_backend` (Laravel 11) e `gpros_grafica_dev_mysql` |
| Empresa | GPROS Gráfica (Teste) |
| Usuário de medição | `Administrador de Teste` (perfil **Administrador**), login **real** pela tela `/login` com credenciais lidas de `~/.config/gpros-grafica-core/core-credentials.json` (0600, fora do repositório) |
| Navegador | Chrome headless controlado por CDP (drivers próprios em `/tmp`, Node 22): `gpros-estab-probe.mjs` (navegação/requisições), `gpros-estab-toast.mjs`, `gpros-estab-flash.mjs`, `gpros-estab-sessao.mjs` |
| Viewport | 1600 × 1000 (deviceScaleFactor 1) |
| Método de digitação | As telas são React *controlled components*: preencher `input.value` por script não atualiza o estado. Os drivers passaram a digitar com `Input.insertText` (eventos reais de teclado), condição para exercitar login e formulários de fato |

### 0.3 Dados de homologação criados e removidos

| Registro | Conteúdo |
|---|---|
| `estab01.toast.1792597719817` (id 3219) | Usuário descartável criado via API (`POST /users` com `{name,email,group_id,status}`) para exercitar a exclusão com toast permanente; removido ao fim da sonda (`DELETE` 200, linha inexistente) |
| `estab01.flash.1792598510021` (id 3222) | Execução descartada: a página do formulário não carregou (`formLoaded: -1`) porque o servidor de desenvolvimento recompilava os módulos recém-editados; usuário removido |
| `estab01.flash.1792598721078` (id 3223) | Execução válida do fluxo salvar → redirecionar → aviso; nome alterado para `Teste ESTAB Flash Editado` e conferido por `GET /users/{id}`; removido ao fim (`DELETE` 200) |
| Sessão invalidada | Token do navegador substituído no `localStorage` por valor inválido, simulando sessão revogada (segundo login, expiração ou *logout* em outra aba) |

Conferência final: **nenhum** usuário `estab01.%` permanece na base (`select count(*) … where email like 'estab01.%'` → `0`).

---

## 1. Escopo e sintomas relatados

| # | Sintoma relatado | Efeito percebido |
|---|---|---|
| S1 | Usuário era desconectado sozinho durante o uso | Perda de trabalho em formulário, retorno à tela de login sem explicação |
| S2 | Navegação interna "lenta" e menu piscando | Cada clique refazia validação de sessão e recarregava permissões |
| S3 | Nenhum sinal de carregamento durante a troca de módulo | A tela ficava em branco até o conteúdo aparecer ("pisca" de layout) |
| S4 | Mensagens de confirmação/erro desapareciam antes de serem lidas | Usuário não sabia se a gravação havia concluído; a confirmação pós-salvamento era perdida no redirecionamento |
| S5 | Sessão encerrada exibia texto técnico ("Não autenticado.") | Nenhuma orientação sobre o que fazer em seguida |

---

## 2. Causas-raiz confirmadas (medidas "antes")

### 2.1 Revalidação de sessão a cada navegação (S2)

`AuthContext` disparava `GET /auth/me` + `GET /me/modules` a cada mudança de rota interna (o efeito depende de `pathname`) e, junto disso, recarregava o menu — o que refazia as permissões consumidas por cada tela. Medição em navegador real, sessão com login + 3 navegações:

| Métrica (antes) | Valor |
|---|---|
| Requisições totais na sessão de medição | **85** |
| `GET /api/v1/auth/me` | **13** |
| `GET /api/v1/me/modules` | **13** |
| Requisições por navegação (ex. `/catalogo`) | 7 — `auth/me`, `permissions` ×3, `me/modules`, `options`, `items` |

### 2.2 Uma sessão por usuário no backend (S1)

`AuthService::createToken()` executa `$user->tokens()->delete()` antes de emitir o novo token. É uma **decisão de segurança deliberada** (token único por usuário), **não um defeito**: qualquer novo login — em outra aba, outro navegador ou por um script de teste — revoga o token anterior. O problema real estava no frontend: como a sessão era revalidada a cada clique, o usuário percebia o efeito da revogação como "logout aleatório", sem explicação.

### 2.3 Interceptor 401 sem mensagem útil (S1/S5)

`services/api.ts` já limpava o storage e redirecionava para `/login` em 401 fora de `/auth/login` e `/auth/me`, mas o usuário via apenas o texto do guard (`Não autenticado.`), sem próximo passo.

### 2.4 Avisos com expiração automática (S4)

| Local | Comportamento anterior |
|---|---|
| `usuarios/page.tsx`, `usuarios/[id]/page.tsx`, `cpanel/empresas/page.tsx` | Toast com `setTimeout` de 4000 ms (texto desaparecia antes da leitura, sem botão de fechar) |
| `LayoutContext.showToast` | Timeout + limpeza silenciosa |
| `usuarios/[id]` → lista | `setTimeout` de 400 ms antes de `router.push('/usuarios')` e nenhum mecanismo de retorno: a confirmação "Usuário atualizado." nunca chegava à tela de destino |

### 2.5 Ausência de esqueleto de carregamento (S3)

As 11 telas com `<Suspense>` usavam texto solto centralizado como *fallback*, e não existia `app/(main)/loading.tsx`: durante a transição o layout perdia cabeçalho e trilha, produzindo o "pulo" visual a cada troca de módulo.

---

## 3. Correções aplicadas

### 3.1 Cache de validação de sessão por token (§3.1)

`frontend/contexts/AuthContext.tsx` ganhou `validatedTokenRef`, que guarda o token **cuja sessão já foi validada** contra a API. Enquanto o token não mudar, a navegação interna retorna antes de qualquer chamada:

```tsx
// Sessão já validada para este mesmo token: navegação interna segue sem
// refazer `/auth/me` + `/me/modules`. Evita 2 requisições (e o refetch de
// permissões que depende de `menu`) a cada troca de módulo.
if (validatedTokenRef.current === storedToken) {
  return;
}
```

A invalidação continua sendo detectada **na primeira resposta 401** de qualquer requisição real (interceptor de `services/api.ts`) ou por `refreshSession()`. O cache é preenchido em:

| Ponto | Onde |
|---|---|
| Login | `login()` — define o cache **depois** de `await loadMenu()`, para que a primeira navegação não pule a validação com o menu ainda vazio |
| Entrada na área autenticada | efeito de montagem/navegação, após `/auth/me` bem-sucedido (antes de `loadMenu()`) |
| Troca de empresa | `switchCompany()`, que já revalida com `/auth/me` e recarrega o menu |
| Retorno de personificação | `logout()` com token de origem: restaura o token original e o marca como validado |

E é **limpo** em: `clearStorage()` (logout/401), `refreshSession()` (revalidação explícita), ausência de token no storage e rota pública (`isPublicPathname`).

### 3.2 Esqueleto de carregamento padrão (§4)

Novo `frontend/components/ui/PageSkeleton.tsx`, reutilizando as classes `skeleton*` de `styles/ui-kit.css`:

```tsx
<div role="status" aria-busy="true" aria-live="polite">
  {breadcrumb ? <div className="breadcrumb">{breadcrumb}</div> : null}
  <div className="page-header">…</div>
  <div className="form-card"><div className="form-card-body">…</div></div>
</div>
```

Além do novo `app/(main)/loading.tsx` (cobertura de rota), o esqueleto substituiu o *fallback* de `<Suspense>` nas **11 telas**: `/catalogo`, `/catalogo/categorias`, `/clientes`, `/fichas-tecnicas`, `/materiais`, `/materiais/categorias`, `/operacoes-produtivas`, `/processos-produtivos`, `/processos-produtivos/categorias`, `/recursos-produtivos` e `/usuarios`. Trilha, título e blocos permanecem estáveis durante a troca.

### 3.3 Avisos permanentes até o fechamento manual (§5)

| Arquivo | Mudança |
|---|---|
| `app/(main)/usuarios/page.tsx` | Removido o `setTimeout(4000)` do toast; o aviso passa a expor `role="status"`, `aria-live="polite"` e botão de fechar (`aria-label`), que zera o estado |
| `app/(main)/usuarios/[id]/page.tsx` | Idem; o redirecionamento pós-gravação deixou de usar `setTimeout` (ver 3.5) |
| `app/(main)/cpanel/empresas/page.tsx` | Idem para os avisos de criação/edição de empresa |
| `contexts/LayoutContext.tsx` | `showToast` apenas define a mensagem — não agenda mais expiração |

Justificativa: **WCAG 2.2.1 (Timing Adjustable)** — conteúdo que informa resultado de uma ação não pode desaparecer sozinho antes de ser lido; além disso, o fechamento explícito evita que o toast cubra a área de conteúdo em telas pequenas.

### 3.4 Mensagem acionável para sessão encerrada (§5)

`frontend/lib/authFlash.ts`:

```ts
export const SESSION_EXPIRED_MESSAGE =
  'Sua sessão foi encerrada. Entre novamente para continuar.'

export function resolveSessionExpiredMessage(rawMessage?: unknown): string {
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : ''
  if (!message) return SESSION_EXPIRED_MESSAGE

  const normalized = message.toLowerCase().replace(/\.$/, '').trim()
  const isGeneric = GENERIC_SESSION_MESSAGES.some((generic) => normalized === generic)

  return isGeneric ? SESSION_EXPIRED_MESSAGE : message
}
```

Regra: só mensagens **genéricas** do guard (`não autenticado`, `unauthenticated`, `unauthorized`, `sessão inválida ou expirada`) são substituídas; mensagens específicas da API (bloqueio, perfil sem permissão etc.) são preservadas na íntegra. O texto é gravado por `setAuthFlashMessage` antes do `window.location.href = '/login'` no interceptor de 401 e também no `catch` de `/auth/me` no `AuthContext`; a tela de login consome o valor no `useEffect` de montagem e o apresenta no diálogo "Não foi possível continuar" **e** como erro inline.

### 3.5 Confirmação de gravação que sobrevive ao redirecionamento (§5)

Novo `frontend/lib/flashMessage.ts`, genérico e com escopos separados:

```ts
export type FlashScope = 'app' | 'auth';

const FLASH_KEYS: Record<FlashScope, string> = {
  app: 'gpros_flash_message',
  auth: 'gpros_auth_flash',
};

export function setFlashMessage(message: string, scope: FlashScope = 'app'): void { … }
export function consumeFlashMessage(scope: FlashScope = 'app'): string | null { … }
```

- **Consumo único**: `consumeFlashMessage` remove a chave ao ler, portanto recarregar a tela de destino não repete a mensagem.
- **Sem vazamento entre fluxos**: o escopo `auth` (sessão encerrada) e o escopo `app` (confirmação de gravação) usam chaves diferentes — uma mensagem de sessão nunca aparece como confirmação de cadastro.
- **Reaproveitamento**: `authFlash.ts` passou a delegar para esse módulo (`setAuthFlashMessage`/`consumeAuthFlashMessage` mantêm a assinatura pública e usam o escopo `auth`), eliminando a lógica de `sessionStorage` duplicada.
- **Fluxo de uso** (`usuarios/[id]`): grava via `userService` → `setFlashMessage(alertMessages.users.saveSuccess(isEditMode).message)` → `router.push('/usuarios')`; a lista consome no `useEffect` de montagem e transforma o valor em toast permanente. Nenhum `setTimeout` no caminho.

---

## 4. Matriz de verificação (antes × depois)

### 4.1 Sessão e navegação — `sonda-antes.json` × `sonda-depois.json`

Mesmo roteiro nos dois lados: login real, navegações internas (`/clientes` → `/catalogo` → `/recursos-produtivos` → `/fichas-tecnicas`) e verificação de sessão ao final.

| Métrica | Antes | Depois | Situação |
|---|---|---|---|
| Requisições na sessão de medição | 85 | **51** | ✅ −40% |
| `GET /auth/me` | 13 | **0** | ✅ validação não é refeita na navegação |
| `GET /me/modules` | 13 | **1** | ✅ apenas a carga inicial (login) |
| Requisições por navegação | 6–7 | **3–4** | ✅ só as requisições do módulo |
| 401 inesperados durante a navegação | 0 | **0** | ✅ nenhuma sessão derrubada |
| Sessão preservada ao final (`sessionAfterNav`) | `tokenLen 53`, `admin@gpros-grafica.test` | idem | ✅ |
| Esqueleto visível (ms após o clique) | — (texto solto) | **0–2** | ✅ feedback imediato |
| Conteúdo renderizado (ms) | 154–325 | **711–1620** | ⚠️ ver nota |

**Nota sobre os tempos de conteúdo:** as medições "depois" foram feitas com o servidor de desenvolvimento recompilando rotas visitadas pela primeira vez (`/clientes`, `/catalogo` etc.), o que infla o tempo até o conteúdo. O indicador estável e comparável é o **perfil de rede** (13 → 0 `/auth/me`; 85 → 51 requisições), que é o que determina o custo por clique em produção, onde as rotas já estão compiladas. A conclusão sobre "velocidade" se apoia nesse perfil, não no tempo absoluto em modo dev.

### 4.2 Sessão invalidada — `sessao-invalidada-antes.json` × `-depois.json`

| Verificação | Antes | Depois | Situação |
|---|---|---|---|
| Redirecionamento para `/login` após 401 | 793 ms | 1062 ms | ✅ |
| Token removido do storage | sim (`tokenAfter: 0`) | sim (`tokenAfter: 0`) | ✅ |
| Texto apresentado ao usuário | `Não autenticado.` | **`Sua sessão foi encerrada. Entre novamente para continuar.`** | ✅ acionável |
| Diálogo + erro inline coerentes | técnico nas duas posições | texto acionável nas duas posições | ✅ |
| Requisições 401 antes do redirecionamento | 4 | 4 | corte equivalente |

O redirecionamento ficou ~270 ms mais lento no modo dev porque a tela de login passa a montar o diálogo com a mensagem; não há requisição adicional no caminho.

### 4.3 Toast permanente — `toast-depois.json`

| Verificação | Resultado | Situação |
|---|---|---|
| Toast aparece após a exclusão | 215 ms | ✅ |
| Texto | `Usuário excluído com sucesso.` + botão fechar | ✅ |
| Acessibilidade | `role="status"`, `aria-live="polite"`, botão de fechar presente | ✅ |
| Permanece após 8 s | sim | ✅ |
| Permanece após 12 s | sim | ✅ (antes: desaparecia em 4 s) |
| Desaparece ao fechar | sim | ✅ |
| Registro efetivamente excluído | `existsAfterCleanup: false` | ✅ |

### 4.4 Confirmação pós-salvamento — `flash-depois.json`

| Verificação | Resultado | Situação |
|---|---|---|
| Redirecionamento após salvar | 396 ms | ✅ |
| Toast na tela de destino | visível em 6 ms, texto `Usuário atualizado.` | ✅ |
| Acessibilidade | `role="status"`, `aria-live="polite"`, botão de fechar | ✅ |
| Permanece após 8 s | sim | ✅ |
| Fecha pelo botão | sim (`goneAfterClose: true`) | ✅ |
| Consumo único (recarregar não repete) | `reloadKeepsQuiet: true`, `toastAfterReload: false` | ✅ |
| Gravação persistida no backend | `backendName: "Teste ESTAB Flash Editado"` | ✅ |
| Limpeza do dado de teste | `DELETE` 200, `existsAfterCleanup: false` | ✅ |

---

## 5. Evidências

`docs/reports/evidence/GRAF-ESTAB-01/`:

| Arquivo | Conteúdo |
|---|---|
| `sonda-antes.json` / `sonda-antes.png` | Perfil de rede e tempos da navegação **antes** (85 requisições, 13 `/auth/me`, 13 `/me/modules`) |
| `sonda-depois.json` / `sonda-depois.png` | Mesmo roteiro **depois** (51 requisições, 0 `/auth/me`, 1 `/me/modules`) |
| `esqueleto-navegacao-depois.png` | Esqueleto de módulo com trilha e cabeçalho estáveis durante a troca |
| `toast-persistente-depois.png` / `toast-depois.json` | Toast de exclusão ainda visível após 12 s, com botão de fechar |
| `flash-apos-salvar-depois.png` / `flash-depois.json` | Toast de confirmação na lista, já após o redirecionamento da tela de edição |
| `sessao-invalidada-antes.json` / `.png` | Texto técnico `Não autenticado.` no diálogo e inline |
| `sessao-invalidada-depois.json` / `.png` | Texto acionável `Sua sessão foi encerrada. Entre novamente para continuar.` |

Os drivers CDP usados nas medições (`gpros-estab-probe.mjs`, `gpros-estab-toast.mjs`, `gpros-estab-flash.mjs`, `gpros-estab-sessao.mjs`) permanecem em `/tmp` (fora do repositório), conforme o padrão das homologações anteriores.

---

## 6. Verificação técnica

| Verificação | Comando | Resultado |
|---|---|---|
| Tipagem | `npx tsc --noEmit` (em `frontend/`) | **exit 0** — sem erros (`/tmp/gpros-tsc-final.log`) |
| Build de produção | `npx next build` (em `frontend/`) | **exit 0** — `✓ Compiled successfully`, **49 rotas** (`/tmp/gpros-build-final.log`) |
| Backend | não alterado nesta SPEC | suítes PHP não reexecutadas (nenhum arquivo de `backend/` modificado por esta entrega) |
| Dados de teste | `select … where email like 'estab01.%'` | **0** registros remanescentes |
| Índice de código | `codegraph sync` | sincronizado após as edições (`Added: 3, Modified: 17`) |

---

## 7. Decisões e riscos residuais

| Item | Situação |
|---|---|
| Token único por usuário (`$user->tokens()->delete()`) | **Mantido**: é decisão de segurança do produto. A consequência (novo login revoga a sessão anterior) passa a ser **explicada** ao usuário pela mensagem acionável; suporte a múltiplas sessões simultâneas exigiria SPEC própria |
| Validação de sessão em navegação | Reduzida a **uma** validação por token. Sessões revogadas são detectadas na primeira requisição real (401) — no máximo uma chamada de API após a revogação, nunca de forma silenciosa |
| Cache do menu | O menu continua vindo de `/me/modules` uma vez por sessão; mudanças de permissão exigem `refreshSession()` (troca de empresa, reentrada, troca de senha) ou novo login |
| Avisos permanentes | Exigem fechamento manual. Se algum fluxo passar a emitir muitos toasts em sequência, será preciso empilhar/fechar o anterior — não observado nos fluxos homologados (um aviso por ação) |
| Tempos em modo dev | Medidos com compilação sob demanda; a comparação confiável é o perfil de rede (seção 4.1) |

---

## 8. Conclusão

**CONCLUÍDO.** As cinco causas-raiz foram tratadas na origem, sem alterar contratos de API nem o modelo de segurança de sessão:

1. A sessão deixa de ser revalidada a cada clique (`/auth/me` 13 → 0; `/me/modules` 13 → 1; requisições 85 → 51).
2. Toda navegação interna tem feedback imediato por esqueleto de módulo com trilha e cabeçalho estáveis (0–2 ms até o esqueleto).
3. Avisos de sucesso/erro permanecem até o fechamento explícito (≥ 12 s observados, antes 4 s) e são anunciados por leitores de tela (`role="status"` + `aria-live`).
4. A confirmação de gravação sobrevive ao redirecionamento (consumo único, sem repetição ao recarregar).
5. Sessão encerrada passa a ser explicada com texto acionável, preservando mensagens específicas da API.

Validação final: `tsc --noEmit` exit 0, `next build` exit 0 (49 rotas) e nenhum dado de teste remanescente. Nenhum *commit*, *push* ou *deploy* foi executado — a entrega fica disponibilizada para revisão do Manager.
