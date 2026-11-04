# GRAF-COM-B1-F1-04 — Preparação e validação do commit composto

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-B1-F1-04** — validar a viabilidade de um **commit composto** do backend de fichas técnicas (`R13-F1/F2/F3` + `GRAF-COM-B1-F1`) |
| Natureza | **Verificação controlada** — nenhum código, teste, migration, configuração ou infraestrutura alterado; **nenhum** comando de escrita no Git |
| Data | 4 de novembro de 2026 |
| Referências | `GRAF-COM-B1-ARQ-02` (R2), `GRAF-COM-B1-F1-relatorio.md`, `GRAF-COM-B1-F1-02-verificacao.md`, `GRAF-COM-B1-F1-03-versionamento.md`, relatórios `GRAF-BASE-04.R13-F1/F2/F3` |
| Ambiente de teste | Runner oficial `infrastructure/tests/run-suites.sh` (container **efêmero** `docker run --rm` + MySQL 8.0 exclusivo `gpros_grafica_tests`). **O container de desenvolvimento e o banco `gpros_grafica_local` não foram usados.** |
| Parecer | **VIÁVEL COM RESSALVAS** — reprodutível a partir do `HEAD`; liberação condicionada a **2 decisões do Gerente** (§8, G-1 e G-2) |

---

## 0. Como a verificação foi feita

| Ferramenta | Uso |
|---|---|
| `mcp__codegraph.codegraph_explore` | **Primeira** ação de descoberta (regra do repositório): mapa do núcleo `Support/Cost/*` e blast radius de `TechnicalSheetCostService`, `TechnicalSheetCostInsumoResolver`, `CostInsumoMap`, `CompositionStage` (14/8/11 chamadores; consumidor `TechnicalSheetController`). Índice com `codegraph.db` de 4-nov 10:20, **anterior** a esta rodada e a todo o código em análise — nenhuma alteração de código ocorreu depois, portanto **sem** `codegraph sync` |
| `git rev-parse` / `git log` / `git status` / `git diff` / `git show` / `git check-ignore` | **Somente leitura** (§1, §2, §3, §7) |
| `shasum -a 256` / `wc -l` / `ls -lT` / `grep` | Integridade, tamanho, conteúdo e atribuição por entrega (§2, §3, §4) |
| `docker run --rm` com a imagem `gpros-grafica-runtime:local`, rede `gpros_grafica_tests_network` e `--env-file runner.env` | `php -l`, testes direcionados e conferência da assinatura de `AuditLogService` **na versão do `HEAD`** (§4.3) |
| `infrastructure/tests/run-suites.sh suites` | Suíte oficial (§6) |

**Não** foram executados `git add`, `git commit`, `git push`, `git reset`, `git clean`, `git stash`, `git checkout`, troca de branch, `git worktree`, migration, seeder, build, deploy ou qualquer alteração em Docker/compose.

---

## 1. V1 — Integridade do Git

| Item | Valor verificado | Esperado | Situação |
|---|---|---|---|
| Branch | `main` | `main` | ✓ |
| `HEAD` | `32b0c0ba7e21d4cc96828dd919a2002f1a105a6b` | `32b0c0ba7e21d4cc96828dd919a2002f1a105a6b` | ✓ |
| Autor / data | Douglas Jones `<douglas.jones.lopes@gmail.com>` — `2026-10-26 10:41:00 -0300` | — | ✓ |
| Mensagem | `docs(reports): consolida relatorios tecnicos, auditorias e evidencias de QA` | — | ✓ |

### 1.1 Working tree

| Contagem | Agregada (`--porcelain`) | Individualizada (`-uall`) |
|---|---|---|
| `M` (modificados) | **24** | **24** |
| `??` (novos) | **170** | **411** |

A diferença `170 × 411` é a agregação de diretórios não rastreados (`Support/Cost/`, `docs/reports/evidence/*`, `backend/tests/Support/`, `frontend/tests/`) em uma única entrada. Contra a linha de base do F1-03 (**24 `M`** + **168 `??`**), o working tree trazia **170 `??`** na inspeção desta rodada e passou a **171** depois de gravado este relatório.

Dois fatos importam e ambos foram verificados:

- **`M` continua exatamente 24**, e a lista é **a mesma** do F1-03 — os 24 estão classificados um a um no §7, sendo 8 do conjunto. Ou seja, **nenhum arquivo do produto foi criado ou modificado** por esta rodada.
- O acréscimo de `??` (**+2/+3**) é inteiramente artefato desta rodada: a pasta de evidência `docs/reports/evidence/GRAF-COM-B1-F1-04/` e este relatório. Nenhuma linha de código, teste ou migration entrou no working tree por conta desta verificação.


### 1.2 Estado por arquivo do conjunto proposto

Todos os 17 arquivos de código/migration/teste estão exatamente no estado declarado pela SPEC: **8 `M`** (os oito de `TechnicalSheets/`), **7 `??`** em `Support/Cost/`, **1 `??`** de migration e **1 `??`** de teste.

**Nenhuma alteração inesperada:** os `mtime` dos dez arquivos F1 são de **4-nov 09:21–10:01** (anteriores ao relatório F1-03, de 10:39) e os dos sete arquivos das demais entregas são de **26-out 11:39–12:07** (migration 11:39:29 · modelo 11:39:50 · presenter 11:43:47 · serviço 12:07:32) e **27-out 09:51** (os três `Requests`) — o F1 **não** reescreveu nenhum arquivo de outra entrega depois da homologação dela.

