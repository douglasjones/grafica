# GRAF-COM-B1-FE-01 — evidências de execução

**Fase:** GRAF-COM-B1-FE-01 (frontend do workspace de configuração do item)
**Produto:** GPROS Gráfica · **Data:** 17 de novembro de 2026
**HEAD:** `20e2c6b` · **Commit nesta rodada:** não · **Push/deploy:** não

Comandos executados em `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica/frontend`.
Os arquivos brutos (`.log`) ficam na máquina e **não** são versionados (`*.log` no
`.gitignore`); abaixo está o recorte fiel do que foi impresso.

---

## E-01 — Testes de unidade do núcleo da configuração

```
$ npm run test:item-configuration
(node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/itemConfiguration.test.mjs)

1..45
# tests 45
# suites 0
# pass 45
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Casos: `P1`–`P16` (payload substitutivo de `POST`/`PUT`), `D1`–`D8` (escala
decimal, vírgula, separador de milhar, formatação pt-BR), `I1`–`I4`
(`CB1-E05` → formulário), `E1`–`E8` (leitura de `403`/`404`/`409`/`422` e
ancoragem de `choices.<índice>`), `S1`–`S9` (habilidades, motivos de bloqueio,
rótulos).

## E-02 — Regressão do núcleo do Super Agente (mesmo runner)

```
$ npm run test:super-agent
# tests 81
# pass 81
# fail 0
```

Suíte pré-existente do `frontend` — não regrediu com a nova suíte nem com o
script novo em `package.json`.

## E-03 — Verificação de tipos

```
$ npx tsc --noEmit
TSC_EXIT=0
(0 bytes de saída)
```

## E-04 — Build de produção (`next build`)

```
▲ Next.js 14.2.3
 ✓ Compiled successfully
   Linting and checking validity of types ...
 ✓ Generating static pages (41/41)
...
├ ƒ /configuracoes-comerciais/[id]       583 B           129 kB
├ ○ /configuracoes-comerciais/nova       559 B           129 kB
├ ○ /catalogo                            6.44 kB         152 kB
BUILD_EXIT=0
```

**51 rotas** no total (49 antes desta entrega; as **duas** novas são as do
workspace). Nenhum aviso ou erro de ESLint/tipos no log. O lint roda **dentro**
do build (`Linting and checking validity of types`); `npx next lint` avulso foi
abandonado porque abre prompt interativo de configuração inicial neste
repositório e não termina sem entrada.

O build foi **reexecutado no estado final** dos arquivos, depois das últimas
edições da tela (aviso de item indisponível e `ContextualBreadcrumbBar` no ramo
de acesso restrito), com o mesmo resultado:

```
$ npx next build            # /tmp/fe01-build-final.log
 ✓ Compiled successfully
   Linting and checking validity of types ...
 ✓ Generating static pages (41/41)
├ ƒ /configuracoes-comerciais/[id]       583 B           129 kB
├ ○ /configuracoes-comerciais/nova       559 B           129 kB
BUILD_EXIT=0
(51 rotas · 0 avisos)
```

## E-05 — Controle negativo 1 (limite de texto mutado)

Mutação em `lib/itemConfiguration.ts`: `MAX_TEXT_LENGTH = 255` → `10`.

```
$ npm run test:item-configuration
not ok 1 - P1: criação envia o payload completo com a medida na escala de 4 casas
# tests 45
# pass 44
# fail 1
NC1_EXIT=1
```

Restauração conferida:

```
$ shasum -a 256 lib/itemConfiguration.ts
d721bd8ab7cf561e3ba5f6d332d878f38039a237d61c23009371e63f64c74fb3  lib/itemConfiguration.ts
$ diff -q /tmp/fe01-itemConfiguration.bak lib/itemConfiguration.ts
RESTORED_NC1
```

## E-06 — Controle negativo 2 (`padDecimal` removido da medida)

Mutação: `return { value: padDecimal(candidate, 4), error: null }` →
`return { value: candidate, error: null }` em `parseMeasureInput`.

```
$ npm run test:item-configuration
not ok 1  - P1: criação envia o payload completo com a medida na escala de 4 casas
not ok 18 - D2: vírgula decimal é aceita e normalizada para o ponto do contrato
not ok 20 - D4: quinta casa decimal e sete dígitos inteiros são recusados
# tests 45
# pass 42
# fail 3
NC2_EXIT=1
```

Restauração conferida: mesmo SHA-256 (`d721bd8a…4fb3`), `diff` vazio,
`RESTORED_NC2`.

## E-07 — Controle negativo 3 (ancoragem do `choices.<índice>`)

Mutação: `submittedAttributeIds[Number(match[1])]` → `submittedAttributeIds[0]`
em `mapChoiceFieldErrors`.

```
$ npm run test:item-configuration
not ok 33 - E5: `choices.<índice>` é ancorado no atributo submetido naquela posição
not ok 34 - E6: `choices` sem índice e índice fora do payload não são mapeados
# tests 45
# pass 43
# fail 2
NC3_EXIT=1
```

Restauração conferida: mesmo SHA-256, `diff` vazio, `RESTORED_NC3`.

## E-08 — Estado final após as três mutações

```
$ npm run test:item-configuration
# tests 45
# pass 45
# fail 0
POSTNC_EXIT=0

