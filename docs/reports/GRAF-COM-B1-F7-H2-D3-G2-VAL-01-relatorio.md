# G2-VAL-01 — validação independente da entrega G-2 e do número de catálogo do `C-05`

**Fase:** `GRAF-COM-B1-F7-H2-D3-G2-VAL-01` — validação independente, com **medição em banco
isolado**, da entrega **G-2** (`gpros:provision-instance`) e do número de catálogo fixado pela
`ERRATA ERR-01 — C-05`.
**Contratos de referência:** `GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` (§3, §5.5, §7,
§10.1), `GRAF-COM-B1-F7-H2-D3-DIAG-01-relatorio.md` (§6.1), `docs/m3_2_nucleo_saas_operacional.md`
(§1) e `GRAF-COM-B1-F7-H2-D3-ERR-01-G2-relatorio.md`.
**Data:** 16 de novembro de 2026.
**Veredito:** **VALIDADO** — a medição é **reprodutível** (duas execuções independentes, números
idênticos) e confirma a entrega **G-2**; a validação **encontrou 2 defeitos documentais** e
corrigiu os dois (§4 e §5): nomenclatura de invariantes do relatório G-2 e **um literal
numérico** do `C-05`. **Nenhum** código, teste, contrato HTTP ou exigência foi alterado.
**Commits:** nenhum (ver §8).

---

## §0 Controle da entrega

