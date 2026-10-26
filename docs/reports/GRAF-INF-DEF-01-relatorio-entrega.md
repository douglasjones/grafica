# GRAF-INF-DEF-01 — Infraestrutura Docker definitiva de desenvolvimento (relatório de entrega)

**Produto:** GPROS Gráfica (`02-products/gpros-grafica`)
**SPEC:** GRAF-INF-DEF-01 — infraestrutura Docker Compose definitiva de desenvolvimento
**Data:** 16/10/2026 · **Modo:** entrega de arquivos (sem ativação do ambiente)
**Ferramentas de análise:** CodeGraph (`codegraph explore` via CLI, tool MCP não exposta na sessão) + leitura direta + `docker compose config` / `nginx -t` / `git check-ignore`
**Resultado global:** **PASSOU** — 21/21 critérios verificados estaticamente (nenhum FALHOU);
ambiente **não ativado**, banco atual **intocado**, **nenhum commit** realizado.

---

## 1. Identificação, objetivo e escopo

**Objetivo.** Entregar, versionada no repositório, a infraestrutura Docker Compose **definitiva**
do ambiente de desenvolvimento do GPROS Gráfica: projeto Compose isolado, sete serviços
(frontend, backend, nginx, mysql, redis, worker, scheduler), banco de dados próprio com volume
persistente exclusivo, código do repositório montado diretamente e entrada HTTP única — sem
depender de launcher externo, sem cópia de código em `/tmp` e sem bridge de API no host.

**Dentro do escopo desta entrega**

- criação de `infrastructure/dev/` (Compose, configuração Nginx, entrypoints, molde de variáveis,
  `.gitignore`, README de operação);
- validação **estática** do que foi criado (`docker compose config`, `nginx -t`, sintaxe dos
  scripts, isolamento de nomes/volumes/redes, ausência de credencial no repositório);
- relatório de conformidade e plano de ativação sem perda de dados.

**Fora do escopo (proibido pela SPEC §9 nesta etapa)**

- subir/ativar containers deste ambiente;
- parar, alterar ou remover o ambiente atual (`gpros_grafica_backend`, `gpros_sanit_mysql`,
  `gpros_grafica_tests_mysql` e o dev server na porta 3100);
- migrar, copiar, importar ou exportar dado de banco;
- executar `git add`, `git commit` ou `git push` (nada foi adicionado ao índice);
- alterar qualquer arquivo preexistente do produto (a entrega é **somente aditiva**).

---

## 2. Estado de partida (inventariado antes da escrita)

| Item | Situação encontrada | Implicação para a entrega |
|---|---|---|
| `docker-compose.yml` (raiz) | Compose herdado do projeto de origem: `db`/`app`/`frontend`/`nginx`, `.env.example` com `DB_HOST=db` | intocado; a nova infra o substitui **apenas** para este produto, em `infrastructure/dev/` |
| Ambiente local atual | `~/.config/gpros-grafica-core/local/`: backend em `gpros_grafica_backend` (`php artisan serve`, 127.0.0.1:8099, banco `gpros_sanit`), frontend `next dev` no host (127.0.0.1:3100) e `local-api-bridge.cjs` (preload `NODE_OPTIONS`) encaminhando `/api/v1/*` para 8099 | o novo desenho entrega a mesma origem por **nginx**; o bridge e o launcher externos deixam de ser necessários — **sem removê-los nesta etapa** |
| Ambientes paralelos | `infrastructure/sanitization/` (banco descartável `gpros_sanit`, rede interna, sem porta publicada) e `infrastructure/tests/` (`gpros_grafica_tests_mysql`, GRAF-INF-P1) | preservados integralmente; o novo Compose não compartilha rede, volume nem container |
| Imagens do produto | `backend/Dockerfile` (php:8.3-fpm + pdo_mysql/mbstring/exif/pcntl/bcmath/gd + phpredis + composer, `CMD php-fpm`), `frontend/Dockerfile` (node:18-alpine, `npm run dev`) | **reutilizadas** pelo novo Compose (nenhuma imagem duplicada) |
| Configuração php-fpm | `backend/docker/php-fpm-overrides.conf` (pm dynamic 20/4/2/8, `max_requests=500`); `listen` não sobrescrito → permanece `9000` (default `zz-docker.conf` da imagem php:8.3-fpm) | NGINX fala FastCGI com `backend:9000` |
| Nginx existente | `nginx/default.conf` (raiz, herança) com `try_files`/`fastcgi` para `/api/` | conceito reaproveitado em `infrastructure/dev/nginx/default.conf`, ampliado para frontend + API na mesma origem |
| `.env` do backend | `backend/.env` **não existe** | todo o ambiente vem do Compose — não há risco de apontar para outro banco |
| Portas em uso no host | 3100 (dev server Next), 8099 (container backend local); 8090 **livre** | porta padrão do novo ambiente = 8090, sem conflito |
| Rede/volumes Docker do dev | não existiam | nada foi criado durante a entrega |

