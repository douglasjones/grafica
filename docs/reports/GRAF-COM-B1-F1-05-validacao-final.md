# GRAF-COM-B1-F1-05 — Validação final do conjunto versionável

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-B1-F1-05** — provar que o **conjunto composto** autorizado no `GRAF-COM-B1-F1-04` (**17 arquivos de código/migration/teste** + **2 testes de feature** + **1 relatório de correção** + **7 logs de evidência**) é **reprodutível a partir do `HEAD`**, executando `php -l` e a **suíte oficial** em ambiente **isolado** |
| Natureza | **Verificação controlada** — nenhum código, teste, migration, configuração ou infraestrutura alterado; **nenhum** comando de escrita no Git; **nenhum** acesso ao banco de desenvolvimento |
| Data | 4 de novembro de 2026 |
| Referências | `GRAF-COM-B1-F1-04-commit-composto.md` (inventário do conjunto), `GRAF-COM-B1-F1-relatorio.md` (linha de base **unit 31/409 · feature 219/3.743 · full 250/4.152**), `GRAF-COM-B1-F1-02-verificacao.md`, `GRAF-COM-B1-F1-03-versionamento.md`, `GRAF-COM-B1-ARQ-02` (R2) |
| Ambiente de teste | **Cópia isolada** do repositório em `/tmp/gpros-f1-05/gpros-grafica` (sem `.git`) + runner oficial `infrastructure/tests/run-suites.sh` (container **efêmero** `docker run --rm` + MySQL 8.0 exclusivo `gpros_grafica_tests`). **O container de desenvolvimento e o banco `gpros_grafica_local` não foram usados.** |
| Parecer | **APTO PARA COMMIT** — conjunto reproduzido a partir do `HEAD`: `php -l` **19/19** e suíte **245 testes / 4.084 asserções** com `steps_failed=0`; a diferença de contagem contra o F1-04 (**5 testes / 68 asserções**) está **inteiramente atribuída e medida** (§6). Ressalvas registradas em §8 (**R01**: `*.log` está no `.gitignore`) |

---

## 0. Como a validação foi feita

| Ferramenta | Uso |
|---|---|
| `mcp__codegraph.codegraph_explore` | **Primeira** ação de descoberta (regra do repositório): confirmação do *blast radius* do núcleo `Support/Cost/*` (`TechnicalSheetCostService` 7 chamadores, `TechnicalSheetCostInsumoResolver` 8 chamadores, cobertura por `TechnicalSheetCostCompositionEquivalenceTest`) e do teste que faz varredura de arquivos (`BusinessDomainLegacyRemovalTest::test_no_frontend_source_references_business_routes`). Índice `codegraph.db` de **4-nov 10:20:34**, **anterior** a toda a rodada (o código em análise tem `mtime` ≤ 4-nov 10:01) — **sem** `codegraph sync` |
| `git rev-parse` / `git log` / `git status` / `git ls-files` / `git check-ignore` | **Somente leitura** (§1, §2, §6.2, §8) |
| `shasum -a 256`, `find`, `comm`, `diff`, `wc`, `grep` | Composição do ambiente isolado, paridade byte a byte e reconciliação de contagens (§2, §3, §6) |
| `php -l` (imagem `gpros-grafica-runtime:local`, `docker run --rm`) | Sintaxe dos 19 arquivos do conjunto, **na cópia isolada** (§4) |
| `infrastructure/tests/run-suites.sh suites` | Suíte oficial **executada de dentro da cópia isolada** (§5) |
| `php vendor/bin/phpunit` (mesma imagem/rede/`--env-file`) | Dois diagnósticos de contagem (§6.2 e §6.3) para reconciliar a diferença contra o F1-04 |

**Não** foram executados `git add`, `git commit`, `git push`, `git reset`, `git clean`, `git stash`, `git checkout`, troca de branch, `git worktree`, migration contra o banco de dev, seeder, `composer install`, build de frontend, deploy ou qualquer alteração em Docker/compose.

---

## 1. Integridade do repositório principal