| Campo | Valor |
| ----- | ----- |
| Entrada | entrega **G-2** (`ProvisionInstanceCommand`, `InstanceCatalogSeeder`, `Support/Provisioning/`, `InstanceProvisioningTest`) + `ERR-01` §3/§5.5 + `DIAG-01` §6.1 |
| Escopo | medir o catálogo real em banco **isolado** (`migrate --force` → `gpros:provision-instance --force`); reconciliar `ERR-01` §3 × G-2 §0; conferir evidências e hashes; reexecutar os testes afetados; **relatório complementar** |
| Fora de escopo | **G-3** (`gpros:create-superadmin`), tenants, `--prune`/`--revive-revoked`, implementação de `DG-05` (`commercial.customers`/`catalog`/`categories`), homologação, deploy, Kanban |
| Ambiente | runner isolado do `infrastructure/tests/run-suites.sh`: rede `gpros_grafica_tests_network` (`Internal=true`), MySQL `gpros_grafica_tests_mysql` (`health=healthy`, **sem porta publicada**), imagem `gpros-grafica-runtime:local`, `APP_ENV=testing`, credenciais por `--env-file` em `$HOME/.config/gpros-grafica-tests` |
| Banco tocado | **exclusivamente** o schema `gpros_g2val_catalog`, criado e derrubado pela própria execução. Banco `dev`, homologação e produção: **não abertos** |
| Arquivos de produto alterados | **nenhum** (`backend/` e `frontend/` intocados) |
| Arquivos alterados | **4 de documentação**: `ERR-01` (§0, §0.3, §5, §5.5), `ERR-01-G2-relatorio` (§0, §2.3, §3, §6, §8), `docs/m3_2_nucleo_saas_operacional.md` (§1) e este relatório + **16 artefatos de evidência** novos |
| Testes reexecutados | `InstanceProvisioningTest` **13/112** · `CommercialProvisioningTest` **15/194** · `BusinessDomainLegacyRemovalTest` **10/1.984** · `CoreContractStructureTest` **9/273** — **47 testes / 2.563 asserções**, exit `0` |
| Suíte oficial completa | **não** executada (a fase mede catálogo e reexecuta os alvos afetados; nada de produto mudou desde a entrega G-2) |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/` — `manifest.sha256` (**15** arquivos, `ace1d250…99ef59`) |
| Pendências | §10 (`G2VAL-P01`…`P05`) |

---

## §1 Objeto, pergunta a responder e regra de contenção

A pergunta que esta fase responde, de forma **independente** da entrega:

> o catálogo que a instalação realmente produz é **22** slugs (o que o `CoreModuleSeeder`
> declara), **25** (o que a `ERRATA ERR-01 — C-05` fixa como “núcleo completo”) ou outra coisa —
> e as duas fontes (migrations e seeder) se sobrepõem como o contrato afirma?

Responder isso por leitura de código é insuficiente: `CoreModuleSeeder` declara uma lista,
`migrate` cria outra, e a união só aparece **depois** de rodar as duas coisas no banco. Por isso
a fase **executou o fluxo real** (`migrate --force` → `gpros:provision-instance --force`) num
schema **isolado** e mediu o resultado por `SELECT`.

**Regra de contenção adotada:**

1. Nada de produto é alterado nesta fase — nenhum arquivo de `backend/` ou `frontend/`.
2. Se a medição contrariasse o contrato, a fase **para** e reporta (`STOP`); não “conserta”
   contrato por conta própria.
3. Correção **documental** só é admitida quando o texto é **internamente inconsistente**
   (número que não fecha com a própria aritmética do documento) ou quando cita **ID de contrato
   errado** — e sempre preservando o texto anterior em citação e pedindo aceite (`G2VAL-P01`).
4. Nenhum `commit`, `push`, `deploy` ou build; nenhum banco fora do schema de medição.


## §2 Método e ferramentas

Três ferramentas novas, versionadas na pasta de evidências, com o **mesmo** padrão de guarda do
runner oficial:

| Ferramenta | O que faz |
| ---------- | --------- |
| `g2val-catalogo.sh` | recusa-se a rodar se o container/rede sair dos identificadores aprovados, se o MySQL de testes publicar porta, se a rede não for interna, se o schema não for `gpros_g2val_catalog` ou se as credenciais estiverem dentro do repositório. Depois: derruba/cria o schema isolado, roda `migrate --force`, roda `gpros:provision-instance --force` e chama a medição nas duas fases |
| `g2val-measure.php` | medição **somente leitura** (`SELECT`/contagem): retrato das migrations (`modules`), catálogo declarado pelo seeder (`CoreModuleSeeder::moduleSlugs()`), aritmética de conjuntos, conferência do template `admin` e auditoria |
| `g2val-testes-afetados.sh` | reexecuta as 4 suítes afetadas no runner isolado, com o *mount* `frontend/` somente leitura que as suítes estruturais exigem |

Nenhuma ferramenta lê ambiente de produção, imprime credencial ou escreve fora do schema de
medição — a única escrita é a do próprio `provision-instance` dentro do schema descartável.

## §3 Medições

### 3.1 Após `migrate --force` (`out/catalog-after-migrate.json`)

| Medida | Valor |
| ------ | ----- |
| `modules` | **11** |
| slugs | `productive`, `productive.materials`, `productive.material_categories`, `productive.resources`, `productive.processes`, `productive.operations`, `productive.technical_sheets`, `commercial`, `commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies` |
| `plans` / `available_services` / `group_templates` | 0 / 0 / 0 |
| `group_template_permissions` / `group_module_permissions` | 0 / 0 |
| `companies` / `users` / `groups` / `audit_log` | 0 / 0 / 0 / 0 |

Ou seja: as migrations criam o **catálogo de módulos** do domínio produtivo/comercial, e **nada**
do catálogo institucional (planos, templates, permissões) — que é exatamente o que o degrau `G-2`
existe para criar.

### 3.2 Após `gpros:provision-instance --force` (`logs/g2val-provision-instance.txt`)

```
  Ambiente ........................................................... testing
  Modo .............................................................. execução
+---------------------------+-------+--------+---------+----------------------+
| Camada                    | Antes | Depois | Criados | Inativos preservados |
+---------------------------+-------+--------+---------+----------------------+
| Planos                    | 0     | 2      | 2       | 0                    |
| Módulos e funcionalidades | 11    | 25     | 14      | 0                    |
| Serviços disponíveis      | 0     | 0      | 0       | —                    |
| Templates de perfil       | 0     | 2      | 2       | 0                    |
| Permissões de template    | 0     | 21     | 21      | —                    |
+---------------------------+-------+--------+---------+----------------------+
  Catálogo de módulos .................................. 22/22 slugs presentes
  Permissões do template administrativo ..................... 21/18 concedidas

   INFO  Provisionamento de instância concluído: 39 registro(s) criado(s).
