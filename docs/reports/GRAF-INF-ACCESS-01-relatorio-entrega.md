# GRAF-INF-ACCESS-01 — Diagnóstico de acesso e inventário Docker (relatório de entrega)

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-INF-ACCESS-01 — diagnóstico de acesso e inventário Docker
**Ambiente:** Mac local + Docker Desktop (Engine host `linuxkit 6.12.69`, Compose v5.0.2)
**Data:** 19/10/2026 · **Idioma:** português do Brasil (pt-BR)
**Prioridade executada:** disponibilizar o sistema para QA do Gerente
**Natureza das ações:** **2 containers iniciados** (`nginx` e `frontend` do projeto oficial, sem recriação e sem build). Nenhum container, rede ou volume foi criado, removido ou recriado; nenhum arquivo de código, migration, `.env` ou Compose foi alterado; nenhuma migration/seeder/importação executada; nenhum login com credencial real realizado; nenhum `commit`/`push`/`git add`.
**Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash consta neste documento — apenas nomes de variáveis, containers, redes e volumes.

---

## 0. Controle do documento — CodeGraph (regra obrigatória do projeto)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência aplicada conforme `AGENTS.md` |
| CLI aplicada | `codegraph` 1.4.1 (`$(command -v codegraph)`) |
| Primeira ação de descoberta | `codegraph explore "infraestrutura docker compose dev portas 3000 frontend API"` → 24 símbolos em 4 arquivos; *blast radius* principal em `api` (`frontend/services/api.ts:16`, 8 chamadores) |
| Segunda consulta | `codegraph explore "docker-compose.dev.yml infrastructure dev"` → 16 símbolos; *blast radius* em `CoreMigrationPaths` (9 chamadores) |
| Indicador de atualização | `codegraph status` → 212 arquivos / 2.202 nós / 3.808 arestas, índice **atualizado** (sem aviso de *stale*) |
| Limite do índice | O CodeGraph indexa **código** (PHP/Next), **não** arquivos Compose/YAML. A identificação de portas, redes, volumes e estados de container foi complementada por leitura direta do Compose, `docker compose ls`, `docker ps`, `docker inspect` e `lsof` |

**Ferramentas do CodeGraph utilizadas:** `codegraph explore` (2 consultas, via CLI) e `codegraph status`. Leitura direta e comandos `docker`/`curl` foram usados somente para o que não é indexável.

---

## 1. Entregáveis obrigatórios (resumo executivo)

| # | Item | Resultado |
|---|---|---|
| 1 | **URL funcional do sistema** | **`http://127.0.0.1:8090`** (login em `http://127.0.0.1:8090/login`) |
| 2 | **URL da API** | **`http://127.0.0.1:8090/api/v1`** — saúde em `http://127.0.0.1:8090/api/v1/health` |
| 3 | **Ambiente oficial** | projeto Compose **`gpros-grafica-dev`** — arquivo **`infrastructure/dev/docker-compose.dev.yml`** |
| 4 | **Causa da falha de acesso** | (a) a porta **3000 nunca é publicada no host** pelo ambiente oficial (o Next escuta 3000 apenas dentro da rede Docker); (b) `nginx`, `frontend`, `worker` e `scheduler` estavam **parados desde 16/10/2026 22:14:13Z** (saída `255` simultânea = desligamento do Docker Desktop; `restart: "no"`), restando apenas `backend`, `mysql` e `redis` em execução |
| 5 | **Correção aplicada** | `docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml --env-file "$HOME/.config/gpros-grafica-core/dev/env.dev" up -d frontend nginx` — containers **reutilizados** (`config-hash` idêntico), sem build, sem recriação |
| 6 | **Containers em execução** | 5 do ambiente oficial (`mysql`, `redis`, `backend`, `frontend`, `nginx`) + 1 de testes (`gpros_grafica_tests_mysql`) — consumo ≈ **1,72 GiB** de 6,768 GiB |
| 7 | **Containers desnecessários** | `gpros_grafica_tests_mysql` (execução, não necessária ao QA), `gpros_grafica_dev_worker` e `gpros_grafica_dev_scheduler` (parados), `gpros_sanit_mysql` (legado, parado), `gpros_grafica_backend` (legado, parado) |
| 8 | **Riscos e dependências** | `gpros_grafica_dev_mysql_data` é o **único estado do ambiente oficial** (nunca usar `down -v`); banco saneado (0 tabelas de negócio, 1 usuário ativo); árvore de trabalho com 156 alterações pré-existentes (rotas de módulos removidos respondem 404) |
| 9 | **Resultado** | **ACESSÍVEL** |

