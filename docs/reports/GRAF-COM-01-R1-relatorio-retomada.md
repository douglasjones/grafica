# GRAF-COM-01-R1 — Relatório de retomada (ambiente, migrations e validação do módulo Clientes)

**Data:** 20/10/2026
**Executor:** Cline (Skill `senior-fullstack-developer`)
**Autorização:** Gerente reiniciou o Docker Desktop e autorizou a execução do plano da seção 8 do
relatório `GRAF-COM-01-R1-relatorio-stop.md`
**Resultado:** **CONCLUÍDO sem STOP** — erros de I/O eliminados, dados preservados, as 3 migrations de
Clientes aplicadas, módulo Comercial provisionado e fluxo de login/Clientes validado em navegador real
**Prioridade atendida:** `http://127.0.0.1:8090/clientes` disponível para avaliação visual

---

## 1. Verificação de I/O e saúde dos containers (Item 1)

O daemon respondia, mas os 7 containers do projeto estavam `Exited (255)` porque foram encerrados
junto com o reinício do Docker Desktop. Antes de subir qualquer serviço, foram executadas apenas
verificações **de leitura** no caminho de I/O que falhava:

| Verificação | Resultado |
|---|---|
| `docker images` | 42 imagens listadas (39 IDs distintos), **sem `input/output error`** |
| `docker volume ls` | 69 volumes listados, **sem erro de I/O** |
| `docker system df` | 23.55 GB imagens / 135.3 GB volumes locais, **sem erro de I/O** |
| `docker volume inspect gpros_grafica_dev_mysql_data` | Volume presente, rótulos `com.gpros.projeto=gpros-grafica` íntegros |

Conclusão: o EIO relatado no STOP **desapareceu**. A seguir, a stack foi iniciada com
`docker compose ... up -d` (sem `down`, sem `-v`, sem `--force-recreate`), e os healthchecks baseados
em `exec` — que antes davam falso negativo — passaram a responder:

```
NAME                          STATUS                    PORTS
gpros_grafica_dev_backend     Up 10 minutes             9000/tcp
gpros_grafica_dev_frontend    Up 10 minutes             3000/tcp
gpros_grafica_dev_mysql       Up 10 minutes (healthy)   3306/tcp, 33060/tcp
gpros_grafica_dev_nginx       Up 10 minutes             127.0.0.1:8090->80/tcp
gpros_grafica_dev_redis       Up 10 minutes (healthy)   6379/tcp
gpros_grafica_dev_scheduler   Up 10 minutes             9000/tcp
gpros_grafica_dev_worker      Up 10 minutes             9000/tcp
```

Sondas diretas (todas sem EIO):

```
docker exec gpros_grafica_dev_backend php -v      → PHP 8.3.35 (cli)
docker exec gpros_grafica_dev_redis  redis-cli ping → PONG
docker exec gpros_grafica_dev_mysql  ... SELECT 1   → MySQL 8.0.46, base gpros_grafica_dev acessível
```

`worker` e `scheduler`, que estavam 3 dias parados, voltaram a subir (o scheduler já registra
`No scheduled commands are ready to run.`).

---

## 2. Integridade e preservação dos dados do MySQL (Item 2)

O `baseline-mysql-contagens.txt` (16/10) é **anterior** à migration
`2026_10_16_100000_sanitize_graphics_business_domains` (aplicada em 19/10), portanto a comparação
bruta de "32 tabelas" não é um critério válido de perda de dados. A reconciliação foi feita tabela a
tabela:

| Tabela | Baseline (16/10) | Agora | Situação |
|---|---|---|---|
| `users` | 1 | 1 | preservada |
| `companies` | 1 | 1 | preservada |
| `groups` | 1 | 1 | preservada |
| `group_templates` | 3 | 3 | preservada |
| `plans` | 2 | 2 | preservada |
| `audit_log` | 3 | 3 | preservada |
| `sessions` | 15 | 15 | preservada |
| `user_company_access` | 1 | 1 | preservada |
| `jobs` / `failed_jobs` | 0 / 0 | 0 / 0 | preservadas |
| `cache` | 10 | 12 | volátil (chaves expiram/renovam) |
| `modules` | 19 | 13 (11 + 2 do Comercial) | 8 módulos removidos pelo saneamento + 2 criados agora |
| `group_module_permissions` | 14 | 9 (7 + 2) | coerente com os módulos removidos/criados |
| `group_template_permissions` | 20 | 9 | coerente com o saneamento |
| `available_services` | 1 | 0 | serviço funcional removido pelo saneamento |
| `company_module_settings` | 1 | 0 | entitlement do serviço removido |
| 11 tabelas funcionais (`clients`, `client_segments`, `client_proposals`, `services`, `roles`, `commercial_demands` etc.) | 15 registros no total | ausentes | `dropIfExists` deliberado, com snapshot |