---

## 3. Arquitetura entregue

Arquivos criados (7, todos novos; **nenhum arquivo preexistente foi modificado**):

| Arquivo | Função |
|---|---|
| `infrastructure/dev/docker-compose.dev.yml` | projeto `gpros-grafica-dev`: 7 serviços, 1 rede, 4 volumes, 1 porta publicada |
| `infrastructure/dev/nginx/default.conf` | entrada HTTP única: `/api/*` e `/up` → Laravel (FastCGI `backend:9000`); `/` → Next.js (`frontend:3000`, com `Upgrade`/`Connection` para o websocket de HMR) |
| `infrastructure/dev/docker/backend-entrypoint.sh` | garante `vendor/` e diretórios de escrita com permissão para `www-data`; **não** roda migrate/seed/cache |
| `infrastructure/dev/docker/frontend-entrypoint.sh` | garante `node_modules` Linux no volume; **não** instala pacote novo nem roda build |
| `infrastructure/dev/env.example` | molde de `DEV_MYSQL_ROOT_PASSWORD`, `DEV_MYSQL_APP_PASSWORD`, `DEV_APP_KEY`, `DEV_HTTP_PORT` (sem valores) |
| `infrastructure/dev/.gitignore` | bloqueia `.env`/`env.dev`/segredos/artefatos e preserva `env.example` |
| `infrastructure/dev/README.md` | arquitetura, isolamento, credenciais, operação, banco manual, decisões, diagnóstico |

**Serviços**

| Serviço | Container | Origem | Porta publicada |
|---|---|---|---|
| `nginx` | `gpros_grafica_dev_nginx` | `nginx:alpine` | `127.0.0.1:8090 → 80` (**única do ambiente**) |
| `backend` | `gpros_grafica_dev_backend` | build `backend/Dockerfile` (tag `gpros-grafica-dev-backend:local`) | — (FastCGI 9000 interno) |
| `frontend` | `gpros_grafica_dev_frontend` | build `frontend/Dockerfile` (tag `gpros-grafica-dev-frontend:local`) | — (3000 interno) |
| `worker` | `gpros_grafica_dev_worker` | imagem do backend | — |
| `scheduler` | `gpros_grafica_dev_scheduler` | imagem do backend | — |
| `mysql` | `gpros_grafica_dev_mysql` | `mysql:8.0` | **sem `ports:`** |
| `redis` | `gpros_grafica_dev_redis` | `redis:7-alpine` | **sem `ports:`** |

**Rede e volumes** (nomes globais fixos, todos rotulados com
`com.gpros.projeto=gpros-grafica`, `com.gpros.ambiente=desenvolvimento`,
`com.gpros.etapa=GRAF-INF-DEF-01`, `com.gpros.projeto-compose=gpros-grafica-dev`):

- rede `gpros_grafica_dev_network` (bridge);
- volumes `gpros_grafica_dev_mysql_data` (persistente), `gpros_grafica_dev_backend_vendor`,
  `gpros_grafica_dev_frontend_node_modules`, `gpros_grafica_dev_frontend_next`.

**Montagens diretas do repositório:** `backend/` → `/var/www/html` (backend, worker e scheduler
em leitura/escrita; nginx em **read-only**, apenas para o front controller) e `frontend/` → `/app`.
`vendor`, `node_modules` e `.next` ficam em volumes nomeados Linux, para que o bind mount não
exponha artefatos compilados para macOS/darwin.

**Comandos efetivos dos serviços**

- `backend`: `php-fpm`
- `worker`: `php artisan queue:work database --sleep=3 --tries=3 --timeout=90`
  (coerente com `QUEUE_CONNECTION=database`)
- `scheduler`: `php artisan schedule:work` (comando nativo do Laravel 11.51, no lugar do laço
  `while true; sleep 60` do Compose legado da raiz)
- `frontend`: `npm run dev -- --hostname 0.0.0.0 --port 3000` (script `next dev --turbo`)

