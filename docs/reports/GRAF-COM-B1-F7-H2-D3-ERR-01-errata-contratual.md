# GRAF-COM-B1-F7-H2-D3-ERR-01 — ERRATA CONTRATUAL DO PROVISIONAMENTO DE NOVAS INSTALAÇÕES

**Produto:** GPROS Gráfica · **Módulo:** Núcleo SaaS (provisionamento) × Comercial (B1)
**Fase:** **F7-H2 D3-ERR-01** — errata das **sete contradições** `C-01`…`C-07` do diagnóstico `GRAF-COM-B1-F7-H2-D3-DIAG-01` e registro formal das **decisões gerenciais** `DG-01`…`DG-09`
**SPEC de origem:** `GRAF-COM-B1-F7-H2-D3-ERR-01` (errata contratual do provisionamento)
**Natureza desta entrega:** **documentação contratual** — nenhum código, migration, seeder, comando, rota, teste, configuração, dependência ou dado é criado ou alterado
**Data:** 16 de novembro de 2026

## §0 Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` |
| Revisão | **R0** — primeira emissão · **R1** — 2026-11-16 (fase `G2-VAL-01`): correção do **literal numérico** de `C-05` (§5.5); **nenhuma norma alterada** (§0.3) |
| Entrada | `GRAF-COM-B1-F7-H2-D3-DIAG-01-relatorio.md` (`C-01`…`C-07` de §4, `I-1`…`I-8` de §6.1, `DG-01`…`DG-09` de §9), **decisões do Gerente** de 2026-11-16 (arquitetura `A3` + `DG-01`…`DG-09` com restrições de fase), `GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md`, `GRAF-COM-B1-ARQ-02.md` (R7), `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R3), `GRAF-COM-B1-F3-SC-runbook-operacional.md` (R1), `docs/m3_2_nucleo_saas_operacional.md`, `DatabaseSeeder.php`, `CoreProvisionSeeder.php` e as migrations `M-A`/`M-B` |
| Arquivos alterados | **6** — este relatório (**novo**) + cinco documentos corrigidos por bloco de errata rastreável (§6) |
| Código alterado | **nenhum** (§11) |
| Banco consultado | **nenhum** — nenhum `migrate`, `provision-core`, `db:seed` ou `SELECT` (§11) |
| Suítes / build | **nenhum** — nada executável mudou (§11) |
| Veredito | **ERRATA CONCLUÍDA** — as **7** contradições corrigidas documentalmente, texto anterior preservado e texto novo normativo; **`DG-01`…`DG-09` registradas** com as restrições de fase; **nenhum STOP** disparado (§8.1) |

### §0.1 Método e ferramentas (AGENTS.md — CodeGraph primeiro)

| Passo | Ferramenta | O que fixou |
| --- | --- | --- |
| 1 | `codegraph_explore` (**primeira ação**) — `PermissionService hasPermission hasRevokedPermission saveGroupPermissions MenuService getUserMenu` | ordem de resolução de autorização **pós-`F3-SC-R06`**: concessão viva → revogação explícita (linha *trashed*) → herança do pai (`PermissionService.php:563-583`), e `hasRevokedPermission` (`:728-737`) |
| 2 | `codegraph_explore` — `ProvisionCoreCommand CoreProvisionSeeder CoreModuleSeeder PlanSeeder GroupTemplateSeeder DatabaseSeeder` | gate de ambiente do comando de dev, sobrescrita/revogação exercida pelos seeders e o no-op do `DatabaseSeeder` |
| 3 | Leitura direta (complemento) | `M-A` (`:111-215`, bootstrap da raiz e `parent_module_bootstrapped`) e `M-B` (`:77-125`, `throw` sem a raiz e `scope_modules_absent`); `CoreModuleSeeder.php:45-208` (**9** módulos + **13** funcionalidades = **22** slugs) |
| 4 | `grep`/`sed` direcionados | âncoras exatas dos textos substituídos (`P10-VAL:377`, `ARQ-02:2232-2242`, `F2-08:272`/`:358`, `runbook:465`/`:551`/`:833`, `m3_2:27`) |

O índice não retornou aviso de desatualização; `codegraph sync` não foi necessário (nenhum arquivo de código foi tocado).

### §0.2 O que esta fase **não** fez

- **Não** implementou `provision-instance`, `create-superadmin`, nem ajustou seeder algum (`D-03`…`D-07` seguem **abertos** como defeito de código).
- **Não** iniciou **B2** (tela do gestor de custos), **F7 integrada**, `preview`, `CB1-E09`/`CB1-E11`.
- **Não** executou migration, seeder, comando, suíte, build, `tsc` ou deploy; **não** abriu sessão de banco.
- **Não** fez commit, push ou deploy; **não** tocou Kanban.
- **Não** revisou a §1.6 do runbook nem a pendência `F3-SC-R06` (`R06-P01`), que **exigem autorização própria** — ver §8.2 (`ERR-01-R01`).

---

### §0.3 Revisão R1 — correção numérica de `C-05` (origem: `G2-VAL-01`)

| Campo | Valor |
| --- | --- |
| Revisão | **R1** de 2026-11-16, emitida pela fase de validação **`GRAF-COM-B1-F7-H2-D3-G2-VAL-01`** |
| Motivo | o literal da R0 — “**22** slugs únicos nos dois caminhos juntos” — era **aritmeticamente incompatível** com os outros três números do próprio bloco e com a linha `D-09` de §10.1 (“duas fontes e **8** sobreposições”): `11 + 22 − 8 = 25` |
| Escopo | **dois pontos**: bloco `ERRATA … C-05` de §5.5 e a linha `C-05` da tabela de §5; mais a **cópia literal** do bloco em `docs/m3_2_nucleo_saas_operacional.md` §1 |
| Norma alterada | **nenhuma** — `11` / `22` / `25` e o critério de aceite (`T-PI-01`) permanecem; só o literal `22` da união passa a `25`, valor já implícito em `D-09` |
| Medição que fundamenta | execução real `migrate --force` → `gpros:provision-instance --force` em **schema isolado** (`gpros_g2val_catalog`, MySQL 8.0 exclusivo de testes, 2026-11-16): `migrate` cria **11**, o seeder declara **22**, interseção **8** (`productive`, `productive.materials`, `productive.material_categories`, `productive.resources`, `productive.processes`, `productive.operations`, `productive.technical_sheets`, `commercial`), só-migration **3** (`commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies`), só-seeder **14**, união **25** — idêntica ao catálogo congelado por `T-SC-08` (`BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS`, 25 slugs) |
| Evidência | `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/` (`out/catalog-after-migrate.json`, `out/catalog-after-provision.json`, `manifest.sha256`) e relatório `docs/reports/GRAF-COM-B1-F7-H2-D3-G2-VAL-01-relatorio.md` |
| Pende de aceite | **`G2VAL-P01`** — o Gerente confirma a correção do literal (não há mudança de exigência, só de número que já não fechava) |

---

## §1 Objeto, regra de precedência e forma da errata

**Objeto.** Corrigir, **somente na documentação**, as sete contradições `C-01`…`C-07` do `D3-DIAG-01` §4, incorporando as decisões do Gerente de 2026-11-16, e deixar **critérios verificáveis** para a implementação futura (§7).

**Regra de precedência (declarada em cada bloco de errata):**

1. **Decisão gerencial aprovada** (`DG-01`…`DG-09` + arquitetura `A3`) **vence** o texto anterior de qualquer documento.
2. **Código em produção** vence o documento quando o documento descreve comportamento — mas a errata distingue **o que o código faz hoje** (fato, com linha) de **o que o contrato passa a exigir** (norma). Quando divergem, a errata **declara o defeito aberto**; não transforma o defeito em contrato.
3. **Texto anterior nunca é apagado**: cada correção preserva o trecho substituído em citação (`> *Texto substituído:* "…"`), para que a decisão original continue auditável.

**Forma da errata.** Cada correção recebe o marcador `**[ERRATA ERR-01 — C-0n]**`, presente **no documento corrigido** e listado na matriz de §5. Marcador + âncora + texto novo são os três elementos que tornam a correção verificável por `grep` (§6.2).

**O que a errata **não** decide.** Nenhum número novo, nenhum parâmetro de precificação (`DA-03`), nenhuma política de herança de permissão (`R06-P03` segue aberta), nenhuma alteração de contrato HTTP. Onde a decisão do Gerente **restringiu** a recomendação do diagnóstico, a restrição está registrada em §3.1 e no registro de `DG-*` de §4.

---

## §2 Arquitetura aprovada (`A3`) — quatro degraus, três comandos, um ato por API

**[DECISÃO — 2026-11-16] `A3` aprovada** como a arquitetura de provisionamento do produto, substituindo o caminho único de desenvolvimento (`provision-core`) como resposta a “instalação nova operável”:

```
G-1   php artisan migrate --force                          → schema + catálogo estrutural
G-2   php artisan gpros:provision-instance --force          → catálogo administrativo (sem tenant)
G-3   php artisan gpros:create-superadmin --email=… --force → 1º ator de plataforma
G-3'  POST /api/v1/cpanel/companies                         → empresa + grupo + usuário + concessões
```

| Degrau | O que escreve | Ambiente | Idempotência | Estado |
| --- | --- | --- | --- | --- |
| **G-1** | `migrations-core`: schema + catálogo estrutural (`productive` + 6 funcionalidades, raiz `commercial`, `commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies`) = **11** slugs | **todos**, inclusive produção | por tabela `migrations` | **existe** |
| **G-2** | `plans`, `modules` (**22** slugs do seeder), `available_services`, `group_templates`, `group_template_permissions` | `local`/`development`/`testing`; **produção com `--force`** | invariantes `I-1`…`I-3`, `I-6` | **a implementar** (`DG-01`) |
| **G-3** | **1** usuário `role='superadmin'`, `must_change_password = true`, senha por arquivo `0600` ou `--password-stdin` | todos | inerte na 2ª execução; aborta se o e-mail existir com outro papel | **a implementar** (`DG-02`) |
| **G-3'** | empresa + grupo + usuário + `group_module_permissions` + serviços | todos | por CNPJ/e-mail | **existe** (`Cpanel\CompanyController::store`) |

**[DECISÃO] `provision-core` permanece como está.** O comando de desenvolvimento **não** é ampliado: seu `ALLOWED_ENVIRONMENTS` continua restrito a `local`/`development`/`testing`, e ele passa a **chamar** o seeder de instância (sem duplicar lógica), para que dev e produção usem as **mesmas** invariantes. Produção usa `provision-instance` — não a ampliação do antigo.

**[FATO] Por que quatro degraus e não um.** `superadmin` é **dado de pessoa**, não catálogo: resolvê-lo no mesmo comando obrigaria a inventar e-mail/senha no caminho de catálogo, contaminando **G-2** com **G-3** (`I-4`) e expondo segredo no comando de catálogo. Idem para tenant: `POST /cpanel/companies` já faz **G-3'** com autorização de `superadmin` e não muda.

**Consequência normativa a partir desta errata:** a receita de produção é **G-1 → G-2 → G-3 → G-3'**, e **`gpros:provision-core` não é caminho de produção** — exatamente o que `C-01` contradizia e o que §5.1 corrige.

---

## §3 Invariantes `I-1`…`I-8` formalizados como contrato

Aprovados como **contrato de provisionamento** (não como recomendação). Cada invariante tem tradução operacional verificável e o teste que o prova na fase de implementação (§7).

| ID | Invariante (norma) | Tradução verificável | Teste | Defeito que fecha |
| --- | --- | --- | --- | --- |
| **I-1** | **Nunca** sobrescrever valor existente de dado de negócio; só criar o que falta | empresa existente com `plan_id`/`status` alterados permanece **idêntica** após execução; nenhum `UPDATE` de `name`/`plan_id`/`status` | `T-PI-05` | `D-05` |
| **I-2** | **Nunca** reativar (`is_active = true`) registro desativado administrativamente; só criar com o valor inicial | módulo com `is_active = 0` continua `0`; template desativado continua `0` | `T-PI-03` | `D-03`, `D-06` |
| **I-3** | **Nunca** ressuscitar concessão revogada (`deleted_at` preenchido); reviver é ato explícito e auditável | linha *trashed* de `group_module_permissions` continua *trashed* após execução | `T-PI-04` | `D-04` / `C-07` |
| **I-4** | **G-2** (catálogo global) **não** pode exigir **G-3** (empresa/usuário) para rodar | `provision-instance` termina com `companies`/`users` inalterados | `T-PI-01` | `D-01` |
| **I-5** | Todo comando de escrita em produção exige `--force` **e** ambiente declarado explicitamente | em `production` sem `--force` → `FAILURE` e **zero** escrita | `T-NI-02` | `D-01` |
| **I-6** | Todo comando é **idempotente** e imprimível em `--dry-run` (diff do que faria) | 2ª execução com `snapshot()` idêntico; `--dry-run` sem escrita | `T-PI-02`, `T-PI-06` | `D-13` |
| **I-7** | Nenhum segredo versionado; credencial inicial por arquivo `0600` fora do repositório **ou** canal definido | senha ausente de stdout, log e Git; arquivo com modo `0600` | `T-SA-03` | `D-07`, `D-08` |
| **I-8** | Falha no meio **não** deixa estado parcial silencioso: cada degrau termina com verificação e log de contagem | contadores finais impressos; divergência de contagem ⇒ falha do degrau (não `warn`) | `T-PI-01`, `T-NI-01` | `D-13` |

### §3.1 Restrições aprovadas para **esta** fase de implementação (`RG-1`…`RG-6`)

Registradas como **limite de escopo**, não como mudança de contrato: os invariantes valem integralmente, mas os **mecanismos opcionais** de `DG-03` e `DG-06` **não** são entregues agora.

| ID | Restrição aprovada | Efeito na implementação | Efeito no contrato |
| --- | --- | --- | --- |
| **RG-1** | `--prune` **não** entra nesta fase | `GroupTemplateSeeder` deixa de apagar permissões e passa a *insert-if-absent*; **nenhuma** opção de remoção é criada | `DG-06` fica em **(c)** sem a metade `--reset`: a remoção explícita é ato de fase futura, com autorização própria |
| **RG-2** | `--revive-revoked` **não** entra nesta fase | grupo existente recebe **só** `firstOrCreate`; **nenhum** caminho revive concessão | `DG-03` fica em **(b)** com a metade explícita **reservada**: reviver continua exigindo ato dedicado e auditável, ainda **inexistente** |
| **RG-3** | **Nenhuma** reativação automática de módulo ou de concessão | `is_active` e `deleted_at` são **intocáveis** pelo provisionamento | `I-2`/`I-3` valem sem exceção nesta fase |
| **RG-4** | **Nenhuma** sobrescrita de dado administrativo existente | `plans`, `companies`, `users`, `group_templates` e permissões existentes são **preservados**; só se cria o ausente | `I-1` vale sem exceção |
| **RG-5** | `DG-05` (backfill de `commercial.customers`/`catalog`/`categories` em base migrada) é **implementado separadamente** | a fase de provisionamento **não** cria migration de backfill e **não** pode depender de `migrate` criar os três escopos | `DG-05` permanece **(a)**, com fase própria; `C-05` fixa os números **sem** contar os três |
| **RG-6** | Módulo novo **não** é concedido a tenant existente | o comando entrega módulo ao **template** `admin`; **não** propaga retroativamente a grupos | `DG-07` = **(a)**, e a propagação segue ato comercial (Cpanel) |

---

## §4 Registro formal das decisões gerenciais `DG-01`…`DG-09`

**[DECISÃO — 2026-11-16]** As nove decisões estão **aprovadas** e passam a integrar o contrato. A coluna “limite desta fase” registra o que a autorização **não** cobre (por `RG-*` de §3.1); a coluna “incorporada onde” diz em qual documento e âncora a decisão virou texto normativo.

| ID | Pergunta do diagnóstico | **Decisão aprovada** | Limite desta fase | Incorporada em |
| --- | --- | --- | --- | --- |
| **DG-01** | Comando de provisionamento de instância em produção | **`gpros:provision-instance`** — comando novo, **sem** tenant, `--force` em produção, `--dry-run`, contadores; `provision-core` **não** é ampliado e passa a chamá-lo | nada além de `G-2` | §2; `P10-VAL` §6.2 (`C-01`); `ARQ-02` §9.6 (`C-02`) |
| **DG-02** | Quem cria o `superadmin` de produção e como a 1ª senha é entregue | **(b)** + **(a)** como fallback — `gpros:create-superadmin`, `must_change_password = true` **sempre**, senha por `--password-stdin` ou arquivo `0600` | **não** cria empresa, **não** altera usuário existente; sem e-mail de convite nesta fase | §2; `P10-VAL` §6.2 (`C-01`) |
| **DG-03** | Aceitar `I-1`…`I-3` como contrato (o seeder deixa de reativar módulo e de reviver concessão) | **(b)** — sim, proibindo por padrão e permitindo **só** por ato explícito e auditável; `firstOrCreate` por (grupo, módulo) **sem** reviver revogação | `--revive-revoked` **excluído** (`RG-2`): a metade explícita fica **reservada** | `ARQ-02` §9.6 (`C-02`); `F2-08` §3.6 (`C-03`); `I-3` |
| **DG-04** | Alocação de escopo novo: migration ou seeder de instância | **(a)** — escopo de configuração/administração nasce de **migration** (R-1); escopo **institucional** nasce do **seeder de instância** | — | `ARQ-02` §9.6 (`C-02`); `m3_2` §1 (`C-05`); `I-4` |
| **DG-05** | Escopos comerciais que não nascem de `migrate` | **(a)** — backfill **explícito**, em **fase própria**, com decisão de produto sobre `commercial.customers`/`catalog`/`categories` | **não** entra na fase de provisionamento (`RG-5`); nenhuma migration de backfill aqui | `m3_2` §1 (`C-05`); `ARQ-02` §9.6 (`C-02`) |
| **DG-06** | `GroupTemplateSeeder` apaga permissões do template | **(c)** — *insert-if-absent* **sem** remoção; remoção só por opção explícita, em fase futura | `--prune` **excluído** (`RG-1`) | `F2-08` §3.6 (`C-03`) |
| **DG-07** | Módulo novo deve ser concedido aos tenants existentes | **(a)** — **não**; entrega ao template `admin` e a propagação continua ato comercial | `RG-6` | `ARQ-02` §9.6 (`C-02`) |
| **DG-08** | Aceitar a colisão de timestamps de M-B/M-C sem renomear | **(a)** — **sim, não renomear**; timestamp único daqui em diante | — (nenhum documento afirmava o contrário; registro aqui) | §4.1 |
| **DG-09** | Auditoria do provisionamento | **(a)** — `AuditLogService` com `origin = 'system'` **por execução** do provisionamento | — (implementação futura; `AuditLogService::log` já aceita `origin`) | §7 (`T-PI-09`) |

**Nota de assinatura das decisões.** `DG-01`, `DG-02`, `DG-03`, `DG-04`, `DG-05`, `DG-06` e `DG-07` foram aprovadas **com as restrições** de §3.1 (`RG-1`…`RG-6`). `DG-08` e `DG-09` foram aprovadas **conforme a recomendação** do diagnóstico, sem restrição adicional registrada — se o Gerente quiser outra direção em qualquer uma das nove, vale `ERR-01-P01` (§10).

### §4.1 Duas decisões que a errata **não** podia tomar e deixou como estão

| Item | Por que não foi fechado | Onde |
| --- | --- | --- |
| **Política de herança para escopo nunca concedido** (`R06-P03`) | Decisão de produto de permissões, **fora** do escopo desta errata; já travada por teste (`T-RV-01`) | §8.2 |
| **`commercial.customers`/`catalog`/`categories` em base migrada** | `DG-05` manda tratar em fase própria; a errata só **registra** o vazio, não o preenche | §5 (`C-05`), `RG-5` |

---

## §5 Matriz das sete contradições — texto anterior, texto novo, onde foi aplicado

Regra aplicada: **texto anterior preservado** (citação), **texto novo normativo**, **âncora** e **verificação**.

| ID | Documento / âncora | Texto anterior (preservado) | Correção aplicada | Verificação |
| --- | --- | --- | --- | --- |
| **C-01** | `GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` §8, linha **377** (pendência **P-02**) | “base nova exige `migrate` → `provision-core`” | receita **A3**: `migrate --force` → `gpros:provision-instance --force` → `gpros:create-superadmin` → `POST /cpanel/companies`; `provision-core` **não** é caminho de produção | §5.1 |
| **C-02** | `GRAF-COM-B1-ARQ-02.md` §9.6, linhas **2234** e **2242** | “Os dois escopos **não** são criados pelo `CoreModuleSeeder`; nascem das migrations **M-A**/**M-B**” + `provision-core` “**não** cria os escopos de custo” | fonte por slug (**M-A** raiz+2 · **M-C** `pricing_policies` · `migrate` **11** · seeder **22**), bootstrap da raiz pelo `FIX-01` e `DG-01`/`DG-07` | §5.2 |
| **C-03** | `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` §3.1 linha **272** e §3.5 **L-4**, linha **358** | “em produção o template **não** existe” como razão de “aceitável” | ausência de template é **indisponibilidade**, não contenção: **G-2** é pré-requisito obrigatório; conclusão de **L-4** (camada 3 não depende do template) **mantida** | §5.3 |
| **C-04** | `GRAF-COM-B1-F3-SC-runbook-operacional.md` §4.4 linha **458** e **465**, §10 linhas **833-835**, §0.3 | *early return* silencioso das “duas migrations” e “catálogo fica sem os dois escopos até nova rodada” | comportamento **pós-FIX-01**: M-A bootstrappa a raiz e loga; M-B **lança** sem a raiz; gabarito de §10 corrigido (cenário 3/4/5) | §5.4 |
| **C-05** | `docs/m3_2_nucleo_saas_operacional.md` §1, linha **27** | “módulos **21** · permissões **16**” como critério de aceite | medição histórica **preservada**; números de contrato fixados: **11** (`migrate`) / **22** (seeder) / **8** (interseção) / **25** (núcleo **e** união — `11 + 22 − 8`, literal corrigido na **R1**); **16** não é número de contrato | §5.5 |
| **C-06** | `DatabaseSeeder.php` (docblock) — declaração documental em `P10-VAL` §8 | “`db:seed` não deve escrever nada” + “hoje o provisionamento é feito por `gpros:provision-core`” | `db:seed` segue *no-op* **e** o substituto em produção é `gpros:provision-instance`; comentário do seeder fica para a implementação (`ERR-01-P02`) | §5.6 |
| **C-07** | `GRAF-COM-B1-F3-SC-runbook-operacional.md` §5.4 (bloco novo) | — (conflito norma × código) | `CoreProvisionSeeder` **revive** concessões revogadas, contra `F3-SC-R06`/`I-3`/`DG-03(b)`; norma vigente declarada e risco operacional do dev registrado (`ERR-01-P03`) | §5.7 |

### §5.1 `C-01` — receita de produção não executável

**[FATO]** `ProvisionCoreCommand.php:30` restringe o comando a `local`/`development`/`testing`. A pendência `P-02` mandava usá-lo em produção ⇒ instrução **impossível** de cumprir.

> *Texto substituído (P10-VAL §8, P-02):* “Registrar no runbook de implantação que base nova exige `migrate` → `provision-core` e que `provision_commercial_catalog_navigation` é *no-op* em base vazia”

**Texto novo aplicado** (a linha da tabela passa a ser, após riscado do texto anterior):

> **[ERRATA ERR-01 — C-01] RESOLVIDA (2026-11-16):** a receita de produção é **`migrate --force` → `gpros:provision-instance --force` → `gpros:create-superadmin --email=… --force` → `POST /api/v1/cpanel/companies`** (arquitetura **A3**, `DG-01`/`DG-02`); **`gpros:provision-core` não é caminho de produção** (o gate de ambiente o proíbe fora de `local`/`development`/`testing` — `ProvisionCoreCommand.php:30`). `provision_commercial_catalog_navigation` continua *no-op* em base vazia.

**Verificação:** `grep -c 'ERRATA ERR-01 — C-01' docs/reports/GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` → `1`; nenhuma ocorrência de “exige `migrate` → `provision-core`” sem o riscado.

### §5.2 `C-02` — arquitetura descrevia o estado pré-`FIX-01`

> *Texto substituído (ARQ-02 §9.6):* “**[R3 — mecanismo R-1]** Os dois escopos **não** são criados pelo `CoreModuleSeeder`; nascem das migrations **M-A**/**M-B** (§5.2, `D-B1-07`), que rodam no deploy e são idempotentes.”

**Texto novo aplicado** (bloco imediatamente abaixo do parágrafo, que permanece):

> **[ERRATA ERR-01 — C-02 — 2026-11-16]** O parágrafo acima está incompleto desde o **FIX-01** (`P10-VAL`): em base **migrada** o catálogo comercial **não é zero**. `migrate` cria (i) a raiz `commercial` (`resolveParentModule`, `2026_11_04_120000:134`, com `parent_module_bootstrapped` no log), (ii) os dois escopos `commercial.configurations` e `commercial.cost_rules` (M-A) e (iii) `commercial.pricing_policies` (M-C). **Fonte única de cada slug:** M-A = raiz + 2 escopos · M-C = `pricing_policies` · `migrate` = **11** slugs no total · `CoreModuleSeeder` = **22** slugs, **sem** nenhum dos três. `commercial.customers`/`catalog`/`categories` **continuam** vindo só do seeder (`DG-05`, em **fase própria** — não é promessa de `migrate`). Em produção o caminho de catálogo é `gpros:provision-instance` (`DG-01`) e **módulo novo não é concedido a tenant existente** (`DG-07`).

**Verificação:** `grep -c 'ERRATA ERR-01 — C-02' docs/reports/GRAF-COM-B1-ARQ-02.md` → `1`.

### §5.3 `C-03` — ausência do template tratada como contenção

> *Texto substituído (F2-08 §3.5, L-4, mitigação):* “aceitável: em produção o template não existe e o `up()` de M-B não depende dele para a camada 3 (**R7**)”
> *Texto substituído (F2-08 §3.1, linha 4):* “**em dev sim** … **em produção não** (nenhuma migration cria templates, §1.2)”

**Texto novo aplicado** (bloco após a tabela de limites de §3.5; a linha 4 de §3.1 recebe ponteiro):

> **[ERRATA ERR-01 — C-03 — 2026-11-16]** A conclusão de **L-4** — o `up()` de M-B **não** depende do template para a camada 3 (**R7**) — **permanece**. O que **não** permanece é o uso da **ausência** do template como razão de “aceitável”: em produção **sem** `group_templates` + `group_template_permissions` o tenant nasce **sem nenhuma permissão** e **não opera** (`PermissionService::hasPermission` e `MenuService::getUserMenu` filtram por concessão viva). Ausência de template é **indisponibilidade**, não contenção. Logo o degrau **G-2** (`gpros:provision-instance`, `DG-01`) é **pré-requisito obrigatório** de produção — não etapa opcional —, e a camada 2 precisa existir **antes** do primeiro tenant (`I-4`/`I-8`).

**Verificação:** `grep -c 'ERRATA ERR-01 — C-03' docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` → `2` (L-4 + linha 4 de §3.1).

### §5.4 `C-04` — runbook descrevia o comportamento pré-`FIX-01`

> *Texto substituído (runbook §4.4):* “**[FATO] Silêncio proposital (não é falha):** as duas migrations fazem *early return* **sem log** quando a tabela `modules` está **vazia** … Depois do `gpros:provision-core` … a migration já está registrada em `migrations` e **não** roda sozinha — o catálogo fica **sem** os dois escopos até que se aplique de novo por rodada autorizada (§9).”
> *Texto substituído (runbook §4.4, 1ª linha da tabela):* “`parent_module_absent` | o módulo `commercial` **não existe** | **não** (retorna na hora)”
> *Texto substituído (runbook §10, cenário 3):* “**Base recém-migrada** (`modules` vazia) | sem linha de log (`early return`) | sem linha de log (`early return`)”

**Texto novo aplicado (§4.4):**

> **[FATO] Silêncio proposital — revisto na R2 (`ERRATA ERR-01 — C-04`):** o *early return* **sem log** só existe para `modules` com **zero** registros, e esse estado **não é alcançado por `migrate`**: a migration `2026_10_20_160300` roda antes e já deixou `productive` no catálogo. No fluxo real (`migrate` em base nova) **M-A cria** a raiz `commercial` + os dois escopos e emite **duas** linhas: `INFO gpros.provision.commercial_navigation` com `modules_created = 2` e `parent_module_created = 1`, **e** `WARNING … commercial_navigation_anomaly` com `["parent_module_bootstrapped"]` (`2026_11_04_120000:193-214`). Depois dela os escopos **existem** — não há “catálogo sem os dois escopos esperando nova rodada”. **M-B não tem desfecho silencioso:** sem a raiz ela **lança** `RuntimeException` (§4.5); com a raiz e sem os escopos, retorna com a anomalia `scope_modules_absent`.

**Texto novo aplicado (§4.4, tabela) e (§10, gabarito):** a linha `parent_module_absent` é substituída por `RuntimeException` (M-B lança, `2026_11_04_120100:103-110`); o cenário 3 passa a ser **“primeira instalação por `migrate`”** (M-A `created 2` + `parent_module_created 1` + `WARNING parent_module_bootstrapped`; M-B `0` / `total 0`), o cenário 4 é **qualificado pelas testemunhas** (`dashboard`/`adm`/`cpanel` ⇒ `throw`; sem elas ⇒ bootstrap) e o cenário 5 vira **`RuntimeException`**, com o caso silencioso real (`commercial` existe e escopos não) separado como **5b**.

**Verificação:** `grep -c 'ERRATA ERR-01 — C-04' docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` → `6` (§0.3, §4.4 ×2, §10 ×3 — cenários 3 e 5, mais a exceção da “assinatura de deploy saudável”).

### §5.5 `C-05` — critério numérico desatualizado

> *Texto substituído (m3_2 §1):* “Registros provisionados | empresa 1 · usuário 1 · grupo 1 · acesso 1 · módulos **21** · permissões **16** · serviço 1 · serviço/empresa 1 · templates 3 · planos 2”

**Decisão de forma (regra de precedência 2 de §1):** a linha é **medição de uma rodada de 2026-10-12** e **não** é reescrita — reescrever medição com número novo produziria número falso. A **norma** vai em bloco novo imediatamente após a tabela:

> **[ERRATA ERR-01 — C-05 — 2026-11-16]** Os números de **contrato** do catálogo são: **11** slugs criados por `migrate` · **22** slugs do `CoreModuleSeeder` (9 módulos + 13 funcionalidades) · **25** no núcleo completo · **25** slugs únicos nos dois caminhos juntos (**11 ∪ 22**, interseção **8** — `D-09`). O valor **21** da tabela acima é **medição histórica** daquela rodada (anterior às migrations de `productive`, 2026-10-20) e **não** é critério de aceite; **16** é medição de `group_module_permissions` de **um** grupo e **não** é número de contrato (`DG-09`). Critério de aceite verificável: `GRAF-COM-B1-F7-H2-D3-ERR-01` §7 (`T-PI-01`).

> **[ERRATA ERR-01 — C-05 — R1 — 2026-11-16 — origem `G2-VAL-01`]** *Literal da R0, preservado:* “**22** slugs únicos nos dois caminhos juntos”. *Correção:* esse literal era **aritmeticamente impossível** com os outros três números do mesmo bloco e com `D-09` (“duas fontes e **8** sobreposições”): `11 + 22 − 8 = **25**`. Medição independente em **schema isolado** (`migrate --force` → `gpros:provision-instance --force`, 2026-11-16): `migrate` cria **11**; o seeder declara **22**; interseção **8**; só-migration **3** (`commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies`); só-seeder **14**; **união 25** — igual ao catálogo congelado por `T-SC-08` (`BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS`). **Nenhuma exigência muda** e o critério de aceite continua `T-PI-01`; a correção do literal pende de aceite do Gerente (`G2VAL-P01`). Evidência: `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/`.

**Verificação:** `grep -c 'ERRATA ERR-01 — C-05' docs/m3_2_nucleo_saas_operacional.md` → `1`.

### §5.6 `C-06` — lacuna entre `db:seed` e o caminho de produção

> *Texto substituído (declaração documental; o docblock de `DatabaseSeeder.php` **não** é tocado nesta fase):* “`db:seed` não deve escrever nada” + “hoje o provisionamento é feito por `gpros:provision-core`”

**Texto novo aplicado** (`P10-VAL` §8, bloco após a tabela de pendências):

> **[ERRATA ERR-01 — C-06 — 2026-11-16]** **O `db:seed` não tem substituto em produção — e não precisa ter.** O `DatabaseSeeder` é *no-op* **por contrato** e permanece *no-op*; o provisionamento de catálogo em produção é feito por **`gpros:provision-instance`** (`DG-01`), nunca por `db:seed --class … --force`. As duas frases do docblock (“não deve escrever nada” e “hoje o provisionamento é feito por `gpros:provision-core`”) estão **ambas** corretas e, **juntas**, produziam a lacuna: a segunda descreve **apenas** o ambiente de desenvolvimento e, isolada, sugere que o produto não tem caminho de catálogo em produção. Esta errata corrige a **leitura**; o comentário do seeder será ajustado na fase de implementação (`ERR-01-P02`), porque esta entrega **não altera código**.

**Verificação:** `grep -c 'ERRATA ERR-01 — C-06' docs/reports/GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` → `1`.

### §5.7 `C-07` — norma de revogação × seeder que revive

> *Texto anterior:* não há texto documental contraditório — o conflito é entre a **norma** (`F3-SC-R06`/`R07`, `PermissionService.php:563-583` + `:728-737`) e o **código** do seeder (`CoreProvisionSeeder.php:226-257`, `withTrashed()->updateOrCreate(['deleted_at' => null])`).

**Texto novo aplicado** (runbook §5.4, bloco novo):

> **[ERRATA ERR-01 — C-07 — 2026-11-16]** `CoreProvisionSeeder::provisionGroupPermissions` usa `withTrashed()->updateOrCreate(['deleted_at' => null])` e, com isso, **revive toda concessão revogada** do grupo — o **oposto** de `F3-SC-R06`/`R07` e de `I-3`/`DG-03(b)`, que fazem a **revogação prevalecer** e reservam “reviver” a um ato explícito e auditável. **Norma vigente:** a revogação prevalece e **nada** é ressuscitado por provisionamento. **Consequência operacional imediata:** em **desenvolvimento**, rodar `gpros:provision-core` **desfaz** revogações feitas por Perfis/API. O ajuste do seeder (`firstOrCreate` **sem** tocar `deleted_at`) pertence à fase de implementação (`ERR-01-P03`); esta errata **não** altera código.

**Verificação:** `grep -c 'ERRATA ERR-01 — C-07' docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` → `1`.

---

## §6 Diferenças documentais aplicadas

### §6.1 Por arquivo

| Arquivo | Âncora | Natureza da mudança | Contradição |
| --- | --- | --- | --- |
| `GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` | §8, linha **377** (P-02) | linha reescrita com texto anterior riscado | `C-01` |
| idem | §8, linha **383** (bloco novo após a tabela) | bloco `ERRATA … C-06` | `C-06` |
| `GRAF-COM-B1-ARQ-02.md` | §9.6, linha **2236** (após o bloco **R3**) | bloco `ERRATA … C-02` | `C-02` |
| idem | §9.6, linha **2244** | ponteiro para `C-01`/`DG-01` na linha do `provision-core` | `C-02` |
| `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | §3.1, linha **272** | ponteiro “ausência é indisponibilidade, não proteção” | `C-03` |
| idem | §3.5, linha **366** (antes da RECOMENDAÇÃO) | bloco `ERRATA … C-03` | `C-03` |
| `GRAF-COM-B1-F3-SC-runbook-operacional.md` | §0.3, linha **70** | linha **R2** (a R1 passa a “substituída pela R2”) | `C-04` |
| idem | §4.4, linha **466** | parágrafo do “silêncio proposital” reescrito | `C-04` |
| idem | §4.4, linha **459** (tabela) | linha `parent_module_absent` → `RuntimeException` | `C-04` |
| idem | §5.4, linha **557** | bloco `ERRATA … C-07` | `C-07` |
| idem | §10, linhas **836-840** e **855** | cenários 3 / 4 / **4b** / 5 / **5b** + exceção da “assinatura de deploy saudável” | `C-04` |
| `docs/m3_2_nucleo_saas_operacional.md` | §1, linha **36** (após a tabela) | bloco `ERRATA … C-05` (medição preservada) | `C-05` |