Essas remoções **não** foram causadas pelo reinício: estão registradas pelo próprio produto em
`storage/app/legacy-business-domains/manifest.json` (gerado em 19/10), com snapshot integral em
`metadata-snapshot.json`:

```json
"tables": { "client_proposal_items":0, "client_proposals":0, "client_occurrences":1,
            "client_contacts":0, "client_addresses":0, "client_groups":0, "client_segments":11,
            "commercial_demands":2, "services":0, "roles":0, "clients":1 },
"modules_removed": ["clients","clients.cadastro","clients.contatos","clients.enderecos",
                    "comercial","demands","demands.levantamento","settings.parametros"],
"services_removed": [3]
```

Diferença de `modules`: 19 − 8 removidos = 11; agora 13 porque o provisionamento recriou
`commercial` e `commercial.customers`.

Sobre o histórico de migrations, o diff nominal fechou exatamente:

```
somente na baseline : (nenhuma)
somente agora        : 2026_10_16_100000_sanitize_graphics_business_domains
contagem baseline    : 60 migrations + 1 linha de cabeçalho
contagem agora       : 61 linhas (= 60 + saneamento)
```

**Conclusão:** nenhuma evidência de perda de dados de usuário/tenant; o que falta em relação à
baseline foi removido intencionalmente pelo saneamento, com cópia de segurança fora do banco.

---

## 3. Migrations de Clientes (Item 3)

`migrate:status` antes da execução confirmou **exatamente três** pendências, sem qualquer outra
divergência:

```
2026_10_20_120000_create_customers_table ........................... Pending
2026_10_20_120100_create_customer_addresses_table .................. Pending
2026_10_20_120200_create_customer_contacts_table ................... Pending
```

`migrate --pretend` foi revisado antes de aplicar (DDL coerente: `customers`, `customer_addresses`,
`customer_contacts`, com FKs para `companies`/`users`, unicidade `company_id+document` e índices de
consulta). Aplicação pelo caminho operacional (`database/migrations-core`, sem `--path`):

```
docker exec gpros_grafica_dev_backend php artisan migrate --force

INFO  Running migrations.
  2026_10_20_120000_create_customers_table ..................... 384.08ms DONE
  2026_10_20_120100_create_customer_addresses_table ............ 144.39ms DONE
  2026_10_20_120200_create_customer_contacts_table ............. 239.81ms DONE
```

Estado final (`migrate:status`): as três aparecem como `[6] Ran`; **nenhuma migration pendente** e
nenhuma regressão nas anteriores. Total de `migrations`: 64 (61 + 3).

As três tabelas novas nasceram **vazias** (`customers` 0, `customer_addresses` 0,
`customer_contacts` 0) — não foi inserido nenhum registro de teste no banco de desenvolvimento.
Total de tabelas no schema: 21 → **24**.

---

## 4. Provisionamento idempotente do módulo Comercial/Clientes (Item 4)

Executado **sem** `--reset-password`:

```
docker exec gpros_grafica_dev_backend php artisan gpros:provision-core \
  --credentials-file /root/.config/gpros-grafica-core/dev/credentials.json

  Empresa .......................... #2 GPROS Gráfica (Teste) (11222333000181)
  Grupo administrativo ...................................... #2 Administrador
  Administrador .................................. #2 admin@gpros-grafica.test
  Módulos ativos .......................................................... 13
  Permissões do grupo ...................................................... 9
  Senha .................... preservada (use --reset-password para gerar nova)
```

### 4.1 Prova de preservação de usuário e senha

Hash do administrador **antes** e **depois** — idêntico, com `updated_at` intocado:

| Momento | `hash_prefix` | `hash_len` | `updated_at` |
|---|---|---|---|
| Antes | `$2y$12$KUoS1oZm9BaNq` | 60 | 2026-10-12 15:01:01 |
| Depois | `$2y$12$KUoS1oZm9BaNq` | 60 | 2026-10-12 15:01:01 |

Nenhum arquivo de credenciais foi criado dentro do container (`/root/.config/...` não existe), o que
confirma que o comando não gerou senha nova. O login só funcionou com a senha anteriormente
distribuída (`~/.config/gpros-grafica-core/core-credentials.json`), provando que a credencial
existente continua válida.

### 4.2 Permissões resultantes (grupo Administrador)

