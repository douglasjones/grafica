# GPROS Gráfica — Infraestrutura Docker definitiva de desenvolvimento

**SPEC:** GRAF-INF-DEF-01 · **Escopo:** ambiente de desenvolvimento oficial do produto
**Status:** arquivos versionados; **ambiente NÃO ativado** (nenhum container subiu — ver §9 da SPEC)

Este diretório contém a infraestrutura **definitiva** do GPROS Gráfica: um único
projeto Docker Compose (`gpros-grafica-dev`) com banco de dados próprio, código do
repositório montado diretamente e uma entrada HTTP única.

---

## 1. Arquitetura

| Serviço | Container | Imagem | Porta publicada | Papel |
|---|---|---|---|---|
| `nginx` | `gpros_grafica_dev_nginx` | `nginx:alpine` | `127.0.0.1:${DEV_HTTP_PORT:-8090} → 80` | **Entrada única** HTTP: `/api/*` → Laravel (FastCGI), `/up` → saúde do Laravel, `/` → Next.js |
| `backend` | `gpros_grafica_dev_backend` | `gpros-grafica-dev-backend:local` (build de `backend/Dockerfile`) | — | Laravel 11 via `php-fpm` (FastCGI em `backend:9000`) |
| `frontend` | `gpros_grafica_dev_frontend` | `gpros-grafica-dev-frontend:local` (build de `frontend/Dockerfile`) | — | Next.js 14 em modo desenvolvimento (`npm run dev`, hot reload) |
| `worker` | `gpros_grafica_dev_worker` | mesma imagem do `backend` | — | `php artisan queue:work database` |
| `scheduler` | `gpros_grafica_dev_scheduler` | mesma imagem do `backend` | — | `php artisan schedule:work` |
| `mysql` | `gpros_grafica_dev_mysql` | `mysql:8.0` | **nenhuma** | Banco de desenvolvimento do produto (`gpros_grafica_dev`) |
| `redis` | `gpros_grafica_dev_redis` | `redis:7-alpine` | **nenhuma** | Serviço interno (cache/fila opcional) |

**Rede:** `gpros_grafica_dev_network` (bridge, nome fixo).
**Volumes:** `gpros_grafica_dev_mysql_data` (persistente), `gpros_grafica_dev_backend_vendor`,
`gpros_grafica_dev_frontend_node_modules`, `gpros_grafica_dev_frontend_next`.
`mysql`, `redis`, `backend`, `worker` e `scheduler` **não publicam porta**: são
inalcançáveis a partir do host (isolamento por ausência de publicação).

### Código montado direto do repositório

| Caminho no host | Destino | Serviços | Modo |
|---|---|---|---|
| `backend/` | `/var/www/html` | `backend`, `worker`, `scheduler` | leitura/escrita |
| `backend/` | `/var/www/html` | `nginx` | **read-only** (só para o front controller) |
| `frontend/` | `/app` | `frontend` | leitura/escrita |

Não existe cópia de código em `/tmp`, nem imagem que “congele” a aplicação: o
container serve exatamente o arquivo presente no repositório.

`backend/vendor` e `frontend/node_modules` ficam em volumes nomeados Linux justamente
para que o bind mount não exponha artefatos compilados para macOS/darwin. O mesmo vale
para `frontend/.next`.

---

## 2. Isolamento

Nada é compartilhado com outros projetos do host:

- projeto Compose: `gpros-grafica-dev` (nenhum `gpros-crm-base`);
- containers: prefixo `gpros_grafica_dev_`;
- rede: `gpros_grafica_dev_network` (não usa `gpros_sanit_network`, `gpros_grafica_tests_network` nem `gpros_grafica_local`);
- volumes: prefixo `gpros_grafica_dev_` (não usa `gpros_mysql_data` nem volumes do sanit/testes);
- todos os recursos levam os rótulos `com.gpros.projeto=gpros-grafica`,
  `com.gpros.ambiente=desenvolvimento`, `com.gpros.etapa=GRAF-INF-DEF-01`;
- `restart: "no"` em **todos** os serviços: nada sobe sozinho após reinício da máquina
  ou do Docker Desktop.

Ambientes independentes que continuam existindo e **não** são afetados:

- `infrastructure/sanitization/` — banco descartável `gpros_sanit` (M2.10-C), usado pelo
  ambiente local anterior;
- `infrastructure/tests/` — suites de teste (GRAF-INF-P1);
- `docker-compose.yml` da raiz — herança do projeto de origem, **não usar** neste produto.

---

## 3. Credenciais (fora do repositório)

Nenhuma credencial é versionada. O arquivo real vive fora do repositório e é passado
com `--env-file`:

```bash
mkdir -p "$HOME/.config/gpros-grafica-core/dev" && chmod 700 "$HOME/.config/gpros-grafica-core/dev"
cp infrastructure/dev/env.example "$HOME/.config/gpros-grafica-core/dev/env.dev"
chmod 600 "$HOME/.config/gpros-grafica-core/dev/env.dev"
# preencher DEV_MYSQL_ROOT_PASSWORD, DEV_MYSQL_APP_PASSWORD, DEV_APP_KEY
```

`DEV_APP_KEY`: **reutilize** a APP_KEY durável do ambiente local
(`~/.config/gpros-grafica-core/local/app_key.txt`) para que dados cifrados de um
eventual banco importado continuem legíveis. Gere uma chave nova apenas para banco vazio.

Se qualquer variável obrigatória estiver ausente **ou vazia**, o Compose aborta antes de
criar qualquer container (não existe senha padrão nem fallback): os serviços usam
`${DEV_...:?mensagem}`.

---

## 4. Operação

> Nada nesta seção deve ser executado sem autorização explícita (SPEC §9).

