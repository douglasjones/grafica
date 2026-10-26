# GRAF-UI-02.2 — Relatório de execução

**Produto:** GPROS Gráfica
**Entrega:** Navegação contextual a partir de "Meu Trabalho"
**Data:** 20/10/2026
**Status:** Implementado e validado
**Escopo da etapa:** 02.2 apenas (02.3 não iniciada)

---

## 1. Objetivo entregue

Os atalhos de **Meu Trabalho** para **Usuários** e **Configurações** passam a abrir as telas de destino com a origem contextual declarada (`?from=%2Fmeu-trabalho`). Quando — e somente quando — a origem é válida e autorizada, essas telas exibem, junto ao breadcrumb existente, uma ação discreta **"Voltar para Meu Trabalho"**.

Fora desse fluxo, nada muda: acesso direto pela URL, pelo menu lateral, por favoritos ou pelo histórico continua exatamente como antes, sem qualquer retorno contextual.

---

## 2. Arquivos efetivamente alterados

### 2.1 Criados

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `frontend/lib/contextualNavigation.ts` | 51 | Fonte única da origem contextual, allowlist de destinos e validação do retorno |
| `frontend/components/layout/ContextualBreadcrumbBar.tsx` | 39 | Linha de navegação: breadcrumb existente + retorno discreto condicional |
| `frontend/components/layout/ContextualBreadcrumbBar.module.css` | 57 | Estilos do componente (tokens `--gpros-*`, responsividade, foco visível) |

### 2.2 Modificados

| Arquivo | Alteração realizada |
| --- | --- |
| `frontend/app/(main)/meu-trabalho/page.tsx` | import de `withContextualOrigin` e uso no `href` do card de atalho (1 ponto de uso) |
| `frontend/app/(main)/usuarios/page.tsx` | `Suspense` + `useSearchParams()`; leitura de `from`; breadcrumb substituído por `ContextualBreadcrumbBar` |
| `frontend/app/(main)/configuracoes/page.tsx` | leitura de `from` a partir do `searchParams` já existente; breadcrumb substituído por `ContextualBreadcrumbBar` |

> **Preservação de alterações locais:** `configuracoes/page.tsx` e `meu-trabalho/page.tsx` já continham alterações locais não commitadas (aba "Módulos", ajustes de `DataGrid`, página nova de Meu Trabalho). Todas foram mantidas; a intervenção desta etapa nesses arquivos é estritamente a descrita acima.

### 2.3 Não alterados (confirmado)

Backend, banco, migrations, permissões, `navigation.ts`, `Sidebar`, `AppHeader`, `PageHeader`, design system, `authRedirect.ts`, dependências (`package.json` intacto), Docker/compose e demais projetos.

---

## 3. Implementação

### 3.1 `lib/contextualNavigation.ts`

- `CONTEXTUAL_ORIGIN_MEU_TRABALHO = '/meu-trabalho'` — origem única desta etapa.
- `CONTEXTUAL_ORIGIN_TARGETS = new Set(['/usuarios', '/configuracoes'])` — allowlist por **rota exata**; subrotas (`/usuarios/[id]`, `/usuarios/novo`, `/configuracoes/cnpj/...`) nunca herdam o parâmetro.
- `withContextualOrigin(route)` — devolve `rota?from=%2Fmeu-trabalho` somente para destinos da allowlist; qualquer outra rota é devolvida intacta.
- `resolveContextualOrigin(from)` — retorna `/meu-trabalho` apenas quando o parâmetro é (a) caminho interno seguro segundo `isSafeInternalPath` e (b) **exatamente** a origem autorizada. Caso contrário retorna `null` e o retorno não é renderizado.
- `isSafeInternalPath` foi **reaproveitado sem nenhuma modificação** de `lib/authRedirect.ts`; o comportamento do login permanece inalterado.

### 3.2 `ContextualBreadcrumbBar`