---

## 2. Etapa 1 — Inventário dos ambientes Docker do GPROS Gráfica

Comandos-base: `docker compose ls -a`, `docker ps -a --format …`, `docker inspect` (rótulos `com.gpros.*` e projeto Compose), `docker network ls`, `docker volume ls`, `docker system df -v`.

| Projeto Compose | Arquivo de origem | Containers | Estado | Portas no Mac | Rede | Finalidade |
|---|---|---|---|---|---|---|
| **`gpros-grafica-dev`** | `infrastructure/dev/docker-compose.dev.yml` | `gpros_grafica_dev_mysql` | Up 45 min (healthy) | — (nenhuma) | `gpros_grafica_dev_network` | **OFICIAL (desenvolvimento)** |
| | | `gpros_grafica_dev_redis` | Up 44 min (healthy) | — (nenhuma) | idem | OFICIAL |
| | | `gpros_grafica_dev_backend` | Up 43 min | — (`9000/tcp` só interna) | idem | OFICIAL |
| | | `gpros_grafica_dev_frontend` | **Iniciado nesta SPEC** (Up) | — (`3000/tcp` só interna) | idem | OFICIAL |
| | | `gpros_grafica_dev_nginx` | **Iniciado nesta SPEC** (Up) | **`127.0.0.1:8090 → 80`** | idem | OFICIAL (entrada HTTP única) |
| | | `gpros_grafica_dev_worker` | Exited (255) — 2 dias | — | idem | OFICIAL (fila) — não necessário ao QA |
| | | `gpros_grafica_dev_scheduler` | Exited (255) — 2 dias | — | idem | OFICIAL (agendador) — não necessário ao QA |
| **`gpros-grafica-tests`** | `infrastructure/tests/docker-compose.tests.yml` | `gpros_grafica_tests_mysql` | Up 45 min (healthy) | — (nenhuma; rede `internal`) | `gpros_grafica_tests_network` | **TESTES** |
| **`gpros-grafica-sanit`** | `infrastructure/sanitization/docker-compose.sanit.yml` | `gpros_sanit_mysql` | Exited (137) — 3 dias | — (nenhuma) | `gpros_sanit_network` | **TEMPORÁRIO / LEGADO** (saneamento M2.10-C) |
| **`gpros-grafica`** (sem projeto Compose ativo) | — (criado fora do Compose; rótulos `com.gpros.etapa=GRAF-ENV-FIX-02`, `ambiente=descartavel`) | `gpros_grafica_backend` | Exited (137) — 3 dias | — (nenhuma) | `gpros_grafica_local`, `gpros_sanit_network` | **LEGADO** (ambiente local anterior, launchers `.disabled`) |

Volumes por ambiente (medidos em `docker system df -v`):

| Volume | Tamanho | Vínculo | Papel |
|---|---|---|---|
| `gpros_grafica_dev_mysql_data` | 213,4 MB | 1 | **Estado do banco oficial** (persistente) |
| `gpros_grafica_dev_frontend_node_modules` | 517 MB | 1 | Dependências Node (Linux) — recriável pela imagem |
| `gpros_grafica_dev_frontend_next` | 22,14 MB | 1 | Cache de build do Next — recriável |
| `gpros_grafica_dev_backend_vendor` | 23,53 MB | 3 | Vendor PHP Linux (backend/worker/scheduler) — recriável |
| `gpros_grafica_dev_backend_cache` | 21,53 kB | 3 | Cache de descoberta do Laravel — recriável |
| `gpros_grafica_tests_mysql_data` | 213,5 MB | 1 | Banco exclusivo de testes |
| `gpros_sanit_mysql_data` | 215,8 MB | 1 | Banco descartável de saneamento |

