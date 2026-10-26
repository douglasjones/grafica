# GRAF-COM-01-R1 — Relatório de STOP (recuperação do ambiente de desenvolvimento)

**Data:** 20/10/2026
**Executor:** Cline (Skill `senior-fullstack-developer`)
**Ação solicitada:** restabelecer acesso a `http://127.0.0.1:8090/login` e validar o módulo de Clientes (GRAF-COM-01)
**Resultado:** **STOP** — condição de parada prevista na SPEC atingida (erros de I/O persistentes / intervenção global no Docker necessária)
**Escopo:** nenhuma alteração de código, dados, containers ou volumes foi executada

---

## 1. Ambiente

| Item | Valor |
|---|---|
| Host | macOS 26.7.1 (build 25G241) |
| Docker Desktop | 4.62.0 (cliente e servidor 29.2.1, storage `overlayfs`, image store `containerd`) |
| Projeto Compose | `gpros-grafica-dev` (`infrastructure/dev/docker-compose.dev.yml`) |
| Entrada HTTP | `127.0.0.1:8090` → `gpros_grafica_dev_nginx:80` |
| Código | bind mount `backend/` e `frontend/`; vendor/node_modules/.next em volumes nomeados |

### Containers do projeto (somente leitura)

```
gpros_grafica_dev_backend    Up 26 hours                 9000/tcp
gpros_grafica_dev_frontend   Up 3 hours                  3000/tcp
gpros_grafica_dev_mysql      Up 26 hours (unhealthy)     3306/tcp, 33060/tcp
gpros_grafica_dev_nginx      Up 26 hours                 127.0.0.1:8090->80/tcp
gpros_grafica_dev_redis      Up 26 hours (unhealthy)     6379/tcp
gpros_grafica_dev_worker     Exited (255) 3 days ago     9000/tcp
gpros_grafica_dev_scheduler  Exited (255) 3 days ago     9000/tcp
```

Nenhum container foi reiniciado, parado, recriado ou removido.

---

## 2. Sintomas observados (HTTP)

| Requisição | Resultado |
|---|---|
| `GET /login` | **500** — corpo de 21 bytes `Internal Server Error` (resposta do processo Node/Next, não a página nginx) |
| `GET /dashboard` | 500 |
| `GET /meu-trabalho` | 500 |
| `GET /clientes` | 500 |
| `GET /clientes/novo` | 500 |
| `GET /rota-inexistente-xyz` | 500 |
| `POST /api/v1/auth/login` (credencial inválida) | **404** `File not found.` (PHP-FPM) |
| `GET /up` | 404 `File not found.` (PHP-FPM) |

Reclassificação: como **todas** as rotas do Next respondem 500 (inclusive inexistentes) e a API não entrega nem o front controller, o 500 não é um erro de página isolado — é falha de leitura de arquivos dentro dos containers.

---

## 3. Causa raiz identificada

**Erro de I/O no filesystem da VM do Docker Desktop**, que hospeda `/var/lib/docker` e
`/var/lib/desktop-containerd`. Toda leitura/escrita de arquivos dentro da VM falha com
`input/output error` (EIO), embora os metadados do daemon continuem respondendo.

### 3.1 Evidências de leitura de logs de container

```
$ docker logs gpros_grafica_dev_nginx
error from daemon in stream: Error grabbing logs: open /var/lib/docker/containers/
d8cf223d8399.../d8cf223d8399...-json.log: input/output error

$ docker logs gpros_grafica_dev_frontend
error from daemon in stream: Error grabbing logs: open /var/lib/docker/containers/
f468adef0dc8.../f468adef0dc8...-json.log: input/output error
```

### 3.2 Evidências de execução dentro dos containers (exit 255)

```
$ docker exec gpros_grafica_dev_nginx  nginx -t          → exec /usr/sbin/nginx: input/output error
$ docker exec gpros_grafica_dev_backend php -v           → exec /usr/local/bin/php: input/output error
$ docker exec gpros_grafica_dev_mysql  sh -c ...         → exec /usr/bin/sh: input/output error
$ docker exec gpros_grafica_dev_redis  redis-cli ping    → exec /usr/local/bin/redis-cli: input/output error
$ docker exec gpros_grafica_dev_frontend sh -c ...       → exec /bin/sh: input/output error
```

**A falha não é exclusiva do GPROS Gráfica** (containers de outro projeto, teste somente leitura):

```
$ docker exec interno_web /bin/sh -c 'echo OK'  → exec /bin/sh: input/output error
$ docker exec interno_db  /bin/sh -c 'echo OK'  → exec /bin/sh: input/output error
```