- Componente cliente que recebe `breadcrumb` (texto já usado na tela) e `origin` (valor bruto de `?from=`).
- Mantém o markup `.breadcrumb` existente e acrescenta, à direita, um `Link` do Next para a origem validada.
- Sem `router.back()`: o retorno é determinístico e não depende do histórico do navegador.
- Ícone `ArrowLeftIcon` (Heroicons já utilizado no projeto) com `aria-hidden="true"`; o texto acessível é o próprio rótulo do link.
- Quando `origin` é inválido/ausente, o componente renderiza somente o breadcrumb — idêntico ao estado anterior.

### 3.3 Integração nas telas

- **Meu Trabalho:** `href={withContextualOrigin(shortcut.route)}`. O atalho para qualquer rota fora da allowlist continua apontando para a rota limpa.
- **Usuários:** a página passou a ser exportada por `UsuariosPageWrapper`, que aplica `<Suspense>` ao conteúdo — exigência do Next.js 14.2.3 para `useSearchParams()` em página estática. O fallback segue o padrão já usado em Configurações.
- **Configurações:** `from` é lido do `searchParams` já existente; `handleTabChange` já clonava a query string, portanto o parâmetro sobrevive à troca de abas sem alteração de lógica.

### 3.4 Comportamento visual

- Desktop: breadcrumb à esquerda, retorno discreto alinhado à direita na mesma linha; altura de 32 px.
- Até 768 px: alvo de toque de 36 px; em 390 px, quando não couber na mesma linha, o retorno quebra para a própria linha, alinhado à esquerda.
- Cores/tipografia via tokens (`--gpros-text-secondary`, `--gpros-brand-primary`, `--gpros-font-size-sm`, `--gpros-space-*`, `--gpros-radius-sm`), sem introduzir valores avulsos de design system.
- Foco por teclado: anel `2px solid` na cor da marca com `outline-offset: 2px`.
- O respiro vertical anterior do breadcrumb foi transferido para a linha (`.row`), com o mesmo valor de 16 px — nenhuma alteração de ritmo vertical além dos 16 px de deslocamento causados pela altura do próprio alvo de toque.

---

## 4. Validação executada

### 4.1 TypeScript e build

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Tipagem | `npx tsc --noEmit` (em `frontend/`) | **exit 0**, sem erros |
| Build de produção | `npm run build` (em `frontend/`) | **exit 0** em Next.js 14.2.3 |

Trecho relevante do build:

```
├ ○ /configuracoes                       13.1 kB         132 kB
├ ○ /meu-trabalho                        5.17 kB         127 kB
├ ○ /usuarios                            7.89 kB         123 kB
+ First Load JS shared by all            87.1 kB
```

Nenhum aviso de `useSearchParams`/Suspense no build. `/usuarios` permanece estática, com a leitura de query string resolvida no cliente dentro da boundary de `Suspense` — mesmo padrão já existente em `/configuracoes`.

> `npm run lint` **não foi executado como critério**: o projeto não possui configuração ESLint versionada e `next lint` entra em modo interativo de configuração inicial. A validação estática ficou coberta por `tsc`.

### 4.2 Login real e navegação