Observações de inventário:

- `docker compose ls -a` **não lista** o projeto `gpros-grafica`: o container `gpros_grafica_backend` não carrega o rótulo `com.docker.compose.project.config_files`, portanto foi criado fora do Compose (pelo launcher local anterior, hoje desativado em `~/.config/gpros-grafica-core/local/*.disabled`).
- O `docker-compose.yml` da **raiz** do repositório (projeto `gpros-grafica`, portas `80:80`/`3306:3306`) **não tem nenhum container em execução** e está explicitamente vetado pelo cabeçalho do Compose oficial (`SPEC GRAF-INF-DEF-01 §4.6`).
- Os `config-hash` dos serviços do ambiente oficial conferem com os containers existentes (`frontend 2762e81b…`, `nginx 0617c82e…`), comprovando que o arquivo Compose em disco é **exatamente** o que originou esses containers — por isso a subida não recriou nada.
- `worker` e `scheduler` compartilham o volume `gpros_grafica_dev_backend_vendor` com o `backend` (3 *links* no volume), o que explica o `LINKS=3` em `docker system df -v`.

### 2.1 Dependências entre containers (Compose oficial)

```
mysql (healthy) ─┐
redis (healthy) ─┴─► backend ─┬─► nginx (depends_on: backend, frontend)
                              ├─► worker
                              └─► scheduler
frontend ─────────────────────┘
```

Nenhum serviço publica porta além do `nginx` (loopback). `backend`, `worker`, `scheduler`, `mysql` e `redis` são inalcançáveis a partir do Mac por decisão de projeto (isolamento por ausência de publicação).

### 2.2 Necessidade real de permanecer em execução

| Container | Necessário para o QA? | Observação |
|---|---|---|
| `gpros_grafica_dev_nginx` | **Sim** | Única porta HTTP do ambiente |
| `gpros_grafica_dev_frontend` | **Sim** | Serve as páginas Next.js |
| `gpros_grafica_dev_backend` | **Sim** | Atende `/api/v1/*` via FastCGI |
| `gpros_grafica_dev_mysql` | **Sim** | Autenticação e dados |
| `gpros_grafica_dev_redis` | Não (opcional) | `QUEUE_CONNECTION=database`; o healthcheck é exigido pelo `depends_on` do `backend` |
| `gpros_grafica_dev_worker` | Não | Só processa filas assíncronas |
| `gpros_grafica_dev_scheduler` | Não | Só dispara tarefas agendadas |
| `gpros_grafica_tests_mysql` | **Não** | Exclusivo de suíte de testes |
| `gpros_sanit_mysql` | **Não** | Banco descartável de saneamento |
| `gpros_grafica_backend` | **Não** | Ambiente legado |

---

## 3. Etapa 2 — Por que `http://localhost:3000` retorna `ERR_CONNECTION_REFUSED`

### 3.1 Evidências coletadas (antes de qualquer intervenção)

| Verificação | Comando | Resultado observado |
|---|---|---|
| Frontend Next.js em execução? | `docker ps` | `gpros_grafica_dev_frontend` → **Exited (255) 2 dias** |
| Porta do frontend no host | `docker ps` / Compose | `3000/tcp` (porta **interna**; a chave `ports:` não existe no serviço `frontend`) |
| Algo escutando em 3000? | `lsof -nP -iTCP:3000 -sTCP:LISTEN` | **nenhum processo** |
| Backend HTTP acessível? | `docker ps` | `gpros_grafica_dev_backend` Up, porém apenas FastCGI `9000/tcp` (sem publicação) — sem `nginx` não há HTTP |
| Entrada HTTP do ambiente | `docker ps` | `gpros_grafica_dev_nginx` → **Exited (255) 2 dias**; porta `127.0.0.1:8090` **sem listener** |
| URL da API no frontend | `frontend/services/api.ts:17` | `baseURL: '/api/v1'` — **relativa**, mesma origem do nginx (sem CORS) |
| Conflito de portas com outros projetos | `lsof -iTCP:3000,3001,8000,8090` | nenhuma porta ocupada; os únicos listeners não-sistema eram `interno` (`8094`, `3310`) — **nenhum conflito** |

