# GRAF-INF-DEF-03 — Consolidação da infraestrutura Docker definitiva (relatório de execução)

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-INF-DEF-03 — conclusão da transição para a infraestrutura Docker definitiva, eliminando a execução simultânea dos ambientes provisórios
**Ambiente:** Mac + Docker Desktop local (Engine 29.2.1, Compose v5.0.2)
**Data:** 16/10/2026 · **Idioma:** português do Brasil (pt-BR)
**Branch / HEAD:** `main` / `06ed875a3d2ad824e5d0a12d12842691ff06ae32` — **inalterados** (nenhum commit, nenhum push, nenhum `git add`)
**Natureza das ações:** três `docker stop` (passos 3 e 4 da SPEC). Nenhum container, rede ou volume foi criado, reiniciado, removido, desconectado ou alterado; nenhum arquivo de código, migration, `.env` ou Compose file foi modificado; nenhuma migration/seeder/importação executada.
**Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash consta neste documento — apenas nomes de containers, redes, volumes, schema, usuário de banco e **nomes** de variáveis.

---

## 0. Controle do documento — contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md` |
| CLI aplicada | `codegraph` 1.4.1 (`$(command -v codegraph)`) |
| Primeira ação de descoberta | `codegraph explore "gpros-grafica-dev docker compose infraestrutura definitiva containers"` → 22 símbolos em 5 arquivos; *blast radius* em `CoreMigrationPaths` (9 chamadores), `CoreMigrateCommand`, `CoreResetCommand`, `CoreRollbackCommand` |
| Limite do índice | O CodeGraph indexa código da aplicação (PHP/Next), **não** arquivos de infraestrutura Docker; a identificação dos arquivos definitivos (passo 6) foi complementada por `git ls-files`, `find` e `docker compose ls` |

**Ferramentas do CodeGraph utilizadas:** `codegraph explore` (1 consulta, via CLI). A leitura direta e os comandos `docker` foram usados apenas para o que não é indexável.

---

## 1. Objetivo, autorização e limites

**Objetivo da SPEC:** deixar **apenas** o ambiente oficial (`gpros-grafica-dev`, 7 serviços) em execução, parando os ambientes provisórios, preservando containers, redes e volumes para possível retomada, e sem consolidar nada no Git (QA prévio).

| Restrição da SPEC | Situação nesta execução |
|---|---|
| Não alterar código funcional | ✅ nenhum arquivo de `backend/`, `frontend/` tocado |
| Não modificar migrations | ✅ nenhuma migration lida em escrita/alterada |
| Não excluir containers, redes ou volumes | ✅ apenas `docker stop`; `docker ps -a` confirma os três containers preservados em estado `Exited` |
| Não usar `docker compose down -v` | ✅ nenhum `down`, nenhum `-v` |
| Não alterar outros projetos | ✅ nenhum comando sobre outros projetos do host (`gpros-crm-base`, `lk`, `interno`, `placar`, `vistoriza`, `america`, `cs`, `xteam`, `appcrm`, `rc`) |
| Não criar backups ou ambientes adicionais | ✅ nenhum container/rede/volume novo |
| Não realizar commit ou push | ✅ HEAD inalterado em `06ed875`; `stash` = 0 |
| Não executar auditorias extensas | ✅ apenas as verificações exigidas pelos passos 1–6 |

---

## 2. Estado de partida verificado (antes de qualquer parada)

| Ambiente | Projeto Compose | Config file | Containers | Estado |
|---|---|---|---|---|
| **Oficial** | `gpros-grafica-dev` | `infrastructure/dev/docker-compose.dev.yml` | `gpros_grafica_dev_*` (7) | `running(7)` |
| Provisório — backend | `gpros-grafica` (legado) | — (container avulso, etapa `GRAF-ENV-FIX-02`) | `gpros_grafica_backend` | `Up 16 hours` — `127.0.0.1:8099 -> 8000` |
| Provisório — banco | `gpros-grafica-sanit` | `infrastructure/sanitization/docker-compose.sanit.yml` | `gpros_sanit_mysql` | `running(1)` (healthy) |
| Testes | `gpros-grafica-tests` | `infrastructure/tests/docker-compose.tests.yml` | `gpros_grafica_tests_mysql` | `running(1)` (healthy) |

