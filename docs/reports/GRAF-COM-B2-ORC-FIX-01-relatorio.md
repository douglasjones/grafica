# GRAF-COM-B2-ORC-FIX-01 — 404 em `/orcamentos` e entrada no menu Comercial

**Veredito: CONCLUÍDO (correção de frontend)** — o `404` relatado vinha de uma URL malformada (`/orcamentos**?utm_source=chatgpt.com`), não da rota; a lacuna real era o item **Orçamentos** ausente do agrupador **Comercial**, agora composto no frontend. Nenhuma alteração de backend, banco, migration, seeder ou dependência.

---

## 1. Causa do 404 relatado

O caminho acessado continha a sequência literal `**` no final (link copiado de uma resposta em Markdown, onde `**` é ênfase): o servidor recebeu `/orcamentos**` e respondeu `404`. Com a URL correta a rota já respondia `200` antes de qualquer alteração.

Medição no roteiro (F1): `/orcamentos**?utm_source=chatgpt.com` → **404**; `/orcamentos` → **200**; `/orcamentos?utm_source=chatgpt.com` → **200** (query não interfere). Nenhum arquivo de rota foi tocado.

## 2. Causa da ausência no menu

Duas condições combinadas, ambas de dados/serviço:

1. `modules` tem `commercial.quotes` (id 46, nível 3, sob `commercial`, id 31) com **`route = NULL`**;
2. `MenuService::getUserMenu` só publica nó de nível 3 **com rota própria**.

Resultado: o item nunca chegou em `/api/v1/me/modules` e a tela só era alcançável pela URL direta ou pelo atalho contextual do Catálogo.

## 3. Correção aplicada (somente `frontend/`)

| Arquivo | Mudança |
| --- | --- |
| `frontend/lib/quoteNavigationEntry.ts` | **novo** — `withQuoteNavigationEntry()` anexa a entrada sintética `Orçamentos` (`id: -1`, rota `/orcamentos`, slug `commercial.quotes`) ao nó `commercial` **já presente** no menu; idempotente se a API passar a publicar o item |
| `frontend/lib/navigation.ts` | nova `composeNavigation()` = `withQuoteNavigationEntry(filterNavigationItems(items))`, usada por `splitMenu` e por `findActiveNavigation` (+18/−2) |
| `frontend/app/(main)/orcamentos/page.tsx` | docblock reescrito para a seção “Por que a rota aparece no menu Comercial” |

Desenho de segurança: a entrada só é anexada quando o backend publicou o agrupador `commercial` — a mesma herança que concede `commercial.quotes` (o escopo herda do pai). A autoridade continua no servidor (`module.permission:commercial.quotes` → `403` + card restrito). Os **acessos rápidos** (`collectMenuShortcuts`) continuam lendo só o menu da API, por decisão registrada em comentário.

## 4. Evidências (navegador real, login real, 1600 × 1000)

`docs/reports/evidence/GRAF-COM-B2-ORC-FIX-01/`

- **`gpros-fix01-qa.mjs` → `fix01-qa.json`: 30/30 asserções, `failed: 0`, exit 0**
  - **F1** (4/4) causa do 404: `404` com `**`, `200` sem `**` e com query; `route` do escopo segue `NULL`;
  - **F2** (8/8) menu: agrupador **Comercial** expandido, link **/orcamentos** único, rótulo *Orçamentos*, itens *Clientes* e *Catálogo* preservados;
  - **F3** (7/7) clique no menu → `/orcamentos` com **navegação de cliente** (`sameDocument: true`), sem recarregar a página;
  - **F4** (3/3) URL direta → `200` e tela renderizada;
  - **F5** (5/5) consulta do orçamento existente `#1` (`200`, cliente *Douglas Jones Lopes`) — somente leitura;
  - **F6** (3/3) contenção: `unexpectedWrites: 0`, nenhum `404` de API, `consoleErrors: 0`.
- **`gpros-fix01-negativo.mjs` → `fix01-negativo.json`: 7/7, exit 0** — controle negativo: interceptando **só a resposta** de `/me/modules` e removendo o nó `commercial`, o agrupador e o item desaparecem (menu continua com *Meu Trabalho*, *Recursos produtivos*, *ADM SaaS*); desligada a interceptação e recarregada a página, ambos voltam. Prova que a entrada **não** é incondicional.
- Capturas: `01-menu-comercial.png`, `02-orcamentos-pelo-menu.png`, `03-url-direta.png`, `04-orcamento-consultado.png`, `05-negativo-sem-comercial.png`, `06-restaurado-com-comercial.png`; logs `fix01-run.log`, `fix01-negativo-run.log`.
- `tsc --noEmit` no `frontend/`: **exit 0**.

## 5. Contenção

Nenhum arquivo de `backend/`, migration, seeder, `composer.json`/`package.json`, rota ou dependência alterado; nenhuma escrita de negócio na rodada (orçamento apenas consultado); sem commit, push, deploy ou build de produção. `git status` da fase: `frontend/lib/navigation.ts` (M), `frontend/lib/quoteNavigationEntry.ts` (novo), `frontend/app/(main)/orcamentos/page.tsx` (docblock) e a pasta de evidências.

## 6. Pendências

- **FIX01-P01** — correção durável no dado: dar `route` a `commercial.quotes` (migration/seed) faria o item vir da API; a composição no frontend deixa de ser necessária e continua **sem duplicar** quando isso ocorrer.
- **FIX01-P02** — `/me/modules` segue sem o item: qualquer consumidor do menu fora deste shell (integrações, relatórios) não vê Orçamentos.
- **FIX01-P03** — a entrada não aparece nos **acessos rápidos** do shell (decisão registrada; coberto pelo atalho do Catálogo).
- **FIX01-P04** — submenu só existe no DOM com o agrupador expandido (comportamento padrão da `Sidebar`); roteiros futuros devem expandir antes de ler, como este faz.