### 3.2 Causa raiz (duas camadas, ambas comprovadas)

**Camada 1 — arquitetural (explica o `localhost:3000` especificamente).**
O ambiente oficial adota **entrada HTTP única** pelo `nginx` (`SPEC GRAF-INF-DEF-01 §3.3`). O serviço `frontend` **não publica porta**; o Next escuta `0.0.0.0:3000` apenas dentro da rede `gpros_grafica_dev_network`, e o nginx o alcança por `proxy_pass http://frontend:3000` (`infrastructure/dev/nginx/default.conf:67-81`). A única porta publicada no Mac é `127.0.0.1:${DEV_HTTP_PORT:-8090} → 80`. Portanto `http://localhost:3000` **nunca** foi o endereço válido deste ambiente — recusaria conexão mesmo com tudo no ar.

**Camada 2 — operacional (explica por que nem a URL correta respondia).**
Em **2026-10-16T22:14:13Z**, `nginx`, `frontend`, `worker` e `scheduler` saíram com código **255** no **mesmo instante** (evidência de desligamento do Docker Desktop, não de crash de aplicação). Como todos os serviços usam `restart: "no"` (decisão explícita do ambiente), nada voltou sozinho. Na abertura do diagnóstico, apenas `backend` (43 min), `mysql` (45 min) e `redis` (44 min) estavam de pé — ou seja, **nenhum listener em 8090 e nenhum em 3000**.

```
$ docker inspect gpros_grafica_dev_nginx --format '{{.State.ExitCode}} {{.State.FinishedAt}}'
255 2026-10-16T22:14:13.379615084Z
$ docker inspect gpros_grafica_dev_frontend --format '{{.State.ExitCode}} {{.State.FinishedAt}}'
255 2026-10-16T22:14:13.380601834Z
```

Conclusão: o erro relatado no navegador é a **soma** de um endereço incorreto (`:3000`, nunca publicado) com o ambiente oficial parcialmente parado. Não houve conflito de portas, não houve uso de container de outro projeto e não houve falha de código da aplicação.

---

## 4. Etapa 3 — Acesso preparado para o QA

### 4.1 Pré-condições verificadas antes de agir

| Pré-condição da SPEC | Verificação | Situação |
|---|---|---|
| Compose oficial íntegro | `docker compose … config --quiet` com `--env-file` | `exit=0` (sem erro de interpolação) |
| Arquivo de segredos fora do repositório | `~/.config/gpros-grafica-core/dev/env.dev` | existe, modo `-rw-------`; `DEV_MYSQL_ROOT_PASSWORD`, `DEV_MYSQL_APP_PASSWORD`, `DEV_APP_KEY`, `DEV_HTTP_PORT` **todos preenchidos** (apenas comprimento inspecionado, valores não lidos) |
| Sem recriação/rebuild | `docker compose config --hash='*'` × `com.docker.compose.config-hash` | `frontend 2762e81b…` e `nginx 0617c82e…` **idênticos** → `up` reutiliza containers |
| Sem conflito de portas | `lsof` em 3000/3001/8000/8090 | livres |
| Sem alteração de banco | nenhum `migrate`, `db:seed`, importação ou escrita executada | ✅ |
| Isolamento de outros projetos | comandos restritos a `-p gpros-grafica-dev` | ✅ |

### 4.2 Correção aplicada (única ação de escrita)

```bash
cd "$(git rev-parse --show-toplevel)"
docker compose -p gpros-grafica-dev \
  -f infrastructure/dev/docker-compose.dev.yml \
  --env-file "$HOME/.config/gpros-grafica-core/dev/env.dev" \
  up -d frontend nginx
```