Rede de cada ambiente (medida com `docker network inspect`):

- `gpros_grafica_dev_network` → **somente** os 7 containers oficiais;
- `gpros_sanit_network` → `gpros_grafica_backend` + `gpros_sanit_mysql`;
- `gpros_grafica_local` → `gpros_grafica_backend` (rede do adaptador provisório);
- `gpros_grafica_tests_network` → somente `gpros_grafica_tests_mysql`.

Configuração do backend provisório (apenas chaves, sem segredos): `APP_ENV=local`, `APP_URL=http://127.0.0.1:3100`, `DB_CONNECTION=mysql`, `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`, `DB_USERNAME=gpros_sanit` (porta 3306 interna, sem publicação).

Configuração do ambiente oficial (Compose, linhas 80–84): `DB_HOST=mysql`, `DB_DATABASE=gpros_grafica_dev`, `DB_USERNAME=gpros_grafica_dev`, senha por `${DEV_MYSQL_APP_PASSWORD:?...}` — ou seja, **banco próprio**, sem qualquer referência a `gpros_sanit` nem às redes provisórias (o próprio arquivo documenta isso na linha 343).

---

## 3. Passos 1 e 2 — confirmações prévias (obrigatórias antes de parar)

**Passo 1 — os sete serviços do `gpros-grafica-dev` operacionais:**

| Container | Imagem | Estado no momento da verificação |
|---|---|---|
| `gpros_grafica_dev_nginx` | `nginx:alpine` | `Up` — `127.0.0.1:8090 -> 80` (única porta publicada) |
| `gpros_grafica_dev_backend` | `gpros-grafica-dev-backend:local` | `Up` |
| `gpros_grafica_dev_frontend` | `gpros-grafica-dev-frontend:local` | `Up` |
| `gpros_grafica_dev_worker` | `gpros-grafica-dev-backend:local` | `Up` |
| `gpros_grafica_dev_scheduler` | `gpros-grafica-dev-backend:local` | `Up` |
| `gpros_grafica_dev_mysql` | `mysql:8.0` | `Up (healthy)` |
| `gpros_grafica_dev_redis` | `redis:7-alpine` | `Up (healthy)` |

**Passo 2 — banco oficial com os dados já transferidos e aplicação respondendo:** consulta executada **de dentro** do container do backend (sem expor credenciais):

```
db=gpros_grafica_dev  tabelas=32  migrations=60  modulos=19
```

| Verificação HTTP (nginx oficial 8090) | Resultado |
|---|---|
| `GET /up` (health do Laravel) | **200** |
| `GET /api/v1/health` | **200** |
| `GET /` | **307** (redirecionamento de entrada do Next.js) |
| `GET /login` | **200** |
| `GET /api/v1/clients` (sem credencial) | **401** (autorização ativa — comportamento esperado) |

Os contadores (32 tabelas / 60 migrations / 19 módulos) batem com a medição final da etapa P2-A, confirmando que **os dados transferidos para o banco oficial estão presentes e intactos**.

---

## 4. Passos 3, 4 e 5 — paradas executadas e revalidação

### 4.1 Passo 3 — provisórios (`docker stop`, sem remoção)

```
docker stop gpros_grafica_backend gpros_sanit_mysql
gpros_grafica_backend
gpros_sanit_mysql
```