| Módulo | view | create | update | delete |
|---|---|---|---|---|
| `commercial` | 1 | 1 | 1 | 1 |
| `commercial.customers` | 1 | 1 | 1 | 1 |
| `dashboard`, `users`, `users.cadastro`, `users.perfis`, `settings`, `settings.empresa`, `settings.cnpjs` | 1 | 1 | 1 | 1 |
| `cpanel`, `manage-companies`, `global-settings` | — | — | — | — (exclusivos de superadmin, por regra) |

---

## 5. Validação de acesso, login e telas (Item 5)

### 5.1 Critérios de aceite do plano

| # | Verificação | Critério | Resultado |
|---|---|---|---|
| 1 | `GET /login` | 200 com HTML do formulário | **200** (16.787 bytes) |
| 2 | `POST /api/v1/auth/login` com usuário existente | 200 + token | **200**, `token` com 53 caracteres, `needsPasswordChange=false` |
| 3 | `GET /meu-trabalho` | 200 carregando o painel | **200** (21.372 bytes) e renderizado |
| 4 | `GET /api/v1/customers/permissions` | 200 | **200** `{"view":true,"create":true,"update":true,"delete":true}` |
| 5 | Menu Comercial → Clientes | item visível ao administrador | **visível** (`commercial`, rota `/clientes`) |
| 6 | `GET /clientes` e `/clientes/novo` | 200 + `DataGrid` e formulário | **200 / 200**, `DataGrid` e formulário renderizados |
| 7 | `migrate:status` | 3 migrations aplicadas, sem regressão | **aplicadas** (`[6] Ran`) |
| 8 | Contagens da baseline | dados preservados | **preservados** (seção 2) |

Endpoints adicionais exercitados com o token emitido: `/api/v1/auth/me` 200, `/api/v1/me/modules`
200, `/api/v1/customers` 200 (`data` + `meta`), `POST /api/v1/customers` com payload inválido **422**
(validação `name`, `document`, `email`, `person_type`, `phone`) — prova de que a rota de criação está
operante sem persistir nada.

### 5.2 Login pela interface (navegador real)

Chrome headless via CDP, sessão limpa, formulário preenchido e submetido:

```
ACAO=submetido
ESTADO={"path":"/meu-trabalho","tokenLen":53,"user":"admin@gpros-grafica.test","flash":"ausente"}
Meu Trabalho → "Olá, Administrador de Teste. Empresa ativa: GPROS Gráfica (Teste)."
```

### 5.3 `/clientes` e `/clientes/novo` renderizados (DOM hidratado)

```
Comercial / Clientes
Clientes — Cadastro comercial de clientes pessoa física e jurídica, com endereço e contatos.
Novo cliente | Status: Ativo/Inativo | Tipo: Pessoa física/Pessoa jurídica
CLIENTE  TIPO  CONTATO  CIDADE / UF  CONTATOS  STATUS  AÇÕES
Nenhum cliente encontrado com os filtros atuais. — Anterior | Página 1 de 1 | Próxima
```

```
Comercial / Clientes / Novo cliente
Dados cadastrais | Endereço | Contatos
Tipo de pessoa* | Status* | Razão social* | Nome fantasia | CNPJ* | Telefone* | E-mail* | Observações
Cancelar | Cadastrar cliente
```

Logs do Next confirmam compilação sem erros: `✓ Compiled /login`, `✓ Compiled /clientes`,
`✓ Compiled /meu-trabalho`, `✓ Compiled /clientes/novo`; nginx e PHP-FPM registram apenas `200`
(mais o `422` intencional de validação).

---

## 6. Correções de código (Item 6)

**Nenhuma alteração de código foi necessária.** O HTTP 500 do relatório de STOP era integralmente
consequência do EIO do filesystem do Docker Desktop: com o daemon saudável, todas as rotas
compilaram e responderam 200 sem qualquer mudança em backend ou frontend.

### Observação registrada (sem alteração, fora do escopo)

`GET /api/v1/me/modules` devolve `commercial` com `children: []`. A causa é estrutural e coerente:
`commercial` é um módulo de **nível 2 com rota `/clientes`** (mesmo padrão de `dashboard`), e a
funcionalidade `commercial.customers` é **nível 3 apenas para permissão** (mesmo padrão de
`users.cadastro`), enquanto `MenuService::getUserMenu()` carrega apenas `level <= 2` e monta a árvore
por `parent_id`. O item de menu **Comercial → `/clientes` está visível e funcional**, e a página libera
o acesso tanto pela permissão (`/customers/permissions`) quanto pelo menu
(`hasCommercialModuleAccess`). Portanto **não há bloqueio de validação** e nada foi alterado — uma
eventual exibição de submenu "Clientes" seria mudança de produto, não correção de defeito.