---

## 2. Inventário fechado do conjunto proposto

### 2.1 Código de aplicação — 17 arquivos (`+711/−123` nos modificados · 733 linhas novas em `Support/Cost/`)

| # | Arquivo | Estado Git | Tamanho | Entrega de origem |
|---|---|---|---|---|
| 1 | `Support/Cost/CompositionMaterialLink.php` | `??` | 59 linhas | F1 |
| 2 | `Support/Cost/CompositionResourceLink.php` | `??` | 42 linhas | F1 |
| 3 | `Support/Cost/CompositionStage.php` | `??` | 124 linhas | F1 |
| 4 | `Support/Cost/CostInsumoMap.php` | `??` | 179 linhas | F1 |
| 5 | `Support/Cost/TechnicalSheetCostComposition.php` | `??` | 74 linhas | F1 |
| 6 | `Support/Cost/TechnicalSheetCostCompositionProjector.php` | `??` | 127 linhas | F1 |
| 7 | `Support/Cost/TechnicalSheetCostInsumoResolver.php` | `??` | 128 linhas | F1 |
| 8 | `Services/TechnicalSheetCostService.php` | `M` | 664 linhas (`+303/−74`) | **F1 + R13-F3** |
| 9 | `Services/TechnicalSheetReadinessService.php` | `M` | 297 linhas (`+91/−40`) | **F1 + R13-F1 (G-3)** |
| 10 | `Models/TechnicalSheetStage.php` | `M` | `+93/−0` | R13-F1 |
| 11 | `Services/TechnicalSheetService.php` | `M` | `+74/−1` | R13-F1 + R13-F2 |
| 12 | `Presenters/TechnicalSheetVersionPresenter.php` | `M` | `+8/−0` | R13-F1 |
| 13 | `Requests/Concerns/ValidatesVersionPayload.php` | `M` | `+131/−4` | R13-F1 + **R13-F4.2-B3-FIX** (§8 G-1) |
| 14 | `Requests/StoreTechnicalSheetRequest.php` | `M` | `+10/−2` | R13-F1 + **R13-F4.2-B3-FIX** |
| 15 | `Requests/UpdateTechnicalSheetVersionRequest.php` | `M` | `+1/−2` | R13-F1 + **R13-F4.2-B3-FIX** |
| 16 | `database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | `??` | 45 linhas | R13-F1 |
| 17 | `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | `??` | 1.180 linhas | F1 |

Total do conjunto de código: **733 linhas novas** em `Support/Cost/` + **45** da migration + **1.180** do teste + `+711/−123` nos oito modificados.

### 2.2 Documentação proposta

| Item | Estado Git | Observação |
|---|---|---|
| `docs/reports/GRAF-COM-B1-F1-relatorio.md` | `??` | relatório homologado da entrega |
| `docs/reports/GRAF-COM-B1-F1-02-verificacao.md` | `??` | verificação que sustenta o `F1-R02` e as classificações G-1/G-2/G-3 |
| `docs/reports/GRAF-COM-B1-F1-03-versionamento.md` | `??` | parecer de versionamento (bloqueio do commit isolado) |
| `docs/reports/GRAF-COM-B1-F1-04-commit-composto.md` | `??` (este) | parecer desta verificação |
| `docs/reports/evidence/GRAF-COM-B1-F1/` | `??` | 6 arquivos — **5 ignorados** pelo Git (§8 G-2) |
| `docs/reports/evidence/GRAF-COM-B1-F1-02/` | `??` | 8 arquivos — **2 ignorados** pelo Git (§8 G-2) |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | `??` | **necessário à rastreabilidade** (justificado abaixo) |

**`ARQ-02` — sim, necessário à rastreabilidade.** O relatório F1 se identifica como “F1 do `GRAF-COM-B1-ARQ-02` (R2)” e fundamenta o escopo (`CB1-01…CB1-07`, decisão D-2) e a própria contagem de testes no §13 do contrato (“a tabela §13 do `GRAF-COM-B1-ARQ-02` prevê T-EQ-01…05 + T-PR-01…05”). Commitar o F1 sem o contrato deixa o relatório homologado citando documento **inexistente** no repositório. Classificação: **incluir**. Ressalva: o `ARQ-02` é documental (R0/R1/R2, 3–4-nov) e não tem relação com código.

### 2.3 Artefatos exclusivos desta rodada (não pertencem ao conjunto do commit)

| Item | Observação |
|---|---|
| `docs/reports/evidence/GRAF-COM-B1-F1-04/f1-04-php-lint.log` | ignorado por `*.log` |
| `docs/reports/evidence/GRAF-COM-B1-F1-04/f1-04-testes-direcionados.log` | ignorado por `*.log` |
| `docs/reports/evidence/GRAF-COM-B1-F1-04/unit.log` · `feature.log` · `full.log` | saída bruta da suíte oficial; ignorados por `*.log` |
| `docs/reports/evidence/GRAF-COM-B1-F1-04/f1-04-suites-summary.txt` | **rastreável** (`.txt`) |

Registrados aqui para que o Gerente decida se acompanham o commit ou permanecem como evidência local.

---

## 3. V1 (continuação) — Conferência dos SHA-256

### 3.1 Os dez arquivos F1 contra o relatório F1-03