Saída (resumida):

```
Container gpros_grafica_dev_redis     Running
Container gpros_grafica_dev_mysql     Running
Container gpros_grafica_dev_backend   Running
Container gpros_grafica_dev_frontend  Starting → Started
Container gpros_grafica_dev_nginx     Starting → Started
```

O que **não** foi feito: nenhum `build`, nenhum `down`, nenhum `rm`, nenhum `-v`, nenhuma alteração de Compose/porta/rede/volume, nenhum comando em containers de outros projetos. `worker` e `scheduler` permaneceram parados (não são necessários para login/QA).

### 4.3 Critérios de aceite da Etapa 3 — comprovação

| # | Critério | Comando | Resultado |
|---|---|---|---|
| 1 | Frontend responde via HTTP | `curl http://127.0.0.1:8090/login` | **HTTP 200** (16.781 bytes, 0,10 s) |
| 2 | Backend responde via HTTP | `curl http://127.0.0.1:8090/up` | **HTTP 200** (health do Laravel) |
| 3 | Página de login carrega | HTML contém `GPROS Logo`, `Entrar`, `Senha`, `Esqueci minha senha` | ✅ (conteúdo do formulário presente) |
| 3b | Estáticos do Next servidos | `curl …/_next/static/chunks/…js` | **HTTP 200**, `application/javascript`, 184.270 bytes |
| 4 | Requisição de autenticação alcança a API | `POST /api/v1/auth/login` com corpo `{}` (**sem credenciais**) | **HTTP 422** com validação do Laravel: `{"message":"O campo login é obrigatório…","errors":{"email":…,"password":…}}` |
| 5 | Comunicação frontend/backend sem erro impeditivo | logs de `frontend` e `backend` (últimos 5 min) | frontend: `✓ Compiled /login in 466ms`, `GET /login 200`; backend: `POST /index.php 422` — **sem erro 5xx, sem erro de módulo, sem exceção** |
| 6 | API de saúde (consumida pelo warm-up do login) | `curl http://127.0.0.1:8090/api/v1/health` | `{"status":"ok","timestamp":"2026-10-19T12:12:53Z","version":"1.0.0"}` |
| 7 | Rota raiz | `curl -I http://127.0.0.1:8090/` | **HTTP 307** → `Location: /login` (comportamento esperado de não autenticado) |
| 8 | Dashboard (pós-login, sem sessão) | `curl http://127.0.0.1:8090/dashboard` | HTTP 200 |

Observações de honestidade técnica:

- O `POST /api/v1/auth/login` com corpo vazio foi usado **apenas** para provar que a rota chega ao Laravel; **nenhuma credencial real foi enviada** (nem do Gerente, nem de teste). O efeito colateral é um contador efêmero de *rate limit* no store `database` (`SECURITY_LOGIN_RATE_LIMIT_PER_MINUTE=30`), sem qualquer alteração de dado de negócio.
- Leitura do banco foi **somente leitura** (`information_schema` e `COUNT`): `gpros_grafica_dev` com **21 tabelas**, **61 migrations** aplicadas, **1 usuário ativo**, **1 empresa**, `must_change_password=0`.
- `http://localhost:8090` também responde (verificado por `curl`), mas o nginx publica **somente em IPv4 `127.0.0.1`** (`curl -6` em `localhost` falha). Para o navegador, a URL recomendada é a forma explícita **`http://127.0.0.1:8090`**, imune a qualquer preferência IPv6 do navegador.

### 4.4 URL final para o QA do Gerente

```
Sistema:  http://127.0.0.1:8090
Login:    http://127.0.0.1:8090/login
API:      http://127.0.0.1:8090/api/v1
Saúde:    http://127.0.0.1:8090/api/v1/health
```

---

## 5. Etapa 4 — Classificação dos ambientes/containers excedentes

Medição com `docker stats --no-stream` (limite da VM Docker Desktop = 6,768 GiB). O CPU é instantâneo e varia com a atividade: o `frontend` chegou a **512 %** durante a compilação sob demanda do Next e estabiliza abaixo de 3 % em repouso; o `backend` variou entre 0,02 % e 4,23 %.