### 3.3 Evidências no content store de imagens

```
$ docker images
Error response from daemon: rpc error: code = Unknown desc = blob sha256:7be6605...
expected at /var/lib/desktop-containerd/daemon/io.containerd.content.v1.content/
blobs/sha256/7be6605...: open ...: input/output error

$ docker system df
... blob sha256:7dcddc01f13b... (imagem MySQL do projeto): input/output error

$ docker image inspect sha256:7dcddc01...   → mesmo blob: input/output error
$ docker history  sha256:7dcddc01...        → mesmo blob: input/output error
```

### 3.4 Evidências no log da própria VM do Docker Desktop

`~/Library/Containers/com.docker.docker/Data/log/vm/init.log*`:

```json
{"error":"error writing log entry: write /var/lib/docker/containers/
f468adef0dc8...-json.log: input/output error","level":"error",
 "msg":"Error writing log message","time":"2026-10-20T13:56:29Z"}
```

O erro se repete continuamente; o arquivo de log mais antigo ainda retido (`init.log.8`,
10:50 local) **já começa** com esse erro — a falha precede a janela de logs preservada.

### 3.5 Componentes que continuam funcionando (diagnóstico diferencial)

`docker ps`, `docker inspect`, `docker stats --no-stream` e `docker volume ls` operam
normalmente → o daemon responde por metadados; **somente o caminho de I/O de arquivos
está comprometido**. Isso descarta falta de espaço em disco como causa:

```
$ df -h /                 → 93Gi disponíveis (12% usado)
$ df -h /Volumes/<VOLUME>  → 252Gi disponíveis
```

---

## 4. Efeitos derivados (por que a aplicação parece "quebrada")

1. **Next.js em modo dev** não consegue ler seus módulos/chunks → devolve 500 para qualquer rota.
2. **PHP-FPM/nginx** não conseguem servir `public/index.php` → `File not found.` em `/api/*` e `/up`.
3. **Healthchecks de MySQL e Redis são baseados em `exec`** (`mysql -e "SELECT 1"`, `redis-cli ping`);
   como o `exec` falha por EIO, o status `unhealthy` é **falso negativo** e não indica falha do banco.
4. **MySQL (3306) e Redis (6379) não publicam porta** por decisão de isolamento (SPEC GRAF-INF-DEF-01),
   portanto não há caminho alternativo de verificação a partir do host.

### O que foi descartado como causa

- **Código do frontend:** `frontend/node_modules/.bin/tsc --noEmit -p tsconfig.json` → **sem erros**.
- **Imports/rotas:** `frontend/lib/authRedirect.ts` existe; páginas `(main)/clientes`, `clientes/novo`,
  `meu-trabalho` e `(auth)/login` presentes; `commercial.customers` registrado em
  `CoreModuleSeeder` e em `App\Modules\Commercial\Routes\api.php`.
- **Migrations/seeders:** presentes em `backend/database/migrations-core` e `database/seeders`.

---

## 5. O que NÃO foi possível validar (bloqueado pela falha)

- Origem exata do 500 no log do Next (leitura de log de container indisponível).
- Acessibilidade e integridade do MySQL (`exec` e conexão bloqueados).
- Aplicação das 3 migrations pendentes de Clientes.
- Provisionamento do módulo Comercial/Clientes ao administrador de teste.
- Navegação em `/meu-trabalho`, `/clientes` e `/clientes/novo`.

---

## 6. Garantias de preservação (restrições respeitadas)

Não foram executados: `docker compose down`, `down -v`, `prune`, `docker restart`,
`docker desktop restart`, remoção de imagens/volumes, `migrate`, `db:seed`,
`gpros:provision-core`, `git add`, `commit`, `push`, `stash`, testes com `RefreshDatabase`,
restauração de módulos legados ou qualquer ação em containers de outros projetos
(apenas `exec /bin/sh -c echo` de leitura, que falhou por I/O).

Estado do Git inalterado em relação ao início (200 entradas já existentes; 63 não rastreadas
pré-existentes, nenhuma criada por esta execução).

---

## 7. Alternativas (requerem autorização do Gerente)

### Alternativa A — reiniciar somente o Docker Desktop (recomendada, não destrutiva)

Preserva volumes, imagens, containers e dados; atua sobre processos/metadata corrompidos.

```bash
# GUI: Docker Desktop → Restart   |   CLI (Docker Desktop 4.6x):
docker desktop restart
```

Depois, revalidar: `docker exec gpros_grafica_dev_backend php -v` e `curl -I http://127.0.0.1:8090/login`.