**Total:** 5 documentos alterados + este relatório; **0** arquivos de código.

### §6.2 Verificação documental (executada)

Comandos e resultado esperado/obtido estão em **§9.1** (medição final). Critério: **nenhum** documento pode ficar com o texto antigo **sem** o marcador da errata ao lado.

---

## §7 Critérios verificáveis para a futura implementação

Referência herdada do `D3-DIAG-01` §8, **ampliada** com o que as decisões de 2026-11-16 tornaram exigível. Nenhum destes testes existe hoje; são **condição de aceite** da fase de implementação, não desta errata.

### §7.1 Comando `gpros:provision-instance` (`G-2`)

| ID | Asserção verificável | Prova | Origem |
| --- | --- | --- | --- |
| **T-PI-01** | base migrada ⇒ **22** módulos, **2** planos, **2** templates e as permissões do template `admin`; `companies`/`users` **inalterados** | contadores + `snapshot()` | `I-4`/`D-01` |
| **T-PI-02** | **2ª execução** não altera contador nem `updated_at` de módulo | `snapshot()` idêntico | `I-6` |
| **T-PI-03** | módulo `is_active = 0` **permanece** `0`; template desativado **permanece** `0` | `assertDatabaseHas` | `I-2`/`D-03`/`D-06` |
| **T-PI-04** | concessão com `deleted_at` preenchido **permanece** revogada | `assertSoftDeleted` | `I-3`/`D-04`/`C-07` |
| **T-PI-05** | empresa existente com `plan_id`/`status` alterados **não** volta aos valores do seeder | `assertDatabaseHas` + `assertDatabaseMissing` | `I-1`/`D-05` |
| **T-PI-06** | `--dry-run` **não escreve** nada | `snapshot()` + ausência de escrita | `I-6` |
| **T-PI-07** | **nova:** `--prune` e `--revive-revoked` **não existem** neste comando; passá-las ⇒ erro de opção inexistente e **zero** escrita | `expectsOutput`/exit code + `snapshot()` | `RG-1`/`RG-2` |
| **T-PI-08** | **nova:** módulo novo **não** é concedido a tenant existente — `group_module_permissions` de empresa pré-existente **idêntica** após a execução | `snapshot()` da tabela por `company_id` | `DG-07`/`RG-6` |
| **T-PI-09** | **nova:** cada execução grava **1** `audit_logs` com `origin = 'system'` e contadores | `assertDatabaseHas('audit_logs', ['origin' => 'system'])` | `DG-09` |