| Ambiente | Finalidade | Estado | CPU/RAM | Manter? | Justificativa |
|---|---|---|---|---|---|
| `gpros-grafica-dev` (`nginx`, `frontend`, `backend`, `mysql`, `redis`) | **OFICIAL** — necessário ao desenvolvimento | Up (5 de 7) | nginx 0,00 % / 15,5 MiB · frontend 2,2 % (pico 512 % ao compilar) / 792 MiB · backend 0,02 % / 76,2 MiB · mysql 1,00 % / 449,1 MiB · redis 3,33 % / 23,7 MiB | **MANTER EM EXECUÇÃO** | É a infraestrutura definitiva e versionada; única origem do sistema para o QA. Total ≈ **1,32 GiB** |
| `gpros-grafica-dev` → `worker` e `scheduler` | **OFICIAL** (fila/agendador) | Exited (255) — 2 dias | 0 % / 0 MiB | **MANTER PARADOS** (subir sob demanda) | Não participam do login nem do QA síncrono. Devem ser iniciados quando houver jobs/filas ou rotinas agendadas a validar |
| `gpros-grafica-tests` (`gpros_grafica_tests_mysql`) | **TESTES** | Up (healthy) — desde 19/10/2026 ~08:31 | 0,94–2,51 % / 406,7 MiB | **PODE SER DESLIGADO** (não remover agora) | Exclusivo da suíte; sem porta publicada, rede `internal`. Consome ~407 MiB permanentes sem uso. Foi deixado em execução pela execução do GRAF-SAN-EXEC-01; o QA não depende dele |
| `gpros-grafica-sanit` (`gpros_sanit_mysql`) | **TEMPORÁRIO / LEGADO** (saneamento M2.10-C) | Exited (137) — 3 dias | 0 % / 0 MiB | **MANTER PARADO**; não remover | Banco descartável do ambiente local anterior; substituído pelo banco do ambiente oficial. O volume `gpros_sanit_mysql_data` (215,8 MB) deve ser preservado até decisão formal |
| `gpros-grafica` (`gpros_grafica_backend`, imagem `gpros-grafica-runtime:local`) | **LEGADO** | Exited (137) — 3 dias | 0 % / 0 MiB | **MANTER PARADO**; candidato a remoção após autorização | Ambiente local anterior (launchers `.disabled`, rótulo `ambiente=descartavel`), redes `gpros_grafica_local`/`gpros_sanit_network`. Não é gerenciado por Compose e não tem volume próprio |
| `G19-SEC-P2` (`g19-sec-p2-web:local`) | **FORA DO ESCOPO** — sem rótulos `com.gpros.*` | Exited (255) — 5 dias | 0 % / 0 MiB | **NÃO TOCAR** | Container de outro produto/ensaio do host; não pertence aos 4 ambientes do GPROS Gráfica listados na SPEC |

### 5.1 Propostas (a executar **somente após o QA do Gerente**)

**Podem ser desligados (stop, reversível):**
1. `gpros_grafica_tests_mysql` — libera ~407 MiB; religar apenas durante execução de testes.
2. Nada mais: os demais já estão parados.

**Podem ser removidos definitivamente (requer autorização expressa; nada foi removido nesta SPEC):**
1. `gpros_grafica_backend` — container legado (imagem `gpros-grafica-runtime:local`, 886 MB) e a rede órfã `gpros_grafica_local`.
2. `gpros_sanit_mysql` — somente **após** confirmação de que o banco de saneamento não será mais consultado; **o volume `gpros_sanit_mysql_data` deve ser decidido separadamente**.
3. Imagens órfãs reclamáveis (`docker system df`: 18,82 GB em imagens, 19,36 GB em build cache, 81,81 GB em volumes) — limpeza global **não** é recomendada por afetar outros projetos; só remoções dirigidas, recurso por recurso.