| Container | Estado pós-comando | Container preservado | Volume preservado |
|---|---|---|---|
| `gpros_grafica_backend` | `Exited (137)` | ✅ presente em `docker ps -a` | — (usa bind mount do repositório) |
| `gpros_sanit_mysql` | `Exited (137)` | ✅ presente em `docker ps -a` | ✅ `gpros_sanit_mysql_data` intacto |
| — | `gpros-grafica-sanit` → `exited(1)` no `docker compose ls` | rede `gpros_sanit_network` intacta | — |

### 4.2 Verificação intermediária (passo 5, primeira metade)

Logo após a parada dos provisórios, o ambiente oficial foi reconferido: **7/7 containers `Up`**, `/up` = **200**, `/api/v1/health` = **200**, banco = `gpros_grafica_dev`, `tabelas=32 migrations=60 modulos=19`, `RestartCount=0` em `mysql`, `backend` e `nginx` (nenhum reinício involuntário; `StartedAt` anteriores ao início desta etapa).

### 4.3 Passo 4 — banco de testes (container e volume preservados)

```
docker stop gpros_grafica_tests_mysql
gpros_grafica_tests_mysql
```

- Estado: `Exited (137)` — **preservado** em `docker ps -a`; `gpros-grafica-tests` → `exited(1)`.
- Volume `gpros_grafica_tests_mysql_data` **intacto** e ainda montado no container (`volume gpros_grafica_tests_mysql_data -> /var/lib/mysql`).
- Retomada para execução de suítes: `docker start gpros_grafica_tests_mysql` (ou pelo fluxo oficial `infrastructure/tests/run-suites.sh`).

### 4.4 Verificação final — ambiente oficial permanece operacional

| Verificação | Resultado |
|---|---|
| `docker ps` (containers em execução de todos os projetos) | **apenas** os 7 containers `gpros_grafica_dev_*` |
| `GET /up` · `GET /api/v1/health` | **200** · **200** |
| `GET /` · `GET /login` · `GET /api/v1/clients` | **307** · **200** · **401** |
| Banco oficial (`gpros_grafica_dev`) | `tabelas=32 migrations=60 modulos=19` — idêntico ao estado inicial |
| `RestartCount` dos serviços oficiais | `0` |
| Redes do produto | `gpros_grafica_dev_network`, `gpros_grafica_local`, `gpros_sanit_network`, `gpros_grafica_tests_network` — todas intactas |
| Volumes do produto | 6 intactos: 4 do dev (`backend_cache`, `backend_vendor`, `frontend_next`, `frontend_node_modules`), `gpros_grafica_dev_mysql_data` (dados oficiais) e `gpros_grafica_tests_mysql_data` |

**Resultado: passos 1 a 5 concluídos, com o ambiente oficial integralmente funcional e sem perda de dados.**

---

## 5. Passo 6 — arquivos da infraestrutura definitiva e relatórios

Já rastreados no Git (commit `06ed875`): `infrastructure/sanitization/.gitignore`, `infrastructure/sanitization/docker-compose.sanit.yml`, `infrastructure/sanitization/env.mysql.example`.

**Novos (não rastreados — pendentes de consolidação após QA):**

| Arquivo | Função |
|---|---|
| `infrastructure/dev/docker-compose.dev.yml` | projeto `gpros-grafica-dev`: 7 serviços, rede `gpros_grafica_dev_network` (sub-rede explícita `192.168.66.0/24`), 4 volumes nomeados |
| `infrastructure/dev/nginx/default.conf` | entrada HTTP única: `/api/*` e `/up` → FastCGI `backend:9000`; `/` → `frontend:3000` |
| `infrastructure/dev/docker/backend-entrypoint.sh` | garante `vendor/` e diretórios de escrita; não executa migrate/seed/cache |
| `infrastructure/dev/docker/frontend-entrypoint.sh` | garante `node_modules` Linux no volume |
| `infrastructure/dev/env.example` | molde de variáveis (`DEV_*`), sem valores |
| `infrastructure/dev/.gitignore` | bloqueia `/.env`, `/env.dev*`, segredos e artefatos; preserva `env.example` |
| `infrastructure/dev/README.md` | arquitetura, isolamento, credenciais, operação e inicialização manual do banco |
| `infrastructure/tests/docker-compose.tests.yml` | projeto `gpros-grafica-tests`: MySQL 8.0 exclusivo, rede interna, sem porta publicada |
| `infrastructure/tests/run-suites.sh` | execução das suítes com as recusas de isolamento |
| `infrastructure/tests/checks/environment.php` | verificação de ambiente para as suítes |
| `infrastructure/tests/env.mysql.example` | molde de variáveis do banco de testes |
| `infrastructure/tests/.gitignore` | bloqueia segredos/artefatos do ambiente de testes |