| Item | Valor verificado | Esperado | Situação |
|---|---|---|---|
| Branch | `main` | `main` | ✓ |
| `HEAD` | `32b0c0ba7e21d4cc96828dd919a2002f1a105a6b` | o mesmo do F1-04 | ✓ **inalterado** |
| Autor / data | Douglas Jones `<douglas.jones.lopes@gmail.com>` — `2026-10-26 10:41:00 -0300` | — | ✓ |
| Mensagem | `docs(reports): consolida relatorios tecnicos, auditorias e evidencias de QA` | — | ✓ |
| `M` (modificados) | **24** (agregado e `-uall`) | **24** (F1-04 §1.1) | ✓ **inalterado** |
| `??` (novos) | **171** agregado / **412** individualizado **antes** desta rodada | 171 / 412 (estado de fechamento do F1-04) | ✓ **inalterado** |

O `HEAD` não foi movido, nenhum arquivo rastreado foi modificado e nenhum arquivo do produto foi criado por esta rodada. O único acréscimo ao working tree é **documentação**: a pasta `docs/reports/evidence/GRAF-COM-B1-F1-05/` e este relatório. Captura **final** (após gravar esta entrega): **173 `??` agregado / 420 `??` individualizado** — incremento de **+2 agregado** (pasta + relatório) e **+8 individualizado** (7 `.txt` de evidência + este `.md`). Os **8 `.log`** da evidência **não** aparecem nessa contagem porque `*.log` está no `.gitignore` — ver **R01** (§8). Os **24 `M`** são exatamente os 24 do F1-04, um a um (§8 de lá).

### 1.1 O runner não tem acesso ao repositório

A suíte foi executada **de dentro da cópia isolada**, que **não contém `.git`**. O próprio `run-suites.sh` registra o estado do Git no início da execução e gravou exatamente isso:

```
# Estado do Git — GRAF-INF-P1 (2026-11-04T13:58:18Z)
branch=-
head=-
--- git status --porcelain ---
```

`branch=-` / `head=-` / status vazio **não são falha de captura**: é a prova de que o diretório avaliado não é um repositório Git, logo **nenhum comando da suíte poderia alterar o repositório principal**. O container de desenvolvimento (`gpros_grafica_dev_*`) e o banco `gpros_grafica_local` seguem no ar e **não foram usados** — a lista de containers/redes/volumes do host foi capturada no início da rodada.

---

## 2. O conjunto validado

### 2.1 Inventário fechado — 32 itens