Recalculados nesta rodada com `shasum -a 256`. **10/10 idênticos** ao registrado em `GRAF-COM-B1-F1-03-versionamento.md`:

| Arquivo | Linhas | Situação |
|---|---|---|
| `Support/Cost/CompositionMaterialLink.php` | 59 | ✓ idêntico |
| `Support/Cost/CompositionResourceLink.php` | 42 | ✓ idêntico |
| `Support/Cost/CompositionStage.php` | 124 | ✓ idêntico |
| `Support/Cost/CostInsumoMap.php` | 179 | ✓ idêntico |
| `Support/Cost/TechnicalSheetCostComposition.php` | 74 | ✓ idêntico |
| `Support/Cost/TechnicalSheetCostCompositionProjector.php` | 127 | ✓ idêntico |
| `Support/Cost/TechnicalSheetCostInsumoResolver.php` | 128 | ✓ idêntico |
| `Services/TechnicalSheetCostService.php` | 664 | ✓ idêntico |
| `Services/TechnicalSheetReadinessService.php` | 297 | ✓ idêntico |
| `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | 1.180 | ✓ idêntico |

**Condição de STOP “divergência de hash de arquivo F1”: NÃO atingida.** Nenhum dos dez arquivos mudou desde a inspeção F1-03 — inclusive nenhum efeito colateral desta rodada.

### 3.2 Linha de base nova para os sete arquivos sem hash registrado

O F1-03 registrou hash **apenas** dos dez arquivos do F1. Ficam gravados **agora**, para que a conferência no momento do `git add` tenha referência — é a “responsabilidade dos hashes” do `ARQ-04` aplicada ao conjunto composto:

| Arquivo | `sha256` (linha de base F1-04) |
|---|---|
| `Models/TechnicalSheetStage.php` | `dc46d16fb6ec7282dc3d69ca8735e248a68bafaacaaed4a273913c282de8764e` |
| `Requests/Concerns/ValidatesVersionPayload.php` | `c6fa312c58e528da8477aa8ad71fab9a1110595a3429dcf0c8747326b88c4e01` |
| `Requests/StoreTechnicalSheetRequest.php` | `d79cbb75357babdb2ae3eeca7fbf85b74df235c0f22e4c51ef292e3cf76b58d9` |
| `Requests/UpdateTechnicalSheetVersionRequest.php` | `51f41ed0e3619d9bb38fb6ae3e1237a12e4ae5a174cf7c7630696b2c4c5e2865` |
| `Presenters/TechnicalSheetVersionPresenter.php` | `b6d0f8517590b50ce4eaa228e3c2acfe28a04a417405c957f3fbc6b74221c9dd` |
| `Services/TechnicalSheetService.php` | `e1862178a42c5045d202563bd9cef24ae102997e50774190902ebcf5dadd44a2` |
| `migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | `ec64c487527b7a8d76b389d722519017b9282056871c16d1af7a8c81ba8ac514` |

---

## 4. V2 — Dependências

### 4.1 Método

Extraíram-se **todos** os imports (`use`) e **todas** as referências estáticas de classe (`Classe::membro`) dos 17 arquivos do conjunto e classificou-se cada símbolo em: **no conjunto**, **inalterado no `HEAD`** ou **fora do conjunto**. Conjunto completo das referências estáticas:

```
BcMath::add / ceilDiv / compare / div / isZero / mul / of / round
CatalogItem::STATUS_ACTIVE
CostInsumoMap::fromModels
Material::STATUS_ACTIVE / query
ProductiveOperation::STATUS_ACTIVE / query
ProductiveResource::STATUS_ACTIVE / query
TechnicalSheetStage::OUTSOURCED_BASIS_PER_BATCH / SETUP_COST_MODES /
  SETUP_COST_MODES_REQUIRING_DECLARED_COST / SETUP_COST_MODE_STAGE /
  SETUP_COST_MODE_STAGE_PLUS_RESOURCE / normalizeSetupCostMode /
  outsourcedBasisLabel / setupCostModeLabel
TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH / consumptionModeLabel
TechnicalSheetVersion::STATUS_ACTIVE / STATUS_LABELS
UnitVocabulary::labelOf / sameDimension
ValidationException::withMessages
```

### 4.2 Classificação de cada dependência

| Símbolo | Origem | Estado no `HEAD` | No conjunto? | Conclusão |
|---|---|---|---|---|
| `BcMath::*` (8 membros) | `TechnicalSheets/Support/BcMath.php` | inalterado | não | ✓ resolvido no `HEAD` |
| `UnitVocabulary::*` (2) | `TechnicalSheets/Support/UnitVocabulary.php` | inalterado | não | ✓ resolvido no `HEAD` |
| `TechnicalSheetStage::*` (8) | `Models/TechnicalSheetStage.php` | **modificado** | **sim** | ✓ fechado |
| `TechnicalSheetStageMaterial::*` | `Models/TechnicalSheetStageMaterial.php` | inalterado | não | ✓ resolvido no `HEAD` |
| `TechnicalSheetVersion::*` | `Models/TechnicalSheetVersion.php` | inalterado | não | ✓ resolvido no `HEAD` |
| `Material` / `ProductiveResource` / `ProductiveOperation` / `CatalogItem` | Models de outros módulos | inalterados | não | ✓ resolvidos no `HEAD` |
| `ValidationException` | Laravel | — | — | ✓ framework |
| `Tests\TestCase` (teste do F1) | `tests/TestCase.php` | inalterado | não | ✓ resolvido no `HEAD` |
| coluna `setup_cost_mode` em `technical_sheet_stages` | **migration** | — | **sim (item 16)** | ✓ fechado |
| `AuditLogService::log` | `app/Services/Audit/AuditLogService.php` | **modificado (B0)** e **fora do conjunto** | não | ver 4.3 |