### §7.2 Comando `gpros:create-superadmin` (`G-3`)

| ID | Asserção verificável | Prova | Origem |
| --- | --- | --- | --- |
| **T-SA-01** | cria **1** usuário `role = 'superadmin'` com `must_change_password = true` | `assertDatabaseHas` | `DG-02` |
| **T-SA-02** | 2ª execução é **inerte**; e-mail existente com outro papel **aborta** sem alterar | exit code + estado | `DG-02` |
| **T-SA-03** | a senha **não** aparece em stdout, `Artisan::output()` nem log; arquivo com modo `0600` quando usado | captura de saída | `I-7` |
| **T-SA-04** | **nova:** o comando **não** cria empresa, grupo, concessão ou serviço | `snapshot()` de `companies`/`groups`/`group_module_permissions` | `DG-02`/`I-4` |

### §7.3 Junção e `--force`

| ID | Asserção verificável | Prova | Origem |
| --- | --- | --- | --- |
| **T-NI-01** | `migrate` → `provision-instance` → `create-superadmin` → `POST /cpanel/companies` → login do admin do tenant ⇒ `GET /me/modules` **não vazio** e `hasPermission` verdadeiro no primeiro escopo comercial | HTTP + banco | `§2.4` |
| **T-NI-02** | em `production` **sem** `--force` ⇒ `FAILURE` e **zero** escrita | exit code + `snapshot()` | `I-5` |
| **T-NI-03** | **nova:** em `production` **com** `--force`, `provision-core` continua **recusado** (gate de ambiente intacto) | exit code | `DG-01` |
| **T-NI-04** | **nova:** a instalação resultante **não** tem `commercial.customers`/`catalog`/`categories` — e isso é **esperado** até a fase de `DG-05` | `assertDatabaseMissing('modules', ['slug' => …])` | `DG-05`/`RG-5` |

