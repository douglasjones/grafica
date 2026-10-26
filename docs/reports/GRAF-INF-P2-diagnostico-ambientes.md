# GRAF-INF-P2 — Regularização dos ambientes Docker da Gráfica (diagnóstico)

- **SPEC:** GRAF-INF-P2 — Regularização dos ambientes Docker da Gráfica.
- **Natureza:** diagnóstico **somente-leitura** + preparação do plano. **Nenhuma** migração, remoção, reconexão de rede, recriação de container, alteração de `.env`/Compose, escrita em banco, commit, push ou deploy foi executada.
- **Produto/repositório:** GPROS Gráfica — `<repo>`
- **Ambiente inspecionado:** Mac (Docker local) — Docker Engine `29.2.1`, Compose `v5.0.2`
- **Data de execução:** 15/10/2026
- **Branch / HEAD:** `main` / `06ed875a3d2ad824e5d0a12d12842691ff06ae32` — *feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)*; `main...origin/main` = **ahead 1** (1 commit local não publicado)
- **Remoto:** `origin` → `https://github.com/douglasjones/grafica.git` (nada publicado nesta tarefa)
- **Estado do Git:** **inalterado** durante toda a inspeção — `git status --porcelain` com **42 entradas** antes e depois (**6 `D` / 13 `M` / 23 `??`**), mesmo branch e mesmo HEAD; sem `stash`. O único arquivo criado por esta tarefa é este relatório (que passa a ser a 43ª entrada).
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhuma senha, hash, token, `APP_KEY` ou conteúdo de arquivo de segredos aparece neste relatório. Foram citados apenas **identificadores** (nomes de containers, redes, volumes, schemas, usuários de banco e e-mails de teste já documentados nos relatórios anteriores) e apenas **nomes de variáveis**.

## 0. Controle do documento — contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md`. Aplicada a **CLI** `codegraph` 1.4.1 (`$(command -v codegraph)`) |
| `codegraph explore 'docker-compose backend mysql connection DB_DATABASE sanit tests provision-core CoreMigrationPaths' --max-files 12` | **Primeira ação de descoberta.** 29 símbolos em 2 arquivos; *blast radius*: `CoreMigrationPaths` (9 chamadores), `core` (7 chamadores), `provision` (7 chamadores) |
| `codegraph explore 'config database DB_DATABASE DB_HOST ProvisionCoreCommand ALLOWED_ENVIRONMENTS' --max-files 4` | 28 símbolos em 4 arquivos; confirmou `ProvisionCoreCommand::ALLOWED_ENVIRONMENTS = ['local','development','testing']` e a centralização do caminho de migrations em `CoreMigrationPaths` |
| `codegraph status` | Índice **atualizado**: **294 arquivos / 3.321 nós / 6.040 arestas** (10,65 MB, `node:sqlite` WAL) |
| `codegraph sync` | Executado antes de confiar no índice → `Added: 2 — 8 nodes` (índice reconferido) |

Ferramentas do CodeGraph utilizadas: **`codegraph_explore` (2 consultas), `codegraph status`, `codegraph sync`** — todas via CLI. Leitura direta foi usada apenas para complementar o que não é indexável (Compose files, scripts operacionais fora do repositório, `docker inspect`).

---

## 1. Método e limites da inspeção

### 1.1 O que foi feito (somente leitura)

| # | Instrumento | Uso |
|---|---|---|
| 1 | `docker ps -a`, `docker network ls`, `docker volume ls`, `docker compose ls --all` | inventário de containers, redes e volumes; identificação do projeto Compose de cada recurso |
| 2 | `docker inspect` (containers, redes, volumes) | labels de proveniência, redes conectadas, binds, portas publicadas, política de restart, variáveis (somente **chaves**; valores sensíveis omitidos) |
| 3 | `docker system df -v` | tamanho dos volumes (indicador de existência de dados) |
| 4 | `docker port` | confirmação de ausência de portas publicadas nos bancos |
| 5 | `docker exec ... mysql -e "SELECT ..."` (**somente consultas de leitura**, dentro dos containers de banco já em execução) | contagens de estrutura/dados dos schemas `gpros_sanit` e `gpros_grafica_tests` (autorizado pela SPEC §4: “Executar somente consultas de leitura”) |
| 6 | `docker logs --tail` (backend) | atividade recente do backend local (confirmou uso em 14/10) |
| 7 | varredura de arquivos (`grep`/`find`) + leitura direta | Compose files dos três ambientes, scripts operacionais, relatórios GRAF-COR-CORE-P1 / GRAF-INF-P1 / M4.1 / M3.1 |
| 8 | `lsof`, `ls ~/Library/LaunchAgents` | origem única do frontend local e ausência de autostart |

### 1.2 O que **não** foi feito (restrições da SPEC §7 integralmente respeitadas)

Nenhum container foi parado, iniciado ou reiniciado; nenhuma rede foi criada/conectada/desconectada; nenhum volume foi criado/removido/alterado; nenhum `.env` ou Compose file foi modificado; nenhuma migration/seeder foi executada; nenhuma escrita ocorreu em banco (apenas `SELECT`); nenhum dado foi excluído ou copiado; nenhum módulo funcional foi tocado; nenhum commit/push/deploy; nenhuma interferência em outros projetos do Docker (inclusive `gpros-crm-base`, `interno` e os demais do host).

### 1.3 Arquivos Compose responsáveis pelos três ambientes

| Ambiente | Arquivo que **define** o ambiente | Projeto Compose |
|---|---|---|
| Persistente de desenvolvimento (backend local) | **Não existe Compose.** O container é criado por `docker run` no script **fora do repositório** `~/.config/gpros-grafica-core/local/start_backend.sh` (SPEC M3.4), acionado por `start_local.sh` | `gpros-grafica` (label manual) |
| Banco descartável (sanit) | `infrastructure/sanitization/docker-compose.sanit.yml` | `gpros-grafica-sanit` |
| Testes | `infrastructure/tests/docker-compose.tests.yml` | `gpros-grafica-tests` |
| Stack herdada da raiz do repositório | `docker-compose.yml` (raiz) — **nunca subiu** (evidência em §2.4) | `gpros-grafica` (se fosse executado) |

> **Achado estrutural relevante:** o “backend persistente” da Gráfica **não é declarativo**. Ele existe apenas como um `docker run` dentro de um script local, fora do repositório, e seu código é servido de uma **cópia em `/tmp`** — ver §2.1 e §6.3.

---

## 2. Mapa real dos três projetos Docker

### 2.A `gpros-grafica` — backend persistente de desenvolvimento