**Nenhuma dependência obrigatória fora do conjunto foi encontrada no código.** É o oposto do diagnóstico do F1-03: as dependências que impediam o commit **isolado** do F1 (constantes de modalidade no modelo `TechnicalSheetStage`, materialização de `setup_cost_mode` em `TechnicalSheetService`/presenter/requests e a migration da coluna) estão **todas dentro** do conjunto composto.

### 4.3 Compatibilidade com o `AuditLogService` do `HEAD` (B0 fora do commit)

O `TechnicalSheetService` faz **9 chamadas** a `AuditLogService::log(...)`, todas com **8 argumentos posicionais** — exatamente a assinatura do `HEAD` (`log(?int $userId, ?int $companyId, string $action, Request $request, string $entity, ?int $entityId, ?array $before, ?array $after)`); nenhuma usa argumento nomeado nem `origin`. A alteração do B0 acrescenta `string $origin = self::ORIGIN_API` **no fim** da assinatura (opcional, com default), portanto:

- com o `AuditLogService` **do `HEAD`** (commit composto **sem** B0): as 9 chamadas continuam válidas — **nada quebra**;
- com o `AuditLogService` **do working tree** (B0 aplicado, não commitado): as mesmas 9 chamadas continuam válidas.


Verificado no código do `HEAD` (`git show HEAD:backend/app/Services/Audit/AuditLogService.php`) e confirmado pela suíte oficial, que executa o conjunto **sem** o B0 e passa (§6). **O B0 permanece corretamente fora do commit composto.**

### 4.4 Dependências invertidas (quem consome o conjunto)

| Consumidor | Estado | Impacto |
|---|---|---|
| `TechnicalSheetController` → `TechnicalSheetCostService` / `TechnicalSheetReadinessService` | inalterado no `HEAD`; assinaturas públicas preservadas | ✓ nenhum |
| `TechnicalSheetVersionPresenter` | **no conjunto** | ✓ fechado |
| Rotas `/api/v1/technical-sheets/**` | nenhuma alteração no working tree | ✓ nenhum contrato de rota novo |
| `frontend/` (R13-F2/F3) | modificado, **fora do conjunto** | ver §8 G-4 |

---

## 5. V3 — Isolamento e reprodutibilidade a partir do `HEAD`

### 5.1 O que “reprodutível a partir do `HEAD`” exige

Uma árvore limpa em `32b0c0ba` + **somente** os 17 arquivos do §2.1 deve: compilar (`php -l`), resolver todos os símbolos e passar a suíte. Os três requisitos foram checados:

| Requisito | Prova | Resultado |
|---|---|---|
| Sintaxe | `php -l` nos 17 arquivos (§6.1) | ✓ 0 erros |
| Resolução de símbolos | tabela do §4.2 — todo símbolo resolve para o conjunto ou para arquivo inalterado no `HEAD` | ✓ fechado |
| Schema | a migration da coluna `setup_cost_mode` está **no conjunto** e o runner oficial recria o banco do zero a cada execução | ✓ fechado |
| Suíte | execução oficial sem o restante do working tree (§6.2) | ✓ 250/4.152 |

Ou seja, o conjunto é **autossuficiente**. Nenhum dos arquivos do conjunto importa constante, método, coluna ou classe criada em arquivo **modificado e excluído** do commit.

### 5.2 O que sustenta a conclusão (e o seu limite)

A prova de isolamento desta rodada é **estática** (referências de símbolo + schema) **mais** a execução da suíte sobre o estado atual do working tree. **Não** foi construída uma árvore limpa em `HEAD` + conjunto: isso exigiria `git worktree`/cópia/checkout, vedados pela SPEC e pelas regras de não escrita no Git.

O elo que fecha a lacuna é o **argumento de superconjunto** dos testes (§6.3): os testes de feature commitados são `HEAD` e as versões do working tree **contêm** todas as asserções do `HEAD` (diffs `+624/−4` e `+224/−0`, com as 4 linhas removidas sendo apenas a assinatura do helper e duas linhas de fixture substituídas por equivalente que preserva `base_quantity = 1000`). Como a execução aprovada roda o **superconjunto**, ela aprova também o subconjunto do `HEAD`.

**Limite declarado:** reprodutibilidade provada por análise estática + superconjunto, **não** por build em árvore limpa. Se o Gerente quiser a prova empírica, o procedimento (a autorizar) seria: `git worktree add /tmp/f1-04-head 32b0c0ba` → copiar os 17 arquivos → `run-suites.sh all` → `git worktree remove`. Registrado como **F1-04-P01**.

### 5.3 O que o conjunto deixa deliberadamente fora