### Alternativa B — reiniciar a VM do Docker Desktop (Troubleshoot → Restart)

Mesmo impacto de A, porém com reinício completo da VM. Indicada se A não eliminar o EIO.
Nenhum volume é removido.

### Alternativa C — reparo/recriação do disco da VM (DESTRUTIVA, proibida sem autorização)

Só indicada se o EIO persistir após A e B; exigiria backup dos volumes — hoje **bloqueado
pelo próprio EIO**. Rede de segurança existente, fora do repositório:

```
~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/
  gpros_grafica_dev_20261016_124046.sql          dump do schema de desenvolvimento (76 KB)
  gpros_grafica_dev_20261016_124046.sql.sha256   integridade do dump
  gpros-grafica_repo_20261016_124046.tar         repositório (13 MB) + sha256
  baseline-mysql-contagens.txt                   contagens por tabela (32 tabelas)
  baseline-mysql-migrations.txt                  60 migrations aplicadas no congelamento
  LEIA-ME-recuperacao.txt                        procedimento de restauração documentado
```

Conferir integridade antes de qualquer uso:
`shasum -a 256 -c gpros_grafica_dev_20261016_124046.sql.sha256`

> Atenção: o dump é de 16/10/2026 e **não** contém as migrations de Clientes de 20/10/2026.

---

## 8. Plano de retomada (executar somente após autorização e ambiente saudável)

```bash
export DC="docker compose -p gpros-grafica-dev \
  -f infrastructure/dev/docker-compose.dev.yml \
  --env-file $HOME/.config/gpros-grafica-core/dev/env.dev"

# 1. Saúde mínima (deve responder sem EIO)
$DC ps
$DC exec backend php -v
$DC exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "SELECT 1"'
$DC exec redis redis-cli ping

# 2. Containers que estavam fora (worker/scheduler) — somente se necessário
$DC up -d worker scheduler

# 3. Escopo das migrations pendentes (somente migrations-core)
$DC exec backend php artisan migrate:status
$DC exec backend php artisan migrate --pretend
#    Esperado: 2026_10_20_120000_create_customers_table
#              2026_10_20_120100_create_customer_addresses_table
#              2026_10_20_120200_create_customer_contacts_table
$DC exec backend php artisan migrate

# 4. Provisionamento idempotente, SEM --reset-password (preserva usuário/senha existentes)
$DC exec backend php artisan gpros:provision-core \
  --credentials-file "$HOME/.config/gpros-grafica-core/dev/credentials.json"

# 5. Se o frontend continuar em 500 após a recuperação do daemon
$DC up -d --force-recreate frontend
```

### Validação de aceite

| # | Verificação | Critério |
|---|---|---|
| 1 | `GET http://127.0.0.1:8090/login` | 200 com HTML do formulário |
| 2 | `POST /api/v1/auth/login` com usuário existente | 200 + token |
| 3 | `GET /meu-trabalho` | 200 carregando o painel |
| 4 | `GET /api/v1/customers/permissions` | 200 (módulo `commercial.customers` concedido) |
| 5 | Menu Comercial → Clientes | item visível ao administrador |
| 6 | `GET /clientes` e `/clientes/novo` | 200, `DataGrid` na listagem e formulário operacional |
| 7 | `migrate:status` | 3 migrations de Clientes aplicadas; nenhuma regressão |
| 8 | Contagens `baseline-mysql-contagens.txt` | dados existentes preservados |

---

## 9. Conclusão

O HTTP 500 **não** tem origem no código de GRAF-COM-01: o storage do Docker Desktop está
inoperante para I/O de arquivos, atingindo containers de todos os projetos. Qualquer
tentativa de corrigir o ambiente sem reiniciar o Docker Desktop seria inócua (recriar
containers exige ler as mesmas camadas corrompidas) e arriscaria agravar a indisponibilidade.

**STOP aplicado.** Aguardando autorização para a Alternativa A (reinício do Docker Desktop).
GRAF-COM-02 não foi iniciado.

---

### Ferramentas de análise utilizadas

- `codegraph explore` (obrigatório pelo AGENTS.md; MCP `codegraph_explore` indisponível nesta
  sessão, executado via CLI `$(command -v codegraph)`)
- Leitura direta complementar: `docker-compose.dev.yml`, `infrastructure/dev/nginx/default.conf`,
  `infrastructure/dev/README.md`, `ProvisionCoreCommand`, `CoreProvisionSeeder`, `CoreModuleSeeder`,
  `App\Modules\Commercial\Routes\api.php`, migrations `2026_10_20_12*`.
