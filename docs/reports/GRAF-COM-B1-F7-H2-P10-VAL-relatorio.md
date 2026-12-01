# GRAF-COM-B1-F7 / H2-P02 / P10-VAL — Prova do FIX-01 no fluxo real de `php artisan migrate`

**Fase:** GRAF-COM-B1-F7-H2-P10-VAL
**Revisão:** R0 (entrega)
**Data:** 16 de novembro de 2026
**Escopo:** provar, pelo **fluxo real de migrations** (`php artisan migrate`, sem `--path`, sem
seeder e sem `gpros:provision-core`), que o **FIX-01** elimina a falha **H2-P02/A1** — o
`migrate` numa base vazia **abortava** na migration M-A do F3 porque a raiz `commercial` não
existia. A prova roda em **schema descartável isolado**, com usuário exclusivo, inventário
independente, probe de idempotência/reativação e **limpeza obrigatória** ao final.
**Veredito:** **P10 APROVADO** — **82 checks, 0 falhas** (`VEREDITO=P10_APROVADO`): base vazia
migra do zero ao fim com **108/108** migrations em `EXIT=0`, o catálogo comercial nasce
**completo e correto** (raiz + 3 escopos), a segunda execução é **`Nothing to migrate`** com
**fingerprint idêntico**, e o probe **R6** reaplica as 3 migrations de provisionamento sobre
escopos **desativados** sem **reativar** nenhum (o defeito que o FIX-01 tinha de não
reintroduzir). **Nenhum** arquivo de produto foi alterado.

---

## §0 Controle

| Item | Situação |
| --- | --- |
| Código de produto alterado | **Não** — `git status --porcelain` idêntico antes/depois (238 → 238 entradas, `diff` vazio fora a pasta desta SPEC) |
| Migration nova | **Não** — as 108 existentes foram apenas **aplicadas** em schema descartável |
| `frontend/` | **Não tocado** |
| Dependência / `composer.json` / `package.json` | **Não** |
| Banco de desenvolvimento | **Não consultado e não alcançável** (rede de testes sem rota para ele) |
| `gpros_grafica_tests` / `gpros_grafica_f7h2` | **Somente `SELECT`** antes e depois; contagens idênticas (§5.1) |
| `gpros:provision-core` | **Não executado** (proibido nesta fase) |
| Deploy / commit / push | **Não** |
| Schema descartável | `gpros_p10_val_20261116163215` + usuário `p10val_20261116163215` — **removidos** ao final (§5.3) |
| Artefatos entregues | `docs/reports/evidence/GRAF-COM-B1-F7-H2-P10-VAL/` — `p10-val.sh` (24 KB), `p10-inventory.php` (17 KB), `README.md`, `out/` (27 arquivos, `summary.txt` + cópias `*-saida.txt` versionáveis) + este relatório |
| Proveniência do instrumento | `p10-val.sh` SHA-256 `15e87faf…a9b9a0` (mtime 13:32:05) e `p10-inventory.php` `641199e7…628505af` (mtime 13:25:41) — **ambos anteriores** ao `out/summary.txt` (mtime 13:32:38), logo a evidência corresponde **exatamente** aos instrumentos entregues |

---

## §1 Objetivo e o que exatamente estava quebrado

### §1.1 A falha H2-P02/A1 (registrada no relatório do H2)

O relatório do H2 (`docs/reports/GRAF-COM-B1-F7-H2-relatorio.md`, linha 266) registrou:

> **H2-P02 (A-1)** | `php artisan migrate` numa base vazia **aborta** na M-A do F3 (classe C)
> e só completa com `gpros:provision-core` no meio. Qualquer ambiente novo depende da receita
> `migrate → provision → migrate`.

Causa: a M-A (`2026_11_04_120000_provision_commercial_cost_scopes_navigation.php`) tratava
“raiz `commercial` ausente” como **classe C** (catálogo inconsistente ⇒ `throw`). A base vazia
é, por definição, o caso em que a raiz **ainda não existe** — e a migration que costumava
criá-la (`2026_10_20_140400_provision_commercial_catalog_navigation.php`) faz *early-return*
quando o pai não existe (`<?php $parentId = ...->where('slug','commercial')->value('id'); if
($parentId === null) return;`). Resultado: no `migrate` limpo, ninguém criava a raiz e a M-A
abortava o deploy.

### §1.2 O que o FIX-01 mudou (código sob prova)