$ npx tsc --noEmit
TSC_EXIT=0
(0 bytes de saída)
```

## E-09 — Contrato do servidor conferido no código (não presumido)

`backend/app/Modules/Commercial/Routes/api.php`:

```
116: Route::prefix('api/v1/commercial/configurations')
119:     Route::get('/permissions', [ItemConfigurationController::class, 'permissions'])
122:     Route::get('/options',     [ItemConfigurationController::class, 'options'])
125:     Route::get('/',           [ItemConfigurationController::class, 'index'])
128:     Route::post('/',          [ItemConfigurationController::class, 'store'])
131:     Route::get('/{id}',       [ItemConfigurationController::class, 'show'])
135:     Route::put('/{id}',       [ItemConfigurationController::class, 'update'])
143:     Route::post('/{id}/preview', ...)   ← CB1-E07, fora do escopo desta entrega
147:     Route::post('/{id}/copy',    ...)   ← CB1-E08, fora do escopo desta entrega
```

`QuoteItemConfigurationPresenter::paginated()` devolve `data` + `meta`
(`current_page`/`per_page`/`total`/`last_page`/`from`/`to`) e `options()`
devolve por item `id`, `code`, `name`, `unit`, `unit_label`, `technical_sheet`,
`active_versions_count` e `attributes` — exatamente o que
`lib/itemConfiguration.ts` declara e o serviço consome.

## E-10 — Árvore de trabalho ao final

```
$ git status --porcelain frontend
 M frontend/app/(main)/catalogo/page.tsx          ← alterado nesta entrega
?? frontend/app/(main)/configuracoes-comerciais/  ← criado nesta entrega
?? frontend/lib/itemConfiguration.ts              ← criado nesta entrega
?? frontend/services/itemConfigurationService.ts   ← criado nesta entrega
?? frontend/tests/                                ← criado nesta entrega (+ suítes herdadas)
 M frontend/package.json                          ← script novo de teste

$ git diff --numstat frontend/app/(main)/catalogo/page.tsx frontend/package.json
44  3  frontend/app/(main)/catalogo/page.tsx
 3  1  frontend/package.json
```

As demais entradas `M`/`??` do `frontend/` são **herdadas** de entregas
anteriores não commitadas (fichas técnicas R13 F2/F3, super-agent,
`ui-kit.css`) e não foram tocadas nesta fase.

**Contenção de escopo (medida):**

```
$ git status --porcelain backend | awk '{print $1}' | sort | uniq -c
  32 ??
  21 M            ← todas herdadas; nenhuma criada/alterada nesta fase

$ find backend -type f -newermt '2026-11-17 00:00:00' \
      -not -path '*/vendor/*' -not -path '*/storage/*' -not -path '*/node_modules/*'
backend/app/Support/Provisioning/SuperAdminCredentials.php         (08:24:22)
backend/app/Console/Commands/CreateSuperAdminCommand.php           (08:24:24)
backend/tests/Feature/CreateSuperAdminCommandTest.php             (08:14:11)
backend/.phpunit.result.cache                                      (08:27:53)

$ ls -lT frontend/lib/itemConfiguration.ts frontend/tests/itemConfiguration.test.mjs \
         "frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx" \
         "frontend/app/(main)/catalogo/page.tsx" frontend/package.json
Nov 17 10:47:57  frontend/app/(main)/catalogo/page.tsx
Nov 17 11:00:05  frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx
Nov 17 10:59:12  frontend/tests/itemConfiguration.test.mjs
Nov 17 10:59:27  frontend/package.json
Nov 17 11:07:05  frontend/lib/itemConfiguration.ts   (restauração do NC-3, SHA estável)
```

Os quatro arquivos do `backend/` com data de hoje têm mtime de **08:14–08:27**,
anteriores ao início desta fase (**10:47**), e não são desta entrega. Nenhum
controller, request, rota, model, migration, seeder, `composer.json`,
dependência ou arquivo de infraestrutura foi tocado por esta fase.