| Fora do conjunto | Efeito de ficar fora |
|---|---|
| `backend/app/Services/Audit/AuditLogService.php` (B0.1) | nenhum — as 9 chamadas de 8 argumentos são compatíveis (§4.3) |
| `backend/tests/Support/VerifiesCompanyIsolation.php` + `CompanyIsolationHarnessTest` + `AuditLogOriginTest` (B0.3) | nenhum — testes de outra frente, não referenciados pelo conjunto |
| `TechnicalSheetCostCalculationTest` / `TechnicalSheetsModuleTest` (versões do working tree) | **reduz a cobertura commitada**, não quebra nada (G-3) |
| `frontend/**` (R13-F2/F3) | backend continua compatível: campos novos têm default e o frontend do `HEAD` simplesmente os ignora (G-4) |
| `docs/reports/**` de outras frentes (R13, B0, UX-03, ESTAB) | nenhum efeito técnico |
| `AGENTS.md`, `.gitignore`, `infrastructure/**`, `.env`, credenciais | nenhum; permanecem intactos e não entram no commit |

---

## 6. V4 — Contratos e testes

Tudo executado **na versão do `HEAD` para o que está fora do conjunto e na versão do working tree para o que está dentro**, no runner oficial efêmero. Evidências em `docs/reports/evidence/GRAF-COM-B1-F1-04/`.

### 6.1 `php -l` — 17 arquivos

**0 erros** (`f1-04-php-lint.log`, 17 linhas `No syntax errors detected`).

### 6.2 Suíte oficial — `infrastructure/tests/run-suites.sh suites`

| Suíte | Testes | Asserções | Linha de base F1 | Situação |
|---|---|---|---|---|
| unit | **31** | **409** | 31 / 409 | ✓ idêntico |
| feature | **219** | **3.743** | 219 / 3.743 | ✓ idêntico |
| full | **250** | **4.152** | 250 / 4.152 | ✓ idêntico |

`steps_failed=0`, `suite_exit=0`, `EXIT=0` (`f1-04-suites-summary.txt`, `unit.log`, `feature.log`, `full.log`). **Zero regressões** contra a linha de base do F1 — inclusive nos 13 testes de `TechnicalSheetsModuleTest` e nos 19 de `TechnicalSheetCostCalculationTest`, que rodam na versão do **working tree** e continuam verdes, o que já cobre qualquer efeito da parte B3-FIX sobre eles.

### 6.3 Testes direcionados

`TechnicalSheetCostCompositionEquivalenceTest|TechnicalSheetCostCalculationTest|TechnicalSheetsModuleTest` → **44 testes / 593 asserções** (`f1-04-testes-direcionados.log`), **idêntico** à linha de base do F1 (equivalência 12/115 + cálculo 19/278 + módulo 13/200).

Isso também confirma que o commit **não** ganha nem perde teste: o conjunto inclui **apenas** o teste de equivalência; os outros dois seguem para o commit na versão do `HEAD`. A compatibilidade da versão do `HEAD` com o código novo é garantida pelo §5.2 (diffs aditivos + helper equivalente).

### 6.4 Contratos de API preservados

Nenhuma rota, controller, presenter de listagem ou formato de resposta **existente** mudou de forma incompatível: `TechnicalSheetVersionPresenter` só **acrescenta** campos (`setup_cost_*`), o `options` só acrescenta chaves (`setup_cost_modes`, `fixed_setup_cost`), e `calculate()`/`evaluate()` mantêm assinatura e envelope (provado por equivalência no teste do F1, T-EQ-01…06).

---

## 7. V5 — Conferência de exclusões

Os **24 arquivos `M`** do working tree foram classificados um a um:

| Categoria | Arquivos | No commit? |
|---|---|---|
| Backend `TechnicalSheets/` (a entrega) | `Models/TechnicalSheetStage.php`, `Presenters/TechnicalSheetVersionPresenter.php`, `Requests/Concerns/ValidatesVersionPayload.php`, `Requests/StoreTechnicalSheetRequest.php`, `Requests/UpdateTechnicalSheetVersionRequest.php`, `Services/TechnicalSheetCostService.php`, `Services/TechnicalSheetReadinessService.php`, `Services/TechnicalSheetService.php` | **SIM** (8) |
| Backend — outro assunto | `app/Services/Audit/AuditLogService.php` (B0.1) | **NÃO** |
| Backend — testes | `tests/Feature/TechnicalSheetCostCalculationTest.php`, `tests/Feature/TechnicalSheetsModuleTest.php` | **NÃO** (G-3) |
| Frontend — fichas técnicas (R13-F2/F3) | `TechnicalSheetCostPanel.tsx`, `TechnicalSheetStageCard.tsx`, `TechnicalSheetVersionEditor.tsx`, `[id]/page.tsx`, `nova/page.tsx`, `technicalSheetBlockerTargets.ts`, `services/technicalSheetService.ts`, `styles/ui-kit.css` | **NÃO** (G-4) |
| Frontend — outra frente | `components/super-agent/SuperAgent.module.css`, `components/super-agent/SuperAgentPanel.tsx`, `lib/superAgent.ts`, `package.json` | **NÃO** |
| Governança | `AGENTS.md` | **NÃO** |

### 7.1 Checklist de exclusão exigido pela SPEC