---

## 7. Restrições respeitadas

| Restrição | Situação |
|---|---|
| Não reiniciar o Docker Desktop novamente | respeitada (apenas `compose up -d` da própria stack) |
| Não modificar outros projetos | respeitada — `interno_web`/`interno_db` não foram tocados neste ciclo |
| Não apagar volumes ou dados | respeitada — nenhum `down -v`, `prune`, `rm` de volume ou imagem |
| Não executar testes destrutivos no banco | respeitada — nenhum `RefreshDatabase`, `migrate:fresh`, `db:wipe`, seeder de reset ou inserção de cliente; apenas um `POST` inválido (422, sem persistência) |
| Não realizar operações Git | respeitada — nenhum `add`, `commit`, `push`, `stash`, `checkout` |
| Não ampliar escopo | respeitada — nenhuma funcionalidade nova; GRAF-COM-02 não iniciado |

A única escrita em banco foi a das 3 migrations autorizadas, do provisionamento idempotente do
Comercial (2 módulos + 2 permissões) e do token de sessão gerado pelo próprio login de validação.

---

## 8. Evidências e artefatos

| Artefato | Local |
|---|---|
| Prints de `/clientes`, `/clientes/novo` e pós-login (`/meu-trabalho`) | `~/.config/gpros-grafica-core/dev/evidencias-20261020/*.png` (fora do repositório, permissão 0600) |
| Credencial de teste preservada (sem exibição de senha) | `~/.config/gpros-grafica-core/core-credentials.json` |
| Snapshot do saneamento | `backend/storage/app/legacy-business-domains/` (dentro do container) |
| Baseline de contagens/migrations | `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` |
| Scripts de verificação de navegador (temporários) | `/tmp/cdp_check.mjs`, `/tmp/cdp_login.mjs` (efêmeros) |
| Este relatório | `docs/reports/GRAF-COM-01-R1-relatorio-retomada.md` |

Estado final do banco (resumo): `users` 1, `companies` 1, `groups` 1, `modules` 13,
`group_module_permissions` 9, `migrations` 64, `customers`/`customer_addresses`/`customer_contacts` 0.

---

## 9. STOP

**Não aplicado.** As condições de parada não se configuraram: não houve erro de I/O remanescente,
nenhuma intervenção global no Docker foi necessária, nenhum volume/dado precisou ser removido e
nenhuma decisão fora de escopo se impôs.

---

## 10. Pendências e próximos passos

1. **Avaliação visual do Gerente** em `http://127.0.0.1:8090/clientes`, autenticando com o usuário
   `admin@gpros-grafica.test` e a senha preservada já distribuída (`core-credentials.json`).
2. **GRAF-COM-02** permanece **não iniciado** (fora do escopo desta retomada).
3. Decisão de produto pendente (registrada na seção 6): exibir ou não o submenu "Clientes" sob
   "Comercial". Não afeta o funcionamento atual.
4. Recomendação operacional: manter os containers do projeto em execução (estão com
   `restart` conforme o compose) e, se o EIO reaparecer, tratar novamente como incidente de
   infraestrutura, não como defeito de código.

---

## 11. Ferramentas de análise utilizadas

- **CodeGraph (obrigatório pelo AGENTS.md):** `codegraph explore` via CLI
  (`$(command -v codegraph)`, versão 1.4.1), com as
  consultas `"clientes migration comercial provision-core"` e
  `"ProvisionCoreCommand gpros:provision-core CoreProvisionSeeder"`. O MCP `codegraph_explore`
  **não está disponível nesta sessão** (contingência registrada, conforme a regra do projeto).
- **Leitura direta complementar:** `docker-compose.dev.yml`, `ProvisionCoreCommand.php`,
  `CoreProvisionSeeder.php`, `CoreModuleSeeder.php`, `MenuService.php`, `MenuController.php`,
  `migrations-core/2026_10_16_100000_sanitize_graphics_business_domains.php`,
  `frontend/(main)/clientes/page.tsx`, `frontend/services/api.ts`, `frontend/services/customerService.ts`,
  `frontend/services/menuService.ts`.
- **Verificações de ambiente:** `docker compose ps`, `docker images`, `docker volume ls`,
  `docker system df`, `docker logs`, `docker exec` (php/redis/mysql), `curl`, `jq`.
- **Validação de interface:** Chrome 155 headless com CDP (injeção de sessão, login real e captura
  de DOM + screenshot).