**Paridade de ambiente com o local já validado** (origem: `start_backend.sh`):
`APP_ENV=local`, `APP_DEBUG=true`, `APP_TIMEZONE=America/Sao_Paulo`,
`SECURITY_FORCE_HTTPS=false`, `SECURITY_LOGIN_RATE_LIMIT_PER_MINUTE=30`,
`CACHE_STORE=database`, `SESSION_DRIVER=database`, `QUEUE_CONNECTION=database`,
`LOG_CHANNEL=stderr`, `LOG_LEVEL=debug`, `REDIS_CLIENT=phpredis`.
Mudanças conscientes: `APP_URL` passa a ser `http://127.0.0.1:8090` (origem única do nginx;
antes `:3100` do frontend) e `DB_*` aponta para o banco próprio `gpros_grafica_dev`.

**Credenciais:** apenas por `--env-file` externo ao repositório
(`$HOME/.config/gpros-grafica-core/dev/env.dev`, modo 0600). Os serviços usam
`${DEV_…:?mensagem}`: sem valor ou com valor vazio, a subida aborta antes de criar qualquer
container — não existe senha padrão nem fallback.

---

## 4. Conformidade com os critérios da SPEC

| # | Critério (SPEC GRAF-INF-DEF-01) | Evidência | Resultado |
|---|---|---|---|
| 1 | §3.1 frontend Next.js em container, com hot reload | serviço `frontend` (build `frontend/Dockerfile`), `npm run dev --hostname 0.0.0.0 --port 3000`, `WATCHPACK_POLLING`/`CHOKIDAR_USEPOLLING`, `NODE_ENV=development` | **PASSOU** |
| 2 | §3.2 backend Laravel em container, com o código do repositório montado | serviço `backend` (`php-fpm`), bind `../../backend:/var/www/html` | **PASSOU** |
| 3 | §3.3 nginx como entrada única do frontend **e** da API | serviço `nginx`; `/api/` e `/up` → FastCGI `backend:9000`; `/` → `frontend:3000` | **PASSOU** |
| 4 | §3.4 MySQL próprio, sem porta publicada, volume persistente exclusivo | `mysql` sem chave `ports:`; volume `gpros_grafica_dev_mysql_data:/var/lib/mysql`; `MYSQL_DATABASE`/`MYSQL_USER` = `gpros_grafica_dev` | **PASSOU** |
| 5 | §3.5 Redis como serviço interno, sem porta publicada | `redis:7-alpine`, sem `ports:`, acessível por `redis:6379` na rede do projeto | **PASSOU** |
| 6 | §3.6 worker de filas, sem porta | `worker` com `queue:work database`, sem `ports:` | **PASSOU** |
| 7 | §3.7 scheduler | `scheduler` com `php artisan schedule:work`, sem `ports:` | **PASSOU** |
| 8 | §4.1 código montado **direto** do repositório (sem cópia em `/tmp`, sem código congelado) | bind mounts `backend/` e `frontend/`, resolvidos em `docker compose config` como o caminho absoluto do repositório | **PASSOU** |
| 9 | §4.2 imagens/Dockerfiles necessários | reuso de `backend/Dockerfile` e `frontend/Dockerfile` (tags `gpros-grafica-dev-*:local`); nenhuma duplicação de instalação de extensões | **PASSOU** |
| 10 | §4.3 nenhum dado/seed/import automático | nenhum script de init montado no `mysql`; nenhum `db:seed`/import nos entrypoints | **PASSOU** |
| 11 | §4.4 nenhuma migration automática | `backend-entrypoint.sh` só prepara `vendor`/`storage` e faz `exec "$@"` | **PASSOU** |
| 12 | §4.6 não usar o `docker-compose.yml` legado da raiz | arquivo legado intocado e não referenciado; caminho oficial é `infrastructure/dev/docker-compose.dev.yml` | **PASSOU** |
| 13 | §4.8 versionar a infraestrutura em `infrastructure/dev/` | 7 arquivos novos em `git ls-files --others --exclude-standard infrastructure/dev/` | **PASSOU** |
| 14 | §4.9 nenhuma credencial versionada; molde + arquivo externo | `env.example` sem valores; `${DEV_…:?}` aborta a subida; `.gitignore` local bloqueia `.env`/`env.dev` | **PASSOU** |
| 15 | §4.11 entrypoints apenas com preparação de runtime | `backend-entrypoint.sh` (vendor + permissões de `storage`/`bootstrap/cache`) e `frontend-entrypoint.sh` (node_modules no volume) | **PASSOU** |
| 16 | §4.12 nenhum commit/push nesta etapa | nenhum `git add`/`commit`/`push` executado; entrega apenas no working tree | **PASSOU** |
| 17 | §5 banco próprio com volume exclusivo e inicialização manual | `gpros_grafica_dev` em volume próprio; inicialização documentada como passo manual autorizado (`gpros:provision-core`/`migrate`) | **PASSOU** |
| 18 | §5 preservação do banco atual (`gpros_sanit`) | nenhum comando executado contra `gpros_sanit_mysql`/`gpros_sanit`; caminho de import manual documentado no README | **PASSOU** |
| 19 | Isolamento total de nomes (sem herança do projeto-base) | projeto `gpros-grafica-dev`; containers/rede/volumes com prefixo `gpros_grafica_dev_`; busca por `gpros-crm`, `gpros_sanit`, `gpros_mysql_data`, `gpros_grafica_local` no config resolvido: **nenhuma ocorrência** | **PASSOU** |
| 20 | Configuração válida e verificável estaticamente | `docker compose config` → `EXIT=0`; `nginx -t` em container descartável → *syntax is ok / test is successful* | **PASSOU** |
| 21 | Ambiente **não ativado** nesta etapa | `docker ps -a --filter name=gpros_grafica_dev` → vazio; nenhuma rede/volume `gpros_grafica_dev_*` criada; ambiente atual (8099/3100, `gpros_sanit_mysql`) permanece em execução | **PASSOU** |