| Item a excluir | Verificado | Situação |
|---|---|---|
| Arquivos de `frontend/` | 12 arquivos `M` + 6 entradas `??` (`frontend/tests/`, `frontend/lib/`, `frontend/app/`, `frontend/components/`) permanecem fora do conjunto | ✓ fora |
| `AGENTS.md` | `M` no working tree, **não** listado no conjunto | ✓ fora |
| `AuditLogService` e infraestrutura do B0 | `AuditLogService.php` (M), `tests/Support/VerifiesCompanyIsolation.php`, `CompanyIsolationHarnessTest`, `AuditLogOriginTest` | ✓ fora |
| Arquivos de outras frentes (super-agent, UX-03, ESTAB, R13 docs/evidências) | ~159 entradas agregadas em `docs/reports/**` — apenas 7 são do conjunto (§2.2) | ✓ fora |
| `infrastructure/**`, `docker-compose*`, `.env`, credenciais | **nenhuma** alteração no working tree; `runner.env` vive em `~/.config/gpros-grafica-tests/` (fora do repositório) | ✓ fora |
| Migrations além da do conjunto | só **1** `??` em `backend/database/migrations-core/`; nenhuma outra pendente | ✓ fora |
| Arquivos gerados por execução (logs, caches, `vendor/`, `node_modules/`) | cobertos por `.gitignore`; não aparecem em `git status` | ✓ fora |
| Segredos em documentação/evidências propostas | `grep -niE 'password\|senha\|Bearer\|api_key\|secret\|token'` nos `.json`/`.txt`/`.md` do conjunto → **0 ocorrências** | ✓ limpo |

**Nenhum item da lista de exclusão está incluído no conjunto, e nenhum item do conjunto pertence a outra frente.** Ressalva única já registrada: o conteúdo de B3-FIX **dentro** de três arquivos do conjunto (§8 G-1) — não é arquivo extra, é conteúdo acoplado.

---

## 8. Achados

### G-1 — `R13-F4.2-B3-FIX` viaja dentro do conjunto (gravidade **média-alta**, decisão do Gerente)

Os três arquivos de `Requests/` entram no commit por causa do R13-F1, **mas carregam também** uma quarta entrega, não declarada no escopo da SPEC:

| Arquivo | Conteúdo de R13-F1 | Conteúdo de B3-FIX |
|---|---|---|
| `Requests/Concerns/ValidatesVersionPayload.php` | mensagens de `setup_cost_mode` (`+` várias linhas) | bloco comentado “R13-F4.2-B3-FIX”, caminho de unicidade por etapa e regra `distinct` |
| `Requests/StoreTechnicalSheetRequest.php` | mensagem `version.stages.*.setup_cost_mode.in` | `stageUniquenessPath()` → `'version.stages'`; **remoção** de duas mensagens `*.distinct` |
| `Requests/UpdateTechnicalSheetVersionRequest.php` | mensagem `stages.*.setup_cost_mode.in` | **remoção** de duas mensagens `*.distinct` |

Consequências:

1. **Não quebra nada** — o conjunto é autossuficiente (§5.1) e a suíte roda verde com essa parte aplicada (§6.2).
2. **Fica sem os testes de regressão**: os testes da B3-FIX vivem em `TechnicalSheetsModuleTest` (`+224/−0`), que **não** entra no commit (G-3). O commit entregaria uma mudança de comportamento de validação **sem** o teste que a prova.
3. **Fica sem o relatório de origem**: `docs/reports/GRAF-BASE-04.R13-F4.2-B3-FIX-relatorio.md` não está na lista proposta, então o commit não teria como rastrear por que aquelas linhas existem.
4. A B3-FIX **não pode ser separada** do conjunto sem reescrever os três arquivos, o que violaria a regra de não alterar código nesta rodada.

**Decisão necessária (G-1):** (a) incluir também o relatório da B3-FIX e os dois testes de feature → commit coerente e testado; ou (b) aceitar explicitamente o acoplamento e registrá-lo no corpo da mensagem do commit. Recomendação: **(a)**.

### G-2 — `.gitignore:62` (`*.log`) descarta silenciosamente 7 das 14 evidências (gravidade **média**, decisão do Gerente)

`git check-ignore` foi executado em **cada** arquivo das duas pastas de evidência do conjunto:

| Diretório | Total | Ignorados | Rastreáveis |
|---|---|---|---|
| `docs/reports/evidence/GRAF-COM-B1-F1/` | 6 | **5** | 1 (`b1f1-suites-summary.txt`) |
| `docs/reports/evidence/GRAF-COM-B1-F1-02/` | 8 | **2** | 6 |

Ignorados por `*.log`: `b1f1-after-restore.log`, `b1f1-negative-control-mutant.log`, `b1f1-php-lint.log`, `b1f1-suites.log`, `b1f1-targeted-tests.log`, `f1-02-suites.log`, `f1-02-testes-direcionados.log`.

Impacto: um `git add docs/reports/evidence/GRAF-COM-B1-F1/` **não** adiciona nada além do `summary.txt`, e isso acontece **sem erro nem aviso** — o commit pareceria completo e a rastreabilidade documental (inclusive do controle negativo por mutante, que é a prova de que o teste de equivalência não é tautológico) ficaria **fora do repositório**.

O mesmo vale para as evidências desta rodada (§2.3). A política `*.log` é anterior a esta entrega e vale para **todas** as evidências históricas — não é regressão do F1.

**Decisão necessária (G-2):** (a) `git add -f` **apenas** nos `*.log` das pastas do conjunto (7 arquivos) — força a entrada sem alterar `.gitignore`; (b) commitar só o que é rastreável e registrar os logs como evidência local, citando caminho e hash no relatório; ou (c) abrir exceção no `.gitignore` para `docs/reports/evidence/**/*.log` — **não recomendado** nesta rodada (altera política global do repositório). Recomendação: **(a)** ou **(b)**, conforme a política de evidências do Gerente.

