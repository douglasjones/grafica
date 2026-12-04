# TAREFA 16 — evidências (seletor de produto legível + quantidade na unidade)

Branch: `feat/comercial-tela-orcamento` · Rodada: **04/12/2026** · Escopo: **frontend apenas**
(`frontend/lib/commercialQuote.ts`, `frontend/app/(main)/orcamentos/page.tsx`,
`frontend/tests/commercialQuoteProductOption.test.mjs`, `frontend/package.json`).
Nenhuma migration, nenhum endpoint, nenhuma regra de negócio nova: só o texto que o
operador lê e a busca que ele faz.

## 0. O que a tarefa pedia

1. As opções do seletor de **Produto** deixam de mostrar código interno/situação do
   cadastro e passam a mostrar algo que ajude a escolher: a **medida cadastrada** e o
   **identificador** da configuração.
2. O campo de **quantidade** deixa de ter rótulo/dica genéricos e passa a nomear a
   **unidade do produto**, com exemplo do que digitar.
3. Prova: **testes automatizados** + **capturas 1600 × 913** mostrando as três situações
   reais do ambiente de desenvolvimento, num **commit próprio** (sem push).

## 1. Ambiente da prova

| Item | Valor |
| --- | --- |
| Aplicação | `http://127.0.0.1:8090` (frontend Next + API Laravel) |
| Navegador | Chrome headless via CDP (`/json/version`), sessão por **login real** |
| Viewport | **1600 × 913** (`deviceScaleFactor: 1`) |
| Roteiro | `docs/reports/evidence/TAREFA-16/gpros-t16-formulario.mjs` |
| Saída bruta | `t16-formulario.json` + `t16-formulario-run.txt` (log integral) |
| Dados | **nenhuma escrita**: contadores do banco iguais antes/depois (§8) |

Todas as expectativas do roteiro são **derivadas do payload da API**
(`GET /api/v1/commercial/configurations?per_page=100&exclude_archived=1`), nunca do que a
tela desenhou — o inventário de opções renderizadas é comparado com o inventário calculado
a partir da resposta da API (§4). E-mail e CPF não aparecem em nenhuma saída; senha nunca é
impressa (`maskSensitive`).

## 2. Régua da rodada (o que a API publicou)

```
GET /api/v1/commercial/configurations?per_page=100&exclude_archived=1   → 200
meta.total = 15   |   itens devolvidos = 15   |   com item de catálogo = 15
```

Antes: a primeira tentativa usou `per_page=200` e a API respondeu **422** — o teto do
recurso é `ItemConfigurationService::MAX_PER_PAGE`. O roteiro passou a espelhar exatamente a
chamada que a tela faz (`per_page=100`) e a asserção “a página cobre o total publicado
(nada truncado)” garante que 15 = 15.

## 3. O que o operador lia — e o que passou a ler

| Situação | Antes (metadado da opção) | Depois |
| --- | --- | --- |
| Letreiro com medida | `HML04B-LUM · Rascunho` (8×, idêntico) | `0,9 × 0,5 m · #6` … `0,85 × 0,45 m · #18` |
| Cartão sem medida | `HML04B-CAR · Rascunho` (6×, idêntico) | `sem medida cadastrada · #1` … `· #12` |
| Placa ACM sem medida | `HML04B-ACM · Rascunho` | `sem medida cadastrada · #570` |