**Total: 21 PASSOU · 0 FALHOU.**

---

## 5. Validações executadas (comandos e resultados reais)

| Comando | Resultado |
|---|---|
| `docker compose -f infrastructure/dev/docker-compose.dev.yml config` (com `DEV_*` de teste) | `EXIT=0` — 7 serviços (`mysql`, `redis`, `scheduler`, `worker`, `backend`, `frontend`, `nginx`) e 4 volumes |
| `docker compose … config \| grep -c host_ip` | `1` → **apenas** `127.0.0.1:8090 → 80` (nginx) |
| `docker compose … config \| grep -E 'gpros-crm\|gpros_sanit\|gpros_mysql_data\|gpros_grafica_local'` | nenhuma ocorrência |
| `docker compose … config --volumes` | `gpros_grafica_dev_mysql_data`, `gpros_grafica_dev_backend_vendor`, `gpros_grafica_dev_frontend_node_modules`, `gpros_grafica_dev_frontend_next` |
| `docker compose … config` **sem** as variáveis `DEV_*` | `EXIT=1` + *“required variable DEV_MYSQL_APP_PASSWORD is missing a value: … crie o arquivo de segredos”* |
| `docker compose … config` com `DEV_*` **vazias** | `EXIT=1` — mesma mensagem: **vazio também aborta** |
| `docker run --rm --network none -v …/nginx/default.conf:/etc/nginx/conf.d/default.conf:ro nginx:alpine nginx -t` (descartável, sem `up`) | *nginx: the configuration file /etc/nginx/nginx.conf syntax is ok* / *test is successful* |
| `sh -n infrastructure/dev/docker/*.sh` | `SINTAXE-SH-OK` (ambos os entrypoints) |
| `git ls-files --others --exclude-standard infrastructure/dev/` | 7 arquivos (Compose, nginx, 2 entrypoints, `env.example`, `README.md`, `.gitignore`) |
| `git check-ignore infrastructure/dev/env.dev` / `.env` | ignorados pelas regras locais (`.gitignore:11` e `.gitignore:9`) |
| `git check-ignore infrastructure/dev/env.example` | `EXIT=1` + com `-v`: `infrastructure/dev/.gitignore:13:!/env.example` → **não ignorado** (molde versionável) |
| `git add -n infrastructure/dev/` (dry-run, **não** adiciona nada) | os 7 arquivos seriam versionáveis — inclusive `env.example`; nenhum `.env`/`env.dev` aparece na lista |
| `git status --porcelain infrastructure/dev` | `?? infrastructure/dev/` (novo, não rastreado) |
| `docker ps -a --filter name=gpros_grafica_dev` / `docker network ls --filter name=gpros_grafica_dev` / `docker volume ls --filter name=gpros_grafica_dev` | todos vazios |
| `lsof -nP -iTCP:8090 -sTCP:LISTEN` | `8090 LIVRE` |
| `lsof -nP -iTCP:3100` e `-iTCP:8099` | `node` (3100) e `com.docke` (8099) — **ambiente atual intacto** |
| `docker ps --format '{{.Names}}'` | `gpros_grafica_backend`, `gpros_grafica_tests_mysql`, `gpros_sanit_mysql` — nenhum parado/alterado |
| Premissas citadas nos arquivos | `frontend/services/api.ts:17` → `baseURL: '/api/v1'`; `backend/bootstrap/app.php:18` → `health: '/up'`; `backend/routes/api.php:7` → `GET /v1/health`; Laravel `v11.51.0` com `schedule:work` (`Illuminate/Console/Scheduling/ScheduleWorkCommand.php`); `ProvisionCoreCommand` com `ALLOWED_ENVIRONMENTS = ['local','development','testing']`; `NEXT_PUBLIC_API_URL` não é lido por nenhum arquivo do frontend |
| Imagens na ativação | `nginx:alpine`, `redis:7-alpine`, `mysql:8.0` **em cache local**; `php:8.3-fpm`, `node:18-alpine`, `composer:latest` **ausentes** (serão baixadas no primeiro build) |