**Não remover em nenhuma hipótese:** `gpros_grafica_dev_mysql_data` (único estado do ambiente oficial), `gpros_grafica_dev_backend_vendor` (evita reinstalar `composer`), `gpros_grafica_dev_frontend_node_modules` (evita `npm ci` longo).

---

## 6. Containers em execução ao final (identificação e consumo)

| Container | Projeto | Estado | Portas no Mac | CPU/RAM (instantâneo) |
|---|---|---|---|---|
| `gpros_grafica_dev_nginx` | `gpros-grafica-dev` | Up | **127.0.0.1:8090→80** | 0,00 % / 15,5 MiB |
| `gpros_grafica_dev_frontend` | `gpros-grafica-dev` | Up | 3000/tcp (interna) | 2,2 % (pico 512 %) / 792 MiB |
| `gpros_grafica_dev_backend` | `gpros-grafica-dev` | Up | 9000/tcp (interna) | 0,02 % / 76,2 MiB |
| `gpros_grafica_dev_mysql` | `gpros-grafica-dev` | Up (healthy) | — | 1,00 % / 449,1 MiB |
| `gpros_grafica_dev_redis` | `gpros-grafica-dev` | Up (healthy) | — | 3,33 % / 23,7 MiB |
| `gpros_grafica_tests_mysql` | `gpros-grafica-tests` | Up (healthy) | — | 0,94 % / 406,7 MiB |

Total GPROS Gráfica em execução: **6 containers**, ≈ **1,72 GiB** de 6,768 GiB (≈ 25 % da VM).

---

## 7. Riscos e dependências

| # | Risco | Severidade | Mitigação / observação |
|---|---|---|---|
| R1 | `docker compose down -v` apagaria `gpros_grafica_dev_mysql_data` (único estado do banco oficial) | **Alto** | Nunca usar `-v`; `down` simples preserva volumes. Remoção de volume exige autorização |
| R2 | Todos os serviços usam `restart: "no"`: qualquer reinício do Docker Desktop derruba o acesso e nada volta sozinho | **Alto** | Repetir o comando da §4.2 após reiniciar a máquina/Docker Desktop. Mudar para `unless-stopped` seria **alteração persistente de infraestrutura** → requer autorização (STOP) |
| R3 | Banco oficial está **saneado**: 21 tabelas, **0 tabelas de negócio**, `available_services` e `company_module_settings` vazios, 1 usuário ativo e 1 empresa | **Médio (impacta o QA)** | O QA validará navegação/autenticação sobre base vazia; dados de negócio vivem em snapshot (`storage/app/legacy-business-domains/`). Restaurar dados é decisão do Gerente, fora desta SPEC |
| R4 | `nginx` publica apenas IPv4 `127.0.0.1`; `localhost` resolve para `::1` primeiro em alguns contextos | Baixo | Usar `http://127.0.0.1:8090` |
| R5 | `worker` e `scheduler` parados | Baixo | Filas (`jobs`/`failed_jobs`) e agendamentos não são processados; irrelevante para login. Iniciar apenas se o roteiro de QA exigir |
| R6 | Árvore de trabalho com **156 alterações pré-existentes** (módulos/rotas removidos, ex.: `Clients`) | Médio | Nada foi alterado por esta SPEC. Rotas de módulos removidos respondem **404** (ex.: `/comercial/clientes`) — se o roteiro do Gerente cobrir essas telas, o resultado será 404 e não erro de infraestrutura |
| R7 | `frontend` consome CPU alto sob demanda (compilação Turbopack) | Baixo | Comportamento normal do `next dev`; estabiliza após o primeiro acesso de cada rota |
| R8 | Porta 8090 é a única entrada e é parametrizável (`DEV_HTTP_PORT`) | Baixo | Conflito futuro com outro projeto: alterar `DEV_HTTP_PORT` no arquivo de segredos exige reiniciar o `nginx` (configuração persistente → autorização) |