| Ponto | Linhas | Comportamento |
| --- | --- | --- |
| Testemunhas de provisionamento | `:102-109` | `dashboard`, `adm`, `cpanel` — módulos que **só** existem depois de `CoreModuleSeeder`/`gpros:provision-core` |
| Classe B (base vazia) | `:111-117` | `modules.count() === 0` ⇒ `return`, sem log (nada a provisionar, não é erro) |
| Transação única | `:124-129` | raiz + escopos entram juntos ou nada é escrito |
| Distinção B′ × C | `:236-284` | raiz ausente **e** testemunhas ausentes ⇒ catálogo **inicial** ⇒ **cria a raiz** (`$bootstrap = 1`); raiz ausente **com** testemunhas ⇒ catálogo **provisionado** que perdeu o agrupador ⇒ `RuntimeException` com instrução (classe C preservada) |
| Atualização não estrutural | `:151-162` | no `update()` **não** entram `parent_id` nem `is_active` — R6: reaplicar não reativa nem reescreve a estrutura |
| Anomalia declarada | `:190-205` | `bootstrap === 1` ⇒ `Log::warning('gpros.provision.commercial_navigation_anomaly', ['anomalies' => ['parent_module_bootstrapped'], ...])` |
| Linha estruturada | `:207-214` | `Log::info('gpros.provision.commercial_navigation', [... 'modules_reactivated' => 0 ...])` |
| `down()` | `:297-300` | intencionalmente vazio (reversão functional por `is_active = 0`, ver §3.3/R1) |

O M-C (`2026_11_11_120100_provision_commercial_pricing_policies_permission.php`) segue o mesmo
padrão e é a terceira migration de provisionamento do catálogo comercial.

### §1.3 Pergunta que esta fase responde

> Rodando **apenas** `php artisan migrate` numa base **totalmente vazia**, o fluxo termina sem
> erro, o catálogo comercial fica completo, uma segunda execução não faz nada, e reaplicar as
> migrations de provisionamento **não** reativa escopo desativado?

Fora de escopo: suíte de testes de produto (executada só como regressão, §5.4), B2, F5/F6/F7,
`provision-core`, banco de desenvolvimento, deploy.

---

## §2 Método: isolamento em quatro camadas

Nada desta fase toca dados compartilhados. As quatro camadas foram verificadas por asserção,
não por promessa:

| Camada | Como | Prova (assertiva do harness) |
| --- | --- | --- |
| Rede | container na `gpros_grafica_tests_network`; sem DNS para dev; sonda `getent hosts` + `nc -z 127.0.0.1 3306` | `PASS rede de testes é interna (sem rota para a internet) = true` |
| Schema | `gpros_p10_val_<UTC>` criado do zero, **0 tabelas** antes de migrar | `PASS schema recém-criado está vazio (0 tabelas) = 0` |
| Credencial | usuário `p10val_<UTC>` com privilégio **só** no schema descartável (`SHOW GRANTS` filtrado) | `PASS privilégio do usuário exclusivo limitado ao schema descartável = 1` |
| Injeção de configuração | env-file temporário (`mktemp`, modo `0600`) passado como **último** `--env-file`, sobrepondo o `.env` do produto; **senha nunca em `argv`** | `overrides de conexão em arquivo temporário (schema/usuário visíveis, senha não)` — `out/run-saida.txt:32` |

Nomes proibidos como alvo são bloqueados literalmente
(`gpros_grafica_tests gpros_grafica_f7h2 gpros gpros_sanit mysql information_schema performance_schema sys`),
e o harness **aborta** se o container MySQL não estiver `healthy` ou se o schema sorteado
colidir com um nome existente.

### §2.1 Sequência executada