### §7.4 Regressão e controles negativos

| ID | Asserção | Origem |
| --- | --- | --- |
| **T-REG-01** | `CoreSaasBootstrapTest` continua verde | `D3` §8 |
| **T-REG-02** | `CommercialProvisioningTest`, `CommercialManagerIdentificationTest`, `CommercialRollbackTest`, `BusinessDomainLegacyRemovalTest` continuam verdes | `D3` §8 |

| NC | Mutação temporária | Falha esperada |
| --- | --- | --- |
| **NC-1** | reintroduzir `'is_active' => true` no `updateOrCreate` do `CoreModuleSeeder` | `T-PI-03` |
| **NC-2** | reintroduzir `withTrashed()->updateOrCreate(['deleted_at' => null])` | `T-PI-04` |
| **NC-3** | remover o gate de `--force` em produção | `T-NI-02` |
| **NC-4** | voltar `must_change_password = false` | `T-SA-01` |
| **NC-5** | voltar a sobrescrita de `plan_id`/`status` | `T-PI-05` |
| **NC-6** | **novo:** fazer o comando conceder o módulo novo a todos os grupos do template | `T-PI-08` |
| **NC-7** | **novo:** acrescentar `--prune`/`--revive-revoked` ao comando “para facilitar” | `T-PI-07` |