O rótulo continua sendo o **nome do produto** (é o que o vendedor reconhece); o metadado
carrega o que distingue duas configurações do mesmo produto — a medida real — e o `#id`,
que permite citar a escolha (“usei a #16”) sem repetir o nome. Código interno, situação do
cadastro e a palavra “rascunho” **saíram** do seletor.

## 4. Textos exatos — inventário completo (15 configurações)

Lido do painel aberto e conferido contra a API (`renderedOptions` × `expectedOptions`,
ordem incluída — 8 asserções em F3).

| # | Rótulo (produto) | Metadado (medida · id) |
| --- | --- | --- |
| 1 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #1` |
| 8 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #8` |
| 9 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #9` |
| 10 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #10` |
| 11 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #11` |
| 12 | Cartao de visita 4/4 - impressao digital (04.B) | `sem medida cadastrada · #12` |
| 6 | Letreiro luminoso em LED (04.B) | `0,9 × 0,5 m · #6` |
| 7 | Letreiro luminoso em LED (04.B) | `0,9 × 0,5 m · #7` |
| 13 | Letreiro luminoso em LED (04.B) | `0,9 × 0,5 m · #13` |
| 14 | Letreiro luminoso em LED (04.B) | `0,9 × 0,5 m · #14` |
| 15 | Letreiro luminoso em LED (04.B) | `0,9 × 0,5 m · #15` |
| 16 | Letreiro luminoso em LED (04.B) | `0,85 × 0,45 m · #16` |
| 17 | Letreiro luminoso em LED (04.B) | `0,85 × 0,45 m · #17` |
| 18 | Letreiro luminoso em LED (04.B) | `0,85 × 0,45 m · #18` |
| 570 | Placa ACM 3mm sob medida (04.B) | `sem medida cadastrada · #570` |

Ordenação: nome com `localeCompare('pt-BR', { sensitivity: 'base' })` (sem caixa nem
acento) e, no empate, **id crescente** — daí o cartão (ids 1…12) antes do letreiro (6…18) e
o letreiro `0,9 × 0,5` antes de `0,85 × 0,45`. O desempate por data de criação continua
existindo como rede de segurança, mas **não entra** em nenhum caso real (o metadado tem o
`#id`, logo duas opções nunca ficam idênticas).

Medida ausente é **dita**, não maquiada: `sem medida cadastrada` (medida só existe com
largura **e** altura publicadas e positivas).

## 5. Quantidade: rótulo e dica na unidade do produto

| Unidade publicada (`CatalogItem::UNITS`) | Rótulo do campo | Dica (form-hint) |
| --- | --- | --- |
| `square_meter` | **Área total (m²)** | Digite a área total em m², com até 4 casas decimais (uma placa de 1,08 m² → 1,08). |
| `linear_meter` | **Comprimento (m)** | Digite o comprimento em metros, com até 4 casas decimais (uma faixa de 2,5 m → 2,5). |
| `thousand` | **Quantidade (milheiros)** | Digite a quantidade em milheiros, com até 4 casas decimais (dois milheiros → 2). |
| `unit` | Quantidade | Digite a quantidade de unidades, com até 4 casas decimais (três placas → 3). |
| `service` | Quantidade | Digite a quantidade de serviços, com até 4 casas decimais (um serviço executado → 1). |
| *(nenhum produto)* | Quantidade | Na unidade do produto, com até 4 casas decimais. *(texto anterior, mantido)* |

Observado na tela, nas três situações provadas (§6): `Quantidade` + dica de unidades
(letreiro), **Área total (m²)** (placa ACM) e **Quantidade (milheiros)** (cartão).
`linear_meter` **não existe** no cadastro de desenvolvimento — o caminho é coberto pelo
teste unitário (§7), não por captura.

## 6. Capturas (1600 × 913)

| Arquivo | Momento | Rótulo/dica da quantidade no print |
| --- | --- | --- |
| `t16-01-letreiro-seletor-aberto.png` | Letreiro escolhido, **menu aberto** com as 8 medidas | `Quantidade` + dica de unidades |
| `t16-02-placa-acm.png` | Placa ACM 3mm sob medida (04.B) — sem medida | `Área total (m²)` + dica de m² |
| `t16-03-cartao-visita.png` | Cartao de visita 4/4 (04.B) — 6 configurações | `Quantidade (milheiros)` + dica de milheiros |

Cada captura é acompanhada de asserção de visibilidade e de **geometria**: rótulo e dica
dentro do viewport (`labelInViewport` / `hintInViewport`) e o campo de quantidade **não
coberto** pelo painel aberto (`inputUncovered: true`) — o menu do seletor abre para baixo e
não esconde a quantidade (rótulo a 395 px; menu a partir de 511 px).

## 7. Testes automatizados, tipagem e build

| Comando | Resultado |
| --- | --- |
| `node --test tests/commercialQuoteProductOption.test.mjs` | **11 testes / 11 OK** (arquivo novo) |
| `npm run test:commercial-quote` | **92 testes / 92 OK** (inclui os 11 novos; antes 81) |
| `npx tsc --noEmit` | exit **0** |
| `npm run build` | exit **0** |

Cobertura do teste novo: medida publicada → `0,85 × 0,45 m`; medida ausente/inválida →
`sem medida cadastrada`; metadado `medida · #id`; opção sem código interno nem situação;
ordem por nome e desempate por id; 15 configurações reais → 15 metadados distintos;
desempate por data **só** em colisão real; configuração sem item de catálogo não vira
opção; rótulo da quantidade por unidade (TAREFA 15 travada); dica por unidade; e “toda
unidade conhecida tem dica própria”.

## 8. Higiene da rodada

| Verificação | Resultado |
| --- | --- |
| Escritas inesperadas (qualquer método não seguro fora do login) | **0** |
| Chamadas de API observadas | 17 (`GET /health`, `POST /auth/login`, `GET /me/modules`, `GET /auth/me`, `GET /commercial/configurations` ×7) |
| Erros de console | **0** |
| Contadores do banco (SELECT antes/depois) | `quotes 26→26`, `items 36→36`, `cost_snapshots 41→41`, `price_snapshots 41→41`, `configurations 15→15` |
| Varredura de segredos (`seg-higiene-scan.mjs`) | `HEAD` (antes): 1798 arquivos varridos, **0 achados** · árvore deste commit: 1806 arquivos varridos, **0 achados** |

## 9. Regressão das entregas anteriores (TAREFA 15)

Os dois roteiros da TAREFA 15 dependiam do texto antigo e foram **atualizados, não
afrouxados**, e reexecutados:

| Roteiro | Antes | Depois |
| --- | --- | --- |
| `TAREFA-15/gpros-t15-formulario.mjs` | 40/43 | **43/43 OK** |
| `TAREFA-15/gpros-t15-qa.mjs` | 90/90 | **90/90 OK** (orçamento #105, total `R$ 970,64` = API) |

Mudanças nos roteiros (nada no produto):

1. `gpros-t15-formulario.mjs` — as asserções “as 8 opções têm o mesmo metadado” viraram
   “cada opção traz a própria medida + `#id`” **e** “as 8 descrições são distintas” (mais
   estrito que antes); no cartão, “6 opções com o mesmo metadado” virou “6 identificações
   próprias + 6 descrições distintas + todas dizem `sem medida cadastrada`”.
2. `gpros-t15-qa.mjs` — a escolha da configuração passou a buscar pelo **nome do produto**
   (o código interno `HML04B-ACM` deixou de existir na tela) e continua escolhendo pelo
   **id exato** da opção. O restante do roteiro (medidas, prévia, total, descarte) não mudou.

Logs: `TAREFA-15/t15-formulario-rerun-t16.txt`, `TAREFA-15/t15-qa-rerun-t16.txt`.
Observação: o `gpros-t15-qa.mjs` **grava por projeto** (cria e descarta um orçamento) —
`quotes 26→27`, `items 36→38`; é o comportamento herdado do roteiro da TAREFA 15, não do
T16 (cuja rodada não escreve nada, §8).

## 10. Resultado

- **F1/F2/F3 58/58 asserções, exit 0**, `allOk = true`.
- **Nenhuma** escrita, **nenhum** erro de console, banco idêntico.
- **92/92** testes do pacote de orçamento (11 novos), `tsc` e `build` limpos.
- **TAREFA 15 sem regressão** (43/43 e 90/90).

## 11. Limitações e pendências

- **T16-P01** — `linear_meter` não tem configuração no cadastro de desenvolvimento: rótulo
  `Comprimento (m)` e dica correspondente estão provados só por teste unitário, sem captura.
- **T16-P02** — o desempate “· criado em DD/MM/YYYY” é inalcançável com o metadado atual
  (`#id` sempre presente); fica como guarda, coberto por teste, sem caso real.
- **T16-P03** — o painel do seletor, aberto, cobre o bloco “Medidas (opcional)” (não a
  quantidade). É o comportamento padrão do componente, herdado; não foi alterado aqui.
- **T16-P04** — não há runner de teste de frontend para componentes React; a prova de tela é
  por roteiro CDP (mesmo padrão das tarefas anteriores).