```

As cinco linhas de tenant (`Empresas`, `Usuários`, `Grupos`, `Concessões vivas`,
`Concessões revogadas`) ficaram **`0 → 0 · preservada`**; `39 = 2 + 14 + 0 + 2 + 21` fecha com a
tabela; `modules_inactive = []`.

### 3.3 Aritmética dos conjuntos (`out/catalog-after-provision.json`)

```
migrate_total      11
seeder_total       22
intersection_total  8  → productive, productive.materials, productive.material_categories,
                         productive.resources, productive.processes, productive.operations,
                         productive.technical_sheets, commercial
migrate_only        3  → commercial.configurations, commercial.cost_rules, commercial.pricing_policies
seeder_only        14  → dashboard, adm, users, settings, cpanel, manage-companies,
                         global-settings, users.cadastro, users.perfis, settings.empresa,
                         settings.cnpjs, commercial.customers, commercial.catalog,
                         commercial.categories
union_total        25  = 11 + 22 − 8
modules_total      25  (distinct = 25)
```

O conjunto final **coincide exatamente** com o catálogo congelado por `T-SC-08`
(`BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS`, **25** slugs), reexecutado nesta fase e
**verde** — duas fontes independentes (medição em banco e teste congelado) dizem o mesmo número.

### 3.4 Template `admin` (critério `T-PI-01`)

```
permissions_total 21 · required_total 18 · missing [] · duplicate_rows []
granted_full_flags 21 · granted_without_full_flags []
not_required_but_granted: commercial.configurations, commercial.cost_rules,
                          commercial.pricing_policies