| Passo | Comando real | Instrumento |
| --- | --- | --- |
| 0 | guardas de isolamento + `CREATE SCHEMA`/`CREATE USER` + `GRANT` | `docker exec ... mysql` |
| 1 | estado **antes** (git status, `SELECT` nos dois bancos compartilhados) | `mysql`, `git` |
| 2 | inventário oficial de `backend/database/migrations-core` | `ls`/`wc` |
| 3 | **execução 1** — `php artisan migrate --force` em base vazia | runtime `gpros-grafica-runtime:local` |
| 4 | inventário independente pós-execução 1 | `p10-inventory.php` (SQL puro, §2.2) |
| 5 | **execução 2** — segundo `php artisan migrate --force` (idempotência) | idem |
| 6 | inventário pós-execução 2 + comparação de **fingerprint** | `p10-inventory.php` |
| 7 | **probe R6** — desativa os 3 escopos, apaga os 3 registros de `migrations` e reaplica | SQL + `migrate --force` |
| 8 | inventário pós-probe (reativação, duplicação, integridade) | `p10-inventory.php` |
| 9 | extrato dos logs de provisionamento | `grep` nos logs brutos |
| 10 | estado **depois** (bancos compartilhados, `git status`) | `mysql`, `git` |
| 11 | **limpeza** (`DROP SCHEMA`, `DROP USER`) + verificação pós-limpeza | `mysql` |
| 12 | veredito | `summary.txt` |

### §2.2 O inventário é independente do código de produto

`p10-inventory.php` **não** usa Eloquent, models, services ou o container do Laravel: abre
`PDO` com as credenciais do schema descartável e lê `information_schema` + `SELECT` direto.
Ele só é executado **dentro** do runtime porque precisa do PHP do produto; a lógica não
compartilha uma linha com as migrations. Isso evita a tautologia clássica “a migration está
certa porque o teste usa a mesma função da migration”.

O **fingerprint** é SHA-256 de nove componentes estáveis (contagens e conteúdo ordenado de
catálogo, concessões e estrutura), **sem** `updated_at`, auto-incrementos voláteis ou ordem
física de linhas — é o que permite comparar execução 1 × execução 2 sem falso positivo.

---

## §3 Resultado por execução

Resumo oficial em `out/summary.txt`: **82 checks / 0 falhas**, `VEREDITO=P10_APROVADO`,
`schema=gpros_p10_val_20261116163215`, `migrations_core=108`. Tempo total do harness:
`16:32:15Z` → `16:32:38Z` (≈ 23 s).

### §3.1 Execução 1 — base vazia, fluxo real de `migrate`

| Verificação | Resultado |
| --- | --- |
| `EXIT` do `php artisan migrate --force` | **0** |
| Migrations aplicadas | **108** (o total exato de `migrations-core`) |
| Exceções / `SQLSTATE` no log | **0** |
| `gpros:provision-core` invocado | **0** ocorrências |
| Linhas em `migrations` / duplicadas | **108** / **0** |
| Batches | **1** (base nova, esperado) |
| Tabela obrigatória ausente | **0** |
| Chaves estrangeiras declaradas / únicos | **137** / **41** |
| Módulos no catálogo | **11** (7 produtivos + raiz `commercial` + 3 escopos) |
| Catálogo comercial | **4** linhas (raiz + 3 escopos) |
| Empresas / usuários / concessões criados | **0** / **0** / **0** |
| Integridade (órfãos, nível, slug duplicado, GMP/GTP) | **0** em **12** verificações |
| Anomalia `parent_module_bootstrapped` | **1** (§3.2) |

**É esta a prova do FIX-01:** a M-A apareceu no log **concluída**
(`2026_11_04_120000_provision_commercial_cost_scopes_navigation ... 24.41ms DONE`), onde antes
ela **abortava** o `migrate` inteiro. O `migrate` seguiu adiante e aplicou as **8** migrations
restantes da família comercial — configurações de item (`2026_11_05_120000`/`0100`), regras de
efeito de custo (`120200`/`0300`), snapshots de custo (`120400`), políticas de preço
(`2026_11_11_120000`/`0100`, depois M-C), markups por item (`120200`) e snapshots de preço
(`120300`) — terminando em `EXIT=0` com **108/108**.

Estado do catálogo comercial (`out/e1-inventory.txt`):

```
module  8 | commercial                  | -          | level 2 | order 2 | route NULL | perm 1 | active 1 | Comercial
module  9 | commercial.configurations   | commercial | level 3 | order 4 | route NULL | perm 1 | active 1 | Configurações de item
module 10 | commercial.cost_rules       | commercial | level 3 | order 5 | route NULL | perm 1 | active 1 | Regras de custo
module 11 | commercial.pricing_policies | commercial | level 3 | order 6 | route NULL | perm 1 | active 1 | Políticas de precificação
```

As quatro linhas saíram **exatamente** do contrato: nível 2 na raiz, nível 3 nos escopos,
`route = NULL` nos três (escopo não publica menu, §contrato F3), `is_permissionable = 1`,
`is_active = 1` na criação.