Protocolo herdado do `F3-SC`/`F3`: **coletar o log de falha antes de restaurar**, restaurar por `shasum -a 256` + `diff` vazio e registrar as duas execuções em evidência.

### §7.5 Portões (`G-*`) — condições de aceite da fase de implementação

| Portão | Condição | Se falhar |
| --- | --- | --- |
| **G-1** | `T-PI-01`…`T-PI-09`, `T-SA-01`…`T-SA-04`, `T-NI-01`…`T-NI-04` verdes | não aceitar a fase |
| **G-2** | `NC-1`…`NC-7` provam que os testes **testam** (mutações revertidas byte a byte) | testes tautológicos ⇒ não aceitar |
| **G-3** | `T-REG-01`/`T-REG-02` verdes **e** suíte oficial `infrastructure/tests/run-suites.sh suites` sem regressão | não aceitar |
| **G-4** | `RG-1`…`RG-6` verificados **por ausência**: nenhuma opção de remoção/revogação, nenhuma migration de backfill, nenhuma concessão retroativa | a fase invadiu escopo alheio |

### §7.6 O que **não** é critério de aceite

- Número de **permissões** (`16`) — medição histórica, não contrato (`C-05`).
- Presença de `commercial.customers`/`catalog`/`categories` após `migrate` — é `DG-05`, **fase própria**.
- Reviver concessão por provisionamento — **proibido** por `I-3`/`DG-03`.
- Qualquer política nova de herança de permissão — `R06-P03` segue **aberta** (§8.2).