row: {id: 1, slug: 'admin', is_active: 1}
```

As **18** permissionáveis exigidas estão **todas** concedidas, com os **4 flags** em `1` e **sem
linha duplicada**. As **3** permissionáveis comerciais aparecem porque já existem em `modules`
(criadas por migration) — não são exigidas pelo critério, mas não podem ficar de fora do template
administrativo.

### 3.5 Auditabilidade (`DG-09`)

`audit_logs`: **1** linha `provision.instance` / `instance_catalog`, `origin = 'system'`,
`company_id = null`, `user_id = null`.

### 3.6 Reprodutibilidade

A medição foi executada **duas vezes** (18:46 e 18:54 UTC, com o schema recriado do zero):
**nenhum** número divergiu. A segunda execução é a registrada nos `out/*.json` e nos `logs/*.txt`
versionados.

## §4 Defeito 1 — nomenclatura dos invariantes (`ERR-01` §3 × G-2 §0)

### 4.1 O que foi encontrado

O relatório **G-2** (§0, tabela de invariantes, R0) usava **numeração local** e, com isso,
deslocava os IDs do contrato:

| ID no G-2 (R0) | Texto do G-2 (R0) | ID no contrato (`ERR-01` §3 e `DIAG-01` §6.1) |
| -------------- | ----------------- | --------------------------------------------- |
| `I-2` | “nunca **apaga** registro (nenhum `delete`/`truncate`)” | **`I-2` = nunca reativar `is_active`** — reativação, não exclusão |
| `I-3` | “nunca reativa `is_active` **nem** ressuscita concessão revogada” | **`I-3` = nunca ressuscitar concessão revogada** (`deleted_at`) |
| `I-4` | “zero escrita em dado de tenant” | **`I-4` = `G-2` não exige `G-3`** (roda sem empresa/usuário) |

Duas consequências concretas, verificadas por leitura do próprio documento:

1. a tabela de **§3** do relatório G-2 atribuía a `T-PI-03` (que testa `is_active = 0`
   permanecendo `0`) o ID **`I-3`**, quando o contrato chama esse invariante de **`I-2`**;
2. “nunca apaga registro” **não é invariante de contrato** — não existe em `I-1`…`I-8`. É
   propriedade **local** deste comando, derivada de `RG-1`/`RG-3`/`DG-06(c)`, e ficar numerada
   como `I-2` a fazia parecer norma de contrato.

O contrato foi reconferido **na fonte**, não por memória: `ERR-01` §3 (linhas 105–112, com
“`I-2` … **Nunca** reativar (`is_active = true`) …” e “`I-3` … **Nunca** ressuscitar concessão
revogada (`deleted_at` preenchido) …”) e `DIAG-01` §6.1 (linhas 359–366), que usam a **mesma**
numeração. O desvio estava só no relatório de entrega.

### 4.2 O que foi corrigido (R1 do relatório G-2)

`docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-G2-relatorio.md`:

| Onde | Correção |
| ---- | -------- |
| cabeçalho | linha **Revisões**: R0 (entrega) · **R1 (2026-11-16, `G2-VAL-01`)**, com “nenhum código, teste ou resultado alterado” |
| §0 | tabela **renumerada** conforme o contrato: `I-1` (não sobrescreve) · `I-2` (não reativa) · `I-3` (não ressuscita concessão) · `I-4` (`G-2` sem `G-3`) · `I-5` · `I-6` (idempotência **e** `--dry-run`) · **`I-7` declarado “não se aplica”** (o comando não lê nem grava credencial) · `I-8` · **`G2-N-01`** (propriedade local “não apaga”, derivada de `RG-1`/`RG-3`) · `DG-07` · `DG-09`; nota de reconciliação abaixo da tabela |
| §1.1 | nota de que `I-7` não se aplica, ao lado da lista de provas |
| §2.3 | título e comentários do diagrama passam a citar `(I-1, I-2, I-3)` e `G2-N-01` |
| §3 | coluna de origem de cada `T-*` realinhada: `T-PI-01` → `DG-01`, `I-4`, `I-8`; `T-PI-02` → `I-1`, `I-6`, `G2-N-01`; `T-PI-03` → **`I-2`**; `T-PI-08` → `DG-07`; `T-PI-10` → `I-1`, `G2-N-01` |
| §6 | camada 5 explicita **18 exigidas → 21 concedidas** na instalação real + nota de medição (§3 deste relatório) |
| §8 | nota de que a **R1** alterou só documentação, com o `git status` real de `backend/` (**51** entradas acumuladas, **21** `M` + **30** `??`) |

**O que não mudou:** nenhum teste foi renomeado, nenhuma asserção foi alterada, nenhum critério
foi afrouxado. Os **13 casos / 112 asserções** do `InstanceProvisioningTest` continuam os mesmos e
seguem **verdes** (§6) — muda apenas o **ID citado ao lado** de cada prova.

(criadas por migration) — não são exigidas pelo critério, mas não podem ficar de fora do template
administrativo.

---

## §5 Defeito 2 — o literal do `C-05` (aritmética interna impossível)

### 5.1 O que foi encontrado

A `ERRATA ERR-01`, no bloco `[ERRATA ERR-01 — C-05]` de **§5.5** (revisão **R0**), dizia, na mesma
frase, quatro coisas:

> “**11** slugs criados por `migrate` · **22** slugs do `CoreModuleSeeder` · **25** no núcleo
> completo · **22** slugs únicos nos dois caminhos juntos”

As três primeiras não fecham com a quarta. Com **8** interseções medidas (o próprio documento fixa
a interseção em `D-09`: `productive` + 6 sub-módulos + `commercial`), a união de `11` e `22` é
**25** (`11 + 22 − 8 = 25`) — nunca `22`. Para que “os dois caminhos juntos” resultassem em `22`
únicos, seria preciso `migrate ⊆ seeder`, o que é diretamente contrariado pelo fato medido de que
`migrate` cria **3** slugs que o seeder **não** declara (`commercial.configurations`,
`commercial.cost_rules`, `commercial.pricing_policies`). O número `22` era, portanto, o
`seeder_total` — não a união — e o rótulo “juntos” era o erro.

Isso tem consequência prática: `22` é também o número que o comando imprime na linha de conferência
(`Catálogo de módulos …… 22/22 slugs presentes`), o que torna a confusão **provável** em quem
audita. A linha impressa mede “os 22 declarados pelo seeder estão presentes”, **não** o tamanho do
catálogo final — que é `25`.

### 5.2 O que foi corrigido (R1 da `ERRATA ERR-01`)

| Onde | Correção |
| ---- | -------- |
| cabeçalho | linha **Revisões**: R0 (errata) · **R1 (2026-11-16, `G2-VAL-01`)** — “só o literal numérico do `C-05`; nenhuma exigência, código ou critério alterado” |
| **§0.3** (novo) | registro da revisão R1 com a aritmética medida, o ponteiro para as evidências e a pendência de aceite `G2VAL-P01` |
| §5, linha `C-05` | passa a citar o literal **corrigido** (`25` = núcleo **e** união, `11 + 22 − 8`, interseção `8`) e a remeter à R1 |
| **§5.5** (bloco `[ERRATA ERR-01 — C-05 — R1 — origem G2-VAL-01]`) | citação **literal** do texto R0 preservada (“22 slugs únicos nos dois caminhos juntos”), a aritmética explícita com os 3 `migrate-only` e os 14 `seeder-only` nomeados, e o ponteiro para a medição |

Texto final do bloco de errata (§5.5, R1):

> **[ERRATA ERR-01 — C-05 — R1 — 2026-11-16 — origem `G2-VAL-01`]** *Literal da R0, preservado:*
> “**22** slugs únicos nos dois caminhos juntos”. *Correção:* esse literal era **aritmeticamente
> impossível** com os outros três números do mesmo bloco e com `D-09` … `11 + 22 − 8 = **25**`.

### 5.3 Propagação para a fonte do contrato (`docs/m3_2_nucleo_saas_operacional.md`, §1)

O mesmo literal aparecia na fonte do contrato. No **bloco de errata de §1** o valor foi corrigido
de `22` para `25`, com a aritmética explícita (`11 ∪ 22`, interseção `8`, `= 25`), e uma frase de
**R1** foi acrescentada ao final do próprio bloco — para que a fonte e a errata não voltem a
divergir. A **linha medida** da tabela (`módulos 21 · permissões 16`) continua **preservada de
propósito**: medição se preserva, norma se acrescenta. Diagnóstico, critério de aceite, `DG-*` e
prioridade do `C-05`: **inalterados**.

### 5.4 O que **não** foi alterado

`11`, `22` e `25` seguem os mesmos; o critério `T-PI-01` (§3.4) não mudou; `DG-05`
(`commercial.customers`/`catalog`/`categories` continuam `seeder_only`) não mudou; nenhuma
exigência foi relaxada e nenhum código foi tocado. A aceitação formal do literal pertence ao
Gerente — `G2VAL-P01` (§10).

### 5.5 Varredura de resíduos

`grep -rn 'slugs únicos nos dois caminhos juntos' docs/` → **6** ocorrências: **2** no texto vivo
(`ERR-01` §5.5 linha 223 e `m3_2` §1 linha 36), ambas já com **`25`** e a interseção `8`; **2** na
`ERR-01` como **citação histórica** do literal R0 (motivo da revisão em §0.3 e bloco R1 de §5.5);
**2** neste relatório (a citação de §5.1 e a própria regra do bloco R1). Nenhuma ocorrência do
literal `22` permanece como **norma**: as únicas que restam são citações explícitas do texto
anterior, preservadas de propósito para auditoria.


---

## §6 Testes afetados reexecutados

Nenhum teste foi **alterado**; os quatro alvos que tocam o catálogo de módulos, o provisionamento e
o número congelado foram **reexecutados** depois das correções documentais, para provar que o
conjunto de invariantes continua verde com a numeração do contrato.

| Suíte | Resultado | Por que está na lista |
| ----- | --------- | --------------------- |
| `InstanceProvisioningTest` | **OK (13 tests, 112 assertions)** | prova `I-1`…`I-6`, `I-8`, `DG-07`, `DG-09` e o critério `T-PI-01` do degrau `G-2` |
| `CommercialProvisioningTest` | **OK (15 tests, 194 assertions)** | cria 3 permissionáveis comerciais por migration (`migrate_only`) — origem dos 3 slugs extras |
| `BusinessDomainLegacyRemovalTest` | **OK (10 tests, 1.984 assertions)** | `T-SC-08` congela os **25** slugs do catálogo (`CORE_MODULE_SLUGS`) — confirmação independente do `union_total` |
| `CoreContractStructureTest` | **OK (9 tests, 273 assertions)** | estrutura de controllers/services/rotas depois do provisionamento de escopos |

**Total: 47 testes / 2.563 asserções, exit `0`.** Transcrições em `logs/g2val-*.txt` e resumo em
`logs/g2val-testes-afetados.txt` (as quatros linhas `OK (...)` no final do arquivo).

O runner isolado monta o repositório **somente leitura** no container: as suítes estruturais leem
fontes de `frontend/` do disco, e o *mount* read-only garante que a execução não possa alterar a
árvore de trabalho. Nada foi escrito em `backend/` nem em `frontend/` (ver §8).

**Suíte oficial completa não executada** — a fase não altera produto; o objetivo é medir o
catálogo e reexecutar os alvos afetados. Registrado como pendência (`G2VAL-P03`).

---

## §7 Evidências, hashes e integridade

Pasta: `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/` — **16** arquivos versionáveis
(`git status -uall`), todos **não ignorados**:

| Grupo | Arquivos |
| ----- | -------- |
| Ferramentas | `g2val-catalogo.sh`, `g2val-measure.php`, `g2val-testes-afetados.sh`, `g2val-manifest.sh` |
| Índice | `00-evidencias.md` (9 seções: arquivos, ambiente e guardas, reprodutibilidade, os dois JSONs, transcrição de console, aritmética de conjuntos, template `admin`, resultados de teste, integridade) |
| Dados | `out/catalog-after-migrate.json`, `out/catalog-after-provision.json` |
| Transcrições | `logs/g2val-{migrate,migrate-status,provision-instance,instance-provisioning,commercial-provisioning,business-domain-legacy,core-contract-structure,testes-afetados}.txt` |
| Integridade | `manifest.sha256` |

`g2val-manifest.sh` gera o manifesto com **15** entradas (as 4 ferramentas, o índice, os 2 JSONs e
os 8 transcritos):

```
manifest.sha256: 15 arquivo(s)
0a79eac3…  g2val-catalogo.sh            ca56e3e0…  00-evidencias.md
4a3904a6…  g2val-measure.php            7d589e39…  out/catalog-after-migrate.json
3e1505e1…  g2val-testes-afetados.sh     d84deadd…  out/catalog-after-provision.json
e57d293d…  g2val-manifest.sh            9a02d01e…  logs/g2val-business-domain-legacy.txt
ef284ca3…  logs/g2val-commercial-provisioning.txt
2721f71f…  logs/g2val-core-contract-structure.txt
abab5635…  logs/g2val-instance-provisioning.txt
9e1e73b3…  logs/g2val-migrate-status.txt
b61dfc9a…  logs/g2val-migrate.txt
02b7ce91…  logs/g2val-provision-instance.txt
7b3ef5d6…  logs/g2val-testes-afetados.txt
```

**Verificação:** `shasum -a 256 -c manifest.sha256` → **15 × `OK`**, exit `0`.
Hash do próprio manifesto: **`ace1d250971cb97303da38412846d8d37135c0a2e89640e0a0059d931599ef59`**
(não se auto-inclui no manifesto, por construção).

**Higiene de versionamento:** `git check-ignore -v` em todos os padrões da pasta (`*.sh`, `*.php`,
`*.md`, `manifest.sha256`, `out/*.json`, `logs/*.txt`) → **nada ignorado**. As transcrições nascem
`.txt` porque a linha 62 do `.gitignore` do repositório ignora `*.log`: os artefatos `.log` da
primeira execução foram **removidos** e os scripts passaram a gravar `.txt` (issue `G2VAL-P02`
resolvida na própria fase).


---

## §8 Arquivos alterados e estado do repositório

**Alterados nesta fase (4 documentos, nenhum código):**

| Arquivo | Natureza da alteração |
| ------- | --------------------- |
| `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` | **R1**: linha de revisões, **§0.3** nova (registro + `G2VAL-P01`), linha `C-05` de §5, bloco **§5.5** de errata com o literal R0 preservado |
| `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-G2-relatorio.md` | **R1**: linha de revisões, §0 renumerado conforme `ERR-01` §3 (+ `G2-N-01`, `I-7` N/A, nota de reconciliação), §1.1, §2.3, §3 (tags por `T-*`), §6 (camada 5: `18 → 21` + nota de medição), §8 |
| `docs/m3_2_nucleo_saas_operacional.md` | §1: literal do catálogo corrigido nos dois pontos (`11 ∪ 22`, interseção `8`, `= 25`) + frase de R1 |
| `docs/reports/GRAF-COM-B1-F7-H2-D3-G2-VAL-01-relatorio.md` | este relatório (novo) |
| `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/` | **16** artefatos novos (§7), `chmod +x` nos 4 scripts |

**Estado do repositório (herdado, nada disto é desta fase):**

```
backend/    51 entradas = 21 M + 30 ??   ·   git diff --shortstat backend: 21 files changed,
                                            1.360 insertions(+), 183 deletions(-)
frontend/   18 entradas  (todas herdadas de entregas anteriores)
docs/       4 M + 184 ??                 ·   git diff --shortstat docs: 4 files, +827 / −183
```

O `docs/` tem **4** modificados: `m3_2_nucleo_saas_operacional.md` (esta fase, +2 linhas) e três
herdados (`GRAF-COM-B1-ARQ-02.md`, `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md`,
`GRAF-COM-B1-F3-SC-runbook-operacional.md`). A errata e o relatório G-2 são **arquivos não
rastreados** (`??`), portanto as revisões R1 deles aparecem como conteúdo novo, não como `M`.

**Nada de produto foi tocado:** `backend/` e `frontend/` não receberam nenhuma escrita nesta fase —
o runner monta a árvore somente leitura (§6). **Sem** `commit`, `push`, `deploy` ou build; **sem**
Kanban editado; **G-3 não iniciado**.

---

## §9 Veredito

**VALIDADO.**

| Critério | Resultado |
| -------- | --------- |
| A pergunta central (quantos slugs o catálogo tem?) foi respondida **por medição**, não por leitura de código | ✅ `union_total = 25`, `distinct = 25`, sem duplicata, igual a `T-SC-08` |
| Medição **reprodutível** | ✅ duas execuções independentes (18:46 e 18:54 UTC), números idênticos |
| Entrega **G-2** cumpre os invariantes do contrato | ✅ `I-1`…`I-6`, `I-8`, `DG-07`, `DG-09` com prova (`InstanceProvisioningTest` 13/112); `I-7` declarado N/A com justificativa |
| `T-PI-01` (18 exigidas) | ✅ `21/18`, `missing = []`, `duplicate_rows = []`, 4 flags em `1` |
| `ERR-01` `C-05` descreve o real | ✅ após a R1 (`11` / `22` / `8` / `25`); literal R0 preservado em citação |
| Evidências **versionáveis** e verificadas | ✅ 15 hashes `OK`, nada ignorado pelo `.gitignore` |
| Testes afetados verdes | ✅ **47 / 2.563**, exit `0` |
| Contenção (nenhuma mudança funcional ou contratual) | ✅ nenhum arquivo de produto, nenhuma exigência ou critério alterado |

**Duas ressalvas, nenhuma bloqueante:**

1. a correção do literal do `C-05` é **proposta em R1** e depende de aceite formal do Gerente
   (`G2VAL-P01`) — enquanto não houver aceite, o texto corrigido convive com a citação do literal
   R0 no mesmo bloco, de forma deliberada;
2. a **suíte oficial completa** não foi reexecutada nesta fase (`G2VAL-P03`); os quatro alvos
   afetados cobrem o que a fase poderia ter quebrado, mas a prova global de regressão pertence à
   fase de aceite.

**Classificação:** `G-2` **validado**; `ERR-01` **R1 aceito tecnicamente, pendente de aceite
gerencial**; `C-05` **fechado numericamente**.


---

## §10 Pendências

| ID | Pendência | Bloqueia? |
| -- | --------- | --------- |
| **G2VAL-P01** | **Aceite gerencial** do literal corrigido do `C-05` (`25` slugs únicos = `11 ∪ 22`, interseção `8`) e da nova numeração de invariantes do G-2 §0 (`I-2` = reativação, `I-3` = concessão revogada, `G2-N-01` = não apaga, `I-7` N/A) | **Sim**, para encerrar a revisão R1 |
| **G2VAL-P02** | *Working tree* **não commitada**: `backend/` 51 entradas, `docs/` 4 `M` + 184 `??`, `frontend/` 18 — separar o commit desta validação do commit da entrega G-2 e dos herdados | Não (operacional) |
| **G2VAL-P03** | Suíte oficial completa (`infrastructure/tests/run-suites.sh suites`) não reexecutada nesta fase | Não (a fase não altera produto) |
| **G2VAL-P04** | `DG-05` (`commercial.customers`/`catalog`/`categories` só no seeder) segue `(a)` — fase própria; a validação **confirmou** os 3 `seeder_only` e não os corrige | Não (fora de escopo) |
| **G2VAL-P05** | `G-3` (`create-superadmin`) não iniciado: após `G-2` a instalação tem catálogo e template, mas **zero** empresa/usuário — não é operável até `G-3` | Não para esta fase |

---

## §11 Declarações finais

1. **Nenhum** arquivo de `backend/` ou `frontend/` foi criado, alterado ou removido nesta fase;
   nenhum controller, model, request, service, rota, migration, seeder ou comando foi tocado.
2. **Nenhuma** exigência, invariante, critério de aceite ou `DG-*` foi alterado; a única mudança
   de conteúdo **numérico** é o literal do `C-05`, com o texto anterior preservado em citação
   (§5.2) e aceite pendente (`G2VAL-P01`).
3. **Nenhum** banco de `dev`, homologação ou produção foi aberto: toda a medição ocorreu no schema
   descartável `gpros_g2val_catalog`, criado e derrubado pela própria execução.
4. **Nenhuma** credencial foi impressa ou versionada; o *env-file* fica fora do repositório e os
   scripts recusam-se a rodar se detectarem credencial dentro da árvore.
5. **Sem** `commit`, `push`, `deploy` ou build; **G-3 não iniciado**; Kanban não editado.
6. Os quatro alvos reexecutados estão **verdes** (47/2.563) e as evidências têm **15 hashes
   verificados**, todos versionáveis.

---

## §12 Reprodução

```bash
cd docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL
bash g2val-catalogo.sh          # schema isolado: migrate --force + provision-instance --force + medição
bash g2val-testes-afetados.sh   # 4 suítes afetadas no runner isolado (frontend/ read-only)
bash g2val-manifest.sh          # regenera manifest.sha256 (15 arquivos)
shasum -a 256 -c manifest.sha256
```

Saídas esperadas: `out/catalog-after-migrate.json` (`modules_total = 11`),
`out/catalog-after-provision.json` (`union_total = 25`, `modules_total = 25`,
`intersection_total = 8`), `logs/g2val-provision-instance.txt` com `39 registro(s) criado(s)` e
`22/22 slugs presentes`, `logs/g2val-testes-afetados.txt` com 4 linhas `OK (...)`.

---

*Fim do relatório `GRAF-COM-B1-F7-H2-D3-G2-VAL-01`. Entrada: entrega G-2 + `ERR-01` + `DIAG-01`
§6.1. Saída: G-2 **validado**; `ERR-01` em **R1** com o literal do `C-05` corrigido; 16 artefatos de
evidência com manifesto verificado; nenhum código alterado; aceite gerencial pendente
(`G2VAL-P01`).*