### §3.2 A anomalia registrada é a esperada — e só uma vez

`out/e1-migrate-saida.txt:104-105`:

```json
WARNING gpros.provision.commercial_navigation_anomaly
{"migration":"M-A","anomalies":["parent_module_bootstrapped"],"modules_created":2,"modules_updated":0,"parent_module_created":1}
INFO    gpros.provision.commercial_navigation
{"migration":"M-A","modules_created":2,"modules_updated":0,"modules_reactivated":0,"parent_module_created":1}
```

`modules_created = 2` são os **dois escopos** da M-A; a **raiz** é contada à parte em
`parent_module_created = 1`. O harness exige **exatamente 1** ocorrência de
`parent_module_bootstrapped` na execução 1 (`PASS ... = 1`) e **0** nas execuções 2 e 3 — o
bootstrap acontece **uma única vez por base**, que é o objetivo do FIX-01.

### §3.3 Execução 2 — idempotência

| Verificação | Resultado |
| --- | --- |
| Saída do segundo `migrate` | `INFO Nothing to migrate.` (`out/e2-migrate-saida.txt`) |
| Migrations aplicadas (`DONE`) | **0** |
| Anomalia de bootstrap | **0** |
| Linhas em `migrations` / batches | **108** / **1** |
| Catálogo comercial | **4** linhas (nenhuma duplicada) |
| **Fingerprint SHA-256** | `a6553c1c89266acca6b0becf189fd2533f73c8afcc1091990c61a41320fc99c2` — **idêntico** ao da execução 1 |

Fingerprint igual é a prova de que a segunda passagem **não escreveu nada** no estado: nem
`name`/`order` divergente, nem concessão nova, nem linha duplicada.

### §3.4 Probe R6 — reaplicação sobre escopo desativado

O ponto que o FIX-01 **não** podia quebrar: a atualização não estrutural (`:151-162`) deixa
`is_active` de fora. O probe força o cenário:

1. `UPDATE modules SET is_active = 0` nos **3** escopos comerciais (ids 9, 10, 11) e
   `DELETE FROM migrations` dos **3** registros das migrations de provisionamento
   (`out/e3-prepare-saida.txt`: **105** restantes + `commercial\t1` + os 3 escopos com `0`);
2. roda `php artisan migrate --force` de novo ⇒ **3** migrations reaplicadas, `EXIT=0`
   (`PASS probe R6 reaplicou exatamente os 3 provisionamentos = 3`);
3. inventário (`out/e3-inventory.txt`):

| Verificação | Resultado |
| --- | --- |
| Escopos **continuam** `is_active = 0` | **3 de 3** — `PASS ... NÃO reativou escopo desativado (R6 do FIX-01) = 0` |
| Catálogo comercial duplicado | **0** (segue **4** linhas) |
| Concessões de grupo / de template criadas | **0** / **0** |
| Slug duplicado / hierarquia inconsistente | **0** / **0** |
| `parent_module_bootstrapped` | **0** (a raiz existia) |
| Fingerprint | `8803e947f20eafa629a252604b63868d10c30b8be5fceab16c84023aa309ff17` — difere do estado anterior **apenas** pelos 3 `is_active = 0`, a variável manipulada pelo probe |

**Nuance metodológica registrada:** a linha de log `"modules_reactivated":0` é um **literal**
no código (`:212`), logo comprová-la por log seria circular. O harness conta as ocorrências
(**6** provisionamentos registraram `0`) mas a assertiva **decisória** é o inventário do probe,
que lê o estado real do banco: `is_active = 0` sobrevive à reaplicação.

---

## §4 O que o `migrate` limpo produz (e o que ele **não** produz)

Base migrada só por `migrate`, sem seeder e sem `provision-core`, tem **11 módulos**:

| Grupo | Origem | Publica menu? |
| --- | --- | --- |
| `productive` + 6 funcionalidades | migrations de provisionamento produtivas (`2026_10_20_160300`, `170200`, `190500`, `2026_10_21_100600`) | sim, quando têm `route` |
| `commercial` (raiz) | **M-A / FIX-01** (`resolveParentModule`, `:236-284`) | não (`route = NULL`) |
| `commercial.configurations`, `commercial.cost_rules` | **M-A** (`:145-188`) | não (`route = NULL`) |
| `commercial.pricing_policies` | **M-C** | não (`route = NULL`) |