---

## §8 Conflitos remanescentes e veredito sobre o STOP

### §8.1 Condição de parada — **não** disparada

A SPEC manda **parar e registrar** se alguma decisão aprovada não puder ser incorporada sem alterar outro contrato vigente ou sem exigir nova decisão gerencial. Teste feito decisão por decisão:

| Decisão | Alterou outro contrato vigente? | Precisou de decisão nova? | Resultado |
| --- | --- | --- | --- |
| `DG-01` | não — `provision-core` mantém `ALLOWED_ENVIRONMENTS` (o texto novo **reforça** o gate) | não | incorporada |
| `DG-02` | não — `POST /cpanel/companies` intacto | não | incorporada |
| `DG-03` | não — `F3-SC-R06`/`R07` já é a norma; a errata **alinha** o seeder a ela | não (a metade `--revive-revoked` ficou **reservada**, não suprimida) | incorporada |
| `DG-04` | não — R-1 já vigora em M-A/M-C | não | incorporada |
| `DG-05` | não — `P-03` do `P10-VAL` continua aberta, agora com dono | não (fase própria, por decisão do Gerente) | incorporada como **limite** |
| `DG-06` | não — `--prune` **não** é criado | não | incorporada como **limite** |
| `DG-07` | não — nenhum texto prometia propagação retroativa | não | incorporada |
| `DG-08` | não — nenhum documento afirmava o contrário | não | registrada |
| `DG-09` | não — `AuditLogService::log` já aceita `origin` (`B0.1`) | não | registrada como critério (`T-PI-09`) |

**Veredito:** **nenhum STOP**. As restrições `RG-1`/`RG-2` foram registradas como **limite de fase** — e é exatamente por isso que a errata **não** afirma que `--prune`/`--revive-revoked` existem.

### §8.2 Conflitos e imprecisões remanescentes (registrados, não corrigidos aqui)

| ID | Item | Natureza | Por que não foi corrigido nesta fase |
| --- | --- | --- | --- |
| **ERR-01-R01** | runbook §1.6 e §11.2 (`F3-SC-R06`) descrevem a **herança de permissão** como risco pendente, e o código já foi corrigido no `F3-SC-R06`/`R07` | documental × código | é a pendência **`R06-P01`**, de outro assunto e de outra fase; revisar aqui ampliaria escopo sem autorização |
| **ERR-01-R02** | o `D3-DIAG-01` (`C-04`) aponta “revisar §1.6/§5/§11.2”, mas **§11.2 não tem conteúdo de `C-04`** (é a tabela de pendências) e §1.6 é `R06`; o conteúdo real de `C-04` está em **§4.4** e **§10** | imprecisão do diagnóstico | corrigi **§4.4** e **§10** (onde o defeito está) e registro o ponteiro errado em vez de reescrever §11.2 |
| **ERR-01-R03** | `CoreModuleSeeder` (`is_active => true`), `GroupTemplateSeeder` (`delete()` + recreate), `CoreProvisionSeeder` (revive concessões, sobrescreve `plan_id`/`status`, `must_change_password = false`) e `PlanSeeder` (`updateOrInsert`) **ainda** violam `I-1`…`I-3` | **código** | esta entrega é **documental**; corrigir seeder agora contrariaria a SPEC. Registrado como defeito **aberto** (§0.2) |
| **ERR-01-R04** | o docblock do `DatabaseSeeder` continua ambíguo para quem lê **só o código** (`C-06`) | código × documentação | idem; `ERR-01-P02` |
| **ERR-01-R05** | `m3_2` §1 mantém a linha medida “módulos **21**”, agora acompanhada do bloco de errata que fixa **11**/**22**/**25** | risco de leitura | reescrever medição seria falsificar medição (§5.5) |
| **ERR-01-R06** | `DG-08` e `DG-09` foram registradas **conforme a recomendação**, sem restrição explícita | governança | confirmação em `ERR-01-P01` |
| **ERR-01-R07** | a receita de produção passa a existir no **papel**; o comando `gpros:provision-instance` **não existe** | contrato × produto | é o objeto da fase de implementação; até lá, a receita é **norma**, não procedimento executável |
| **ERR-01-R08** | `D-12` (`available_services` vazio por decisão de produto, `CoreAvailableServicesSeeder`) **não** foi tratado por nenhuma `DG` | decisão de produto ausente | fora do escopo desta errata (nenhuma contradição `C-*` o cobre); quem espera “serviços por plano” continua sem nada. Precisa de decisão própria |
| **ERR-01-R09** | `D-13` — o provisionamento **não é transacional entre degraus** (`G-2` feito, `G-3` falho deixa estado parcial; `CoreProvisionSeeder.php:80-95`) | lacuna de contrato | nenhuma `DG` decidiu compensação/rollback entre degraus; entra como requisito aberto da fase de implementação (`ERR-01-P11`) |

