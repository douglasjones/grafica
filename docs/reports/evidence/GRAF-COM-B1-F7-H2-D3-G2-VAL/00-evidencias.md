# G2-VAL-01 — índice de evidências (medição do catálogo real)

Fase: **`GRAF-COM-B1-F7-H2-D3-G2-VAL-01`** — validação independente da entrega **G-2**
(`gpros:provision-instance`) e do número de catálogo fixado pela **`ERRATA ERR-01 — C-05`**.
Data das medições: **2026-11-16**.

O que esta pasta prova: em banco **isolado**, `migrate --force` → `gpros:provision-instance
--force` produz **25** módulos, sendo **11** criados pelas migrations, **22** declarados pelo
`CoreModuleSeeder`, **8** na interseção, **3** só de migration, **14** só do seeder e **25** na
união — logo o número de contrato **não é 22**, é **25 únicos** (com **18** permissões
obrigatórias no template `admin` sobre **21** concedidas).

> **Nada é escrito fora do schema `gpros_g2val_catalog`.** O script recusa-se a rodar se o
> container/rede sair dos identificadores aprovados, se o MySQL de testes publicar porta, se a
> rede não for interna, se o schema for outro ou se o arquivo de credenciais estiver dentro do
> repositório. Nenhum banco de desenvolvimento, homologação ou produção é aberto.
>
> As transcrições são `.txt` **de propósito**: o `.gitignore` do repositório ignora `*.log`
> (regra 62), então os scripts gravam `.txt` para que a evidência sobreviva ao clone.

---

## 1. Arquivos

| Arquivo | Papel |
| ------- | ----- |
| `g2val-catalogo.sh` | cria o schema isolado, roda `migrate --force` e `gpros:provision-instance --force`, mede antes/depois |
| `g2val-measure.php` | medição **somente leitura** (contadores, slugs, aritmética de conjuntos, template `admin`, auditoria) |
| `g2val-testes-afetados.sh` | reexecuta as 4 suítes afetadas no runner isolado |
| `g2val-manifest.sh` | gera `manifest.sha256` desta pasta |
| `out/catalog-after-migrate.json` | retrato após `migrate` (11 módulos, nenhum catálogo institucional) |
| `out/catalog-after-provision.json` | retrato após `provision-instance` (25 módulos, planos, templates, permissões, auditoria) |
| `logs/*.txt` | transcrições: `migrate`, `migrate:status`, `provision-instance` e as 4 suítes |

## 2. Ambiente e guardas

```
schema=gpros_g2val_catalog charset=utf8mb4
bancos_do_container=gpros_g2val_catalog,gpros_grafica_f7h2,gpros_grafica_tests,
                   information_schema,mysql,performance_schema,sys
migrate_exit=0  provision_exit=0
```

`APP_ENV=testing`, `DB_DATABASE=gpros_g2val_catalog`, rede `gpros_grafica_tests_network`
(`Internal=true`), MySQL `gpros_grafica_tests_mysql` com `health=healthy` e **sem porta
publicada**, credenciais por `--env-file` em `$HOME/.config/gpros-grafica-tests`.

## 3. Reprodutibilidade — duas execuções independentes

| Medida | 1ª execução (18:46 UTC) | 2ª execução (18:54 UTC) |
| ------ | ----------------------- | ----------------------- |
| módulos após `migrate` | **11** | **11** |
| módulos após `provision-instance` | **25** | **25** |
| interseção / só-migration / só-seeder / união | 8 / 3 / 14 / **25** | 8 / 3 / 14 / **25** |
| permissões do template `admin` (concedidas/exigidas) | 21 / 18 | 21 / 18 |
| `plans` / `group_templates` / `available_services` | 2 / 2 / 0 | 2 / 2 / 0 |
| `companies` / `users` / `groups` | 0 / 0 / 0 | 0 / 0 / 0 |
| `audit_logs` `provision.instance`, `origin='system'` | 1 | 1 |

Nenhum número divergiu entre as duas rodadas — a medição é determinística.

## 4. `out/catalog-after-migrate.json`

`modules_total = 11`, e o conjunto é exatamente:

```
productive · productive.materials · productive.material_categories · productive.resources
productive.processes · productive.operations · productive.technical_sheets
commercial · commercial.configurations · commercial.cost_rules · commercial.pricing_policies
```

`plans = available_services = group_templates = group_template_permissions =
group_module_permissions = companies = users = groups = audit_log = 0` — as migrations criam
o **catálogo de módulos**, não o catálogo institucional.

## 5. `logs/g2val-provision-instance.txt` (transcrição do console real)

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
`Concessões revogadas`) ficaram **`0 → 0 · preservada`**, e
`39 = 2 planos + 14 módulos novos + 0 serviços + 2 templates + 21 permissões` fecha com a
aritmética da tabela.

## 6. `out/catalog-after-provision.json` — aritmética de conjuntos

```
migrate_total 11 · seeder_total 22 · intersection_total 8 · union_total 25
migrate_only 3 : commercial.configurations, commercial.cost_rules, commercial.pricing_policies
seeder_only 14 : dashboard, adm, users, settings, cpanel, manage-companies, global-settings,
                 users.cadastro, users.perfis, settings.empresa, settings.cnpjs,
                 commercial.customers, commercial.catalog, commercial.categories
union 25       = 11 + 22 − 8
```

`modules_total = 25`, sem slug repetido (`distinct = 25`) e `modules_inactive = []`.
O conjunto coincide **exatamente** com o catálogo congelado por `T-SC-08`
(`BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS`, 25 slugs), reexecutado nesta fase.

## 7. Template `admin`

```
permissions_total 21 · required_total 18 · missing [] · duplicate_rows []
granted_full_flags 21 · granted_without_full_flags []
not_required_but_granted: commercial.configurations, commercial.cost_rules,
                          commercial.pricing_policies
row: {id: 1, slug: 'admin', is_active: 1}
```

As **18** permissionáveis exigidas (as 20 permissionáveis do seeder menos `cpanel`,
`manage-companies` e `global-settings`, mais as 13 funcionalidades) estão **todas** presentes —
critério de aceite `T-PI-01`. As 3 comerciais entram porque já existem no catálogo de módulos.
Os 4 flags (`can_view`/`can_create`/`can_update`/`can_delete`) estão em `1` nas 21 linhas.

## 8. Testes afetados (`logs/g2val-testes-afetados.txt`)

```
instance-provisioning       EXIT=0 OK (13 tests, 112 assertions)
commercial-provisioning     EXIT=0 OK (15 tests, 194 assertions)
business-domain-legacy      EXIT=0 OK (10 tests, 1984 assertions)
core-contract-structure     EXIT=0 OK (9 tests, 273 assertions)
```

**47 testes / 2.563 asserções**, exit `0` nos quatro alvos, no mesmo runner isolado do
`infrastructure/tests/run-suites.sh` (inclusive o *mount* `frontend/` somente leitura, que as
suítes estruturais exigem).

## 9. Integridade

```
bash docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/g2val-manifest.sh   # regrava manifest.sha256
shasum -a 256 -c manifest.sha256                                          # confere (rodar dentro da pasta)
```

O `manifest.sha256` cobre **este índice**, os 4 scripts, os 2 JSONs e as 8 transcrições —
15 arquivos. Qualquer número citado acima pode ser reconferido contra o hash correspondente.