Consequências medidas, que precisam estar escritas para não virarem falsa expectativa de
homologação:

- **`provision_commercial_catalog_navigation` (20/out) é *no-op* em base vazia**: ela exige
  que o pai `commercial` já exista e retorna cedo quando não existe. Por isso `commercial.customers`,
  `commercial.catalog` e `commercial.categories` **não** aparecem no catálogo limpo; elas vêm do
  `CoreModuleSeeder`/`provision-core`. O FIX-01 não muda isso — apenas deixa de **abortar**.
- **Nenhuma concessão é feita em base vazia**: `managers_total = 0` (não há grupos) e
  `template_rows = 0` (não há templates), como manda o desenho da M-B. O aviso P6/P7 **não**
  dispara nesse cenário, porque os contadores são zero — não é falha silenciosa, é base vazia.
- **As testemunhas (`dashboard`, `adm`, `cpanel`) continuam ausentes** após o `migrate`
  (`commercial.testemunhas_provisionamento=ausentes`): o catálogo limpo é, por definição, o
  catálogo **inicial** — exatamente o predicado que o FIX-01 usa para permitir o bootstrap.
- **Uma base limpa não é uma base operável**: sem empresa, usuário, grupo e concessões, o
  catálogo comercial existe mas ninguém o vê. `gpros:provision-core` segue sendo o passo
  seguinte obrigatório em qualquer ambiente novo — o que o FIX-01 elimina é o **abort** no meio
  do `migrate`, não a necessidade de provisionar.

---

## §5 Prova de não interferência

### §5.1 Bancos compartilhados — intactos

Somente `SELECT`, antes e depois (`out/bancos-compartilhados-antes.txt` / `-depois.txt`):

| Banco | Tabelas | Migrations | Módulos |
| --- | --- | --- | --- |
| `gpros_grafica_tests` | 53 → **53** | 108 → **108** | 25 → **25** |
| `gpros_grafica_f7h2` | 53 → **53** | 108 → **108** | 25 → **25** |

### §5.2 Repositório — nada de produto alterado

`HEAD = 20e2c6bfea7acaf5685a3459e8d8f780c025f40c`. `git status --porcelain`: **238 → 238**
entradas durante a execução; com a pasta desta SPEC filtrada dos dois lados, `diff` **vazio**
(`PASS git status idêntico antes/depois`). Ao final da fase o total é **239**: as **238** do
estado anterior (que já incluíam a pasta de evidência desta SPEC, com os dois instrumentos) mais
**este relatório** — nenhuma entrada de `backend/`, `frontend/`, `infrastructure/` ou de
configuração aparece no diff.

### §5.3 Limpeza do ambiente descartável

`out/cleanup-saida.txt`:

```
schema_restante=
usuario_restante=
bancos_apos=gpros_grafica_f7h2 gpros_grafica_tests information_schema mysql performance_schema sys
```

Nem schema nem usuário sobreviveram; os dois bancos compartilhados continuam os únicos não
sistêmicos. A limpeza é idempotente (guarda `CLEANUP_DONE`), então uma falha no meio do
caminho não deixa lixo nem apaga duas vezes.

### §5.4 Regressão de produto (suíte oficial)

Nada em `backend/` foi alterado nesta fase, mas a suíte oficial foi reexecutada como
fechamento de garantia (`infrastructure/tests/run-suites.sh suites`):