---

## §9 Medições finais

### §9.1 Marcadores `ERRATA ERR-01 — C-0n` (executado)

| Documento | Marcadores esperados | Obtido (`grep -c`) | Situação |
| --- | --- | --- | --- |
| `GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` | `C-01` 1 · `C-06` 1 | `C-01` **1** · `C-06` **1** · total `ERRATA ERR-01` **2** | ✅ |
| `GRAF-COM-B1-ARQ-02.md` | `C-02` 1 (+ ponteiro `C-01`) | `C-02` **1** · total **2** | ✅ |
| `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | `C-03` 2 (linha §3.1 + bloco §3.5) | `C-03` **2** · total **2** | ✅ |
| `GRAF-COM-B1-F3-SC-runbook-operacional.md` | `C-04` 6 · `C-07` 1 | `C-04` **6** · `C-07` **1** · total **7** | ✅ |
| `docs/m3_2_nucleo_saas_operacional.md` | `C-05` 1 | `C-05` **1** · total **1** | ✅ |
| **Total** | **12 marcadores de bloco + 2 ponteiros + 1 exceção** | **14 ocorrências em 5 documentos** | ✅ |

Comandos (executados a partir de `docs/`):

```bash
for f in reports/GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md reports/GRAF-COM-B1-ARQ-02.md \
         reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md \
         reports/GRAF-COM-B1-F3-SC-runbook-operacional.md m3_2_nucleo_saas_operacional.md; do
  echo "== $f"; grep -c 'ERRATA ERR-01' "$f"; done