---

## 6. Riscos, limitações e desvios conscientes

| # | Ponto | Avaliação / mitigação |
|---|---|---|
| R1 | Escrita em `storage/` e `bootstrap/cache` por `www-data` em bind mount do macOS | mitigação já embutida: `chmod -R a+rwX` no entrypoint (`X` maiúsculo **não** liga o bit de execução de arquivo regular, portanto `git status` continua limpo). Se o compartilhamento de arquivos do Docker Desktop emular parcialmente o `chmod`, o caminho de escape é `user: root` no serviço ou `php artisan serve` — diagnosticado no README |
| R2 | Primeira subida tem custo alto (build das imagens + cópia dos volumes nomeados + primeiro boot do Next) | esperado; `backend` depende de `mysql`/`redis` saudáveis e o `frontend` compila no primeiro acesso. Não é defeito de configuração |
| R3 | `php:8.3-fpm`, `node:18-alpine` e `composer:latest` não estão em cache | a ativação exige rede para o build (`composer install --no-dev` roda na imagem) |
| R4 | `docker compose down -v` apagaria o banco | documentado em destaque no README; proibido fora de procedimento autorizado |
| R5 | Hot reload por polling (necessário em macOS) consome mais CPU | pode ser removido (`WATCHPACK_POLLING`/`CHOKIDAR_USEPOLLING`) se o ambiente provar que os eventos de FS atravessam o bind mount |
| R6 | Fila: `QUEUE_CONNECTION=database` e `queue:work database` | trocar para Redis exige alterar **os dois** pontos (documentado no Compose e no README) |
| R7 | `APP_URL` muda de `:3100` para `:8090` | afeta apenas URLs geradas pelo Laravel; a origem única passa a ser o nginx — coerente com o objetivo da SPEC |
| R8 | Durante a validação do `nginx -t`, um container descartável `nginx:alpine` foi executado e um *pull* de `php:8.3-fpm` foi iniciado e interrompido | nenhum container/imagem/rede/volume **do ambiente** foi criado; o cache de camadas eventualmente baixado apenas acelera a ativação futura |
| Desvio 1 | Não foram criados Dockerfiles novos para o dev | os Dockerfiles do produto já instalam PHP 8.3 + extensões e Node 18; duplicá-los criaria divergência. O que é específico do dev (entrypoints, volumes, comando) ficou no Compose e nos scripts |
| Desvio 2 | `restart: "no"` em todos os serviços | decisão conservadora: nada sobe sozinho; quem opera o ambiente o ativa explicitamente. Para uso diário, `restart: unless-stopped` pode ser aplicado só ao `mysql` via override local |
| Desvio 3 | TLS/443 e `client_max_body_size` não configurados | fora do escopo da SPEC (§3.3 define entrada HTTP única em desenvolvimento); observação registrada para a próxima etapa, caso uploads grandes apareçam |
| Desvio 4 | O launcher externo `~/.config/gpros-grafica-core/local/` **não** foi removido | a SPEC proíbe alterar o ambiente atual nesta etapa; o novo desenho apenas **elimina a necessidade** dele (o bridge `local-api-bridge.cjs` deixa de ser necessário porque a API passa a ser servida na mesma origem pelo nginx) |

---

## 7. Plano de ativação (etapa futura, autorizada separadamente) e situação de parada

### 7.1 Pré-requisitos da ativação