```
unit     EXIT=0 DURATION=3s  OK (36 tests, 474 assertions)
feature  EXIT=0 DURATION=30s OK (438 tests, 7913 assertions)
full     EXIT=0 DURATION=29s OK (474 tests, 8387 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

---

## §6 Veredito

**P10 APROVADO** — `82` checks, `0` falhas, `VEREDITO=P10_APROVADO` (`out/summary.txt`).

| Pergunta | Resposta medida |
| --- | --- |
| `php artisan migrate` em base **vazia** termina sem erro? | **Sim** — `EXIT=0`, **108/108** migrations, `0` exceções |
| A falha **H2-P02/A1** reaparece? | **Não** — M-A concluiu (`24.41ms DONE`) onde antes abortava |
| A raiz `commercial` é criada? | **Sim, uma única vez** — id 8, level 2, `order` 2, `icon = commercial`, `route = NULL`, ativa; anomalia `parent_module_bootstrapped` = **1** |
| Os 3 escopos são criados? | **Sim** — ids 9/10/11, level 3, `parent_id = 8`, `route = NULL`, `is_permissionable = 1`, ativos |
| O contorno de `provision-core` ainda é necessário para migrar? | **Não** — `gpros:provision-core` **não** foi invocado nesta rodada |
| Segunda execução é inofensiva? | **Sim** — `Nothing to migrate`, `0 DONE`, **fingerprint idêntico** |
| Reaplicar as migrations **reativa** escopo desativado? | **Não** — probe R6: os 3 escopos continuam `is_active = 0`, sem duplicação (4 linhas) |
| Restou sujeira no ambiente? | **Não** — schema e usuário descartáveis removidos; bancos compartilhados e `git status` idênticos |
| Produto regrediu? | **Não** — suíte oficial `474 testes / 8.387 asserções`, `steps_failed=0` |

O **FIX-01 está provado no fluxo real**: nenhuma das 82 assertivas depende de chamar a função da
migration ou de ler o próprio log para “confirmar” a si mesma — todas leem estado de banco por
SQL independente, ou o `EXIT` do processo do artisan.

---

## §7 Achados e limites

### §7.1 Achados do instrumento (nenhum é defeito de produto)

| ID | Achado | Tratamento |
| --- | --- | --- |
| **A-1** | `information_schema` no MySQL **8.0.46** devolve nomes de coluna em **MAIÚSCULAS** e **não aceita** prepared params em `WHERE table_schema = ?` | inventário corrigido: literal citado via `PDO::quote` e leitura posicional (`FETCH_COLUMN`); sem isso `array_column(..., 'table_name')` devolvia vazio (inventário **cego**, todas as assertivas passariam) |
| **A-2** | `groups` e `companies` são **palavras reservadas** no MySQL 8 | crase em todas as consultas do inventário |
| **A-3** | Com `set -Eeuo pipefail`, `VAR="$(grep ... \| wc -l)"` **aborta o script** quando `grep` não acha nada — exatamente o caso desejado (`modules_reactivated` > 0 com 0 ocorrências) | contagens passaram a `{ grep ... \|\| true; } \| wc -l`; sem isso o harness morria em silêncio na seção 9 |
| **A-4** | O artisan **intercala** a saída de `Log::` no meio da linha de progresso, cortando o JSON em duas linhas | migrations contadas por **nome de arquivo distinto** (não por linhas `DONE`) e `modules_reactivated` por **ocorrência no log bruto** (não por linha do extrato) |
| **A-5** | `tee` via *process substitution* não funciona no **bash 3.2** desta máquina (saída engolida) | `exec > >(tee …)` removido; `summary.txt` escrito por `tee -a` explícito |
| **A-6** | `"modules_reactivated":0` é **literal** no código (`:212`) | a assertiva decisória passou a ser o inventário do probe R6, não o log (§3.4) |
| **A-7** | `*.log` é ignorado pelo `.gitignore` | cópias `*-saida.txt` de cada log relevante, para a evidência ser versionável |

Três execuções do harness foram **abortadas pelo próprio instrumento** (A-1 e A-3) antes da
rodada válida. Nenhuma delas apontou defeito no produto: o `migrate` estava `EXIT=0` desde a
primeira tentativa — o que falhava era a capacidade do relatório de **enxergar** o banco.

### §7.2 Limites do que foi provado

- **Plataforma:** MySQL **8.0.46**, PHP **8.3.33**, Laravel **11.51.0**. MariaDB, MySQL 5.7 ou
  outro driver não foram exercitados.
- **Classe C** (catálogo provisionado que perdeu a raiz ⇒ `throw`) **não** foi exercitada numa
  execução real de `migrate` nesta rodada; está coberta por teste de produto
  (`CommercialProvisioningTest`, caso P3 — verde na suíte de §5.4). O FIX-01 **preservou** o
  caminho: `:254-262` continua lançando `RuntimeException` com instrução.
- **Somente `migrate`**: `migrate:fresh`, `migrate:refresh`, `migrate:rollback` e `db:wipe`
  ficam fora (proibidos como caminho de reversão, §3.3/R1 da M-A).
- **Uma base limpa não é uma base operável:** o catálogo comercial nasce **sem**
  `commercial.customers`/`catalog`/`categories` (vêm do seeder) e **sem** concessões. O FIX-01
  remove o **abort**, não a etapa de provisionamento.
- **Escopo de produto:** nenhuma tela, controller, rota, service, model ou `frontend/` foi
  tocado; a fase é de verificação.

---

## §8 Pendências

| ID | Pendência | Impacto |
| --- | --- | --- |
| **P-01** | Repetir o mesmo fluxo no alvo de produção (versão de MySQL/driver do deploy) | Médio — a prova vale para MySQL 8.0.46 |
| **P-02** | ~~Registrar no runbook de implantação que base nova exige `migrate` → `provision-core` e que `provision_commercial_catalog_navigation` é *no-op* em base vazia~~ **→ [ERRATA ERR-01 — C-01] RESOLVIDA (2026-11-16):** a receita de produção é **`migrate --force` → `gpros:provision-instance --force` → `gpros:create-superadmin --email=… --force` → `POST /api/v1/cpanel/companies`** (arquitetura **A3**, `DG-01`/`DG-02`); **`gpros:provision-core` não é caminho de produção** (o gate de ambiente o proíbe fora de `local`/`development`/`testing` — `ProvisionCoreCommand.php:30`). `provision_commercial_catalog_navigation` continua *no-op* em base vazia | Médio — mesma finalidade, com instrução **executável** no ambiente em que ela importa |
| **P-03** | Decidir (contrato) se ambiente novo deve receber `commercial.customers`/`catalog`/`categories` por migration, e não só pelo seeder | Baixo — hoje o caminho é o provisionamento |
| **P-04** | Harness não roda em CI (depende de Docker local + segredos em `~/.config/gpros-grafica-tests`) | Baixo — execução manual documentada no `README.md` |
| **P-05** | Exercitar a classe C num `migrate` real (remover a raiz mantendo as testemunhas) como controle negativo do FIX-01 | Baixo — coberto hoje por teste de produto |
| **P-06** | *Working tree* com **238** entradas não commitadas herdadas de fases anteriores (**239** com esta entrega) — separar o commit desta evidência | Processo |

**[ERRATA ERR-01 — C-06 — 2026-11-16]** **O `db:seed` não tem substituto em produção — e não precisa ter.** O `DatabaseSeeder` é *no-op* **por contrato** e permanece *no-op*; o provisionamento de catálogo em produção é feito por **`gpros:provision-instance`** (`DG-01`), nunca por `db:seed --class … --force`. As duas frases do docblock do seeder (“não deve escrever nada” e “hoje o provisionamento é feito por `gpros:provision-core`”) estão **ambas** corretas e, **juntas**, produziam a lacuna: a segunda descreve **apenas** o ambiente de desenvolvimento e, isolada, sugere que o produto não tem caminho de catálogo em produção. Esta errata corrige a **leitura**; o comentário do seeder será ajustado na fase de implementação (`ERR-01-P02` de `GRAF-COM-B1-F7-H2-D3-ERR-01`), porque a errata **não altera código**.

**Documentos de referência da errata:** `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` (§2 arquitetura `A3`, §4 `DG-01`…`DG-09`, §5 matriz `C-01`…`C-07`, §7 critérios de aceite).

---

## §9 Declarações finais

- **Código de produto alterado nesta fase: nenhum.** Os únicos arquivos escritos são
  `docs/reports/evidence/GRAF-COM-B1-F7-H2-P10-VAL/**` e este relatório.
- **Nenhuma migration, seeder, dependência, `composer.json`/`package.json`, configuração
  persistente ou arquivo de `frontend/` foi criado ou modificado.**
- **Nenhum banco compartilhado foi escrito:** `gpros_grafica_tests` e `gpros_grafica_f7h2`
  receberam apenas `SELECT` (contagens idênticas antes/depois, §5.1).
- **Banco de desenvolvimento não consultado** e sem rota de rede a partir do container usado.
- **`gpros:provision-core` não executado**; nenhum dado de negócio (empresa, usuário, grupo,
  concessão) foi criado em qualquer schema.
- **Ambiente descartável removido** ao final (schema + usuário), com limpeza idempotente.
- **Sem commit, push, deploy ou build.**
- **Ferramentas usadas:** `docker exec` (MySQL 8.0.46) e o runtime `gpros-grafica-runtime:local`
  (`php artisan migrate --force`, `php p10-inventory.php`), `git status` e `bash`. O harness
  **não** usa código de aplicação para medir: o inventário é SQL puro.