Dependências entre containers: `nginx` depende de `backend` e `frontend`; `backend`/`worker`/`scheduler` dependem de `mysql` e `redis` saudáveis; `backend`, `worker` e `scheduler` compartilham o volume de `vendor`. **Não há** dependência (volume, rede ou código) com `gpros-grafica-tests`, `gpros-grafica-sanit`, o legado `gpros_grafica_backend` ou qualquer outro projeto do host.

---

## 8. Conformidade com as restrições da SPEC

| Restrição | Situação |
|---|---|
| Não modificar código funcional do SaaS | ✅ nenhum arquivo de `backend/` ou `frontend/` foi editado |
| Não criar backups | ✅ nenhum dump/backup criado |
| Não executar migrations | ✅ nenhuma migration, seeder, importação ou `provision-core` executado |
| Não executar testes que alterem o banco de desenvolvimento | ✅ apenas `SELECT`/`COUNT` em `information_schema` e tabelas de controle |
| Não acessar a VPS | ✅ nenhum acesso remoto |
| Não modificar/parar/reiniciar containers de outros projetos | ✅ comandos restritos a `-p gpros-grafica-dev`; `interno`, `gpros-crm-base`, `G19-SEC-P2` e demais não foram tocados |
| Não excluir volumes ou bancos | ✅ nenhum `rm`/`volume rm`/`prune` |
| Não executar commit ou push | ✅ `HEAD` inalterado em `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25`; `git stash` = 0 |
| Não alterar o estado Git da entrega GRAF-SAN-EXEC-01 | ✅ nenhum `git add`/`restore`/`checkout`; as **156 alterações pré-existentes** (28 não rastreadas) permanecem exatamente como estavam. O único arquivo novo é este relatório (não rastreado) |
| Não usar containers de outros projetos | ✅ usado exclusivamente o Compose oficial `gpros-grafica-dev` |

### 8.1 Condições de STOP — avaliação

| Condição | Ocorreu? | Evidência |
|---|---|---|
| Conflito de portas com outros projetos | **Não** | `lsof` em 3000/3001/8000/8090 sem listeners; `nginx` ligou 8090 sem erro |
| Risco de alteração de dados | **Não** | nenhuma escrita; banco apenas lido |
| Necessidade de mudança persistente de infraestrutura | **Não** | subida com containers e `config-hash` existentes; zero edição em Compose/env |
| Dúvida sobre propriedade de recurso | **Não** | todos os recursos usados têm rótulos `com.gpros.projeto=gpros-grafica` / projeto `gpros-grafica-dev`; `G19-SEC-P2` foi identificado como externo e **não** tocado |

Nenhuma condição de STOP foi acionada.

---

## 9. Resultado

**ACESSÍVEL.**

- Sistema responde em **`http://127.0.0.1:8090`** (login: `http://127.0.0.1:8090/login`, HTTP 200 com formulário renderizado).
- API responde em **`http://127.0.0.1:8090/api/v1`** (`/health` → `{"status":"ok"…}`; `/up` → 200; `POST /auth/login` chega ao Laravel).
- Causa do `localhost:3000` identificada: porta não publicada por desenho + ambiente oficial parcialmente parado desde 16/10/2026 22:14:13Z.
- Correção aplicada sem recriação de container, sem rebuild, sem mudança de configuração e sem tocar em banco.
- Containers excedentes identificados e classificados, **sem remoção**.

---

## 10. Próximos passos (sujeitos a autorização)

1. **QA do Gerente** em `http://127.0.0.1:8090` (credenciais entregues por canal seguro, fora deste repositório). Para o QA não é necessário nenhum container adicional.
2. Após o QA, autorizar (ou não):
   - `docker stop gpros_grafica_tests_mysql` (reversível, libera ~407 MiB);
   - remoção dirigida de `gpros_grafica_backend` + rede `gpros_grafica_local` (legado);
   - decisão sobre `gpros_sanit_mysql` e seu volume.
3. Se o reinício do Docker Desktop se repetir, o acesso pode ser restabelecido com o **único** comando da §4.2 (documentado também em `infrastructure/dev/README.md` §4).

**Esta SPEC termina aqui. Nenhuma limpeza Docker será executada antes do QA do Gerente.**