| Item | Valor observado |
|---|---|
| Container | `gpros_grafica_backend` — `Up 24 hours` (criado em `2026-10-14T15:28:51Z`) |
| Imagem | `gpros-grafica-runtime:local` (derivada da imagem herdada `gpros-crm-base-backend:latest`; “build só de metadados”) |
| Comando | `sh -lc "php artisan serve --host=0.0.0.0 --port=8000"` (`PHP_CLI_SERVER_WORKERS=4`) |
| Porta | **`127.0.0.1:8099 → 8000/tcp`** (somente loopback) |
| Redes conectadas | **`gpros_grafica_local` + `gpros_sanit_network`** |
| Binds | `/tmp/m34/backend → /var/www/html` (**código fora do repositório**) e `~/.config/gpros-grafica-core → /root/.config/gpros-grafica-core` (segredos do provisionamento) |
| Variáveis de conexão (valores não sensíveis) | `APP_ENV=local`, `APP_DEBUG=true`, `DB_CONNECTION=mysql`, **`DB_HOST=gpros_sanit_mysql`**, `DB_PORT=3306`, **`DB_DATABASE=gpros_sanit`**, **`DB_USERNAME=gpros_sanit`**, `CACHE_STORE=database`, `SESSION_DRIVER=database`, `QUEUE_CONNECTION=database` |
| Origem da configuração | `--env-file /tmp/m34/backend.env` (modo `0600`, fora do repositório), gerado por `start_backend.sh` |
| Política de restart | **`no`** (não volta sozinho após reboot) |
| Labels | `com.docker.compose.project=gpros-grafica`, `com.docker.compose.service=backend`, `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M4.1`, `com.gpros.projeto=gpros-grafica`, `com.gpros.origem=derivado de gpros-crm-base-backend:latest …` |
| Sem `config_files`/`working_dir` de Compose | **Confirmado** — o container não é gerenciado por nenhum Compose |
| Volumes persistentes | **Nenhum volume próprio de dados** (o código é bind mount; o banco é o do sanit) |
| Healthcheck | **Nenhum** |
| Frontend (mesma origem local) | **Fora do Docker**: processo `node` no host em `127.0.0.1:3100` (`/tmp/m34/frontend`, cópia com `next.config.js` gerado com *rewrite* para `127.0.0.1:8099`) |

**Risco estrutural:** o código servido pelo backend vive em `/tmp/m34` (`767 MB`), cópia descartável do repositório feita por `rsync -a --delete`. `/tmp` é volátil no macOS (limpeza em reboot): como o container tem `restart: no` e a origem do bind desapareceria, um reinício manual futuro subiria com diretório **vazio** — o backend não sobe. Os relatórios GRAF-COR-R1 (§2/§6.2) e GRAF-COR-R2-D (§7.1, item 6) já registram que esse container **serve código congelado** e não deve ser usado como evidência de validação.

### 2.B `gpros-grafica-sanit` — banco descartável de saneamento

| Item | Valor observado |
|---|---|
| Definição | `infrastructure/sanitization/docker-compose.sanit.yml` (SPEC M2.10-C) |
| Origem/finalidade | Criado para **inspeção/ensaio do banco legado** (M2.10-C) e depois **reutilizado** como (a) o “banco limpo” inicializado por `migrations-core` (M3.1) e (b) o banco do ambiente local de visualização do Gerente (M3.4) |
| Container | `gpros_sanit_mysql` — `Up 26 hours (healthy)`, `restart: "no"` |
| Portas | **Nenhuma publicada** (`docker port` vazio); acesso só pela rede interna |
| Rede | `gpros_sanit_network` — **`internal=true`**, membros: `gpros_sanit_mysql` **e `gpros_grafica_backend`** |
| Volume | `gpros_sanit_mysql_data` (`215.7 MB`), label `com.gpros.projeto-compose=gpros-grafica-sanit` |
| Schemas existentes | `gpros_sanit`, `information_schema`, `performance_schema` (nenhum banco do produto persistente) |
| Conteúdo de `gpros_sanit` | **32 tabelas**, **60 migrations**, `companies=1`, `users=1`, `modules=19`, `clients=1`, `commercial_demands=2`, `audit_log=2`, `sessions=15`, `groups=1`, `roles=0`, `jobs=0`, `services=0`, `client_proposals=0`, `company_documents=0` |
| Consumidores atuais | **Somente** `gpros_grafica_backend` (ver §3) |
| Desativação futura | **Sim**, tecnicamente: é um projeto Compose isolado (container + rede + volume com nomes e labels próprios). Exige antes (i) desvincular o backend (§6) e (ii) decisão sobre os 2 registros de demanda e 1 cliente existentes (§5.6) |

### 2.C `gpros-grafica-tests` — ambiente isolado de testes (GRAF-INF-P1)

| Item | Valor observado |
|---|---|
| Definição | `infrastructure/tests/docker-compose.tests.yml` (SPEC GRAF-INF-P1) — **preservado integralmente** |
| Container | `gpros_grafica_tests_mysql` — `Up 23 minutes (healthy)`, `restart: "no"` |
| Portas | **Nenhuma publicada** (`PortBindings={}`) |
| Rede | `gpros_grafica_tests_network` — **`internal=true`**, **1 único membro** (`gpros_grafica_tests_mysql`) |
| Volume | `gpros_grafica_tests_mysql_data` (`215.4 MB`), label `com.gpros.projeto-compose=gpros-grafica-tests` |
| Banco | `gpros_grafica_tests` — **32 tabelas / 60 migrations / 1 empresa / 1 usuário / 19 módulos** (mesma forma do sanit, credenciais próprias) |
| **Isolamento confirmado** | Rede interna + nenhuma porta + credencial própria (no teste negativo do GRAF-INF-P1, a credencial de teste **não** autentica em `gpros_sanit` — isolamento por credencial, não só por configuração) |
| Nenhum serviço persistente depende dele | **Confirmado**: as redes de `gpros_grafica_backend` são `gpros_grafica_local` + `gpros_sanit_network`; nenhum container de outro projeto está em `gpros_grafica_tests_network` |
| Segredos | `~/.config/gpros-grafica-tests/{env.mysql,runner.env,credentials/}` (modo `0600`/`0700`, fora do repositório) |

### 2.4 Recursos do host que se confundem com este produto (não pertencem à Gráfica)

| Recurso | Projeto Compose real | Situação observada |
|---|---|---|
| `gpros_mysql`, `gpros_backend`, `gpros_frontend`, `gpros_nginx`, `gpros_redis`, `gpros_worker`, `gpros_scheduler` | **`gpros-crm-base`** (`/02-products/gpros-crm-base/docker-compose.yml`) | **Exited** desde `2026-09-17T12:58:33Z`; `gpros_mysql` saiu com código `137` |
| Volume `gpros-crm-base_gpros_mysql_data` | `gpros-crm-base` | `231.9 MB`, **em uso (links=1)** pela instância parada |
| Volume `gpros-crm-base_db_data` | `gpros-crm-base` (serviço `db` histórico, hoje ausente do Compose) | `215.1 MB`, **órfão (links=0)** |
| `interno_web`, `interno_db` e demais (`appcrm`, `lk`, `vistoriza_at`, `cs`, `america`, `xteam`, `rc`, `placar`, `infra`) | outros produtos/clientes | **Não** estão em nenhuma rede da Gráfica; varredura de `DB_HOST`/`MYSQL_DATABASE` em **todos** os containers do host (inclusive parados) **não** encontrou referência a `gpros_sanit` |

**Prova de que o `docker-compose.yml` da raiz da Gráfica nunca subiu:** `docker volume ls` **não contém nenhum** volume com prefixo `gpros-grafica_` (esperado `gpros-grafica_gpros_mysql_data` se o Compose tivesse sido aplicado), e **não existe `.env` na raiz** do repositório (apenas `.env.example`) — `docker compose up` abortaria em `${DB_PASS:?…}`. Além disso o Compose da raiz reutiliza os `container_name` `gpros_backend`/`gpros_mysql`/`gpros_nginx`…, que **já pertencem a `gpros-crm-base`** → colisão de nomes.

