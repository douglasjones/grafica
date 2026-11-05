# GRAF-COM-B1 · F3-CF-02E — AUDITORIA DE DEPENDÊNCIAS E MANIFESTO DE VERSIONAMENTO

**Objeto:** preparar o versionamento completo e rastreável das entregas **F3-CF-02B** (núcleo de domínio
das configurações de item) e **F3-CF-02D** (correção dos achados A01–A04), com suas dependências
técnicas e documentais.

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md` (**este**, único arquivo criado) |
| SPEC de origem | **`GRAF-COM-B1-F3-CF-02E`** — auditoria de dependências e manifesto de versionamento |
| Natureza | **Somente leitura.** Nenhum arquivo de código, teste, migration, configuração, `.gitignore` ou evidência foi criado, alterado ou removido |
| Data | 5 de novembro de 2026 |
| Produto | GPROS Gráfica |
| Skill aplicada | `senior-fullstack-developer` |
| Entregas manifestadas | `F3-CF-02B` (R0) e `F3-CF-02D` (R0) |
| Contrato de referência | `docs/reports/GRAF-COM-B1-ARQ-02.md` **R4** (§8.2 linha 16, §11.1, §11.3) |
| Operações de Git proibidas e **não executadas** | `add`, `commit`, `push`, `reset`, `clean`, `stash`, `checkout`, `restore` |
| Veredito | **F3-CF-02E — MANIFESTO APTO PARA DECISÃO** (§10), com a decisão **S01** (ARQ-02) pendente do Gerente |

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| # | Fonte | Uso |
|---|---|---|
| 1 | `AGENTS.md` (working tree) | CodeGraph primeiro, `migrations-core`, pt-BR, proibição de commit sem autorização |
| 2 | `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R4** no working tree, **R2** no HEAD) | contrato que fundamenta a implementação (§8.2 linha 16, §11.1) |
| 3 | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` | escopo, arquivos e pendências da entrega do núcleo |
| 4 | `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` | achados **A01–A04** e **A07** (contrato não commitado) |
| 5 | `docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md` | correções C01–C04, evidências e pendência **CF02D-P05** (working tree sujo) |
| 6 | `backend/app/Modules/Commercial/**` e `backend/tests/Feature/ItemConfigurationServiceTest.php` | código e teste efetivamente entregues |
| 7 | `git status --porcelain[-uall\|--ignored]`, `git log`, `git diff`, `git cat-file`, `git ls-tree` | inventário e estado de versionamento |
| 8 | **CodeGraph** (`codegraph_explore`) | mapa do núcleo (`ItemConfigurationService`, `ItemCostCodes`, `ItemConfigurationException`, `ItemConfigurationServiceTest`) e *blast radius* |

### 0.2 Ferramentas de análise

| Ferramenta | Uso nesta rodada |
|---|---|
| **`mcp__codegraph.codegraph_explore`** | **primeira** ação de descoberta: 83 símbolos em 5 arquivos; *blast radius* de `ItemConfigurationException` (4 chamadores), `ItemCostCodes` (28), `ItemConfigurationService` (7 chamadores) e teste associado. Índice **atualizado** (fonte re-lida do disco) |
| Inspeção direta de arquivos **não indexados** (`git status` os mostra como `??`) | os **4** arquivos da entrega e as **6** evidências não estão no índice do CodeGraph (não versionados); leitura direta de `use`, construtor, chamadas de auditoria e `file_get_contents` |
| Comandos Git **read-only** | `rev-parse`, `log`, `status`, `diff --stat`, `cat-file -e`, `ls-tree`, `check-ignore` |
| `php -l` | lint dos **4** arquivos entregues — **limpo** (§5.2) |

### 0.3 Marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado nesta rodada, com arquivo:linha ou comando |
| **[INFERÊNCIA]** | dedução a partir de fato verificado |
| **[RECOMENDAÇÃO]** | proposta da Engenharia, sujeita a decisão do Gerente |
| **S01 / R0n** | impedimento / risco registrado nesta auditoria |

---

## 1. Estado inicial do Git

### 1.1 Identidade do repositório

| Item | Valor |
|---|---|
| Branch | **`main`** |
| HEAD | **`cfd65d23221636064fe47d2b0978030a6fc7f425`** |
| Mensagem do HEAD | `feat(commercial): cria persistencia L2 do B1 (GRAF-COM-B1-F2-09)` |
| Histórico imediato | `cfd65d2` ← `be65f6c` (R13 + núcleo L3 de custos) ← `32b0c0b` (relatórios/auditorias) ← `30a1704` (fichas técnicas/motor de custos) |
| *Fingerprint* do working tree | `git status --porcelain -uall \| shasum -a 256` = **`e27255ed235083b2f178c180d591396e596cd5575686d0e91a0dfcec2fac8138`** |
| Índice (*staging*) | **vazio** — nada preparado antes desta rodada |

### 1.2 Volume do working tree

**[FATO]** `git status --porcelain` devolve **211** entradas (17 `M` + 194 `??` em nível de diretório);
com `-uall`, **435** caminhos não rastreados, totalizando **452** caminhos afetados; **99** entradas
ignoradas. O working tree está sujo por **várias frentes** simultâneas (R13/F1–F4.2 do frontend,
GRAF-UX-03, GRAF-ESTAB-01/02, GRAF-B0, GRAF-COM-B1-F2-09/F3/F3-SC/F3-CF-02/02B/02C/02D e IA-DEMO).

### 1.3 Arquivos **modificados** (17) e a frente de cada um

| Caminho | Frente de origem | Interessa a F3-CF-02B/02D? |
|---|---|---|
| `AGENTS.md` | histórico de **todas** as frentes (entradas de 20-out a 4-nov) | **não** |
| `backend/app/Services/Audit/AuditLogService.php` | **B0.1** (parâmetro `origin`) | **não** — §2.4 |
| `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | **F3-SC** (T-SC-08, 22 → 24 slugs) | **não** |
| `backend/tests/Feature/PermissionsModuleTest.php` | **F3-SC** (T-SC-09) | **não** |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | **R3** (F3-SC) **+ R4** (F3-CF-02A) | **sim** — §4 |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` | R13-F3 | não |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` | R13-F2/F3 + UX-03-F3 | não |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | R13-F2 + UX-03 | não |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | UX-03-F2 / C1-H03 | não |
| `frontend/app/(main)/fichas-tecnicas/nova/page.tsx` | UX-03-F2 | não |
| `frontend/app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts` | UX-03-F2/F3 | não |
| `frontend/components/super-agent/SuperAgent.module.css` | IA-DEMO | não |
| `frontend/components/super-agent/SuperAgentPanel.tsx` | IA-DEMO | não |
| `frontend/lib/superAgent.ts` | IA-DEMO | não |
| `frontend/package.json` | **dependência de frontend** alterada por terceiros | **não** |
| `frontend/services/technicalSheetService.ts` | R13-F2/F3 | não |
| `frontend/styles/ui-kit.css` | R13-F2/F3 + UX-03 | não |

### 1.4 Arquivos **não rastreados** com relação direta a esta auditoria

**[FATO]** `git status --porcelain -uall` filtrado pelo núcleo comercial devolve **exatamente**:

```
?? backend/app/Modules/Commercial/Services/ItemConfigurationService.php
?? backend/app/Modules/Commercial/Support/ItemConfigurationException.php
?? backend/app/Modules/Commercial/Support/ItemCostCodes.php
?? backend/tests/Feature/ItemConfigurationServiceTest.php
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-controle-negativo.txt
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-lint.txt
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-testes-direcionados.txt
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-varredura-codigos.txt
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php
```

**[FATO]** O diretório `backend/app/Modules/Commercial/Support/` é **inteiramente novo** e contém
**apenas** os dois arquivos acima — não há resíduo de outra frente ali.

**[FATO] A entrega é composta de arquivos novos**, nenhum deles presente em commit anterior
(`git cat-file -e HEAD:<caminho>` falha nos 4 PHP). O único **arquivo já versionado** tocado pela
cadeia documental é `docs/reports/GRAF-COM-B1-ARQ-02.md` (modificado — §4).

### 1.5 Arquivos **ignorados** relevantes

**[FATO]** `.gitignore:62` (`*.log`) cobre quase toda a evidência da 02D:

| Caminho | Situação | Consequência |
|---|---|---|
| `…/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` | **não rastreado, versionável** | único artefato 02D que **pode** entrar |
| `…/f3cf02d-concorrencia-run.log` | **ignorado** | não entra em commit |
| `…/f3cf02d-nc1-expoente.log`, `…-nc2-quinta-casa.log`, `…-nc3-texto.log`, `…-nc4-trava.log` | **ignorados** | idem |
| `…/f3cf02d-restauracao.log`, `…-suites.log`, `…-testes-direcionados.log` | **ignorados** | idem |

**[FATO]** As **5** evidências da 02B são `.txt` e **não** são ignoradas — todas versionáveis.
Também são ignorados no repositório: `.codegraph/`, `backend/vendor/`, `backend/bootstrap/cache/*`,
`backend/storage/logs/`, `backend/.phpunit.result.cache` e `.log` de outras frentes — fora do objeto.

---

## 2. Inventário de dependências

### 2.1 Método

**[FATO]** Extraí por `grep` todas as diretivas `use App\…` dos quatro arquivos entregues, converti cada
FQCN em caminho (`App\` → `backend/app/`) e testei a presença em **HEAD** com `git cat-file -e HEAD:<caminho>`.
Resultado: **13/13 classes externas resolvem a partir do HEAD** (16 FQCN distintos no total; 3 são o
próprio entregável). Complementei com a conferência de migrations (`git ls-tree HEAD`), da
infraestrutura de teste (arquivos limpos) e do comportamento da chamada de auditoria.

### 2.2 Dependências de código do serviço, do catálogo e da exceção

| Dependência | Papel | Situação | Observação |
|---|---|---|---|
| `App\Modules\Commercial\Models\CatalogItem` | alvo da configuração | **presente no HEAD**, limpo | F2-09 (`cfd65d2`) |
| `App\Modules\Commercial\Models\CatalogItemAttribute` | atributos do item | **presente no HEAD**, limpo | idem |
| `App\Modules\Commercial\Models\CatalogAttributeOption` | opções pré-definidas | **presente no HEAD**, limpo | idem |
| `App\Modules\Commercial\Models\QuoteItemConfiguration` | agregado L2 | **presente no HEAD**, limpo | idem |
| `App\Modules\Commercial\Models\QuoteItemConfigurationChoice` | escolha por atributo | **presente no HEAD**, limpo | idem |
| `App\Modules\TechnicalSheets\Models\TechnicalSheetVersion` | versão ativa pinada (`resolveActiveVersion`) | **presente no HEAD**, limpo | guards `active_guard`/`draft_guard` (`:52-53`, `:72-73`) confirmados no HEAD |
| `App\Services\Audit\AuditLogService` | trilha de auditoria (3 eventos) | **presente no HEAD**, **modificado no working tree por B0.1** | **não é dependência da alteração** — §2.4 |
| `Illuminate\{DB,Request,ValidationException,Builder,LengthAwarePaginator}` | framework | `vendor/` instalado (ignorado) | `composer.json`/`composer.lock` **limpos** |

**[FATO]** `ItemCostCodes` e `ItemConfigurationException` **não** têm dependência externa além do
próprio par: o catálogo é vocabulário fechado (16 constantes `configuration.*` + `HTTP_*` + `STATUSES`
+ `MESSAGES` + `REQUIRED_PARAMETERS`) e a exceção deriva de `ValidationException`.

### 2.3 Dependências do teste

| Dependência | Papel | Situação | Observação |
|---|---|---|---|
| `App\Modules\Commercial\Models\CatalogCategory` | fixture de catálogo | **presente no HEAD**, limpo | `:9` |
| `App\Modules\Auth\Models\{Company,User,UserCompanyAccess}` | fixture multiempresa | **presente no HEAD**, limpos | `:5-7` |
| `App\Modules\Permissions\Models\Group` | grupo do usuário de teste | **presente no HEAD**, limpo | `:17`; `Group::create` em `:1841` — **não** depende de escopo de permissão |
| `App\Modules\TechnicalSheets\Models\{TechnicalSheet,TechnicalSheetVersion}` | ficha/versão ativa | **presente no HEAD**, limpos | `:18-19` |
| `Tests\TestCase::planId()` | plano do teste | **presente no HEAD** (`backend/tests/TestCase.php:16`) | `firstOrCreate`, sem seeder |
| `DatabaseTransactions` + banco de testes | isolamento | framework / ambiente | `:54`; o banco oficial de testes já chega migrado |
| `backend/phpunit.xml`, `infrastructure/` | runner oficial | **limpos** no working tree | `git status` vazio nesses caminhos |

**[FATO]** O cenário 18 lê o **código-fonte do próprio serviço** por
`(new \ReflectionClass(ItemConfigurationService::class))->getFileName()` (`:1102-1106`): é dependência
do **arquivo do serviço** (que entra no commit), **não** de documento algum.

### 2.4 O caso `AuditLogService` (alteração de terceiros que **não** é dependência)

**[FATO]** O working tree altera `backend/app/Services/Audit/AuditLogService.php` acrescentando
`string $origin = self::ORIGIN_API` **no fim** da assinatura (B0.1). O serviço entregue chama `log(`
com **oito argumentos posicionais** (`:162-170`, `:295-303`, `:346-354`) e **não** referencia `origin`
nem `ORIGIN_*` em ponto algum (`grep -n 'origin'` = 0 ocorrências).

**[INFERÊNCIA]** Com a versão do **HEAD** (que grava `'origin' => 'api'` literal) o comportamento é
**idêntico** ao do working tree (default `'api'`). **B0.1 não precisa entrar neste commit.**

### 2.5 Dependências de banco

| Objeto | Situação | Observação |
|---|---|---|
| `2026_11_05_120000_create_quote_item_configurations_table.php` | **presente no HEAD** | tabela do agregado |
| `2026_11_05_120100_create_quote_item_configuration_choices_table.php` | **presente no HEAD** | tabela das escolhas |
| `2026_11_05_1202/03/04_*` (`item_cost_effect_rules`, `…_rule_options`, `quote_item_cost_snapshots`) | **presentes no HEAD** | não usadas por este serviço (F4/F5) |
| `2026_11_04_120000/120100_*` (M-A/M-B, escopos de permissão) | **não rastreadas** (F3-SC) | **não são dependência**: o serviço não consulta escopo nem permissão (§2.6) |

**[FATO]** Nenhuma migration nova é exigida pela 02B/02D — as **5** migrations de L2 já estão no HEAD.

### 2.6 O que **não** é dependência (verificado, não presumido)

| Item | Por que não entra |
|---|---|
| `migrations-core/2026_11_04_120000_*` e `…120100_*` (M-A/M-B, F3-SC) | criam os escopos `commercial.configurations`/`commercial.cost_rules`; o serviço **não** verifica permissão (sem controller nem rota) e o teste **não** consulta escopo (`grep 'commercial\.'` no teste = 0) |
| `backend/tests/Support/VerifiesCompanyIsolation.php` (B0.3) | o teste usa fixture própria; o `use` não aparece |
| `backend/tests/Feature/{CommercialProvisioning,CommercialManagerIdentification,CommercialRollback}Test.php` (F3-SC) | classes independentes |
| `backend/tests/Feature/{BusinessDomainLegacyRemoval,PermissionsModuleTest}.php` (modificados, F3-SC) | suíte de outra frente |
| `frontend/**` (13 modificados) e `frontend/package.json` | nenhuma relação com o núcleo L2 |
| `AGENTS.md` | histórico consolidado de várias frentes |

**[INFERÊNCIA]** Conclusão do inventário: **não há dependência obrigatória ausente no HEAD**. Tudo o que
os quatro arquivos entregues precisam para carregar e executar já está versionado; o que falta no HEAD
é **apenas o próprio entregável** (4 arquivos) e a **revisão R4 do contrato** (§4).

---

## 3. Matriz de arquivos

**Necessidade:** **Obrigatório** (sem ele o commit é incompleto ou inexecutável) · **Condicional**
(recomendado, depende de decisão) · **Dispensável**.
**Risco:** probabilidade/impacto de o arquivo arrastar conteúdo de outra frente, quebrar a
execução em HEAD ou produzir prova falsa.

### 3.1 Categoria 1 — obrigatórios de código (o entregável em si)

| Caminho | Situação Git | Origem | Necessidade | Justificativa | Risco |
|---|---|---|---|---|---|
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | `??` (novo, 859 linhas) | **F3-CF-02B** + correções **F3-CF-02D** | **Obrigatório** | objeto central: 5 portas, transações, `findForUpdate`, versão ativa pinada | **nulo** — arquivo novo, sem alteração de terceiros |
| `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | `??` (novo, 214 linhas) | **F3-CF-02B** (16 códigos de §11.1) | **Obrigatório** | vocabulário único; sem ele o serviço não compila | **nulo** — idem |
| `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` | `??` (novo, 88 linhas) | **F3-CF-02B** (§11.3) | **Obrigatório** | envelope `{message, code, errors}` + `422/404/409` | **nulo** — idem |
| `backend/tests/Feature/ItemConfigurationServiceTest.php` | `??` (novo, 1.986 linhas) | **F3-CF-02B** (18 cenários) + **F3-CF-02D** (19-24) | **Obrigatório** | prova automatizada de contrato, isolamento e dos achados A01–A04 | **nulo** — arquivo novo; fixture própria, sem depender de `tests/Support` |

### 3.2 Categoria 2 — obrigatórios documentais (rastreabilidade da entrega)

| Caminho | Situação Git | Origem | Necessidade | Justificativa | Risco |
|---|---|---|---|---|---|
| `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` | `??` (391 linhas) | **F3-CF-02B** | **Obrigatório** | relatório da entrega, com NCs, suíte e pendências P01–P07 | **baixo** — cita o antecessor `…CF-02-relatorio.md` ainda não rastreado (§3.3) |
| `docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md` | `??` (500 linhas) | **F3-CF-02D** | **Obrigatório** | corrige A01–A04 com `[T]`/`[NC]`/`[P]`/`[H]`/`[S]` | **baixo** — cita a auditoria 02C (§3.3) e 8 `.log` ignorados (§7, **R03**) |
| `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt` | `??` | F3-CF-02B | **Obrigatório** | prova da suíte oficial | **nulo** |
| `…/f3cf02b-testes-direcionados.txt` | `??` | F3-CF-02B | **Obrigatório** | 18/416 declarados | **nulo** |
| `…/f3cf02b-controle-negativo.txt` | `??` | F3-CF-02B | **Obrigatório** | 7/7 mutações | **nulo** |
| `…/f3cf02b-lint.txt` | `??` | F3-CF-02B | **Obrigatório** | lint dos 4 arquivos | **nulo** |
| `…/f3cf02b-varredura-codigos.txt` | `??` | F3-CF-02B | **Obrigatório** | catálogo × emissão de códigos | **nulo** |
| `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` | `??` | F3-CF-02D | **Condicional** | **único** artefato 02D não ignorado; sonda de duas conexões citada em §6 do relatório 02D | **nulo** — script de evidência, não entra em autoload nem na suíte |

### 3.3 Categoria 3 — condicionais (exigem decisão antes de versionar)

| Caminho | Situação Git | Origem | Necessidade | Justificativa | Risco |
|---|---|---|---|---|---|
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | **`M`** — HEAD tem **R2**, working tree tem **R4** | **R3** (F3-SC / `GRAF-COM-B1-F3-03`) **+ R4** (F3-CF-02A) | **Decisão obrigatória (S01)** | é o **contrato** que dá base a `configuration.item_multiple_active_versions` e ao catálogo de 16 códigos | **ALTO** — R3 e R4 estão **entrelaçados no mesmo arquivo**; versionar R4 implica versionar R3 (§4) |
| `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` | `??` (402 linhas) | **F3-CF-02C** (auditoria independente) | **Condicional (recomendado)** | é a **origem nominal de A01–A04**, que o relatório 02D cita como objeto de correção; sem ela o 02D fica sem o documento que define os achados | **baixo** — documento de auditoria, sem código |
| `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` | `??` | **F3-CF-02** (R0, STOP anterior) | **Condicional** | antecessor declarado do 02B e origem do vocabulário de 16 casos; sem ele o 02B cita um arquivo inexistente no commit | **baixo** — narrativa de uma fase encerrada; contém um STOP já resolvido pela R4 |

**[INFERÊNCIA]** A cadeia documental `CF-02 → CF-02B → CF-02C → CF-02D` está **inteira** fora do
rastreamento (`??`). Versionar apenas 02B/02D faz os dois relatórios apontarem para documentos que
**não existirão** no repositório — quebra de rastreabilidade, não de execução (**R04**).

### 3.4 Categoria 4 — fora do commit (não pertencem a esta entrega)

| Caminho / grupo | Situação | Origem | Necessidade | Justificativa | Risco se incluído |
|---|---|---|---|---|---|
| `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/*.log` (8 arquivos) | **ignorados** (`.gitignore:62`) | F3-CF-02D | **Dispensável** (impossível versionar sem alterar `.gitignore`, o que é proibido) | proibido tocar `.gitignore` | n/a |
| `backend/database/migrations-core/2026_11_04_120000_*` e `…120100_*` | `??` | **F3-SC** | **Fora do commit** | escopos de permissão; não usados pelo serviço (§2.6) | mistura de frentes + deploy de schema |
| `backend/tests/Feature/{CommercialProvisioning,CommercialManagerIdentification,CommercialRollback}Test.php` | `??` | **F3-SC** | **Fora** | suíte de provisionamento | mistura de frentes |
| `backend/tests/Support/VerifiesCompanyIsolation.php` + `CompanyIsolationHarnessTest.php`, `AuditLogOriginTest.php` | `??` | **B0.3 / B0.1** | **Fora** | fundação transversal | mistura de frentes |
| `backend/app/Services/Audit/AuditLogService.php` | `M` | **B0.1** | **Fora** | comportamento idêntico em HEAD (§2.4) | quebra o isolamento do commit |
| `backend/tests/Feature/{BusinessDomainLegacyRemoval,PermissionsModuleTest}.php` | `M` | **F3-SC** | **Fora** | T-SC-08/T-SC-09 | mistura de frentes |
| `frontend/**` (13 `M`, incluindo `package.json` e `ui-kit.css`) | `M` | **R13-F2/F3, UX-03, IA-DEMO** | **Fora** | frontend não participa do núcleo L2 | viola "sem `frontend/`" |
| `AGENTS.md` | `M` | todas as frentes | **Fora** | histórico consolidado | mistura de frentes |
| ~430 demais `??` (`docs/reports/`, `docs/reports/evidence/`, `frontend/`, `backend/**`) | `??` | outras frentes | **Fora** | nenhuma relação com 02B/02D | mistura massiva |

---

## 4. Avaliação da ARQ-02 (R3 × R4)

### 4.1 O que está em cada lado

| Lado | Revisão | Evidência |
|---|---|---|
| **HEAD** (`cfd65d2`) | **R2** | `git show HEAD:…ARQ-02.md \| grep -m1 'Revisão vigente'` → **R2**; `grep -c 'item_multiple_active_versions'` = **0** |
| **Working tree** | **R4** | `:13` declara R4 vigente; `grep -n` devolve **6** ocorrências (linhas 13, 114, 1540, 1556, 1797, 2252) |
| Diff | **+136 / −25** linhas, **15 hunks** | `git diff --stat HEAD` |

**[FATO]** O arquivo já estava versionado e o último commit que o tocou foi **`be65f6c`**
(`git log --oneline -- docs/reports/GRAF-COM-B1-ARQ-02.md` → um único commit). Não é "arquivo novo":
é **arquivo compartilhado modificado** — a categoria de maior risco deste manifesto.

### 4.2 O que a R4 fixa e a implementação efetivamente usa

| Ponto do contrato | Onde na R4 | Uso na implementação | Conferência |
|---|---|---|---|
| Linha **16** de §8.2 — item com 2+ fichas com versão ativa ⇒ `422` | `:1540` | `ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS` (`:46`) + `resolveActiveVersion()` no serviço | **string idêntica** ✔ |
| Mensagem pt-BR da linha 16 | `:1797` — *“O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo.”* | `ItemCostCodes::MESSAGES` (`:128`) | **literal idêntico** ✔ |
| Catálogo de §11.1 com **16** códigos `configuration.*` | §11.1 | **16** constantes em `ItemCostCodes` (`:40-85`) | **16 = 16** ✔ |
| Envelope §11.3 `{message, code, errors}` | §11.3 | `ItemConfigurationException::render()` (`:79-87`) | ✔ |
| `422` para erro de validação de L2 | §8.2 | `ItemCostCodes::HTTP_UNPROCESSABLE` (`:94`) + `status()` | ✔ |
| Sem seleção automática da "mais recente" | `:1556` (`I-19`) | `resolveActiveVersion()` recusa 2+ versões | ✔ |

**[FATO]** **Não há divergência** entre implementação e R4 nos seis pontos materiais acima.

### 4.3 O problema: a R3 está **dentro** do mesmo arquivo

**[FATO]** Os **15 hunks** do diff, atribuídos pela revisão de origem:

| Origem | Hunks | Conteúdo |
|---|---|---|
| **R4 puro** | **4** | §8.2 linha 16 (`:1537-1568`); §11.1 linha do código novo (`:1794-1799`); §10 tabela de fases — “itens 1-9 **e 16**” (`:1729`); §10.3 gate — “homologação desta **R4**” (`:1768`) |
| **R3 puro** | **5** | §5.2 `D-B1-07` + nota `[FATO — R3]` (`:1165-1180`); §9.6 reescrita (`:1708-1722`); §10.1 F2/F6 sem `CoreModuleSeeder` (`:1740-1750`); §14.1 mapa de impacto (`:2055-2061`); §16 `D-B1-07` (`:2206`) |
| **Mistos (R3 + R4 no mesmo hunk)** | **6** | cabeçalho `:1-22` (cita **as duas** SPECs); tabela de revisões `:109-126` (cria as linhas **R3 e R4**); §15.5 `:2160` (“Arquivo entregue (R4)” + `[FATO — R3]`); §17.1+§17.2 `:2229-2266` (17.1 é R3, 17.2 é R4); §19 `:2294`; fechamento `:2341-2353` (`[FATO — R3]` seguido de `[FATO — R4]`) |

**[INFERÊNCIA]** Como o cabeçalho declara **R4** e a tabela de revisões lista **R3 como revisão anterior**,
a R4 **pressupõe** a R3: não existe uma revisão “R4 sem R3” que este documento possa representar.

### 4.4 Por que não se versiona apenas a R4

| Caminho tentado | Resultado | Veredito |
|---|---|---|
| `git add -p` (staging **parcial** dos hunks R4) | produziria um **R4 sem R3** — revisão que **nunca existiu**, com cabeçalho citando R3 como anterior e sem o conteúdo dela; o arquivo commitado ficaria internamente incoerente e o restante permaneceria *unstaged* (índice × working tree divergentes) | **REJEITADO** — criaria prova falsa de revisão |
| Commitar a ARQ-02 **inteira** (R3 + R4) | preserva a coerência interna e a rastreabilidade da R4 | **ACEITÁVEL, mas incorpora a R3** (frente F3-SC) → **exige autorização** |
| **Não** commitar a ARQ-02 agora | o commit de código fica limpo e auto-suficiente; em troca o código passa a implementar um código que **nenhuma versão versionada** do contrato contém (HEAD = R2, **0** ocorrências) | **ACEITÁVEL com pendência** — é exatamente o **A07** da auditoria 02C |

**[FATO]** O conteúdo da R3 **não é usado por nenhum arquivo desta entrega** (§2.6): a R3 trata da
criação dos escopos de permissão por migration, e o serviço **não** consulta permissão. Incluir a R3
não é necessidade técnica da 02B/02D — é consequência de as duas revisões morarem no mesmo arquivo.

### 4.5 Riscos documentais adicionais do arquivo no working tree

| Item | Fato |
|---|---|
| Citações absolutas deslocadas | **[FATO]** a própria R4 registra (§17.2, item 6) que as inserções deslocam as citações `:NNNN` posteriores (**+3** a partir de §0.6 e **+29** a partir de §8.2) e **não** as corrigiu — defeito conhecido, declarado pela entrega R4 |
| SPEC de origem da R4 sem espelho | **[FATO]** `grep -rln 'F3-CF-02A' docs/reports/*.md` devolve apenas `GRAF-COM-B1-ARQ-02.md` e `…-02B-relatorio.md`: **não existe** relatório/arquivo da SPEC `GRAF-COM-B1-F3-CF-02A` no repositório. O lastro da R4 é o §17.2 do próprio documento (**R05**) |
| Homologação | **[FATO]** `:14` declara “**AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R4)**” — a R4 **ainda não foi homologada** |

### 4.6 Conclusão da §4 — decisão **S01**

> **S01** — A ARQ-02 no working tree carrega **duas revisões de duas frentes distintas**. Versionar a R4
> sem a R3 é impossível sem produzir revisão fictícia; versionar o arquivo inteiro incorpora a R3
> (F3-SC). **A inclusão da ARQ-02 neste versionamento é decisão do Gerente**, não da Engenharia.

| # | Opção | Rastreabilidade da R4 | Conteúdo de outra frente | Risco residual |
|---|---|---|---|---|
| **A** | Commit **documental próprio** com a ARQ-02 (**R3+R4**), declarando as duas origens na mensagem | **preservada** | **sim (R3)** — só documentação, sem código nem schema | HEAD passa a citar M-A/M-B ainda não commitadas (o documento já cita fases F1–F7 futuras — padrão existente) |
| **B** | **Excluir** a ARQ-02 do versionamento e registrar **A07** como pendência aceita | **não** — código implementa código ausente do contrato | não | dívida documental mensurada: HEAD em R2 tem **0** ocorrências do código |
| **C** | Commit **acoplado** (ARQ-02 + M-A/M-B + testes F3-SC) | preservada | **sim, com código e schema** | **o maior**: mistura frentes e leva migration no mesmo commit |

---

## 5. Verificações de integridade

### 5.1 Resolução de classes a partir do HEAD

**[FATO]** 13/13 classes externas referenciadas pelos quatro arquivos existem no HEAD e estão **limpas**
(`git status` vazio para todos os caminhos de dependência). As 3 que não resolvem são o próprio
entregável (2 em `Support/`, 1 em `Services/`), e o teste não referencia nenhuma classe de outra
frente. **Conclusão: o conjunto `HEAD + os 4 arquivos` é auto-suficiente para carregar o serviço.**

### 5.2 Lint

**[FATO]** `php -l` nos quatro arquivos: **“No syntax errors detected”** em todos
(`ItemConfigurationService.php`, `ItemCostCodes.php`, `ItemConfigurationException.php`,
`ItemConfigurationServiceTest.php`).

### 5.3 Execução dos testes de configuração — **não executada** (limitação declarada)

**[FATO]** A SPEC proíbe **alterar bancos**, e `ItemConfigurationServiceTest` usa `DatabaseTransactions`
(`:54`) contra o banco de testes. **Não executei** a suíte nesta auditoria.

| Ponto | Situação |
|---|---|
| Números declarados | **24 cenários / 590 asserções** direcionados (02B: 18/416; 02D: 6 novos). Suíte oficial declarada: `31/409 · 273/4.666 · 304/5.075` |
| Lastro | evidências `f3cf02b-testes-direcionados.txt` e `f3cf02b-suites.txt` (versionáveis); os `.log` da 02D são **ignorados** |
| O que **posso** afirmar | por inspeção: dependências resolvem, lint limpo, schema existe no HEAD, fixture é autocontida |
| O que **não** posso afirmar | que a execução em `HEAD + selecionados` é verde. **Equivalência de execução não comprovada** (**L-01** / **R06**) |

**[INFERÊNCIA]** Como o único diferencial de backend entre o working tree e o HEAD dentro do *closure*
é o parâmetro **opcional** `$origin` do `AuditLogService` — chamado com 8 posicionais e sem referência a
`origin` (§2.4) —, a expectativa é de comportamento idêntico; **expectativa não é prova**.

### 5.4 Códigos de erro e contrato

**[FATO]** Conferência literal, código a código, do catálogo `ItemCostCodes` contra §11.1 da R4:
**16/16 strings `configuration.*` presentes e idênticas**, `HTTP_NOT_FOUND=404`/`HTTP_CONFLICT=409`/
`HTTP_UNPROCESSABLE=422`, e a mensagem da linha 16 **literalmente igual** à de `:1797`. Nenhum código
novo foi inventado e nenhum código de §11.2 foi reaproveitado.

---

## 6. Estratégia de versionamento isolado

### 6.1 Princípios adotados

1. **Nunca `git add -A` nem `git add .`** — o working tree tem **452** caminhos afetados por ≥ 8 frentes;
   qualquer adição global arrastaria código, migrations e frontend de terceiros.
2. **Caminhos explícitos**, um `git add <caminho>` por item do manifesto (§8).
3. **Nenhum arquivo parcialmente preparado**: para todo caminho preparado, `git diff <caminho>` deve sair
   **vazio** (o índice tem de conter o estado final do arquivo).
4. **Separação por natureza**: documentação e código em commits distintos, para que reverter código não
   desfaça contrato nem relatório (e vice-versa).
5. **Ordem**: contrato **antes** da implementação — é a ordem lógica e a que o repositório já pratica
   (a ARQ-02 R2 entrou em `be65f6c`, antes da F2-09 em `cfd65d2`).

### 6.2 Plano recomendado — **dois commits**

| Ordem | Commit | Conteúdo | Condição |
|---|---|---|---|
| **1º** | **documental** | `GRAF-COM-B1-ARQ-02.md` (**R3+R4** — **opção A** da §4.6) + `…CF-02-relatorio.md` + `…CF-02B-relatorio.md` + `…CF-02C-auditoria.md` + `…CF-02D-relatorio.md` + `…CF-02E-manifesto-versionamento.md` | **exige autorização sobre a R3 (S01)**. Na **opção B**, este commit leva os 5 relatórios **sem** a ARQ-02 |
| **2º** | **código + prova** | os **4 PHP** + as **5 evidências** `f3cf02b-*.txt` + `f3cf02d-concorrencia.php` | **não depende do 1º** para executar (§5.1) |

**[RECOMENDAÇÃO]** 1º commit em **opção A** (ARQ-02 R3+R4), com a mensagem declarando que a R3 vem de
`GRAF-COM-B1-F3-03`/F3-SC. Razão: sem ela, o 2º commit entrega código que implementa um erro
**inexistente** no contrato versionado (HEAD em R2, **0** ocorrências) — dívida que a auditoria 02C já
classificou como **A07**. Alternativa aceitável: **opção B**, com A07 registrada e ciência do Gerente.

**[RECOMENDAÇÃO]** **Não** usar a opção **C** (acoplar M-A/M-B): levaria migration e testes de outra
frente para o mesmo commit, contra o princípio 4 e o escopo declarado da 02B/02D (“sem migration”).

### 6.3 Comandos sugeridos (documentados, **não executados**)

```bash
# ---- 1º commit: documental ----
git add docs/reports/GRAF-COM-B1-ARQ-02.md \
        docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md \
        docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md \
        docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md \
        docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md \
        docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md
git diff --cached --name-only          # conferir contra a §8
git commit -F /caminho/da/mensagem-1.txt

# ---- 2º commit: código + prova ----
git add backend/app/Modules/Commercial/Services/ItemConfigurationService.php \
        backend/app/Modules/Commercial/Support/ItemCostCodes.php \
        backend/app/Modules/Commercial/Support/ItemConfigurationException.php \
        backend/tests/Feature/ItemConfigurationServiceTest.php \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-testes-direcionados.txt \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-controle-negativo.txt \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-lint.txt \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-varredura-codigos.txt \
        docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php
git diff --cached --name-only          # conferir contra a §8
git commit -F /caminho/da/mensagem-2.txt
```

### 6.4 Mensagens sugeridas (não executadas)

```
docs(reports): atualiza ARQ-02 para R3 e R4 (GRAF-COM-B1)

- R3 (GRAF-COM-B1-F3-03): escopos de permissao do B1 criados por migration
  de provisionamento em migrations-core (mecanismo R-1), nao por CoreModuleSeeder
- R4 (GRAF-COM-B1-F3-CF-02A): linha 16 de 8.2 e codigo aditivo
  configuration.item_multiple_active_versions (422, L2) em 11.1
- inclui os relatorios CF-02/02B/02C/02D e o manifesto de versionamento CF-02E
```

```
feat(commercial): implementa nucleo de configuracao do item e corrige A01-A04 (GRAF-COM-B1 F3-CF-02B/02D)

- ItemCostCodes: catalogo unico dos 16 codigos L2 de ARQ-02 R4 11.1
- ItemConfigurationException: envelope 11.3 com code aditivo e 404/409/422
- ItemConfigurationService: create/find/paginate/update/archive em transacao,
  versao ativa pinada no servidor, isolamento por empresa; value_number so
  aceita forma decimal (sem expoente e sem 5a casa) e value_text >255 e
  recusado (nao truncado); update/archive leem com SELECT ... FOR UPDATE
- ItemConfigurationServiceTest: 24 cenarios / 590 assercoes + 4 NCs e probe
  de concorrencia com duas conexoes
```

### 6.5 Checks de integridade **antes** de cada commit

| # | Check | Comando | Critério de aprovação |
|---|---|---|---|
| 1 | Estado do índice | `git status --porcelain` | só os caminhos da §8 aparecem como preparados |
| 2 | Conteúdo do índice | `git diff --cached --name-only` | **conjunto idêntico** à lista da §8, sem sobra |
| 3 | Sem preparação parcial | `git diff -- <cada caminho da §8>` | saída **vazia** |
| 4 | Sem terceiros | `git diff --cached --name-only \| grep -E '^(frontend/\|backend/database/\|AGENTS\.md\|backend/app/Services/Audit/)'` | **nenhum resultado** |
| 5 | Lint | `php -l` nos 4 PHP | “No syntax errors detected” |
| 6 | Suíte direcionada | `./vendor/bin/phpunit --filter ItemConfigurationServiceTest` | **24 testes verdes** — exige autorização, pois toca o **banco de testes** |
| 7 | Sem ignorados no índice | `git diff --cached --name-only \| grep -c '\.log$'` | **0** |

### 6.6 Limitações de prova desta auditoria

| ID | Limitação |
|---|---|
| **L-01** | **Não** executei a suíte (proibido alterar bancos). A equivalência `HEAD + selecionados` está provada por **inspeção** (resolução de classes, lint, schema), **não** por execução |
| **L-02** | O histórico declarado dos testes (24/590; `31/409 · 273/4.666 · 304/5.075`) vem das **evidências versionadas**, não de reexecução minha |
| **L-03** | As evidências da 02D são **majoritariamente ignoradas** (`*.log`): a prova numérica da 02D entra no repositório apenas **transcrita** no relatório |
| **L-04** | O *fingerprint* do working tree pode mudar por ação de **outra frente** durante o versionamento; os checks 1 e 2 da §6.5 são o que detecta isso |

---

## 7. Riscos e impedimentos

### 7.1 Impedimento (decisão exigida)

| ID | Descrição | Impacto | Encaminhamento |
|---|---|---|---|
| **S01** | **ARQ-02** carrega **R3 (F3-SC) + R4 (F3-CF-02A)** entrelaçadas; não há R4 sem R3 (§4) | o 1º commit da §6.2 não pode ser executado sem uma decisão | **decisão do Gerente** entre as opções **A** e **B** da §4.6 (recomendação: **A**) |

**[FATO]** `S01` **não** é impedimento do commit de **código**: os 4 arquivos são auto-suficientes (§5.1).

### 7.2 Riscos

| ID | Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|---|
| **R01** | Commitar o código **sem** a ARQ-02 → o contrato versionado (R2) **não** contém `configuration.item_multiple_active_versions` (**0** ocorrências) | **alta** se S01 = B | dívida documental = **A07** da 02C | opção **A**; se **B**, registrar A07 com ciência |
| **R02** | Commitar a ARQ-02 inteira → incorpora a **R3** de outra frente | **certa** na opção **A** | baixo (só documento; sem código, sem schema) | declarar as duas origens na mensagem (§6.4) |
| **R03** | Evidências da 02D **ignoradas** (`*.log`): 8 de 9 arquivos | **certa** | prova numérica fica só transcrita no relatório | já declarado como `CF02D-P04`; versionar o `concorrencia.php` |
| **R04** | Cadeia documental `CF-02/02B/02C/02D` **inteira** não rastreada: relatórios citam antecessores inexistentes | **alta** se só 02B/02D entrarem | quebra de rastreabilidade | incluir os 4 relatórios no 1º commit (§6.2) |
| **R05** | R4 **sem homologação** (`:14`) e **sem espelho da SPEC `F3-CF-02A`** no repositório | **certa** | contrato commitado antes do aceite | precedente: a R2 também foi commitada “aguardando homologação”; registrar no commit |
| **R06** | Equivalência `HEAD + selecionados` **não comprovada por execução** (L-01) | média | commit pode entrar sem prova de execução neste estado exato | rodar o check 6 da §6.5 **com autorização** |
| **R07** | Working tree com **452** caminhos de ≥ 8 frentes: risco de `git add -A` | média | commit contaminado | §6.1 princípio 1 + checks 1/2/4 da §6.5 |
| **R08** | Citações absolutas `:NNNN` deslocadas na R4 (**+3** e **+29**) | certa | referências imprecisas no documento | defeito já declarado pela própria R4 (§17.2, item 6) |
| **R09** | `frontend/package.json` modificado por terceiros | baixa (se os checks forem seguidos) | alteração de dependência entraria no commit | check 4 da §6.5 barra `frontend/` |

---

## 8. Manifesto final

**16 arquivos**, com caminho relativo à raiz do repositório. Nenhum é de outra frente, nenhum é
migration, nenhum é `frontend/`, nenhum é dependência.

### 8.1 Commit 1 — documental (6 arquivos)

| # | Caminho exato | Situação atual | Natureza |
|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | **`M`** (HEAD R2 → working tree R4) | **contrato** — decisão **S01** pendente |
| 2 | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` | `??` | antecessor R0 (STOP resolvido pela R4) |
| 3 | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` | `??` (391 linhas) | relatório da entrega do núcleo |
| 4 | `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` | `??` (402 linhas) | auditoria independente (origem de A01–A04) |
| 5 | `docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md` | `??` (500 linhas) | relatório das correções |
| 6 | `docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md` | `??` (**este**) | manifesto de versionamento |

### 8.2 Commit 2 — código + prova (10 arquivos)

| # | Caminho exato | Linhas / bytes | Natureza |
|---|---|---|---|
| 7 | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | 859 linhas | serviço de domínio (5 portas) |
| 8 | `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | 214 linhas | catálogo dos 16 códigos L2 |
| 9 | `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` | 88 linhas | envelope §11.3 |
| 10 | `backend/tests/Feature/ItemConfigurationServiceTest.php` | 1.986 linhas | 24 cenários / 590 asserções |
| 11 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt` | 1.012 B | suíte oficial |
| 12 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-testes-direcionados.txt` | 1.484 B | 18/416 |
| 13 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-controle-negativo.txt` | 2.211 B | 7/7 NCs |
| 14 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-lint.txt` | 387 B | lint |
| 15 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-varredura-codigos.txt` | 1.509 B | catálogo × emissão |
| 16 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` | 11.253 B | sonda de concorrência (2 conexões) |

### 8.3 Lista a **excluir** explicitamente

`AGENTS.md` · `backend/app/Services/Audit/AuditLogService.php` ·
`backend/tests/Feature/{BusinessDomainLegacyRemoval,PermissionsModuleTest}.php` ·
`backend/database/migrations-core/2026_11_04_120000_*` · `…120100_*` ·
`backend/tests/Feature/{CommercialProvisioning,CommercialManagerIdentification,CommercialRollback,AuditLogOriginTest,CompanyIsolationHarnessTest}.php` ·
`backend/tests/Support/VerifiesCompanyIsolation.php` · **todo** `frontend/**` (13 `M` + `??`) ·
**todos** os `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/*.log` (ignorados) · os ~430 demais `??`.

---

## 9. Estado final do Git

| Item | Antes | Depois |
|---|---|---|
| Branch | `main` | **`main`** |
| HEAD | `cfd65d23221636064fe47d2b0978030a6fc7f425` | **`cfd65d23221636064fe47d2b0978030a6fc7f425`** (inalterado) |
| Índice (*staging*) | vazio | **vazio** — `git diff --cached --name-only` → **0** linhas |
| Caminhos no working tree (`-uall`) | 452 | **453** — a única diferença é **este relatório** |
| *Fingerprint* sem este relatório | `e27255ed…c2fac8138` | **`e27255ed…c2fac8138`** (idêntico) |

**[FATO]** A comparação é exata: `git status --porcelain -uall | grep -v 'GRAF-COM-B1-F3-CF-02E-manifesto' | shasum -a 256`
devolve **o mesmo hash** do início da rodada — logo **nenhum outro arquivo do repositório foi criado,
alterado ou removido** por esta auditoria.

**[FATO — ausência de operações proibidas]** Nesta rodada **não** foram executados `git add`,
`git commit`, `git push`, `git reset`, `git clean`, `git stash`, `git checkout` nem `git restore`;
**nenhuma** migration foi executada; **nenhum** banco foi alterado; **nenhum** build ou suíte foi rodado;
**nenhum** arquivo de código, teste, configuração, `.gitignore`, relatório anterior ou documento de
arquitetura foi modificado. Não houve deploy.

---

## 10. Veredito

| Critério de aceite | Situação |
|---|---|
| Estado do Git inventariado (HEAD, branch, `M`, `??`, ignorados) | **cumprido** — §1 |
| Dependências mapeadas e classificadas | **cumprido** — §2 (13/13 classes externas no HEAD; **0** dependências obrigatórias ausentes) |
| Matriz com Caminho/Situação/Origem/Necessidade/Justificativa/Risco | **cumprido** — §3 (4 categorias) |
| ARQ-02 R3/R4 avaliada e conteúdo de outras frentes identificado | **cumprido** — §4 (15 hunks: 4 R4, 5 R3, 6 mistos) |
| Estratégia de versionamento isolado | **cumprido** — §6 (2 commits, caminhos explícitos, 7 checks) |
| Sem preparação, commit, push ou deploy | **cumprido** — §9 |
| Preservação dos códigos de erro aprovados | **cumprido** — §5.4 (16/16 idênticos; mensagem da linha 16 literal) |

### Veredito: **F3-CF-02E — MANIFESTO APTO PARA DECISÃO**

**[FATO]** Não há impedimento de versionamento do entregável: os **4 arquivos de código** são
**auto-suficientes** em relação ao HEAD (§5.1), têm lint limpo (§5.2), não exigem migration nova (§2.5) e
não dependem de alteração de nenhuma outra frente (§2.4/§2.6). O manifesto tem **16 arquivos** em
**2 commits**, com checks que impedem contaminação (§6.5).

**[INFERÊNCIA]** O único item que a Engenharia **não** pode decidir é **S01** (ARQ-02: R3 + R4 no mesmo
arquivo). Ele **não** bloqueia o commit de código; bloqueia apenas a **forma** de versionar o contrato.

**Decisões que aguardam o Gerente:**

1. **S01** — opção **A** (commit documental próprio com ARQ-02 **R3+R4**, recomendada) ou opção **B**
   (excluir a ARQ-02 e assumir **A07** por escrito);
2. autorização para incluir os relatórios **CF-02** e **CF-02C** no commit documental (**R04**);
3. autorização para rodar a suíte direcionada antes do commit (**R06**, check 6 — toca o banco de testes);
4. aceite de que a R4 entra **sem homologação** e **sem espelho da SPEC `F3-CF-02A`** (**R05**), como já
   ocorreu com a R2 em `be65f6c`.

**[RECOMENDAÇÃO]** Autorizar o plano da §6.2 (**opção A**): dois commits, contrato antes do código, com
as mensagens da §6.4 e os 7 checks da §6.5. É o caminho que preserva **simultaneamente** o isolamento por
frente (nenhum código de terceiros) e a rastreabilidade da R4 (código nunca órfão de contrato).

---

*Relatório R0 de `GRAF-COM-B1-F3-CF-02E` — emitido em 2026-11-05. Auditoria **somente leitura**: nenhum
staging, commit, push, deploy, migration, build, suíte ou alteração de código foi executado.*