# → 2, 2, 2, 7, 1  (total: 14)
```

### §9.2 `git status` (executado)

| Escopo | Entradas | Origem |
| --- | --- | --- |
| repositório inteiro | **243** (31 `M` + 212 `??`) | herdado |
| `docs/` | **184** | herdado + **este relatório** + os **5** documentos alterados |
| `backend/` | **40** | herdado (**0** desta fase) |
| `frontend/` | **18** | herdado (**0** desta fase) |

Arquivos tocados por esta fase (`git status --porcelain`): `M docs/m3_2_nucleo_saas_operacional.md`, `M docs/reports/GRAF-COM-B1-ARQ-02.md`, `M docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md`, `M docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md`, `?? docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md`. O `P10-VAL` continua `??` (criado na fase anterior e não commitado).

> **[FATO] Quatro arquivos de `backend/` têm `mtime` de hoje** (`2026-11-16`) — `2026_11_04_120000_…` (10:17:45), `2026_11_04_120100_…` (10:18:01), `2026_11_11_120100_…` (10:18:01) e `CommercialProvisioningTest.php` (10:15:48). **Nenhum deles foi tocado por esta errata** (início da sessão: 14:45): são o resultado do **`FIX-01`/`P10-VAL`**, aplicado hoje às 10h15–10h18. Fica registrado para que a auditoria de *working tree* não atribua essas mudanças à ERR-01.

### §9.3 Ausência de alteração funcional

| Verificação | Comando | Resultado |
| --- | --- | --- |
| código de produto não alterado | `git status --porcelain -- backend/app backend/routes backend/config` | **0** desta fase |
| migrations não criadas/alteradas | `git status --porcelain -- backend/database/migrations-core` | só as **herdadas** do `FIX-01` (§9.2) |
| testes não alterados | `git status --porcelain -- backend/tests` | só `CommercialProvisioningTest` do `FIX-01` |
| `frontend/` intocado | `find frontend -newermt '2026-11-16 00:00'` | **0** |

### §9.4 O que **não** foi executado (e por quê)

| Não executado | Motivo |
| --- | --- |
| suítes PHPUnit / `run-suites.sh` | nada executável mudou — não há regressão a medir nesta fase |
| `php -l` / `tsc --noEmit` / `next build` | idem |
| `php artisan` (qualquer comando) | `DG-01`/`DG-02` descrevem comandos **inexistentes**; rodar provisionamento agora alteraria estado |
| consultas ao banco (`SELECT`/`DDL`) | proibido nesta fase; os números de catálogo vêm do **código** dos seeders e das migrations, lidos linha a linha |
| `db:seed`, `migrate`, `provision-core` | idem — a errata é documental |
| commit / push / deploy | fora de escopo por decisão da SPEC |

**Limite declarado:** os números de `DG-09` (**11**/**22**/**25**/**22 únicos**) foram obtidos por **leitura de código** (M-A/M-C + `CoreModuleSeeder`), não por contagem em banco. A primeira execução da fase de implementação deve confirmá-los em `T-PI-01`.

---

## §10 Rastreabilidade e pendências

### §10.1 `D-*` (diagnóstico) → `DG-*` (decisão) → `T-*` (critério)

| Achado do `D3-DIAG-01` | Classe | Decisão | Critério | Onde foi incorporado |
| --- | --- | --- | --- | --- |
| `D-01` sem caminho de `G-2` em produção | [B] | `DG-01` | `T-NI-01`, `T-NI-03` | P10-VAL (`C-01`), ARQ-02 §9.6, §2 (`A3`) |
| `D-02` `superadmin` não é criável | [B] | `DG-02` | `T-SA-01`…`T-SA-04` | P10-VAL (`C-01`), §2 (`G-3`) |
| `D-03` `CoreModuleSeeder` reativa módulo desativado | [A] | `DG-03` | `T-PI-03` | runbook §5.4 (`C-07`), `I-2` |
| `D-04` seeder revive concessão revogada | [A] | `DG-03` | `T-PI-04` | runbook §5.4 (`C-07`), `I-3` |
| `D-05` `provisionCompany` sobrescreve `name`/`plan_id`/`status` | [A] | `DG-03` | `T-PI-05` | runbook §5.4 (`C-07`), `I-1` |
| `D-06` `GroupTemplateSeeder` apaga e recria; força `is_active` | [A] | `DG-06` + `DG-03` | `T-PI-03` | F2-08 §3.5 (`C-03`), `RG-1` |
| `D-07` `must_change_password = false` | [A] | `DG-02` | `T-SA-01` | P10-VAL (`C-01`), `I-7` |
| `D-08` canal da senha inicial indefinido | [A] | `DG-02` | `T-SA-03` | §2 (`G-3`), §7.2 |
| `D-09` catálogo com duas fontes e 8 sobreposições | [M] | `DG-04` | `T-PI-01` | ARQ-02 §9.6 (`C-02`), `m3_2` §1 (`C-05`) |
| `D-10` `140400` inerte; 3 escopos só pelo seeder | [M] | `DG-05` | `T-NI-04` | ARQ-02 §9.6 (`C-02`), `RG-5` |
| `D-11` timestamps duplicados M-B/M-C | [M] | `DG-08` | — (nenhum; regra de processo) | §4 (`DG-08`) |
| `D-12` `available_services` vazio | [M] | **não tratado** (`R08`) | — | §8.2 |
| `D-13` provisionamento não é transacional entre degraus | [M] | **não tratado** (`R09`) | `T-NI-01` (só o caminho feliz) | §8.2 |
| `D-14` `db:seed` neutralizado sem substituto documentado | [M] | `DG-01` | `T-NI-01` | P10-VAL (`C-06`) |
| `D-15` runbook e `m3_2` desatualizados | [X] | — | — | runbook §4.4/§10 (`C-04`), `m3_2` §1 (`C-05`) |
| — (decisão nova, sem achado) | — | `DG-06` | `T-PI-07` | §3.1 `RG-1` |
| — (decisão nova, sem achado) | — | `DG-07` | `T-PI-08` | §3.1 `RG-6` |
| — (decisão nova, sem achado) | — | `DG-09` | `T-PI-09` | §7.1 |

### §10.2 Pendências

| ID | Pendência | Dono | Bloqueia |
| --- | --- | --- | --- |
| **ERR-01-P01** | ratificação formal de `DG-08` e `DG-09` (registradas conforme a recomendação, sem restrição) | Gerente | nada hoje; a fase de implementação assume as duas |
| **ERR-01-P02** | ajustar o docblock do `DatabaseSeeder` para citar `provision-instance` (`C-06`/`R04`) | implementação | nada |
| **ERR-01-P03** | corrigir `CoreProvisionSeeder` (`firstOrCreate` **sem** tocar `deleted_at`), `CoreModuleSeeder` (`is_active`), `GroupTemplateSeeder` (**sem** `delete()`), `PlanSeeder` (`insertOrIgnore`/sem sobrescrita) — `I-1`…`I-3`/`R03` | implementação | `T-PI-03`…`T-PI-05` |
| **ERR-01-P04** | criar `gpros:provision-instance` e `gpros:create-superadmin` + `T-PI-*`/`T-SA-*`/`T-NI-*` + `NC-1`…`NC-7` | implementação | operação de produção |
| **ERR-01-P05** | fase própria do backfill `commercial.customers`/`catalog`/`categories` (`DG-05`) | Gerente → fase | nada aqui; **não** pode ser absorvida pelo `G-2` (`RG-5`) |
| **ERR-01-P06** | `--revive-revoked` fica **reservada**: se um dia for desejada, exige decisão própria com trilha de auditoria por concessão (`RG-2`) | Gerente | nada |
| **ERR-01-P07** | `R06-P03` — política de herança para escopo **nunca concedido** segue aberta (travada por teste) | F3-SC | nada nesta errata; toca `I-3` |
| **ERR-01-P08** | revisar runbook §1.6/§11.2 (`R06-P01`/`R01`) | autorização própria | nada aqui |
| **ERR-01-P09** | separar o commit: **243** entradas não commitadas, 5 documentos desta errata + 1 relatório novo | processo | rastreabilidade |
| **ERR-01-P10** | confirmar em banco os números de `DG-09` na 1ª execução do `G-2` | implementação | `T-PI-01` |
| **ERR-01-P11** | definir compensação entre degraus (`R09`/`D-13`): o `G-2` é transacional internamente, mas `G-2` + `G-3` não; decidir se a fase implementa pré-checagem (`--dry-run` obrigatório em produção) ou rollback | Gerente → implementação | aceite do caminho feliz, não do parcial |

---

## §11 Escopo, limites e declarações

### §11.1 Entregue

1. **Este relatório** (`GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md`, R0) com precedência (§1), arquitetura `A3` (§2), invariantes `I-1`…`I-8` e restrições `RG-1`…`RG-6` (§3), registro formal de `DG-01`…`DG-09` (§4), matriz completa das sete contradições com texto anterior **preservado** e texto novo **normativo** (§5), rastreabilidade `D-*`→`DG-*`→`T-*` (§10.1) e critérios verificáveis `T-*`/`NC-*`/`G-*` (§7).
2. **Cinco documentos corrigidos** por errata marcada, **sem apagar** o texto anterior: `P10-VAL` (`C-01`, `C-06`), `ARQ-02` (`C-02` + ponteiro), `F2-08` (`C-03` ×2), runbook `F3-SC` (`C-04` ×6 — linha **R2** de §0.3, §4.4 ×2, cenários 3/5 e a exceção da “assinatura de deploy saudável” em §10 — e `C-07` ×1) e `m3_2` (`C-05`, medição preservada).
3. **Quatorze ocorrências** `ERRATA ERR-01 — C-0n` verificadas por `grep -c` (12 marcadores de bloco + 2 ponteiros, §9.1).

### §11.2 Não entregue — e por quê

| Não entregue | Motivo |
| --- | --- |
| `gpros:provision-instance`, `gpros:create-superadmin` | são a **fase de implementação**; esta entrega é documental |
| correção dos seeders (`D-03`…`D-07`, `C-07`) | idem (`ERR-01-P03`) |
| backfill `commercial.customers`/`catalog`/`categories` | `DG-05` manda tratar em fase própria (`RG-5`) |
| `--prune`, `--revive-revoked` | excluídos por `DG-06`/`DG-03` nesta fase (`RG-1`/`RG-2`) |
| política de herança de permissão (`R06-P03`) | decisão de produto fora do escopo (§4.1) |
| revisão de runbook §1.6/§11.2 | outra autorização (`R01`/`ERR-01-P08`) |
| B2, F7 integrado, Kanban | fases distintas, expressamente não iniciadas |

### §11.3 Declarações

| # | Declaração |
| --- | --- |
| 1 | **Somente documentação foi alterada** — 5 documentos + 1 relatório novo; **nenhum** arquivo de `backend/`, `frontend/`, `infrastructure/` ou configuração (§9.3) |
| 2 | **Nenhuma** migration, seeder, comando, controller, model, teste ou dependência criada, alterada ou removida |
| 3 | **Nenhum** comando de banco foi executado (`migrate`, `db:seed`, `provision-core`, DDL/DML); a única leitura de dados foi **código-fonte** |
| 4 | **Nenhuma** suíte, lint, `tsc` ou build executados — nada executável mudou (§9.4) |
| 5 | **Nenhuma decisão funcional nova** foi tomada por esta errata: as nove `DG` são as do Gerente (2026-11-16); onde um `D-*` não tinha decisão (`D-12`, `D-13`), ele foi **registrado como aberto** (`R08`/`R09`, `P11`) em vez de preenchido |
| 6 | **Texto anterior nunca foi apagado**: cada ponto corrigido guarda a citação do texto substituído, e o documento original mantém o trecho com o marcador da errata ao lado |
| 7 | **Fatos de código** foram separados de **normas**: onde o código diverge da decisão (`C-07`, `R03`) a divergência está declarada, não maquiada |
| 8 | **Nenhum commit, push, deploy ou build**; *working tree* com **243** entradas herdadas (§9.2), sendo esta fase responsável por 6 |
| 9 | **B2 não iniciado**, **F7 integrado não iniciado**, **Kanban não atualizado** |
| 10 | Números de catálogo (`11`/`22`/`25`/`22 únicos`) vêm de **leitura de código** e serão confirmados em banco na 1ª execução do `G-2` (`T-PI-01`/`P10`) |

### §11.4 Veredito

**ERRATA CONCLUÍDA.** As **sete** contradições `C-01`…`C-07` foram corrigidas **documentalmente**, com texto anterior preservado e texto novo normativo, e as **nove** decisões gerenciais `DG-01`…`DG-09` estão registradas com seus limites de fase (`RG-1`…`RG-6`). **Nenhum STOP foi disparado** (§8.1).

O que a conclusão **não** significa:

- **não** significa que a produção está pronta — `gpros:provision-instance` e `gpros:create-superadmin` **não existem** (`R07`); a receita `A3` é norma, não procedimento executável;
- **não** significa que o código está conforme — os seeders **ainda** violam `I-1`…`I-3` e revivem concessões (`R03`, `C-07`);
- **não** significa que todos os achados do diagnóstico foram tratados — `D-12` e `D-13` seguem abertos (`R08`/`R09`), e `R06-P03` continua sem decisão.

**Próximo passo autorizado:** a fase de **implementação** do provisionamento (`ERR-01-P03`/`P04`), condicionada a `G-1`…`G-4` de §7.5. Fora ela, nada mais é dívida desta errata.