---

## 3. Bancos de dados e consumidores

### 3.1 Consumidores reais do `gpros_sanit`

| Consumidor | Tipo | Evidência |
|---|---|---|
| `gpros_grafica_backend` | **Container Docker** | `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`, `DB_USERNAME=gpros_sanit` no `Config.Env`; conectado à rede `gpros_sanit_network` |
| `~/.config/gpros-grafica-core/local/start_backend.sh` | **Script operacional (fora do repo)** | único ponto que define essas variáveis e a conexão à rede do sanit |
| `~/.config/gpros-grafica-core/local/stop_local.sh` / `start_local.sh` | Scripts operacionais | referenciam o container `gpros_grafica_backend` (sobem/descem **o backend**, não o banco) |
| Processo `node` do frontend (`127.0.0.1:3100`) | **Indireto** | não fala com o MySQL; consome a API do backend, que aponta para o sanit |

### 3.2 Consumidores **ausentes** (verificado por varredura completa)

| Verificação | Resultado |
|---|---|
| Containers (todos, inclusive parados) com `DB_HOST`/`MYSQL_HOST`/`MYSQL_DATABASE` citando `gpros_sanit*` | **apenas `gpros_grafica_backend`** |
| Compose files do workspace (`02-products`, `03-clients`, `04-infra`) citando `gpros_sanit`/`gpros_sanit_network` | **nenhum** |
| Containers de terceiros (`interno_*`, `appcrm*`, `lk*`, …) nas redes da Gráfica | **nenhum** |
| Conectividade externa ao banco | **impossível**: sem porta publicada + rede `internal=true` |
| Membros de `gpros_sanit_network` | `gpros_sanit_mysql` + `gpros_grafica_backend` |
| Membros de `gpros_grafica_local` | **apenas** `gpros_grafica_backend` (rede hoje sem função própria; o banco está na outra rede) |

### 3.3 Demais bancos presentes no host (contexto, fora do escopo da Gráfica)

| Container | Projeto | Portas | Schema(s) | Situação |
|---|---|---|---|---|
| `gpros_mysql` | `gpros-crm-base` | `3306` (histórico) | `gpros` (+ provavelmente legado) — **não verificável neste momento** (container parado, sem rota) | **Exited** `137` desde 17/09/2026 |
| `gpros_sanit_mysql` | `gpros-grafica-sanit` | nenhuma | `gpros_sanit` | `Up (healthy)` |
| `gpros_grafica_tests_mysql` | `gpros-grafica-tests` | nenhuma | `gpros_grafica_tests` | `Up (healthy)` |
| `interno_db` e demais bancos de clientes | outros projetos | vários | vários | fora do escopo; **não tocados** |

### 3.4 O que cada banco contém (para a decisão de P2)

| Banco | Estrutura | Dados de negócio | Reprodutível? |
|---|---|---|---|
| `gpros_sanit` | 32 tabelas / **60 migrations** — **exatamente** as 60 migrations de `backend/database/migrations-core` | 1 cliente, 2 demandas comerciais, 2 registros de auditoria, 1 empresa, 1 usuário, 19 módulos; 15 sessões (voláteis), 0 propostas, 0 serviços | **Sim**: `migrate` (migrations-core) + `php artisan gpros:provision-core` reconstroem integralmente o schema e o núcleo (empresa/usuário/módulos). Os registros de negócio podem ser dumps opcionais (§5.6) |
| `gpros_grafica_tests` | 32 tabelas / **60 migrations** (mesma forma) | mínimo de seed de teste | **Sim** — ambiente descartável por definição (GRAF-INF-P1) |
| `gpros` (em `gpros_mysql`) | **não verificável agora**; o projeto `gpros-crm-base` possui `database/migrations` legado (**87 migrations, sem `migrations-core`**) | presumivelmente dados do CRM base | **Não confirmado** — e é banco de **outro produto** |

---

## 4. Motivo técnico da dependência atual (causa-raiz)

A dependência **não** é uma decisão de arquitetura do produto: é consequência de **três decisões operacionais encadeadas**, todas fora do código da aplicação.

1. **O `docker-compose.yml` da raiz é herança do Facilities/CRM base** e descreve uma stack completa (`backend`, `frontend`, `nginx`, `mysql`, `redis`, `worker`, `scheduler`) com `container_name` fixos (`gpros_backend`, `gpros_mysql`, `gpros_nginx`, …), portas `80`/`3306` e variáveis **obrigatórias** (`${DB_PASS:?}`). No Mac esses nomes **já pertencem ao projeto `gpros-crm-base`**; subir o Compose da Gráfica daria conflito de nomes e disputaria as portas 80/3306. Consequência: **o Compose da raiz nunca foi executado** para este produto (zero volumes `gpros-grafica_*`).
2. **Como não havia stack declarativa própria nem banco dedicado**, o caminho mais rápido da M3.1/M3.4 foi reutilizar o **único MySQL já disponível** na máquina que fosse “do produto Gráfica”: o banco **descartável** criado pela M2.10-C (`gpros_sanit_mysql`, projeto `gpros-grafica-sanit`). A M3.1 inicializou ali o schema limpo via `migrations-core`; a M3.4 passou a subir o backend de visualização apontando para ele.
3. **O backend foi criado por `docker run` em script local** (`~/.config/gpros-grafica-core/local/start_backend.sh`), com `--env-file /tmp/m34/backend.env` contendo `DB_HOST=gpros_sanit_mysql` / `DB_DATABASE=gpros_sanit`, e `--network gpros_sanit_network` somado a `gpros_grafica_local`. Assim o container passou a ser **membro de uma rede declarada como `internal` de outro projeto Compose**, sem que nenhum Compose o descrevesse.

**Fato agravante (origem do vazamento de fronteira):** os labels do container registram `com.gpros.ambiente=descartavel` — ou seja, o *ambiente persistente de desenvolvimento* **se autodeclara descartável** e mora dentro do projeto Compose do banco descartável. Essa é exatamente a impropriedade que a GRAF-INF-P2 manda eliminar.