1. Criar o arquivo de segredos **fora** do repositório:

   ```sh
   mkdir -p "$HOME/.config/gpros-grafica-core/dev"
   cp infrastructure/dev/env.example "$HOME/.config/gpros-grafica-core/dev/env.dev"
   # preencher as 4 variáveis e proteger:
   chmod 600 "$HOME/.config/gpros-grafica-core/dev/env.dev"
   ```

   `DEV_APP_KEY` deve ser um `base64:` válido (`php artisan key:generate --show` ou
   `openssl rand -base64 32`).

2. (Recomendado) Snapshot lógico do banco atual **antes** de qualquer operação de banco,
   sem tocar no original:

   ```sh
   docker exec gpros_sanit_mysql mysqldump -uroot -p"$SANIT_PWD" --single-transaction gpros_sanit \
     > /tmp/gpros_sanit_snapshot_$(date +%Y%m%d_%H%M).sql
   ```

### 7.2 Sequência de subida (quando autorizado)

```sh
cd infrastructure/dev
ENVF="$HOME/.config/gpros-grafica-core/dev/env.dev"

# 1) validação estática (não cria nada)
docker compose --env-file "$ENVF" -p gpros-grafica-dev config -q

# 2) build das imagens do produto (reuso dos Dockerfiles; requer rede na 1ª vez)
docker compose --env-file "$ENVF" -p gpros-grafica-dev build backend frontend

# 3) infraestrutura de dados primeiro
docker compose --env-file "$ENVF" -p gpros-grafica-dev up -d mysql redis
docker compose --env-file "$ENVF" -p gpros-grafica-dev ps      # aguardar mysql/redis "healthy"

# 4) aplicação
docker compose --env-file "$ENVF" -p gpros-grafica-dev up -d backend worker scheduler frontend nginx
```

### 7.3 Inicialização do banco (passo manual, explícito)

```sh
# provisionamento de desenvolvimento (idempotente; roda só em local/development/testing)
docker compose --env-file "$ENVF" -p gpros-grafica-dev exec backend php artisan gpros:provision-core

# schema do produto (migrations-core é o caminho oficial de migrations)
docker compose --env-file "$ENVF" -p gpros-grafica-dev exec backend php artisan migrate --force
```

Se for necessário reaproveitar dados de desenvolvimento, o import é manual e opcional:

```sh
docker compose --env-file "$ENVF" -p gpros-grafica-dev exec -T mysql \
  mysql -uroot -p"$DEV_MYSQL_ROOT_PASSWORD" gpros_grafica_dev < /tmp/gpros_sanit_snapshot_XXXX.sql
```

### 7.4 Verificação funcional

```sh
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8090/up          # 200
curl -sS http://127.0.0.1:8090/api/v1/health                                # JSON do produto
open http://127.0.0.1:8090                                                  # frontend via nginx
```

Somente **após** essa verificação o ambiente legado (8099/3100) pode ser desligado pelos
scripts `~/.config/gpros-grafica-core/local/stop_*.sh` — decisão fora do escopo desta entrega.

### 7.5 Parada e rollback

```sh
docker compose --env-file "$ENVF" -p gpros-grafica-dev stop      # desliga, preserva dados
docker compose --env-file "$ENVF" -p gpros-grafica-dev down      # remove containers/rede, preserva volumes
# NUNCA usar: docker compose down -v   (apaga o volume do banco)
```

### 7.6 O que **não** foi feito nesta entrega (SPEC §9)

- nenhum container do ambiente foi criado ou iniciado (`docker ps -a` filtrado: vazio);
- nenhuma rede ou volume `gpros_grafica_dev_*` foi criado;
- o ambiente atual (backend 8099, frontend 3100, `gpros_sanit_mysql`, `gpros_grafica_tests_mysql`)
  segue em execução, sem alteração;
- nenhum dado foi migrado, copiado, importado ou exportado; nenhuma migration foi executada;
- nenhum arquivo preexistente do repositório foi modificado — a entrega é 100% aditiva
  (7 arquivos novos em `infrastructure/dev/` + este relatório);
- nenhum `git add`, `git commit` ou `git push` foi executado.

## 8. Conclusão

A infraestrutura definitiva de desenvolvimento está **entregue e validada estaticamente**,
conformidade **21/21 (PASSOU)** com os critérios da SPEC GRAF-INF-DEF-01. O ambiente está
pronto para ativação controlada, com banco próprio e persistente, credenciais fora do
repositório, isolamento total do ambiente atual e inicialização de dados estritamente manual.
A execução (`up`), a migração de dados e o commit permanecem **bloqueados por decisão de
escopo** até autorização explícita.