**Relatórios de infraestrutura no repositório (todos não rastreados):**

| Relatório | Conteúdo |
|---|---|
| `docs/reports/GRAF-INF-DEF-01-relatorio-entrega.md` | entrega dos arquivos da infraestrutura definitiva (validação estática; ambiente não ativado) |
| `docs/reports/GRAF-INF-DEF-03-relatorio-entrega.md` | **este documento** — parada dos ambientes provisórios |
| `docs/reports/GRAF-INF-P1-isolamento-testes.md` | ambiente de testes isolado (`infrastructure/tests/`) |
| `docs/reports/GRAF-INF-P2-diagnostico-ambientes.md` | diagnóstico dos ambientes e dependências |
| `docs/reports/GRAF-INF-P2-A-backup-preservacao.md` | backup somente-leitura do `gpros_sanit` + snapshot |

Não existe relatório próprio da etapa **GRAF-INF-DEF-02**: o ajuste de sub-rede explícita está documentado no cabeçalho de `infrastructure/dev/docker-compose.dev.yml`.

---

## 6. Passo 7 e situação do Git — nenhum commit

| Item | Antes desta etapa | Depois desta etapa |
|---|---|---|
| Branch / HEAD | `main` / `06ed875a3d2ad824e5d0a12d12842691ff06ae32` | **idêntico** |
| `git status --porcelain -uall` | 6 `D` · 13 `M` · 43 `??` (62 entradas) | 6 `D` · 13 `M` · **44 `??`** (63) |
| `git stash list` | 0 | **0** |
| `git add` / `commit` / `push` | — | **nenhum executado** |

O único arquivo novo criado por esta etapa é **este relatório**. Todas as 12 entradas de `infrastructure/**` permanecem **não rastreadas**, exatamente como estavam — a infraestrutura definitiva **não foi consolidada no Git**, conforme determinam os passos 6 e 7 da SPEC (consolidação somente após QA).

---

## 7. Riscos, observações e pendências

| # | Observação | Impacto | Encaminhamento |
|---|---|---|---|
| R-1 | Permanece, **no host**, um processo `node` (PID 59891) escutando em `127.0.0.1:3100` — o `next dev` do adaptador provisório iniciado por `~/.config/gpros-grafica-core/local/start_frontend.sh` | Nenhum sobre o ambiente oficial (o frontend oficial roda em container e é servido por `nginx:8090`). O adaptador ficou **órfão**: seu bridge (`local-api-bridge.cjs`) apontava para o backend provisório em 8099, agora parado | **Não tratado nesta etapa**: a SPEC autoriza exclusivamente `docker stop` dos containers nomeados. Encerrar processo de host é decisão do Gerente (item de QA) |
| R-2 | Arquivos do ambiente provisório no host (`~/.config/gpros-grafica-core/local/`: `start_local.sh`, `start_backend.sh`, `start_frontend.sh`, `local-api-bridge.cjs`, `runtime.Dockerfile`, etc.) | Se o Gerente reexecutar `start_local.sh`, ele criará/reiniciará o container `gpros_grafica_backend` e exigirá `gpros_sanit_mysql` ativo | Documentos de rollback em §8.2. Remoção/atualização desses scripts **fora do escopo** desta SPEC |
| R-3 | `gpros_grafica_backend` e `gpros_sanit_mysql` pararam com código `Exited (137)` (encerramento por SIGKILL após o `timeout` do `docker stop`) | Sem impacto nos dados oficiais (banco oficial é outro container/volume). O `gpros_sanit` é descartável e possui dump íntegro de 15/10/2026 (`~/.config/gpros-grafica-core/backups/gpros_sanit_full_20261015_130442.sql` + `.sha256`) | Nenhuma ação necessária; rollback trivial em §8.2 |
| R-4 | `docker-compose.yml` da raiz do repositório (herança, projetos `gpros_*` antigos) | Continuam `Exited` há semanas; **não foram tocados** | Mantidos intocados, conforme SPEC GRAF-INF-DEF-01 §4.6 |
| R-5 | Testes automatizados | Não foram executados nesta etapa (SPEC não os exige; a etapa não altera código) | O banco de testes pode ser reiniciado sob demanda para as suítes (§8.2) |