**Confirmação no nível do código (CodeGraph):** a aplicação **não** tem nada hardcoded para o sanit. `config/database.php` lê `DB_HOST`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD` do ambiente e `ProvisionCoreCommand::ALLOWED_ENVIRONMENTS = ['local','development','testing']` aceita `APP_ENV=local`. Portanto **a reconexão é 100% configuração/infra** (§6.2), **sem alteração de código de aplicação**.

---

## 5. Situação do banco persistente de desenvolvimento (as 6 perguntas da SPEC §4)

> **Autoria esclarecida:** o banco existente `gpros` **não** é um banco da Gráfica. Ele é o banco do **projeto irmão `gpros-crm-base`**, na mesma pasta de produtos (`/02-products/gpros-crm-base/docker-compose.yml`, que inclusive traz credenciais em texto claro no arquivo — valores **omitidos** neste relatório, mas registrados como pendência de segurança **do outro projeto**, fora da autorização de alteração desta tarefa).

### 5.1 “O banco `gpros_mysql` existe e está operacional?”

**Existe, mas não está operacional.** `gpros_mysql` está **`Exited (137)` desde `2026-09-17T12:58:33Z`** (~4 semanas). Não há porta publicada nem rede da Gráfica que o alcance. Além disso, seu ciclo de vida é controlado pelo projeto `gpros-crm-base`, **não** por este repositório — nenhum ajuste de escopo da Gráfica pode reativá-lo sem intervenção no projeto vizinho.

### 5.2 “O banco `gpros` contém estrutura/dados?”

**Não é possível confirmar nesta tarefa (limitação explícita).** O container está **parado** e:
- **não** publica porta no estado atual (sem rota TCP a partir do host);
- o volume `gpros-crm-base_gpros_mysql_data` vive dentro da VM do Docker Desktop e **não é acessível** pelo filesystem do macOS;
- iniciar o container para inspecionar seria **alterar estado de outro projeto** — vedado pela SPEC §7.

**Indicadores indiretos:** volume com **`231.9 MB`** (faixa típica de schema MySQL 8 populado; vazio+inicializado mede ~215 MB nos volumes do sanit/testes) e o projeto `gpros-crm-base` mantém **87 migrations** legadas. Isto **sugere** base inicializada e possivelmente com dados, mas **não prova** conteúdo útil à Gráfica. → vira **pendência de verificação em P2-A**, condicionada a autorização (§7.1).

### 5.3 “Esse banco pertence exclusivamente ao projeto Gráfica?”

**Não. É banco de outro produto (`gpros-crm-base`).** Reaproveitá-lo criaria dependência cruzada: a Gráfica passaria a depender do ciclo de vida, das credenciais e do schema de um repositório vizinho. Isso contradiz diretamente o objetivo da GRAF-INF-P2 (“garantir que o banco persistente de desenvolvimento pertença ao **seu** projeto Docker”) e a restrição de não interferir em outros projetos.

### 5.4 “Ele está apto a ser usado pelo backend persistente da Gráfica?”

**Não comprovado, e há indícios fortes de incompatibilidade.** Três razões independentes:

| Risco | Descrição |
|---|---|
| **Divergência de linhagem de schema** | A Gráfica opera por `database/migrations-core` (60 migrations, caminho operacional obrigatório pela SPEC M3.2), enquanto o banco `gpros` pertence a um projeto cujo `database/migrations` é **legado com 87 migrations** (incluindo migrations exclusivas do Facilities). O `database/migrations` da Gráfica está **congelado** e não deve ser executado |
| **Propriedade e governança** | Banco de outro produto (§5.3): qualquer `migrate`/`seed` da Gráfica escreveria dentro da base do CRM base, com risco de sobrescrever/corromper dados alheios |
| **Bloqueio de credenciais** | As credenciais estão embutidas no Compose do projeto irmão (texto claro). A Gráfica não possui — e não deve passar a possuir — as credenciais de outro produto |

**Conclusão técnica recomendada:** **não** apontar o backend persistente da Gráfica para `gpros_mysql`.

### 5.5 “Quais diferenças de migrations/provisionamento entre `gpros` e `gpros_sanit`?”

| Aspecto | `gpros` (em `gpros_mysql`) | `gpros_sanit` |
|---|---|---|
| Origem | Projeto `gpros-crm-base` | Projeto `gpros-grafica-sanit` (deste repositório) |
| Linhagem de migrations | `database/migrations` legado — **87 migrations**, sem o split `migrations-core` (naquele repositório) | **60 migrations** = exatamente os 60 arquivos de `backend/database/migrations-core` (inclui as 7 de implantação/contratos da T4.x) |
| Tabelas | **não verificável** (container parado) | **32 tabelas** |
| Núcleo provisionado | **não verificável** | `companies=1` (empresa de teste), `users=1` (`admin@gpros-grafica.test`, já documentado nas evidências M3.1/M4.1), `modules=19`, `groups=1` |
| Caminho operacional do produto | **não aplicado** por este produto | `migrations-core` aplicado e provisionado por `gpros:provision-core` |
| Comparabilidade | **Não comparável** sem inspeção prévia autorizada (§5.2) | Baseline conhecida |

### 5.6 “Existem dados de desenvolvimento em `gpros_sanit` que precisam ser preservados?”

**Nada de valor irreproduzível — mas há um resíduo funcional pequeno.** O banco contém apenas: **1 cliente**, **2 demandas comerciais**, 2 linhas de `audit_log`, 15 linhas de `sessions` (voláteis) e o núcleo de provisionamento (1 empresa / 1 usuário / 19 módulos). Propostas comerciais = 0, serviços = 0, documentos = 0.

- **Reprodutível:** schema + núcleo são reconstruídos por `migrate` + `gpros:provision-core` (idempotente).
- **Não reprodutível:** os **2 registros de demanda** e **1 cliente**, resultado de digitação manual no ensaio M4.1 — esforço de minutos, mas são **evidência de validação** da T4.x.
- **Recomendação:** em P2-A, se o Gerente desejar, exportar `mysqldump` **somente de schema/dados de negócio** para arquivo fora do repositório (modo `0600`) **antes** de qualquer desativação, e opcionalmente **importar** esse resíduo no novo banco de desenvolvimento dedicado. Se o Gerente declarar que o ensaio M4.1 já cumpriu seu papel, **nenhum dado precisa migrar** — decisão registrada em §10.2.

---

## 6. Análise de impacto

### 6.1 Pontos de configuração a alterar para desacoplar o backend do sanit

| # | Ponto | O que contém hoje | Natureza |
|---|---|---|---|
| 1 | `/tmp/m34/backend.env` (0600, fora do repo) | `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`, `DB_USERNAME=gpros_sanit`, `DB_PASSWORD=…` | Configuração (segredo) |
| 2 | `~/.config/gpros-grafica-core/local/start_backend.sh` | bloco `docker run` com `--network gpros_sanit_network`, `--network gpros_grafica_local`, `--env-file`, bind `/tmp/m34/backend` | Script operacional (fora do repo) |
| 3 | `docker-compose.sanit.yml` | **nada a alterar** — quem invadiu a rede do sanit foi o backend; o Compose do sanit permanece íntegro | — |
| 4 | `config/database.php` (código) | lê do ambiente; **nada a alterar** | Código de aplicação — **não muda** |
| 5 | `docker-compose.yml` (raiz) | herança conflitante com `gpros-crm-base`; **não** deve ser usado como base do novo ambiente sem renomear containers/portas/volumes | Infra do repo |

**Resposta direta à pergunta da SPEC:** *“será necessário alterar código para apontar o backend para o banco persistente?”* → **NÃO.** Nenhum arquivo de `backend/app`, `backend/config`, rotas, migrations ou contratos precisa mudar. O ajuste é **exclusivamente de configuração de infraestrutura** (env + script do launcher + Compose do novo ambiente). Nenhuma alteração de módulo funcional.

### 6.2 Será necessário **recriar** o container do backend?

**Sim.** Variáveis de ambiente e associações de rede **não são mutáveis sem recriação** de container no Docker. Mesmo uma simples troca de `DB_HOST` exige `docker rm` + novo `docker run` (ou `up` de um Compose). Isso será feito **apenas em P2-B/C, com autorização**, preservando o nome `gpros_grafica_backend` e a porta `127.0.0.1:8099` para não quebrar o frontend local (que faz *rewrite* para essa porta), ou atualizando o *rewrite* junto — se o Gerente optar por padronizar outra porta, o frontend precisa ser ajustado no mesmo passo (**decisão explícita**, listada em §10.2).

### 6.3 Fatores que aumentam o risco (exigem tratamento no plano)

| Risco | Impacto | Mitigação proposta |
|---|---|---|
| **Código servido de `/tmp/m34`** (cópia, não o repositório) | Reinício/reboot → bind vazio → backend fora do ar; e as validações do backend **não** refletem o código atual (já apontado em GRAF-COR-R1/R2) | Em P2-B, trocar o bind para `…/gpros-grafica/backend` **e** passar a subir o ambiente por Compose versionado no repositório (`infrastructure/dev/`), eliminando a dependência de `/tmp` |
| **Segredos do provisionamento em `~/.config`** (fora do repo — correto) | Perda em limpeza de perfil | Já em `0600`/`0700`; recomenda-se apenas registrar onde ficam (sem copiar segredos) |
| **Colisão de nomes com `gpros-crm-base`** | `docker compose up` na raiz falha | O novo ambiente **não** reutiliza `container_name` da herança: usa prefixo do projeto (`gpros_grafica_dev_*`) e portas próprias |
| **Compose da raiz usa portas 80/3306** | Conflito com outros stacks | Portas do novo ambiente publicadas só em loopback e **diferentes** das existentes |
| **`restart: no` em sanit/testes/backend** | Após reboot nada volta | Comportamento aceitável para dev; manter explícito (`restart: "no"`) e documentar o comando de subida |
| **Volume `gpros-crm-base_db_data` órfão (215,1 MB, links=0)** | Consumo de disco; risco de presumir-se que é banco da Gráfica | **Fora de escopo**: é do projeto vizinho; apenas registrado, nenhuma ação |
| **Credenciais em texto claro no repo `gpros-crm-base`** | Segurança (cross-project) | **Fora de escopo/autorização**; registrar para o dono daquele produto |
| **Banco `gpros` não inspecionável sem `start`** | Impede fechar §5.2 com prova | P2-A.2, condicionada à autorização formal (§7.1) |

### 6.4 Rollback

| Necessidade | Como |
|---|---|
| Reverter para o estado atual | **Nenhum recurso é removido em P2-A/B/C** (sanit container, `gpros_sanit_network` e volume permanecem). Basta reexecutar `start_backend.sh` na versão original (preservada como cópia `.bak`) para voltar a apontar ao sanit |
| Reverter o banco | O volume do sanit **não** é alterado em P2-A (apenas leitura/`mysqldump`). Se o novo banco for provisionado do zero, o sanit permanece intacto até P2-D |
| Desfazer o novo ambiente | Novo projeto Compose é **aditivo** (`docker compose -p gpros-grafica-dev down` remove só o que ele criou); nenhum volume é removido sem `-v`, que está **proibido** sem segunda autorização |

### 6.5 Critérios objetivos para declarar o sanit **sem consumidores e desativável** (SPEC §5)

| # | Critério | Situação hoje |
|---|---|---|
| C1 | Nenhum container (rodando ou parado) referencia `gpros_sanit`/`gpros_sanit_mysql` | ❌ **falha**: `gpros_grafica_backend` referencia |
| C2 | `gpros_sanit_network` não tem outros membros além dos containers do próprio projeto sanit | ❌ **falha**: contém `gpros_grafica_backend` |
| C3 | Nenhum Compose file do workspace referencia o sanit | ✅ atende |
| C4 | Nenhum script/arquivo de configuração operacional aponta para o sanit | ❌ **falha**: `start_backend.sh` + `backend.env` apontam |
| C5 | Backend persistente operando e validado (`/api/v1/...` + login) contra o banco dedicado | ❌ **não existe ainda** |
| C6 | Dump de segurança do conteúdo do sanit obtido, **ou** decisão expressa do Gerente de que o resíduo pode ser descartado | ⏳ **pendente** (§5.6) |

**Conclusão:** o sanit **ainda tem 1 consumidor ativo** (o backend). Só depois de C1/C2/C4/C5/C6 satisfeitos é que P2-D (desativação) pode ser executado.

---

## 7. Plano de regularização — P2-A → P2-D

> Todas as etapas estão **PROPOSTAS e NÃO EXECUTADAS**. Cada bloco traz objetivo, ações, critérios de aceite e **condições de STOP**. Nenhum passo pode avançar sem autorização explícita do Gerente.

### 7.1 P2-A — Validação do banco persistente, integridade e backup

**Objetivo:** fechar as lacunas de §5.2 sem alterar nada de outro projeto, e obter rede de segurança antes de qualquer mudança.

| Passo | Ação | Natureza |
|---|---|---|
| A.1 | `mysqldump --single-transaction --routines --triggers --events` do schema `gpros_sanit` para arquivo **fora do repositório** (ex.: `~/.config/gpros-grafica-core/backups/`), `chmod 600`, com `sha256` registrado | Escrita **somente em arquivo local**; leitura no banco. Requer autorização |
| A.2 | Conferir integridade do dump por **restauração em schema temporário descartável** (no próprio container sanit: `CREATE DATABASE gpros_sanit_restore_check` + import + `COUNT(*)` + `DROP DATABASE`), **sem** tocar em `gpros_sanit` | Escrita **em schema temporário** — autorização específica |
| A.3 | Snapshot de configuração: `docker inspect` dos 3 ambientes + `docker network inspect` + cópia dos `*.env`/scripts do launcher para `~/.config/gpros-grafica-core/backups/` (`0600`) | Leitura + arquivos locais |
| A.4 | **Verificação do banco `gpros` (`gpros_mysql`)**: **NÃO** executar sem autorização específica, pois exige `docker start gpros_mysql` (recurso do projeto vizinho `gpros-crm-base`). Se autorizado: subir **somente** `gpros_mysql`, rodar `SHOW DATABASES`, contagem de tabelas e `COUNT(*)` das tabelas principais (leitura), registrar, e **devolver o container ao estado `Exited`** | **Altera estado de outro projeto** → decisão do Gerente |
| A.5 | Revalidação: repetir a checagem de consumidores do sanit (C1–C4 de §6.5) e anexar ao relatório | Leitura |

**Critérios de aceite (P2-A)**
1. Dump criado, `sha256` registrado, modo `0600`, arquivo fora do repositório; `git status` **sem** novos arquivos versionáveis.
2. Restauração de verificação concluída com contagens idênticas às de origem; schema temporário removido.
3. Evidências (inspect/env/scripts) arquivadas; nenhuma alteração em container/rede/volume em execução.
4. §5.2 respondida com prova (se A.4 autorizado) **ou** formalmente marcada como “não verificável sem intervir em outro projeto” (se A.4 negado).
5. Relatório do P2-A anexado a este documento.

**STOP conditions (P2-A)**
- **STOP** se exigir `docker start`/`stop` de qualquer container de `gpros-crm-base` → decisão escrita do Gerente.
- **STOP** se exigir alterar `docker-compose.sanit.yml`, `docker-compose.tests.yml` ou scripts do launcher (P2-A é **só leitura + backup**).
- **STOP** se `gpros_sanit_mysql` não estiver `healthy` ou se o `mysqldump` acusar erro/inconsistência.
- **STOP** se restar dúvida sobre a integridade do dump → **não** prosseguir para P2-B.
- **STOP** se aparecer qualquer consumidor desconhecido do sanit.

### 7.2 P2-B — Provisionar o banco persistente de desenvolvimento **do próprio projeto**

**Objetivo:** criar um banco de desenvolvimento que pertença ao projeto Docker da Gráfica, versionado no repositório, sem tocar em recursos de terceiros.

| Passo | Ação |
|---|---|
| B.1 | Criar, **no repositório**, `infrastructure/dev/docker-compose.dev.yml` + `env.mysql.example` (mesmo padrão já usado por `infrastructure/tests/` e `infrastructure/sanitization/`): MySQL 8 com `container_name: gpros_grafica_dev_mysql`, volume `gpros_grafica_dev_mysql_data`, **sem porta publicada**, rede própria `gpros_grafica_dev_network` (`internal: true`), `restart: "no"`, labels `com.gpros.projeto=gpros-grafica` e `com.gpros.ambiente=desenvolvimento` |
| B.2 | Gerar credenciais **aleatórias** em arquivo fora do repositório (`~/.config/gpros-grafica-core/dev/env.mysql`, `0600`), no mesmo padrão de `gpros:provision-core`; **nunca** versionar segredos |
| B.3 | Subir **somente** o novo projeto (`docker compose -f infrastructure/dev/docker-compose.dev.yml -p gpros-grafica-dev up -d`) e validar `healthy` |
| B.4 | Inicializar com `php artisan migrate` (**caminho `migrations-core`**; nunca `--path=database/migrations`) e `php artisan gpros:provision-core` (`APP_ENV=local`), executados a partir do repositório com o `.env` apontando ao novo banco |
| B.5 | (Opcional — decisão §10.2) importar o dump de A.1 para reproduzir o resíduo do ensaio M4.1 (cliente/demandas), **sem** importar `sessions`/`cache`/`jobs` |
| B.6 | Atualizar o launcher `start_backend.sh`: apontar ao novo banco, **remover `--network gpros_sanit_network`**, trocar o bind de `/tmp/m34/backend` para o `backend/` do repositório e preservar cópia `.bak` do script original |

**Critérios de aceite (P2-B)**
1. `gpros_grafica_dev_mysql` `healthy`; volume com dados; **nenhuma** porta publicada ao host.
2. `php artisan migrate:status` no novo banco: **60 migrations aplicadas** de `migrations-core`; nenhuma migration de `database/migrations` executada.
3. `gpros:provision-core` idempotente (segunda execução sem efeito colateral): empresa/usuário de teste e 19 módulos presentes.
4. `gpros_grafica_backend` conectado **somente** a `gpros_grafica_dev_network` (+ rede própria do backend, se necessária); **nenhuma** referência ao sanit em `docker inspect` (C1 ✅) e `gpros_sanit_network` de volta a **1 membro** (C2 ✅).
5. Nenhum arquivo de código de aplicação alterado (`git status` limitado a `infrastructure/dev/*` e docs).
6. `git status` **sem** segredos e sem arquivos de credencial.

**STOP conditions (P2-B)**
- **STOP** se `migrate` tentar executar `database/migrations` (deve abortar via `CoreMigrationPaths`) → investigar antes de qualquer `--force`.
- **STOP** se surgir conflito de nome/porta com `gpros-crm-base` ou qualquer stack ativa.
- **STOP** se algum passo exigir reutilizar/alterar credenciais do sanit ou dos testes.
- **STOP** se for necessária qualquer alteração de código de aplicação para “fazer funcionar”.
- **STOP** para decisão do Gerente se o resíduo M4.1 tiver de ser preservado (importação em B.5).

### 7.3 P2-C — Reconduzir o backend persistente ao banco do seu próprio projeto

**Objetivo:** eliminar a dependência do sanit pelo lado do consumidor, sem remover nada.

| Passo | Ação |
|---|---|
| C.1 | Parar o backend atual (`stop_local.sh` / `docker stop gpros_grafica_backend`) — **única** interrupção prevista, avisada e curta |
| C.2 | Recriar o backend com o novo `docker run`/Compose: `--network gpros_grafica_dev_network`, `.env` apontando ao banco novo, porta `127.0.0.1:8099` preservada |
| C.3 | Validar funcionamento: `GET /api/v1/...` (rota pública de sanidade) + login com o usuário de teste provisionado + navegação no frontend local (`127.0.0.1:3100`) |
| C.4 | Comprovar C1/C2/C4 de §6.5: `docker inspect` do backend **sem** `gpros_sanit*`; `gpros_sanit_network` com apenas `gpros_sanit_mysql`; nenhum script com `gpros_sanit` |
| C.5 | Registrar evidências no relatório do P2-C |

**Critérios de aceite (P2-C)**
1. Backend `Up`, respondendo em `127.0.0.1:8099`, com login e ao menos uma leitura/escrita de negócio bem-sucedida (ex.: listar clientes).
2. `docker inspect` do backend **sem** qualquer variável/rede ligada ao sanit; `gpros_sanit_network` com **1 membro**.
3. Backend servindo o código **do repositório** (não `/tmp`), conferível pelo bind mount.
4. `gpros_sanit_mysql` **intacto** (`Up healthy`, volume inalterado) — pré-condição de rollback.
5. Nenhuma alteração em `gpros-crm-base`, ambientes de teste (GRAF-INF-P1) ou outros projetos.
6. Critérios C1–C5 de §6.5 marcados como atendidos.

**STOP conditions (P2-C)**
- **STOP** se a validação falhar e exigir qualquer escrita no sanit para “consertar”.
- **STOP** se aparecer erro de schema/linhagem (indício de que o resíduo importado exige migration extra) → voltar para P2-B.
- **STOP** se o frontend exigir mudança de porta/rewrite não prevista → decisão do Gerente.
- **STOP** se houver suspeita de perda de dado no sanit → restaurar do dump de A.1 e reavaliar.

### 7.4 P2-D — Desativar o sanit **somente após** os critérios estarem satisfeitos

**Objetivo:** retirar de circulação o ambiente descartável, sem risco para o desenvolvimento.

| Passo | Ação |
|---|---|
| D.1 | Confirmar formalmente C1–C6 de §6.5 (nenhum consumidor; backend validado no banco novo; dump/decision sobre o resíduo) |
| D.2 | `docker compose -f infrastructure/sanitization/docker-compose.sanit.yml -p gpros-grafica-sanit down` — **sem `-v`** (o volume `gpros_sanit_mysql_data` **permanece**, como arquivo morto recuperável) |
| D.3 | **Não** remover o volume, **não** remover a rede e **não** remover as imagens nesta etapa. Registro de estado + documentação em `infrastructure/sanitization/README.md` (ou equivalente) marcando o ambiente como **inativo** |
| D.4 | Ajustar a documentação/reports (`m3_1_inicializacao_banco_limpo.md`, `M4.1-relatorio-entrega.md`, este relatório) para refletir o novo ambiente de desenvolvimento |
| D.5 | (Segunda autorização, etapa separada, **fora** da GRAF-INF-P2) remoção definitiva do volume/container do sanit após período de observação definido pelo Gerente |

**Critérios de aceite (P2-D)**
1. `gpros_sanit_mysql` **parado**; volume **existente e intacto**; nenhum consumidor apontando para ele.
2. Backend persistente operando no banco dedicado, com evidência de uso real (login + operação) **depois** da desativação do sanit.
3. Ambientes de teste (GRAF-INF-P1) e projetos de terceiros **inalterados**.
4. Documentação atualizada; nenhuma remoção destrutiva executada nesta etapa.
5. `git status` coerente (apenas infra/docs; **nenhum segredo**).

**STOP conditions (P2-D)**
- **STOP** se qualquer critério C1–C6 de §6.5 não estiver comprovado.
- **STOP** (e **proibido**) qualquer comando com `down -v`, `volume rm`, `volume prune` ou equivalente.
- **STOP** se o Gerente ainda precisar do ambiente de visualização atual para demonstração.
- **STOP** se houver qualquer dúvida sobre a origem/propriedade de dados no volume.
- **STOP** se a desativação exigir tocar em `gpros-crm-base` ou em outro produto.

### 7.5 Ordem, dependências e efeito colateral esperado

| Etapa | Depende de | Interrupção de serviço | Remove algo? | Altera outro projeto? |
|---|---|---|---|---|
| **P2-A** | autorização | nenhuma | não | não (A.4 é a única exceção, se autorizada) |
| **P2-B** | P2-A concluído | nenhuma (ambiente novo é aditivo) | não | não |
| **P2-C** | P2-B validado | **sim** (restart do backend, ~1–2 min) | não | não |
| **P2-D** | P2-C validado + C6 | nenhuma (sanit já sem consumidor) | **para o container/stack do sanit** (`down` sem `-v`) | não |

---

## 8. Recomendação sobre o banco descartável/sanitizado (`gpros_sanit`)

### 8.1 Resposta direta

**Recomendação: manter o `gpros_sanit` vivo e íntegro durante a GRAF-INF-P2 (P2-A/B/C) e desativá-lo apenas em P2-D, sem remover o volume — e, definitivamente, NÃO usá-lo como banco persistente de desenvolvimento.**

Motivos, em ordem de força:
1. **Ele é o único ambiente de visualização que o Gerente tem hoje.** Desativá-lo sem substituto validado = perda de acesso imediato.
2. **Ele guarda o resíduo do ensaio M4.1** (1 cliente + 2 demandas) — pequeno, mas é evidência de validação.
3. **O banco “oficial” existente (`gpros`) não é candidato**: pertence a outro produto (`gpros-crm-base`), com linhagem de migrations legada (87) e incompatível com o caminho operacional `migrations-core` da Gráfica (§5.3–5.5).
4. **O sanit é tecnicamente desativável** (projeto Compose isolado, sem porta externa, com volume e labels próprios) — mas hoje **ainda tem 1 consumidor** (§6.5), logo a desativação **não pode** ser a primeira ação.

### 8.2 Duas alternativas viáveis (para escolha do Gerente)

| Alternativa | O que é | Prós | Contras | Recomendação |
|---|---|---|---|---|
| **ALT-1 — banco de desenvolvimento dedicado novo (`gpros_grafica_dev_mysql`)** | Criar em `infrastructure/dev/` um MySQL próprio do produto; `migrate` + `gpros:provision-core` do zero (P2-B) | Ambiente **do próprio projeto**, versionado no repo, reprodutível, sem herança Facilities, sem colisão com `gpros-crm-base`; fecha a GRAF-INF-P2 exatamente como especificado | Perde o resíduo M4.1 (a menos que se faça o import de B.5); o container do backend precisa ser recriado (P2-C) | ✅ **Recomendada** |
| **ALT-2 — “promover” o sanit a banco de dev** | Continuar usando `gpros_sanit_mysql`/volume atual, removendo apenas o rótulo de descartável | Zero movimento de dados; retrabalho mínimo | Mantém um banco **rotulado como descartável** no papel central de desenvolvimento; mantém a confusão que originou o problema; contraria o resultado esperado (“sanitário desativável”) | ⚠️ Aceitável apenas como ponte emergencial, com prazo |
| **ALT-3 — apontar para `gpros_mysql` (banco existente)** | Reusar o banco do projeto vizinho | Nada a criar | **Dependência cruzada entre produtos**; linhagem de schema divergente (87 migrations legadas vs. `migrations-core`); credenciais de terceiros; exige alterar estado de outro projeto | ❌ **Rejeitada** |

### 8.3 Regra de ouro proposta

> **Cada produto tem seu banco, seu container e sua rede — e o ambiente de desenvolvimento nunca é o ambiente descartável.**
> O sanit (M2.10) e os testes (GRAF-INF-P1) permanecem ambientes **efêmeros e isolados**; o desenvolvimento persistente passa a existir em `infrastructure/dev/`, com nome, volume e rede próprios.

---

## 9. Estado do Git (registro da SPEC)

| Item | Valor |
|---|---|
| Repositório | `<repo>` |
| Branch | `main` (`main...origin/main` → **ahead 1**) |
| HEAD | `06ed875` — *feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)* |
| Remoto | `origin` → `https://github.com/douglasjones/grafica.git` |
| `git status --porcelain` | **42 entradas** — **6 `D`** (deleções já existentes, não feitas por esta tarefa), **13 `M`**, **23 `??`** |
| Stash | vazio |
| Alteração feita por esta tarefa | **apenas** `docs/reports/GRAF-INF-P2-diagnostico-ambientes.md` (novo) — nenhum commit, nenhum push, nenhum `git add` |
| Arquivos de infra/segredos tocados | **nenhum** |
| Confirmação | `git status` idêntico antes e depois da inspeção (mesma contagem, mesmas entradas) |

> Observação de higiene: as **6 deleções** e os **23 arquivos não rastreados** são estado **pré-existente** (registrado no GRAF-COR-CORE-P1 e no GRAF-INF-P1) e **não** foram provocados nem resolvidos nesta tarefa. Continuam pendentes de saneamento em tarefa própria — esta SPEC não autoriza commit.

---

## 10. Primeira ação segura recomendada e decisões pendentes

### 10.1 Primeira ação segura recomendada (**após** autorização)

**P2-A.1 (backup somente-leitura do `gpros_sanit`) + P2-A.3 (snapshot de configuração)**, nesta ordem, **sem tocar em nenhum recurso Docker**:

```
# (esboço — NÃO executar sem autorização)
mysqldump --single-transaction --routines --triggers --events \
  -h 127.0.0.1 ... (via socket dentro do container) gpros_sanit \
  > ~/.config/gpros-grafica-core/backups/gpros_sanit_<data>.sql
chmod 600 … ; shasum -a 256 …
```

Motivos de ser a primeira: (a) cria a rede de segurança que **todos** os passos seguintes exigem; (b) **não** interrompe serviço, **não** altera container/rede/volume; (c) **não** depende de decisão sobre qual banco será adotado; (d) é reversível e barata.

**Nesta execução (P2), nenhuma etapa A/B/C/D foi iniciada.** Aguardo autorização.

### 10.2 Decisões pendentes do Gerente (bloqueiam a continuação)

| # | Decisão | Opções |
|---|---|---|
| D-1 | Adotar **ALT-1** (banco dev dedicado novo — recomendada) ou **ALT-2** (promover o sanit)? | ALT-1 / ALT-2 |
| D-2 | O resíduo do ensaio M4.1 (1 cliente + 2 demandas) deve ser **preservado** ou pode ser descartado? | preservar (import em B.5) / descartar |
| D-3 | Autorizar a **P2-A.4** (`docker start` temporário do `gpros_mysql`, recurso de `gpros-crm-base`, só para leitura)? | autorizar / negar (registra-se “não verificável”) |
| D-4 | O backend de dev passa a ser **declarativo** em `infrastructure/dev/` (recomendado) ou continua em script fora do repositório? | declarativo / script |
| D-5 | Manter a porta `127.0.0.1:8099` para o backend (recomendado, não quebra o frontend) ou padronizar outra? | 8099 / outra (ajustar rewrite) |
| D-6 | Autorizar a execução de **P2-B/P2-C** (criação do ambiente dev + recriação do backend), com a janela de interrupção de ~1–2 min? | autorizar / aguardar |
| D-7 | Autorizar **P2-D** (`down` do sanit, sem `-v`) após C1–C6? | autorizar / manter ativo |

---

## 11. Evidências, limitações e conformidade com as restrições

### 11.1 Evidências objetivas coletadas (somente leitura)

| Evidência | Resultado |
|---|---|
| `docker inspect gpros_grafica_backend` | redes: `gpros_grafica_local`, `gpros_sanit_network`; env: `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`; binds `/tmp/m34/backend` e `~/.config/gpros-grafica-core`; porta `127.0.0.1:8099→8000`; `RestartPolicy=no`; **sem** `config_files` de Compose |
| `docker inspect gpros_sanit_mysql` | `Up (healthy)`, `RestartPolicy=no`, **nenhuma** porta publicada, volume `gpros_sanit_mysql_data`, projeto `gpros-grafica-sanit` |
| `docker inspect gpros_grafica_tests_mysql` | `Up (healthy)`, `PortBindings={}`, projeto `gpros-grafica-tests`, volume próprio |
| `docker network inspect gpros_sanit_network` | `internal=true`; **2 membros**: `gpros_sanit_mysql`, `gpros_grafica_backend` |
| `docker network inspect gpros_grafica_tests_network` | `internal=true`; **1 membro**: `gpros_grafica_tests_mysql` |
| `docker network inspect gpros_grafica_local` | **1 membro**: `gpros_grafica_backend` |
| `docker compose ls --all` | projetos: `gpros-grafica-sanit`, `gpros-grafica-tests`, `gpros-crm-base` (+ outros de clientes). **Não existe** projeto `gpros-grafica` criado por Compose |
| `docker volume ls` | `gpros_sanit_mysql_data` (215.7 MB), `gpros_grafica_tests_mysql_data` (215.4 MB), `gpros-crm-base_gpros_mysql_data` (231.9 MB, links=1), `gpros-crm-base_db_data` (215.1 MB, links=0). **Nenhum** volume `gpros-grafica_*` |
| `docker ps -a` (containers `gpros_*`) | `gpros_grafica_backend` (Up 24h), `gpros_sanit_mysql` (Up 26h), `gpros_grafica_tests_mysql` (Up 23m), `gpros_mysql`/`gpros_backend`/… (`Exited 137` desde 17/09/2026) |
| SQL `gpros_sanit` (leitura) | 32 tabelas; `migrations=60`; `companies=1`; `users=1`; `modules=19`; `clients=1`; `commercial_demands=2`; `audit_log=2`; `sessions=15`; `client_proposals=0`; `services=0` |
| SQL `gpros_grafica_tests` (leitura) | 32 tabelas; `migrations=60`; `companies=1`; `users=1`; `modules=19` |
| Varredura de consumidores | apenas `gpros_grafica_backend` referencia o sanit entre **todos** os containers do host (inclusive parados) |
| Scripts do launcher | `~/.config/gpros-grafica-core/local/{start_local.sh,start_backend.sh,stop_local.sh,README-local.md}` — único ponto que define o backend e aponta ao sanit |
| Frontend local | `node` em `127.0.0.1:3100` servindo `/tmp/m34/frontend` com rewrite para `127.0.0.1:8099` |
| `backend/database/migrations-core` | **60 arquivos** — casa exatamente com as 60 migrations aplicadas no sanit e nos testes |
| `backend/database/migrations` | **congelado** (herança; não executado por este produto, conforme SPEC M3.2 / `CoreMigrationPaths`) |
| `backend/.env.example` | traz o modelo de conexão local, sem segredos |

### 11.2 Limitações assumidas (declaradas, não escondidas)

1. **`gpros` (em `gpros_mysql`) não pôde ser inspecionado**: container parado, sem porta, volume fora do alcance do host, e iniciá-lo seria intervir em outro projeto. → pendência P2-A.4 (decisão D-3).
2. **O conteúdo exato do volume `gpros-crm-base_db_data` (órfão)** também não foi verificável, e está **fora do escopo**.
3. O relatório **não** afirma em nenhum ponto que o banco `gpros` tem ou não tem dados — apenas registra os indicadores indiretos (§5.2).
4. Nenhum teste de escrita/negócio foi executado no sanit (a SPEC autoriza apenas leitura).
5. As contagens refletem o **instante** da inspeção; `sessions` muda naturalmente com o uso.

### 11.3 Conformidade com as restrições da SPEC (§7)

| Restrição | Situação |
|---|---|
| “Não remover containers/redes/volumes sem autorização” | ✅ nenhum removido |
| “Não executar migrations/seeders sem autorização” | ✅ nenhum executado |
| “Não alterar configurações de outros projetos” | ✅ nenhuma alteração (inclusive em `gpros-crm-base`) |
| “Executar somente consultas de leitura” nos bancos | ✅ somente `SELECT`/`SHOW` |
| “Não copiar dados” | ✅ nenhuma cópia (backup fica para P2-A, com autorização) |
| “Não alterar módulos funcionais” | ✅ nenhum arquivo de aplicação tocado |
| “Não commitar/pushar/deployar” | ✅ nenhum commit/push |
| “Não interromper GRAF-INF-P1” | ✅ ambiente de testes intacto e isolado |

---

## 12. STOP — confirmação de encerramento desta etapa

- ✅ **Diagnóstico concluído** e documentado neste relatório.
- ⛔ **Nenhuma** etapa P2-A, P2-B, P2-C ou P2-D foi iniciada ou parcialmente executada.
- ⛔ **Nenhuma** migração, remoção, reconexão de rede, recriação de container, alteração de `.env`/Compose, escrita em banco, commit, push ou deploy.
- ⛔ **Nenhuma** intervenção em `gpros-crm-base`, nos ambientes de teste ou em qualquer outro projeto do host.
- ⛔ **Nenhum** arquivo de código de aplicação alterado — a regularização proposta é **exclusivamente de infraestrutura/configuração**.
- 🧭 **Próximo passo depende exclusivamente de autorização do Gerente** (§10.1 primeira ação: backup somente-leitura; §10.2 decisões D-1 a D-7).
- 🛠 **Ferramentas CodeGraph utilizadas:** `codegraph_explore` (2 consultas), `codegraph status`, `codegraph sync` — via **CLI** (`codegraph` 1.4.1), por indisponibilidade da ferramenta MCP `codegraph_explore` nesta sessão (contingência registrada em §0).

**FIM DO RELATÓRIO**