### G-3 — Os testes das entregas ficam fora do commit (gravidade **média**)

O conjunto commita **código novo** + **1 teste unitário novo** (equivalência, 1.180 linhas, do F1), mas **não** as duas suítes de feature que provam R13-F1/F2/F3 e B3-FIX (`TechnicalSheetCostCalculationTest` `+624/−4` e `TechnicalSheetsModuleTest` `+224/−0`). O commit levaria:

- 250 testes / 4.152 asserções verdes **no ambiente de verificação** (§6.2);
- porém, no repositório, apenas a cobertura do `HEAD` + o teste de equivalência.

Compatibilidade estática verificada: ambos os diffs são **aditivos**; as únicas 4 linhas removidas são a assinatura do helper `createActiveSheet` (que ganha um 4º parâmetro **opcional** preservando o default `base_quantity = 1000`), a chave de abertura e duas linhas de fixture substituídas pelo equivalente. Portanto as asserções do `HEAD` são **subconjunto** das asserções aprovadas (§6.3) — o commit não fica vermelho, apenas menos coberto.

**Decisão necessária (G-3):** (a) incluir os dois arquivos de teste (recomendado — são parte da mesma entrega de backend e já estão verdes); ou (b) commitar sem eles e registrar a dívida de cobertura.

### G-4 — O frontend das R13-F1/F2/F3 fica fora (gravidade **baixa**)

O commit entrega o backend de `setup_cost_mode` e da decomposição de preparação **sem** a UI correspondente (12 arquivos `M` de `frontend/`, fora do escopo). O backend é retrocompatível: colunas com default, `options` e presenter apenas **acrescentam** chaves, e `calculate()`/`evaluate()` mantêm envelope. O frontend do `HEAD` continua funcionando e apenas não exibe os recursos novos. É entrega **dividida**, não entrega quebrada — mas deve ser declarada no corpo do commit para não parecer feature completa.

### G-5 — Pendências herdadas que o commit **não** resolve

| ID | Pendência | Efeito sobre o commit |
|---|---|---|
| `F1-R02` | identidade byte a byte do `TechnicalSheetReadinessService` contra o estado pré-exclusão não provada | congela o arquivo reconstruído; a releitura já foi feita no F1-02 (`f1-02-readiness-vs-head.diff`) e as 15 regras de R-16 estão verdes |
| `F1-R05` | `CostInsumoMap` sem `toArray()` | nenhum |
| `F1-R06` | `setup_cost_mode_invalid` é erro de programação, não `code` de envelope | nenhum |
| `F1-04-P01` | prova empírica em árvore limpa não executada (§5.2) | nenhum; opcional |

---

## 9. Veredito

### 9.1 Condições de STOP da SPEC

| # | Condição | Atingida? |
|---|---|---|
| 1 | `HEAD` diferente de `32b0c0ba…` | **não** |
| 2 | hash de arquivo F1 divergente do F1-03 | **não** (10/10 idênticos) |
| 3 | dependência obrigatória fora do conjunto | **não** para o código (§4.2); **sim** no sentido de *teste* (G-1.2 / G-3) — declarada, não bloqueante técnico |
| 4 | conjunto não reprodutível a partir do `HEAD` | **não** (§5) |
| 5 | regressão na suíte | **não** (250/4.152, idêntico) |
| 6 | necessidade de ambiente não isolado | **não** (runner efêmero) |
| 7 | necessidade de alterar código para o commit fechar | **não** |

### 9.2 Parecer

> **Reprodutibilidade a partir do `HEAD`: SIM.** O conjunto composto é autossuficiente — todos os símbolos resolvem para dentro dele ou para arquivos inalterados no `HEAD`, a migration acompanha, `php -l` está limpo em 17/17, os testes direcionados reproduzem **44/593** e a suíte oficial fecha **250 testes / 4.152 asserções com `suite_exit=0`**, sem uma única regressão contra a linha de base do F1.
>
> **Liberação do commit: CONDICIONADA a 2 decisões do Gerente** — **G-1** (B3-FIX acoplado: incluir relatório + testes ou aceitar o acoplamento declarado) e **G-2** (7 evidências `.log` ignoradas por `.gitignore`). **G-3** (testes de feature) e **G-4** (frontend) são recomendação de completude, não impedimento.

**Viabilidade técnica: confirmada.** Nenhuma condição de STOP foi atingida. O commit é construível, isolado e verde — o que resta são decisões de **escopo e rastreabilidade**, não de engenharia.

### 9.3 Conferência do estado do repositório ao final desta rodada

| Item | Situação |
|---|---|
| `git add` / `git commit` / `git push` | **nenhum executado** |
| `git reset` / `checkout` / `stash` / `clean` / `worktree` / troca de branch | **nenhum executado** |
| Branch e `HEAD` | inalterados (`main` · `32b0c0ba…`) |
| Código, testes, migration, configuração, infraestrutura | **nenhum alterado** — os 10 hashes do F1 conferem e os 7 arquivos das demais entregas ganharam linha de base (§3.2) |
| Arquivos criados | apenas este relatório + 6 artefatos em `docs/reports/evidence/GRAF-COM-B1-F1-04/` |
| Banco de dados | não tocado (nenhuma migration, nenhum seeder; suíte em MySQL efêmero) |
| `F2` | **não iniciado** |

---

## 10. Procedimento proposto para o commit (NÃO EXECUTADO)