| Grupo | Qtde | Categorias no `git status` |
|---|---|---|
| Núcleo `Support/Cost/` (F1) | **7** | `??` |
| Serviços/modelo/presenter/requests de `TechnicalSheets/` (F1 + R13) | **8** | `M` |
| Migration `2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | **1** | `??` |
| Teste de equivalência `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` (F1) | **1** | `??` |
| Teste de feature `TechnicalSheetCostCalculationTest.php` (R13) | **1** | `M` |
| Teste de feature `TechnicalSheetsModuleTest.php` (R13) | **1** | `M` |
| **Subtotal código/migration/teste** | **19** | **10 `M` + 9 `??`** |
| Relatórios `GRAF-COM-B1-F1-01/02/03/04`, `GRAF-COM-B1-F1-relatorio.md`, `GRAF-COM-B1-ARQ-02.md` e `GRAF-BASE-04.R13-F4.2-B3-FIX-relatorio.md` | **6** | `??` |
| Logs de evidência (`GRAF-COM-B1-F1/` 5 + `GRAF-COM-B1-F1-02/` 2) | **7** | `??` **ignorados** por `.gitignore:62 (*.log)` — ver **R01**, §8 |
| **Subtotal documentação** | **13** | `??` |
| **Total do conjunto** | **32** | 10 `M` + 22 `??` |

> Os **9 `??`** de código são: 7 de `Support/Cost/`, 1 migration e 1 teste de unidade. Os **10 `M`** são: `TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetStage`, `TechnicalSheetService`, `TechnicalSheetVersionPresenter`, `ValidatesVersionPayload`, `StoreTechnicalSheetRequest`, `UpdateTechnicalSheetVersionRequest` + os 2 testes de feature.

### 2.2 Paridade byte a byte com o working tree

Cada um dos 32 itens foi comparado por `shasum -a 256` entre o working tree e a cópia isolada:

```
paridade_ok=32 divergentes=0
```

Evidência: `f1-05-paridade-sha256.txt`.

---

## 3. Método de isolamento (como a prova foi construída)

O objetivo era responder a uma pergunta específica: **“o que exatamente será commitado é capaz de rodar sozinho a partir do `HEAD`?”** — e não “o working tree atual roda?”. Por isso a árvore avaliada foi **construída**, não reaproveitada:

| Passo | Operação | Resultado |
|---|---|---|
| 1 | `git ls-files` da `main` materializado em `/tmp/gpros-f1-05/gpros-grafica` (sem `.git`) | **821** arquivos rastreados = exatamente o `HEAD` |
| 2 | **14 arquivos rastreados modificados e não autorizados** restaurados para `HEAD:<path>` (`AGENTS.md`, `AuditLogService.php`, 10 arquivos de frontend, `SuperAgent*`, `package.json`, `ui-kit.css`) | `restaurados_ok=14 divergentes=0` |
| 3 | Sobreposição dos **32 itens autorizados** com verificação de `sha256` | `paridade_ok=32 divergentes=0` |
| 4 | `backend/vendor` copiado (não versionado, 75 M), `bootstrap/cache/{packages,services}.php`, `storage/framework/{cache/data,sessions,testing,views}`, `storage/logs`, `storage/app/public` | vendor idêntico ao usado no dev; **sem** `composer install` |
| 5 | Conferência de composição | **847** arquivos = 821 rastreados + 9 novos de código + 13 de documentação + 2 caches de bootstrap + 2 artefatos gerados **pelas próprias execuções** (`.phpunit.result.cache` e 1 view Blade compilada) — `total_esperado=847`, `arquivos_no_iso=847` |
| 6 | Confirmação de ausência de contexto Git | `confirmado: sem .git` |

Os **dois artefatos de execução** do passo 5 não são fonte nem fazem parte do conjunto: são criados pelo próprio PHPUnit/view compiler **dentro da cópia isolada** e não existem no repositório. **Zero** arquivos rastreados ausentes do iso.

Evidências: `f1-05-isolamento.txt` (log bruto dos passos 1–6) e `f1-05-isolamento-conferencia.txt` (aritmética e lista dos 4 arquivos fora do índice).

### 3.1 Por que o isolamento é necessário (e o que ele descarta)

O working tree atual **não é** o conjunto: ele carrega **24 `M`**, dos quais **14 não pertencem** ao conjunto autorizado (`AuditLogService` do B0, 10 arquivos de frontend do R13-F2/F3, 3 do SuperAgent, `AGENTS.md`, `package.json`, `ui-kit.css`) — além de **entregas anteriores não commitadas**. Rodar a suíte no working tree (como no F1-04) mede o *working tree*; rodar na cópia isolada mede **o commit**. É essa segunda medida que libera o commit.

Também ficaram **fora** do ambiente isolado, por decisão explícita (não são parte do conjunto e não foram autorizados): os 3 arquivos de teste do **GRAF-COM-B0** (`AuditLogOriginTest`, `CompanyIsolationHarnessTest`, `tests/Support/VerifiesCompanyIsolation.php`) e os 7 itens não versionados de `frontend/` (F3/SuperAgent). O efeito dessa exclusão na contagem está **medido** em §6.

---


## 4. `php -l` — sintaxe dos 19 arquivos

Executado **na cópia isolada** (não no working tree), com a imagem `gpros-grafica-runtime:local`:

| Grupo | Arquivos | Resultado |
|---|---|---|
| `Support/Cost/` (novos) | 7 | `No syntax errors detected` |
| Serviços (`TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetService`) | 3 | `No syntax errors detected` |
| Modelo / presenter / requests | 5 | `No syntax errors detected` |
| Migration `2026_10_26_120000_*` | 1 | `No syntax errors detected` |
| Testes (equivalência + 2 de feature) | 3 | `No syntax errors detected` |
| **Total** | **19** | **`arquivos=19 falhas=0`** |

Evidência: `f1-05-php-lint.log` (uma linha por arquivo, com o caminho relativo).

---

## 5. Suíte oficial no ambiente isolado

`infrastructure/tests/run-suites.sh suites`, executado **com `root` na cópia isolada** (evidências redirecionadas por `GPROS_TESTS_EVIDENCE_DIR` para fora do repositório):

| Etapa | Exit | Duração | Resultado |
|---|---|---|---|
| `unit` | **0** | 3 s | **OK (31 testes, 409 asserções)** |
| `feature` | **0** | 18 s | **OK (214 testes, 3.675 asserções)** |
| `full` | **0** | 15 s | **OK (245 testes, 4.084 asserções)** |

```
steps_failed=0 suite_exit=0 suites_ran=1
EXIT=0
```

- **Zero** falhas, **zero** erros, **zero** testes pulados (os logs `unit`/`feature`/`full` trazem apenas a linha `OK (…)`).
- O ambiente é o **MySQL 8.0 exclusivo de testes** (`gpros_grafica_tests`, container efêmero) — inclusive a **migration nova** (`2026_10_26_120000_*`) foi exercitada pelo `RefreshDatabase` da suíte.
- Nenhuma configuração de PHPUnit, `TestCase`, `phpunit.xml` ou `docker-compose.tests.yml` foi alterada: a cópia isolada tem esses arquivos **no estado do `HEAD`**.

Evidências: `f1-05-suites.log` (console completo), `f1-05-suites-summary.txt`, `f1-05-suites-exit.txt`, `f1-05-unit.log`, `f1-05-feature.log`, `f1-05-full.log`.

### 5.1 Comparação direta com o F1-04

| Medida | F1-04 (working tree) | F1-05 (conjunto isolado) | Δ |
|---|---|---|---|
| `unit` | 31 / 409 | **31 / 409** | **0 / 0** ✓ |
| `feature` | 219 / 3.743 | **214 / 3.675** | −5 / −68 |
| `full` | 250 / 4.152 | **245 / 4.084** | −5 / −68 |

A unidade **bate exatamente** — o teste de equivalência do F1 (`TechnicalSheetCostCompositionEquivalenceTest`, **12 testes / 115 asserções**) está no conjunto e roda igual. A diferença de feature/full é de **5 testes / 68 asserções** e está **decomposta e medida** em §6; **nenhum** teste foi perdido, alterado ou desabilitado.

---


## 6. Reconciliação da diferença contra o F1-04 (5 testes / 68 asserções)

Uma diferença de contagem **não explicada** seria motivo de bloqueio: poderia significar teste silenciosamente não executado. Por isso ela foi **fechada por medição**, em duas etapas, e não por inferência.

### 6.1 Aritmética

| Componente | Testes | Asserções |
|---|---|---|
| Conjunto isolado (o commit) | 214 | 3.675 |
| `+` os 2 arquivos de teste do **B0**, deliberadamente fora do conjunto | +5 | +56 |
| `+` o efeito de 3 arquivos não versionados de `frontend/` na varredura do `BusinessDomainLegacyRemovalTest` | 0 | +12 |
| **Total reconciliado** | **219** | **3.743** |
| Linha de base do F1-04 (working tree) | **219** | **3.743** ✓ |

### 6.2 Medição A — os testes do B0 valem 5 / 56

Árvore de diagnóstico = **cópia isolada + os 3 arquivos do B0 + o `AuditLogService` do working tree**. Suíte `feature` completa:

```
iso : OK (214 tests, 3675 assertions)
diag: OK (219 tests, 3731 assertions)
```

O *diff* das contagens **por classe** (`--log-junit`) mostra que **nenhuma** das 19 classes compartilhadas mudou — só aparecem 2 linhas novas:

```
> tests/Feature/AuditLogOriginTest.php          4 testes   30 asserções
> tests/Feature/CompanyIsolationHarnessTest.php 1 teste    26 asserções
```

Em execução isolada, esses dois arquivos confirmam **5 testes / 56 asserções** (`OK (5 tests, 56 assertions)`), exatamente o publicado no `GRAF-COM-B0-relatorio.md` §2.4/§3.3.

> Consequência relevante: além de explicar 56 das 68 asserções, essa medição prova que **o código do conjunto produz exatamente as mesmas contagens por classe** que o ambiente do F1-04 — inclusive com o `AuditLogService` do `HEAD` (sem o parâmetro `origin` do B0) no lugar do `AuditLogService` do working tree. Nenhum teste do conjunto depende da entrega B0.

### 6.3 Medição B — os 12 restantes são de um teste que **conta arquivos**

`BusinessDomainLegacyRemovalTest::test_no_frontend_source_references_business_routes` varre recursivamente `frontend/app`, `frontend/components` e `frontend/services` e faz **4 asserções por arquivo** encontrado (um token por rota proibida: `/comercial`, `/financeiro`, `/analytics`, `/operacional`). Logo o número de asserções dessa classe **depende de quantos arquivos existem naquelas árvores** — e o working tree tem arquivos que **não estão no `HEAD`** e **não estão no conjunto**:

```
frontend/app/(main)/fichas-tecnicas/technicalSheetSetupBreakdown.ts   (F3, ??)
frontend/app/(main)/fichas-tecnicas/technicalSheetSetupCost.ts         (F2, ??)
frontend/components/super-agent/SuperAgentAssistant.tsx                (??)
total = 3  ->  asserções esperadas = 4 x 3 = 12
```

Medição com o mesmo teste, antes e depois de acrescentar esses 3 arquivos à cópia de diagnóstico:

```
iso                              : OK (10 tests, 1677 assertions)
diag + 3 arquivos não versionados: OK (10 tests, 1689 assertions)   -> +12
```

`1677 + 12 = 1689` — **exatamente** o resíduo. Fechado: **3 × 4 = 12**.

### 6.4 Conclusão da reconciliação

**5 testes = 4 + 1** do B0 (excluídos do conjunto) · **68 asserções = 56 do B0 + 12 da varredura de arquivos**. Com isso, `245 + 5 = 250` e `4.084 + 68 = 4.152`, **idêntico ao F1-04**. A diferença é **de escopo do conjunto e de contagem de arquivos varridos**, não de comportamento, e **não há teste perdido**.

---


## 7. O que esta validação **não** prova

Registrar o limite é parte da entrega. O parecer de §9 vale **exatamente** para o que está abaixo:

| # | Não provado aqui | Por quê | Onde isso está coberto |
|---|---|---|---|
| 1 | Homologação **numérica** do motor de custo (fórmulas com valores reais) | No ambiente de dev **todos** os materiais vinculados às versões ativas têm `reference_cost = 0.0000`, e o motor bloqueia por **D-2** antes da aritmética (**E-01** continua aberto) | `GRAF-BASE-04.C1.H01-relatorio.md`; a suíte prova o **bloqueio correto** (422 + `calculation_blockers`) |
| 2 | Identidade **byte a byte** do `TechnicalSheetReadinessService` contra o estado anterior à refatoração | O arquivo foi excluído por engano durante o F1 e reconstruído, sem backup/Git (**F1-R02**) | Contrato coberto por **15 regras de R-16/D-2** nos testes de feature e pela suíte — mas a igualdade textual não é demonstrável |
| 3 | Build/lint de **frontend** (`tsc --noEmit`, `next build`) | O conjunto **não contém** nenhum arquivo de `frontend/`; os 14 `M` de frontend são de outras entregas | `GRAF-BASE-04.R13-F2/F3` e `GRAF-UX-03` |
| 4 | Instalação limpa de dependências PHP | `composer install` não foi executado (sem rede/justificativa); usou-se o `vendor` do dev, **idêntico** ao do container de runtime | Pipelines de CI, fora do escopo |
| 5 | Suíte do **working tree** como um todo | 24 `M` e 411 `??` de entregas anteriores não commitadas não foram avaliados; mediu-se **o conjunto** (§3.1) | Cada entrega tem seu próprio relatório |
| 6 | Qualquer coisa sobre `git add`/`commit`/`push`/deploy | Nenhum comando de escrita no Git foi executado (regra da SPEC) | Decisão do Gerente |

---

## 8. Achados e ressalvas

| ID | Tipo | Descrição | Encaminhamento |
|---|---|---|---|
| **F1-05-R01** | **Achado novo (decidir antes do commit)** | `.gitignore:62` contém `*.log`. Confirmação por `git check-ignore -v`: **os 7 logs de evidência do conjunto** (`docs/reports/evidence/GRAF-COM-B1-F1/*.log` × 5 e `.../GRAF-COM-B1-F1-02/*.log` × 2) **estão ignorados**. O conjunto declarado tem **13** itens de documentação, mas **apenas 6** (`.md`) entram num `git add` normal — os 7 `.log` seriam **silenciosamente pulados**, e o commit ficaria sem eles | **Decisão do Gerente:** (a) `git add -f` dos 7 logs, ou (b) aceitar o conjunto documental composto pelos 6 `.md` + `.txt` versionáveis. **Não** se propõe alterar `.gitignore` (fora do escopo e alteraria a política do repositório) |
| **F1-05-R02** | Pendência herdada | **F1-R02** permanece: identidade textual do `TechnicalSheetReadinessService` não provável (§7, item 2) | Aceite formal do Gerente ou releitura do arquivo antes do commit |
| **F1-05-R03** | Risco operacional | O working tree continua com **24 `M`** e **412 `??`** individualizados de entregas anteriores (411 no fechamento do F1-04); um `git add -A` misturaria B0, R13-F2/F3, SuperAgent e F1 no mesmo commit | **Commit seletivo** pelos 19 caminhos de §2.1 + docs. A prova desta rodada vale para **esse** conjunto, não para `git add -A` |
| **F1-05-R04** | Limite da prova | `vendor/` e `bootstrap/cache/*.php` são **não versionados** e foram copiados para poder executar; em máquina limpa o passo é `composer install` | Registrar no procedimento de validação pós-merge |
| **F1-05-R05** | Pendência herdada | **E-01 / D-2**: homologação numérica do motor segue impedida por custo zero nos dados de dev | Autorização do Gerente para custear 1 material vinculado |
| **F1-05-R06** | Nota de evidência | Nesta rodada as evidências foram gravadas em **7 `.txt`** (versionáveis) e **8 `.log`** (ignorados por R01). O conteúdo dos `.log` está resumido/transcrito nos `.txt` e nas tabelas deste relatório | Se os `.log` precisarem entrar no Git, aplicar `git add -f` (R01) |

**Nenhum defeito de produto foi encontrado nesta rodada** — e nenhum arquivo de código, teste, migration, configuração ou infraestrutura foi alterado para obter os resultados acima.

---


## 9. Veredito

| Critério | Exigência | Resultado | Situação |
|---|---|---|---|
| Conjunto reproduzível a partir do `HEAD` | todo arquivo do conjunto presente e idêntico | 32/32 com `sha256` igual; 0 rastreados ausentes | ✅ |
| Sintaxe | `php -l` sem erro nos 19 arquivos | `arquivos=19 falhas=0` | ✅ |
| Suíte oficial | `steps_failed=0` e `suite_exit=0` no ambiente isolado | `unit 31/409`, `feature 214/3.675`, `full 245/4.084`, `EXIT=0` | ✅ |
| Nenhum teste perdido | contagem das classes do conjunto igual à linha de base | `unit` **idêntico** (31/409); `feature` com **todas** as 19 classes iguais, −5/−68 **integralmente explicados** (§6) | ✅ |
| Repositório principal intacto | `HEAD` e working tree inalterados | `HEAD` `32b0c0ba…`, **24 `M`** (os mesmos do F1-04), **171 `??`** antes da evidência e **173** depois (só documentação) | ✅ |
| Banco de desenvolvimento intacto | nenhum acesso ao `gpros_grafica_local` | runner efêmero + `gpros_grafica_tests`; containers de dev seguem no ar | ✅ |
| Nenhuma escrita no Git | sem `add`/`commit`/`push` | confirmado | ✅ |
| Diferenças | todas registradas | **R01–R06** (§8) | ✅ |

### **Parecer: APTO PARA COMMIT**

O conjunto composto é **reprodutível a partir do `HEAD`**: os 19 arquivos de código/migration/teste estão sintaticamente válidos e são capazes de sustentar a suíte oficial completa no ambiente isolado, com **245 testes / 4.084 asserções** e **zero** falhas. Nenhum comportamento divergiu do homologado no F1-04 — a diferença de contagem é **de escopo do conjunto** (5 testes / 56 asserções do B0 fora dele) e **de contagem de arquivos varridos** por um teste que faz `glob` no frontend (12 asserções de arquivos não versionados), ambas **medidas**, não presumidas.

**Condições de liberação (3):**

1. **Commit seletivo** pelos 19 caminhos de §2.1 + os itens de documentação — **não** `git add -A` (**R03**).
2. **Decidir R01**: os 7 `.log` de evidência do conjunto estão no `.gitignore`; sem `git add -f`, o commit levará apenas os 6 `.md`.
3. **Aceite de F1-R02** pelo Gerente (identidade textual do `TechnicalSheetReadinessService`) — herdada do F1 e **não** agravada por esta rodada (**R02**).

**Linha de base pós-commit:** a suíte do commit é **`unit 31/409 · feature 214/3.675 · full 245/4.084`**. Os números do F1-04 (`219/3.743 · 250/4.152`) incluem testes e arquivos de frontend que **não** fazem parte do conjunto e não devem ser usados como referência de regressão do commit.

**Escopo não avançado:** **F2 não iniciado**. Nenhum commit, push, deploy ou build executado.

---

## 10. Rastreabilidade — evidências e reprodução

Pasta: `docs/reports/evidence/GRAF-COM-B1-F1-05/` (**15** arquivos: **7 `.txt`** versionáveis + **8 `.log`** sujeitos a R01).

| Arquivo | O que prova |
|---|---|
| `f1-05-php-lint.log` | `php -l` nos 19 arquivos: 19 linhas `No syntax errors detected` + `arquivos=19 falhas=0` |
| `f1-05-suites.log` | console completo do `run-suites.sh suites` (5 etapas, serial) |
| `f1-05-suites-summary.txt` | uma linha por etapa (`unit`/`feature`/`full`) + `steps_failed=0 suite_exit=0` |
| `f1-05-suites-exit.txt` | `EXIT=0` da suíte |
| `f1-05-unit.log` / `f1-05-feature.log` / `f1-05-full.log` | `OK (31/409)`, `OK (214/3.675)`, `OK (245/4.084)` |
| `f1-05-isolamento.txt` | composição: 14 restaurados para o `HEAD`, contagem de arquivos, lista de fora-do-índice, `sem .git` |
| `f1-05-isolamento-conferencia.txt` | aritmética do iso (`821 + 9 + 13 + 2 + 2 = 847`) e os 4 arquivos fora do índice |
| `f1-05-paridade-sha256.txt` | `sha256` dos 32 itens, working tree × iso — `paridade_ok=32 divergentes=0` |
| `f1-05-git-integridade.txt` | `HEAD`, branch e `git status` (agregado e `-uall`) do repositório principal |
| `f1-05-assercoes-por-classe.txt` | *diff* por classe iso × diag (só as 2 classes do B0) + totais |
| `f1-05-diag-b0-tests.log` | `OK (5 tests, 56 assertions)` — os dois testes do B0 |
| `f1-05-scan-iso.log` / `f1-05-scan-diag.log` | `OK (10/1677)` × `OK (10/1689)` — o resíduo de 12 asserções |

**Reprodução** (equivalente ao que foi feito; os scripts auxiliares viviam em `/tmp` e foram removidos no encerramento):

```bash
REPO=/caminho/do/gpros-grafica; ISO=/tmp/gpros-f1-05/gpros-grafica
# 1. cópia isolada a partir do HEAD (sem .git)
mkdir -p "$ISO" && ( cd "$REPO" && git ls-files | tar -cf - -T - ) | tar -xf - -C "$ISO"
# 2. restaurar os 14 arquivos não autorizados para HEAD:<path>
git -C "$REPO" show HEAD:AGENTS.md > "$ISO/AGENTS.md"   # ... (14 arquivos, um a um)
# 3. sobrepor os 32 itens do conjunto (conferindo sha256 nos dois lados)
# 4. copiar backend/vendor e bootstrap/cache/{packages,services}.php
# 5. lint e suíte, sempre apontando para a cópia isolada
docker run --rm --network gpros_grafica_tests_network \
  -v "$ISO/backend":/var/www/html -v "$ISO/frontend":/var/www/frontend:ro \
  --env-file ~/.config/gpros-grafica-tests/runner.env -e APP_ENV=testing \
  -w /var/www/html gpros-grafica-runtime:local php -l <arquivo>
GPROS_TESTS_EVIDENCE_DIR=/tmp/gpros-f1-05/evidence bash "$ISO/infrastructure/tests/run-suites.sh" suites
```

**Encerramento:** recursos temporários desta rodada (`/tmp/gpros-f1-05/` e os scripts `/tmp/f1-05-*.sh`, `/tmp/f1-05-*.txt`) foram removidos **após** a gravação das evidências acima. O repositório principal não foi tocado fora desta pasta de evidência e deste relatório.