---

## 8. Encerramento

### 8.1 Declaração de STOP

A condição de **STOP** da SPEC **não foi acionada**: nenhum serviço provisório era necessário para o funcionamento do ambiente oficial (verificado por configuração, por redes Docker e por medição do banco antes e depois das paradas) e não houve risco de perda de dados (containers, redes e volumes preservados; dados oficiais recontados e idênticos).

**A etapa encerra aqui, aguardando QA.** Nenhum commit, push, `git add` ou consolidação da infraestrutura no Git foi realizado.

### 8.2 Reversão (rollback) — comandos prontos, não executados

```
# Provisorios (somente se realmente necessario)
docker start gpros_sanit_mysql
docker start gpros_grafica_backend

# Banco de testes (para rodar as suites)
docker start gpros_grafica_tests_mysql

# Alternativa oficial de retomada do banco de testes
infrastructure/tests/run-suites.sh
```

O ambiente oficial **não precisa** de nenhuma ação de rollback: permaneceu em execução durante toda a etapa.

### 8.3 Rastreabilidade das evidências

| Evidência | Comando / instrumento |
|---|---|
| Descoberta inicial (obrigatória) | `codegraph explore "gpros-grafica-dev docker compose infraestrutura definitiva containers"` (CLI 1.4.1; MCP indisponível) |
| Inventário e estados de containers | `docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'`, `docker ps --filter label=com.gpros.projeto-compose=gpros-grafica-dev` |
| Projetos Compose | `docker compose ls -a` |
| Consumidores por rede | `docker network inspect gpros_sanit_network / gpros_grafica_tests_network / gpros_grafica_local / gpros_grafica_dev_network` |
| Configuração do backend provisório (sem segredos) | `docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' gpros_grafica_backend \| grep -E '^(APP_ENV\|APP_URL\|DB_HOST\|DB_DATABASE\|DB_USERNAME)='` |
| Paradas | `docker stop gpros_grafica_backend gpros_sanit_mysql` · `docker stop gpros_grafica_tests_mysql` |
| Dados do banco oficial (sem expor credenciais) | `docker exec gpros_grafica_dev_backend php artisan tinker --execute='...'` → `db=gpros_grafica_dev tabelas=32 migrations=60 modulos=19` |
| Aplicação oficial | `curl` em `http://127.0.0.1:8090` (`/up`, `/api/v1/health`, `/`, `/login`, `/api/v1/clients`) |
| Preservação de recursos | `docker volume ls`, `docker network ls`, `docker inspect -f '{{range .Mounts}}...' gpros_grafica_tests_mysql` |
| Estado do Git | `git status --porcelain=v1 -uall`, `git rev-parse HEAD`, `git stash list`, `git ls-files infrastructure` |

**Ferramentas do CodeGraph usadas nesta etapa:** `codegraph explore` (1 consulta, via CLI — contingência §0 registrada).