Registrado apenas como sequência a ser autorizada — **nada abaixo foi rodado**. Pressupõe as decisões de G-1/G-2/G-3 tomadas; a ordem usa **caminhos explícitos**, nunca `git add .` nem `git add -A`.

```bash
# 1. conferência final de integridade (somente leitura)
git rev-parse HEAD                       # deve ser 32b0c0ba7e21d4cc96828dd919a2002f1a105a6b
shasum -a 256 <os 17 arquivos de código> # deve bater com §3.1 e §3.2

# 2. staging por categoria, caminho a caminho
git add backend/app/Modules/TechnicalSheets/Support/Cost/*.php          # 7 novos
git add backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStage.php \
        backend/app/Modules/TechnicalSheets/Presenters/TechnicalSheetVersionPresenter.php \
        backend/app/Modules/TechnicalSheets/Requests/Concerns/ValidatesVersionPayload.php \
        backend/app/Modules/TechnicalSheets/Requests/StoreTechnicalSheetRequest.php \
        backend/app/Modules/TechnicalSheets/Requests/UpdateTechnicalSheetVersionRequest.php \
        backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php \
        backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php \
        backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php
git add backend/database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php
git add backend/tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php
# 2b. SOMENTE se G-3 = (a):
git add backend/tests/Feature/TechnicalSheetCostCalculationTest.php \
        backend/tests/Feature/TechnicalSheetsModuleTest.php

# 3. documentação
git add docs/reports/GRAF-COM-B1-ARQ-02.md \
        docs/reports/GRAF-COM-B1-F1-relatorio.md \
        docs/reports/GRAF-COM-B1-F1-02-verificacao.md \
        docs/reports/GRAF-COM-B1-F1-03-versionamento.md \
        docs/reports/GRAF-COM-B1-F1-04-commit-composto.md \
        docs/reports/evidence/GRAF-COM-B1-F1/ \
        docs/reports/evidence/GRAF-COM-B1-F1-02/
# 3b. SOMENTE se G-2 = (a):
git add -f docs/reports/evidence/GRAF-COM-B1-F1/*.log \
           docs/reports/evidence/GRAF-COM-B1-F1-02/*.log

# 4. verificação do que foi realmente staged (checagem obrigatória de exclusões)
git diff --cached --name-only            # só os caminhos autorizados
git diff --cached --stat                 # +711/−123 nos 8 modificados + os arquivos novos

# 5. commit (escopo real declarado no corpo)
git commit -m "feat(technical-sheets): custo de preparacao por etapa e nucleo L3 de custo compartilhado" \
           -m "R13-F1: modalidade de custo de preparacao (stage | resource | stage_plus_resource).
R13-F2: setup_cost_mode na API e no servico de versao.
R13-F3: decomposicao da preparacao em totals/etapas/recursos.
GRAF-COM-B1-F1: nucleo L3 (CB1-01..CB1-07) com projetor e resolvedor de insumos.
Acopla GRAF-BASE-04.R13-F4.2-B3-FIX em ValidatesVersionPayload/Requests.
Frontend das R13 nao incluido (entrega dividida)."
```

Atenção para o executor: (i) o passo 4 é a única barreira contra commit parcial de B3-FIX ou de arquivo de outra frente — deve ser **lido**, não apenas executado; (ii) não usar `git commit -a`.

---

## 11. Conformidade com as restrições da tarefa

| Restrição | Situação |
|---|---|
| Nenhuma alteração de código, teste, migration, config ou infraestrutura | ✓ (17 arquivos com hash/estado idênticos; nenhum `M` novo) |
| Nenhum comando de escrita no Git | ✓ (só leitura: `rev-parse`, `log`, `status`, `diff`, `show`, `check-ignore`) |
| Não tocar em `frontend/`, `AGENTS.md`, B0, `.gitignore` | ✓ |
| Não usar o container/banco de desenvolvimento | ✓ (runner oficial efêmero, MySQL `gpros_grafica_tests`) |
| Não iniciar F2 | ✓ |
| Entregar este relatório | ✓ |
| CodeGraph consultado primeiro | ✓ (`codegraph_explore` sobre o núcleo `Support/Cost/*` e blast radius) |

---

## 12. Encerramento

**GRAF-COM-B1-F1-04 — CONCLUÍDO (verificação, sem escrita).**

O commit composto é **tecnicamente viável e reprodutível a partir do `HEAD`**: as dependências que inviabilizavam o commit isolado do F1 estão integralmente cobertas pelo conjunto, a suíte oficial reproduz **250/4.152 com `suite_exit=0`** e nenhuma regressão, e as exclusões exigidas (frontend, `AGENTS.md`, B0/infra, outras frentes) foram conferidas item a item.

O que falta para liberar não é engenharia: são **duas decisões** — **G-1** (a `R13-F4.2-B3-FIX` que viaja dentro dos três arquivos de `Requests/` deve entrar com relatório e testes, ou ser aceita como acoplamento declarado) e **G-2** (sete evidências `.log` que o `.gitignore` descarta em silêncio precisam de `add -f` ou de registro alternativo). **G-3** e **G-4** completam a recomendação de escopo.

Nenhum `git add`, `commit`, `push` ou qualquer outra escrita foi executada. `HEAD` continua em `32b0c0ba7e21d4cc96828dd919a2002f1a105a6b`, branch `main`. **F2 não iniciado.**