Sessão real obtida em `http://127.0.0.1:8090/login` com as credenciais de teste provisionadas em `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório; senha não transcrita neste relatório). Automação via Chrome DevTools Protocol.

| # | Cenário | Resultado |
| --- | --- | --- |
| 1 | Login com usuário administrador | Redireciona para `/meu-trabalho`; token presente (`hasToken: true`) |
| 2 | `href` dos atalhos de Meu Trabalho | `Usuários → /usuarios?from=%2Fmeu-trabalho` e `Configurações → /configuracoes?from=%2Fmeu-trabalho` |
| 3 | Atalho → Usuários | URL `.../usuarios?from=%2Fmeu-trabalho`; retorno visível, rótulo "Voltar para Meu Trabalho", `href="/meu-trabalho"` |
| 4 | Clique no retorno (Usuários) | Volta para `/meu-trabalho` |
| 5 | Atalho → Configurações | URL `.../configuracoes?from=%2Fmeu-trabalho`; retorno visível com o mesmo comportamento |
| 6 | Troca de aba em Configurações (CNPJs) | URL `?from=%2Fmeu-trabalho&tab=cnpjs`; `from` preservado e retorno continua visível |
| 7 | Clique no retorno (Configurações) | Volta para `/meu-trabalho` |
| 8 | Acesso direto a `/usuarios` | Sem retorno contextual (`hasBack: false`), título "Usuários" |
| 9 | Acesso direto a `/configuracoes` | Sem retorno contextual (`hasBack: false`), título "Configurações da Empresa" |
| 10 | Navegação pelo menu lateral (ADM SaaS → Usuários) | Abre `/usuarios` sem `from` e **sem** retorno contextual |
| 11 | Foco por teclado no retorno | `document.activeElement` no link; `:focus-visible` verdadeiro com anel `2px solid rgb(0, 63, 119)` e offset `2px` |


### 4.3 Rejeição de `from` inválido

Todos os casos abaixo foram abertos por URL e resultaram em **nenhum retorno renderizado**:

| Caso | Parâmetro testado | Retorno exibido |
| --- | --- | --- |
| Rota de autenticação | `?from=%2Flogin` | Não |
| Protocol-relative | `?from=%2F%2Fevil.com` | Não |
| URL absoluta | `?from=https%3A%2F%2Fevil.com` | Não |
| Travessia de caminho | `?from=%2Fmeu-trabalho%2F..%2Flogin` | Não |
| Outra rota interna | `?from=%2Fusuarios` | Não |
| Barra final | `?from=%2Fmeu-trabalho%2F` | Não |
| Esquema `javascript:` | `/configuracoes?from=javascript%3Aalert(1)` | Não |
| Parâmetro vazio | `?from=` | Não |
| Parâmetro repetido | `?from=%2Flogin&from=%2Fmeu-trabalho` | Não |

### 4.4 Responsividade e overflow

Medições no navegador com `?from=%2Fmeu-trabalho`:

| Viewport | Usuários: overflow horizontal | Retorno (x/y/larg/alt) | Configurações: overflow | Retorno (x/y/larg/alt) |
| --- | --- | --- | --- | --- |
| 1440×900 | Não (`1440/1440`) | 1209 / 96 / 191 / 32 | Não (`1440/1440`) | 1209 / 96 / 191 / 32 |
| 1024×800 | Não (`1024/1024`) | 793 / 88 / 191 / 32 | Não (`1024/1024`) | 793 / 88 / 191 / 32 |
| 768×900 | Não (`768/768`) | 561 / 80 / 191 / 36 | Não (`768/768`) | 561 / 80 / 191 / 36 |
| 390×844 | Não (`390/390`) | 183 / 80 / 191 / 36 | Não (`390/390`) | 16 / 104 / 191 / 36 (linha própria) |

Em todas as larguras o retorno permaneceu dentro da área de conteúdo (borda direita ≤ 1400/984/752/374), sem sobreposição ao breadcrumb e sem quebra de texto.

### 4.5 Console e erros de runtime

Nenhuma exceção, erro de console, requisição 500 ou overlay de erro do Next durante todo o roteiro validado (`consoleErrors: []`). O build de produção não emitiu erros; consta apenas o aviso pré-existente do projeto sobre `caniuse-lite` desatualizado (`npx update-browserslist-db`), sem relação com esta entrega.

### 4.6 Evidências

Arquivos gerados em `/tmp/gpros-ui-qa/` (fora do repositório):

- Capturas: `g022-1440-usuarios-com-retorno.png`, `g022-1440-configuracoes-com-retorno.png`, `g022-1440-configuracoes-tab-cnpjs.png`, `g022-1024-usuarios.png`, `g022-1024-configuracoes.png`, `g022-768-usuarios.png`, `g022-768-configuracoes.png`, `g022-390-usuarios.png`, `g022-390-configuracoes.png`.
- Dados: `g022-out.json` (roteiro completo), `g022-sidebar.json` (menu lateral e foco), `g022-spacing.json` (ritmo vertical), `g022-diag.json` (diagnóstico da ocorrência da seção 5), `g022-run2.log`.
- Build: `/tmp/gpros-build-022.log`.


---

## 5. Ocorrência técnica durante a validação (não é regressão desta entrega)

Durante a **primeira** execução do roteiro automatizado, o servidor de desenvolvimento (`next dev --turbo`) passou a responder **HTTP 500 em `/meu-trabalho`**, com `Warning: Invalid hook call` e `TypeError: Cannot read properties of null (reading 'useContext')` em `usePathname → ErrorBoundary`, além de `ModuleBuildError: ./contexts/LayoutContext.tsx:85:1` no log.

Diagnóstico:

- `/meu-trabalho` havia respondido **200 em todas as requisições anteriores** da mesma sessão, incluindo imediatamente após a alteração do `href`; `/usuarios` e `/configuracoes` continuavam em 200.
- O erro ocorre na camada de renderização de erro do Turbopack, não em código de aplicação, e não se reproduz no build de produção (`npm run build` exit 0) nem após reinício do servidor.
- Ação aplicada, restrita ao ambiente local deste projeto: `docker restart gpros_grafica_dev_frontend`. Após o restart (container iniciado às `10:39:31Z`), **não houve nenhum 500** — o último registrado é de `10:39:19Z`, anterior ao restart — e `/meu-trabalho`, `/usuarios` e `/configuracoes` responderam 200 de forma estável durante toda a reexecução completa do roteiro.
- Conclusão: estado transitório do cache do Turbopack no servidor de desenvolvimento. Nenhum ajuste de código foi necessário e nenhum arquivo do projeto foi alterado por causa disso.

---

## 6. Limitações e observações

1. **Escopo de destinos:** somente `/usuarios` e `/configuracoes` aceitam a origem contextual nesta etapa. Outros atalhos de Meu Trabalho continuam navegando sem `from`, por decisão de produto.
2. **Validação no cliente:** a origem é um parâmetro de apresentação; a exibição do link não concede acesso. As permissões de cada tela continuam sendo validadas pelos fluxos existentes (menu, guarda de rota e API).
3. **Fallback de Suspense em Usuários:** reaproveita o padrão já usado em Configurações (bloco centralizado "Carregando..."). Não foi introduzido componente novo de loading para não ampliar o escopo.
4. **Deslocamento vertical:** nas telas com retorno, o cabeçalho desce 16 px em relação ao estado sem retorno, consequência da altura mínima de 32 px do alvo de toque. O espaçamento entre a linha de navegação e o `h1` permanece 16 px nos dois estados.
5. **Subrotas:** `/usuarios/[id]`, `/configuracoes/cnpj/...` e afins não exibem retorno contextual — o comportamento fica restrito às telas aprovadas.
6. **Lint:** não há configuração ESLint no repositório; a verificação estática disponível é `tsc`.
7. **Sem commit:** nenhum `git add`, commit ou push foi executado, conforme a ordem recebida. Os arquivos permanecem como alterações locais de trabalho.

---

## 7. Conformidade com a ordem de execução

| Item da ordem | Situação |
| --- | --- |
| Criar `contextualNavigation.ts` | Concluído |
| Criar `ContextualBreadcrumbBar` + CSS Module | Concluído |
| `from` apenas nos dois atalhos autorizados | Concluído |
| Retorno contextual em Usuários e Configurações | Concluído |
| `Suspense` em Usuários | Concluído |
| Reutilizar `isSafeInternalPath` com validação exata | Concluído |
| Não alterar backend, banco, permissões ou roteamento global | Respeitado |
| Não alterar shell, menu lateral ou design system | Respeitado |
| Não adicionar dependências | Respeitado |
| Não modificar outros projetos Docker | Respeitado |
| Não descartar alterações locais | Respeitado |
| Não executar `git add`, commit ou push | Respeitado |
| Não iniciar GRAF-UI-02.3 | Respeitado — execução encerrada nesta entrega |

**Fim do relatório. Nenhuma atividade da etapa 02.3 foi iniciada.**