Para encurtar os comandos, defina (o caminho do `--env-file` fica fora do repositório):

```bash
export DC="docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml --env-file $HOME/.config/gpros-grafica-core/dev/env.dev"
```

**Subir (ativar) — caminho PADRONIZADO (SPEC GRAF-INFRA-01-B):**

```bash
infrastructure/dev/dev-up.sh            # equivale a `$DC up -d`
infrastructure/dev/dev-up.sh --build    # argumentos extras vao para `up`
```

DEV e TESTE são **mutuamente exclusivos**. Antes de subir, o script verifica se o
ambiente de testes (`gpros-grafica-tests` / `gpros_grafica_tests_mysql`) está ativo
e, se estiver, **recusa** a subida **sem parar nenhum container**; o caminho inverso
(DEV no ar) é recusado por `infrastructure/tests/run-suites.sh`. Use
`GPROS_DEV_ENV_FILE` para apontar outro env-file. O comando direto `$DC up -d`
continua válido para inspeção, mas **não** aplica a recusa — use o script.

**Estado:** `$DC ps`
**Logs:** `$DC logs -f nginx backend frontend`
**Validar a configuração sem subir nada:** `$DC config`

**Comandos dentro dos containers (sem instalar nada no host):**

```bash
$DC exec backend php artisan <comando>
$DC exec backend composer <comando>
$DC exec frontend npm run <script>
$DC exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "SHOW DATABASES"'
```

**Parar preservando dados:** `$DC stop`
**Remover containers e rede preservando volumes:** `$DC down`

> **NUNCA** use `down -v` fora de um procedimento de descarte autorizado: isso apaga o
> volume `gpros_grafica_dev_mysql_data` e, com ele, o banco de desenvolvimento.

**URL depois de ativado:** `http://127.0.0.1:8090` — frontend na raiz, API em
`http://127.0.0.1:8090/api/v1/health`.

---

## 5. Banco de dados: inicialização é passo MANUAL

Na primeira subida o MySQL cria o host: o banco `gpros_grafica_dev`, o usuário
`gpros_grafica_dev` e as senhas do arquivo de segredos — **e nada mais**. Nenhum script
de inicialização é montado, nenhum dump é importado e nenhuma migration roda
automaticamente (SPEC §4.3/§4.4/§5).

Inicialização do schema (executar **somente** com autorização, e **somente** depois de o
ambiente estar de pé):

```bash
# provisionamento do núcleo (bloqueado fora de local/development/testing)
$DC exec backend php artisan gpros:provision-core

# ou, se o objetivo for apenas o schema versionado:
$DC exec backend php artisan migrate --force
```

### Preservação do banco atual (`gpros_sanit`)

O banco `gpros_sanit` do ambiente local anterior **não é tocado** por esta
infraestrutura: ele vive em outro container (`gpros_sanit_mysql`), em outra rede e em
outro volume, e continua acessível pelo launcher atual. Se houver necessidade de levar
dados para o banco novo, o caminho é **manual e autorizado**: dump do `gpros_sanit`
(ver `docs/reports/GRAF-INF-P2-A-backup-preservacao.md`) e importação explícita no
container `gpros_grafica_dev_mysql`. Nenhuma etapa disso é automática.

---

## 6. Decisões de configuração (conscientes)

| Tema | Decisão | Motivo |
|---|---|---|
| Imagens | reutilizar `backend/Dockerfile` e `frontend/Dockerfile` do produto | evita duplicar Dockerfile/instalação de extensões; o que muda no dev fica no Compose e nos entrypoints |
| `vendor` / `node_modules` | volumes nomeados Linux | bind mount esconderia os artefatos da imagem e o host é macOS |
| `restart` | `"no"` em todos | nenhum serviço sobe sozinho; ativação sempre explícita |
| Fila | `QUEUE_CONNECTION=database` + `queue:work database` | paridade com o ambiente validado; Redis continua disponível para troca consciente (mudar nos dois lugares) |
| Scheduler | `php artisan schedule:work` | comando nativo do Laravel 11, no lugar do laço `sleep 60` do compose legado |
| `APP_URL` | `http://127.0.0.1:${DEV_HTTP_PORT:-8090}` | agora a origem única é o nginx (antes: `:3100` do frontend) |
| `LOG_CHANNEL` | `stderr` | logs dos containers visíveis em `docker compose logs` |
| TLS/443 | fora do escopo | SPEC §3.3 define entrada HTTP única em desenvolvimento |
| `mysql` acessível do host | não publicar porta; usar `exec`/override temporário | isolamento por ausência de publicação |

---

## 7. Diagnóstico rápido

| Sintoma | Verificar |
|---|---|
| Subida aborta com “nao definida” | `DEV_MYSQL_ROOT_PASSWORD`, `DEV_MYSQL_APP_PASSWORD`, `DEV_APP_KEY` no `--env-file` (vazio conta como ausente) |
| `backend` reinicia/`502` no nginx | `$DC logs backend`; volume `gpros_grafica_dev_backend_vendor` vazio → o entrypoint roda `composer install` |
| Página em branco / erro 500 no Next | `$DC logs frontend`; primeiro boot pode levar minutos (`npm ci` + compilação) |
| `Permission denied` em `storage/logs` | `$DC exec backend sh -c 'chmod -R a+rwX storage bootstrap/cache'` |
| Mudança de código não reflete | hot reload depende de `WATCHPACK_POLLING`/`CHOKIDAR_USEPOLLING` (já definidos); confirmar `$DC logs frontend` |
| Porta 8090 ocupada | `lsof -nP -iTCP:8090 -sTCP:LISTEN` e ajustar `DEV_HTTP_PORT` no `--env-file` |
