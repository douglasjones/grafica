# M2.10-D — Verificação de isolamento Docker

**Projeto:** GPROS Gráfica — **Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Natureza:** **verificação somente leitura** do host Docker (disponibilidade, recursos e configuração). **Nada foi criado, iniciado, parado, reiniciado, modificado ou removido.**
**Base:** `docs/m2_10_c_ambiente_descartavel.md` (§6–§8) e `docs/m2_10_b_preparacao_ambiente.md` (§5/§8).
**Baseline Git:** `f2af7b1` (`chore: baseline inicial do GPROS Grafica`, `main`/`origin/main`) — **intocado**; nenhum `git add`/`commit`/`push` nesta etapa.

> **Indicadores desta etapa:** containers criados/iniciados/parados/removidos — **nenhum**; redes e volumes criados/modificados/excluídos — **nenhum**; `docker compose up | down | build | pull | run` — **não executados**; acesso a banco de dados — **nenhum**; migrations/seeders — **nenhum**; valores de variáveis de ambiente ou credenciais exibidos — **nenhum**; alteração de código ou configuração — **nenhuma**; projeto `gpros-crm-base` — **não tocado**; arquivos de `infrastructure/sanitization/` — **inalterados** nesta etapa.

---

## 1. Objetivo, escopo e natureza

Confirmar, **apenas por inspeção**, se o host Docker local permite a futura criação do MySQL descartável do GPROS Gráfica (`SPEC M2.10-C`) **sem interferência** em outros projetos do workspace.

O que esta etapa **é:** leitura do estado do Docker Engine (disponibilidade e versões), inventário sanitizado de recursos existentes, prova de **ausência de colisão** de nomes/labels, confirmação de **independência** em relação ao `gpros-crm-base` e validação **estática** de `infrastructure/sanitization/docker-compose.sanit.yml`.

O que esta etapa **não é:** criação de ambiente, execução de infraestrutura, carga de dados, inspeção de banco, saneamento, deploy ou descarte de recursos.

**Autorizado (§2 do SPEC):** `docker info`; `docker ps -a`; `docker network ls`; `docker volume ls`; `docker compose version`; `docker compose -f infrastructure/sanitization/docker-compose.sanit.yml config --no-interpolate`; inspeção de metadados de recursos existentes **somente** para confirmar propriedade e ausência de colisões.

---

## 2. Método, instrumentos e contingência CodeGraph

| Etapa | Instrumento | Resultado |
|---|---|---|
| Descoberta de código/arquitetura (ordem obrigatória do `AGENTS.md`) | `codegraph explore "gpros_sanit_mysql sanit-mysql docker-compose.sanit.yml"` — a ferramenta MCP **não estava exposta** ao agente; uso do CLI equivalente pelo terminal | **Indisponível**: `codegraph status` → *"⚠ Not initialized"*; `codegraph explore` → *"no .codegraph/ index exists"*; `codegraph sync` → *"CodeGraph not initialized"*. O próprio CLI orienta o agente a **não** indexar por conta própria. **Contingência registrada**, conforme `AGENTS.md` |
| Complementos | `read_files` (leitura direta) + `grep`/`ls`/`find`/`docker inspect --format` (leitura) | Usados para inventário, validação e prova de propriedade |
| Validação do Compose | `docker compose ... config --no-interpolate` (autorizado) + `config --variables`, `config --services`, `config --images`, `config --volumes`, `config -q` (**complementos read-only**) | Config válida (§7) |
| Estado do host | Comandos Docker **exclusivamente de leitura** (§3–§6) | Nenhum recurso afetado |

**Ferramentas CodeGraph utilizadas:** `codegraph status`, `codegraph explore`, `codegraph sync` — todas **sem índice disponível** no projeto. Nenhuma indexação foi criada.

---

## 3. Disponibilidade do Docker e versões identificadas

**Docker Engine: DISPONÍVEL** — `docker info` retornou o bloco `Server` completo, sem erro, e `docker version` respondeu para cliente **e** servidor.

| Item | Valor observado | Instrumento |
|---|---|---|
| Docker CLI (Client) | `29.2.1` | `docker info`, `docker version` |
| Docker Engine (Server) | `29.2.1` | `docker info`, `docker version` |
| Contexto ativo | `desktop-linux` — *Docker Desktop* (`unix:///Users/douglasjoneslopes/.docker/run/docker.sock`) | `docker context ls` |
| Contexto alternativo (inativo) | `default` (`unix:///var/run/docker.sock`) | `docker context ls` |
| Docker Compose (plugin do CLI) | **`v5.0.2`** | `docker compose version` |
| Docker Buildx (plugin) | `v0.31.1-desktop.1` | `docker info` |
| Sistema do Engine | Docker Desktop, `linux/aarch64` | `docker info` |
| Recursos | 8 CPUs; `7.267.131.392` bytes (~6,77 GiB) de memória | `docker info` |
| Storage Driver | `overlayfs` (`io.containerd.snapshotter.v1`) | `docker info` |
| Cgroup | versão `2`, driver `cgroupfs` | `docker info` |
| Runtime padrão | `runc` (`v1.3.4-0-gd6d73eb8`); `containerd` `dea7da592f5d` | `docker info` |
| Root Dir | `/var/lib/docker` | `docker info` |
| Live Restore / Swarm | `false` / `inactive` | `docker info` |
| Suporte a Compose | **confirmado** — plugin `compose` registrado e `docker compose version` respondeu sem erro; `config --no-interpolate -q` validou a configuração (exit `0`) | `docker compose version`, `docker compose config` |
| Inventário do host | 32 containers (4 *running*, 28 *stopped*, 0 *paused*); 34 entradas de imagem (31 IDs distintos); 29 redes; 62 volumes | `docker info`, `docker ps -a`, `docker network ls`, `docker volume ls` |

**Observação de contexto (relevante ao isolamento):** o Docker Engine é **compartilhado** — havia **4 containers de outros projetos ativos** durante a verificação (`appcrm_web`, `appcrm_db`, `interno_web`, `interno_db`) e 28 parados. O isolamento do ambiente descartável **não pode depender** de um host ocioso: depende dos nomes/labels exclusivos e da **ausência de portas publicadas** (§5, §6, §7).

---

## 4. Inventário de recursos existentes (sanitizado, sem segredos)

> Nenhum valor de variável de ambiente ou credencial foi lido ou exibido. Somente **nomes**, **drivers**, **estados**, **imagens** e **labels** de identificação.

### 4.1 Projetos Compose existentes (`docker compose ls -a`)

| Projeto Compose | Estado | Arquivo de configuração (origem) |
|---|---|---|
| `appcrm` | `running(2)` | `/Volumes/MACWORK/gpros-workspace/03-clients/active/comercial/appcrm/docker-compose.yml` |
| `interno` | `running(2)` | `/Volumes/MACWORK/gpros-workspace/03-clients/active/comercial/interno/docker-compose.yml` |
| `gpros-crm-base` | `exited(7)` | `/Volumes/MACWORK/gpros-workspace/02-products/gpros-crm-base/docker-compose.yml` |
| `infra` | `exited(6)` | `/Volumes/.../clients/rh-restaurante-tilapia/infra/docker-compose.yml`, `/Volumes/.../clients/america-servis/infra/docker-compose.yml` |
| `lk` | `exited(4)` | `/Volumes/.../operacional/construtora/LK/infra/docker-compose.yml` |
| `vistoriza_at` | `exited(4)` | `/Volumes/.../facilities/legado/vistoriza/facilities-vistoriza/infra/docker-compose.yml` |
| `cs` | `exited(2)` | `/Volumes/.../comercial/cs/docker-compose.yml` |
| `rc` | `exited(2)` | `/Volumes/.../comercial/RC/docker-compose.yml` |
| `xteam` | `exited(2)` | `/Volumes/.../comercial/xteam/docker-compose.yml` |
| `placar` | `exited(1)` | `/Volumes/MACWORK/gpros-workspace/02-products/placar/docker-compose.yml` |

**Total: 10 projetos Compose.** Nenhum se chama `gpros-grafica-sanit` e nenhum usa configuração em `02-products/gpros-grafica/`. O repositório do GPROS Gráfica **não participa** de nenhum projeto Compose atualmente.

### 4.2 Containers (`docker ps -a` — 32 registros)

**Ativos (4)** — todos de outros projetos:

| Container | Imagem | Porta publicada no host |
|---|---|---|
| `appcrm_web` | `appcrm-web` | `0.0.0.0:8093→80` |
| `appcrm_db` | `mysql:5.7` | `0.0.0.0:3308→3306` |
| `interno_web` | `interno-web` | `0.0.0.0:8094→80` |
| `interno_db` | `mysql:5.7` | `0.0.0.0:3310→3306` |

**Parados relevantes ao GPROS (7)** — todos pertencentes ao projeto `gpros-crm-base`:

| Container | Imagem | Estado | Observação |
|---|---|---|---|
| `gpros_mysql` | `mysql:8.0` | `Exited (137)` há ~3 semanas | **Recurso do `gpros-crm-base`** (§6) — **não** confundir com `gpros_sanit_mysql` |
| `gpros_backend` | `gpros-crm-base-backend` | `Exited (0)` | idem |
| `gpros_worker` | `gpros-crm-base-worker` | `Exited (0)` | idem |
| `gpros_scheduler` | `gpros-crm-base-scheduler` | `Exited (137)` | idem |
| `gpros_frontend` | `gpros-crm-base-frontend` | `Exited (137)` | idem |
| `gpros_nginx` | `nginx:alpine` | `Exited (0)` | idem |
| `gpros_redis` | `redis:7-alpine` | `Exited (0)` | idem |

**Demais containers parados (21):** `america-php`, `america-nginx`, `america-mysql` (publicava `0.0.0.0:3306→3306`), `vistoriza-at-colaborador`, `vistoriza-at-php`, `vistoriza-at-nginx`, `vistoriza-at-mysql`, `lk-colaborador`, `lk-php`, `lk-nginx`, `lk-mysql` (publicava `0.0.0.0:3321→3306`), `rh-restaurante-tilapia-php`, `rh-restaurante-tilapia-nginx`, `rh-restaurante-tilapia-mysql`, `crm_web`, `crm_db`, `cs_web`, `cs_db`, `xteam-web`, `xteam-db`, `placar-g13`.

**Conclusão parcial:** **nenhum** container, ativo ou parado, usa o nome `gpros_sanit_mysql` nem nome que pudesse colidir com ele.

### 4.3 Redes (`docker network ls` — 29 registros)

- **Padrão do host (3):** `bridge`, `host`, `none`.
- **Do GPROS legado — projeto `gpros-crm-base` (2):** `gpros-crm-base_default`, `gpros-crm-base_gpros_network` (prefixadas pelo projeto Compose).
- **Outros produtos `gpros*` (3):** `gpros-app-ponto-web_default`, `gpros_api_nfse-main_gpros-network`, `gpros_hub_api_default`.
- **Demais projetos (21):** `america_servis_at_america-servis-at-net`, `appcrm_default`, `capital_default`, `consultor_default`, `cs_default`, `gt-ronda_gt-ronda-net`, `hemil_default`, `infra_america-net`, `infra_atc-net`, `infra_default`, `infra_gt-net`, `infra_jmr-net`, `infra_restaurante-net`, `infra_rh-restaurante-tilapia-net`, `interno_default`, `lk_lk-net`, `placar_default`, `rc_default`, `vistoriza_at_vistoriza-at-net`, `vistoriza_default`, `xteam_default`.

**Nenhuma** rede chamada `gpros_sanit_network` — e **nenhuma** rede com nome global `gpros_network` (o ambiente oficial usa `gpros-crm-base_gpros_network`).

### 4.4 Volumes (`docker volume ls` — 62 registros)

- **Anônimos (10)** — nomes com 64 caracteres hexadecimais (ex.: `7d07ad0d…`, `80cc5add…`, `3831624748…`), originados por outros projetos. **Alerta:** são exatamente o alvo de `docker volume prune` (§9, **R-D2**).
- **Nomeados relevantes ao GPROS (7):** `gpros-crm-base_gpros_mysql_data`, `gpros-crm-base_gpros_frontend_next`, `gpros-crm-base_gpros_frontend_node_modules`, `gpros-crm-base_db_data`, `gpros_api_nfse-main_mysql_data`, `gpros_hub_api_mysql_data`, `gpros_hub_api_gpros_hub_api_logs`.
- **Demais (45):** volumes de `america*`, `americaservis*`, `appcrm*`, `appponto-backend*`, `capital*`, `consultor*`, `cs*`, `docker_*`, `hemil_*`, `infra_*`, `interno_*`, `lk_*`, `rc_*`, `source_*`, `vistoriza*`, `xteam_*`.

**Nenhum** volume chamado `gpros_sanit_mysql_data` e **nenhum** volume com nome global `gpros_mysql_data`.

### 4.5 Imagens relevantes

| Imagem | ID local | Observação |
|---|---|---|
| `mysql:8.0` | `sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b` (criada em `2026-05-04`) | **Já presente no cache local** — a criação futura **não exige `docker pull`**. É **exatamente a mesma imagem** usada pelo container `gpros_mysql` do `gpros-crm-base` (§6) |
| `mysql:5.7` | `sha256:4bc6bc963e6d8443453676cae56536f4b8156d78bae03c0145cbe47c2aad73bb` | Usada por projetos legados (`appcrm_db`, `interno_db`, `lk-mysql`, …) — **não** utilizada pelo ambiente descartável |

---

## 5. Verificação de colisão dos recursos do ambiente descartável

Recursos-alvo declarados na `SPEC M2.10-C` e repetidos na `SPEC M2.10-D` (§3):

| Recurso-alvo | Verificação executada | Resultado |
|---|---|---|
| Container `gpros_sanit_mysql` | `docker ps -a --filter name=gpros_sanit --format '{{.Names}}'` | **Vazio** — ✅ livre |
| Rede `gpros_sanit_network` | `docker network ls --filter name=gpros_sanit --format '{{.Name}}'` | **Vazio** — ✅ livre |
| Volume `gpros_sanit_mysql_data` | `docker volume ls --filter name=gpros_sanit --format '{{.Name}}'` | **Vazio** — ✅ livre |
| Projeto Compose `gpros-grafica-sanit` | `docker compose ls -a` (10 projetos listados) | **Nenhum** com esse nome — ✅ livre |
| Recursos com label `com.gpros.projeto-compose=gpros-grafica-sanit` | Filtro por label em containers, redes e volumes | **Vazio** nos três — ✅ livre |
| Recursos com label `com.gpros.ambiente=descartavel` | Filtro por label em containers, redes e volumes | **Vazio** nos três — ✅ livre |
| Colisão no workspace (projetos irmãos) | `find` nível 2 em `02-products` buscando `gpros_sanit` / `gpros-grafica-sanit` em `docker-compose*`, `*.yml`, `*.yaml`, `.env*` | **Nenhum arquivo** referencia esses nomes — ✅ livre |

**Resultado:** **nenhuma colisão**. Nenhum recurso precisou ser identificado como pré-existente e **nada foi interrompido** por essa condição (**não houve STOP**).

> **Nota metodológica:** a checagem **por nome** foi complementada pela checagem **por label**, cobrindo o cenário de um recurso renomeado pertencente ao mesmo dono. Ambos os filtros retornaram vazio — a ausência é dupla, não apenas nominal.

---

## 6. Independência em relação ao `gpros-crm-base` e aos demais projetos

### 6.1 Propriedade comprovada do recurso homônimo mais próximo

A `SPEC §3` exige confirmar que o Compose descartável **não referencia** recursos do `gpros-crm-base`. O ponto de atenção é o container `gpros_mysql`, cujo nome **começa** como o do ambiente descartável. Metadados inspecionados (`docker inspect`, **sem** variáveis de ambiente):

| Metadado | Valor |
|---|---|
| `Name` | `/gpros_mysql` |
| `com.docker.compose.project` | **`gpros-crm-base`** |
| `com.docker.compose.service` | `mysql` |
| `com.docker.compose.project.config_files` | `/Volumes/MACWORK/gpros-workspace/02-products/gpros-crm-base/docker-compose.yml` |
| Imagem / Image ID | `mysql:8.0` · `sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b` |
| Estado | `exited` |
| Rede ligada | `gpros-crm-base_gpros_network` |
| Volume montado | `gpros-crm-base_gpros_mysql_data` → `/var/lib/mysql` |

**Leitura:** o `gpros_mysql` pertence **integralmente** ao projeto `gpros-crm-base` (rede e volume prefixados por ele). O ambiente descartável projeta nomes **globalmente fixados** (`gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data`), que **não coincidem** com nenhum desses. `gpros_mysql` **≠** `gpros_sanit_mysql`; `gpros-crm-base_gpros_mysql_data` **≠** `gpros_sanit_mysql_data`; `gpros-crm-base_gpros_network` **≠** `gpros_sanit_network`.

### 6.2 Conjuntos disjuntos de recursos

| Dimensão | Ambiente descartável (futuro) | `gpros-crm-base` (existente) | Outros projetos |
|---|---|---|---|
| Projeto Compose | `gpros-grafica-sanit` | `gpros-crm-base` | 9 demais (§4.1) |
| Container | `gpros_sanit_mysql` | `gpros_mysql`, `gpros_backend`, `gpros_worker`, `gpros_scheduler`, `gpros_frontend`, `gpros_nginx`, `gpros_redis` | `appcrm_*`, `interno_*`, `lk-*`, `america-*`, … |
| Rede | `gpros_sanit_network` (`internal: true`) | `gpros-crm-base_gpros_network`, `gpros-crm-base_default` | `appcrm_default`, `interno_default`, … |
| Volume | `gpros_sanit_mysql_data` | `gpros-crm-base_gpros_mysql_data`, `gpros-crm-base_db_data`, … | `appcrm_db_data`, `interno_db_data`, … |
| Banco / usuário | `gpros_sanit` / `gpros_sanit` | `gpros` / `gpros` | — |
| Porta publicada | **nenhuma** | `3306` declarado no arquivo principal (container parado; `PORTS` vazio na inspeção) | `3306`, `3308`, `3310`, `3321`, `80`, `8093`, `8094`, … |

### 6.3 Independência de credenciais (sem exibir valores)

`docker compose config --variables` (**somente nomes**) confirma que os dois ambientes consomem variáveis **disjuntas**:

| Arquivo | Variáveis exigidas | Valores padrão | Interseção |
|---|---|---|---|
| `infrastructure/sanitization/docker-compose.sanit.yml` | `SANIT_MYSQL_APP_PASSWORD`, `SANIT_MYSQL_ROOT_PASSWORD` (ambas `REQUIRED=true`) | **vazio** nas duas | — |
| `docker-compose.yml` (raiz) | `DB_PASS`, `DB_ROOT_PASS` (ambas `REQUIRED=true`) | **vazio** nas duas | **nenhuma** |

**Resultado:** o Compose descartável **não** reutiliza e **não** depende de nenhuma variável do ambiente oficial. Também **não** existe arquivo de ambiente versionado ou local que possa injetar valores: nem `/.env` na raiz do repositório (ausente), nem `infrastructure/sanitization/.env*` (inexistente).

### 6.4 Ausência de referências ao ambiente oficial no Compose descartável

- O arquivo **não** usa `include:`, `extends:`, `external: true`, `network_mode:`, `depends_on` para o stack oficial nem `volumes_from`.
- Busca por `gpros_mysql|gpros_network|gpros_mysql_data|3306|3320|gpros-crm-base|gpros_frontend|gpros_backend|gpros_nginx|gpros_redis|gpros_worker|gpros_scheduler` → **4 ocorrências, todas em comentários** (linhas **32**, **41–42**, **103**, **116**), explicando que tais recursos **não** são usados. **Nenhuma** ocorrência em chave ou valor.
- `grep -nE '^[[:space:]]*ports:'` → **nenhuma ocorrência**; `grep -nE '[0-9]{2,5}:[0-9]{2,5}'` → **nenhum mapeamento host:container**. As portas `3306`/`3308`/`3310`/`3321` hoje usadas por containers de outros projetos **não são ocupadas nem disputadas** pelo Compose descartável — ele simplesmente **não publica porta alguma**.
- O `docker-compose.yml` da raiz (7 serviços) permanece **byte a byte** inalterado (`git diff --stat` vazio): `docker compose up` na raiz continua operando **apenas** o arquivo principal.

---

## 7. Validação da configuração do Compose (`SPEC §4`)

**Comando autorizado executado:**

```
docker compose -f infrastructure/sanitization/docker-compose.sanit.yml config --no-interpolate
```

**Resultado:** renderização canônica **sem erro**, com os valores literais `${VAR:?…}` preservados (nenhuma credencial resolvida, nenhum valor exposto).

| Critério (`SPEC §4`) | Esperado | Evidência observada | Veredito |
|---|---|---|---|
| Apenas o serviço `sanit-mysql` | 1 serviço | `services: {sanit-mysql}`; `config --services` → `sanit-mysql` (único) | ✅ |
| Imagem `mysql:8.0` | `image: mysql:8.0` | `image: mysql:8.0`; `config --images` → `mysql:8.0` (mesmo Image ID do ambiente oficial — §4.5) | ✅ |
| Ausência de portas publicadas | sem `ports:` | chave `ports:` **ausente** no YAML e na saída de `config`; nenhum par `host:container` no arquivo | ✅ |
| Rede interna exclusiva | `gpros_sanit_network`, `internal: true` | `name: gpros_sanit_network`, `driver: bridge`, `internal: true`; serviço ligado só a ela | ✅ |
| Volume exclusivo | `gpros_sanit_mysql_data`, sem bind do host | `volumes: [gpros_sanit_mysql_data:/var/lib/mysql]`, `type: volume` (sem `bind`), `name: gpros_sanit_mysql_data` | ✅ |
| `restart: "no"` | `restart: "no"` | `restart: "no"` na saída canônica | ✅ |
| Credenciais obrigatórias sem valor padrão | `${VAR:?…}`, sem default | `--no-interpolate` mantém os literais `${SANIT_MYSQL_ROOT_PASSWORD:?…}` e `${SANIT_MYSQL_APP_PASSWORD:?…}`; `config --variables` → `REQUIRED=true` e coluna *DEFAULT VALUE* **vazia** (sem `ALTERNATE VALUE`) | ✅ |
| `healthcheck` com `SELECT 1` autenticado | consulta autenticada pela aplicação | `test: [CMD-SHELL, MYSQL_PWD="$$MYSQL_PASSWORD" mysql -h 127.0.0.1 -u gpros_sanit -e "SELECT 1" >/dev/null 2>&1]`; `interval: 10s`, `timeout: 5s`, `retries: 12`, `start_period: 60s` | ✅ |
| Projeto Compose exclusivo | `name: gpros-grafica-sanit` | `name: gpros-grafica-sanit` (top-level) + label `com.gpros.projeto-compose: gpros-grafica-sanit` em serviço, rede e volume | ✅ |
| Banco/usuário exclusivos | `gpros_sanit` | `MYSQL_DATABASE: gpros_sanit`, `MYSQL_USER: gpros_sanit` (fixos, sem variável) | ✅ |
| Root restrito ao container | `MYSQL_ROOT_HOST` ausente | chave **ausente** (mesmo comportamento do ambiente oficial) | ✅ |
| Validação global da sintaxe | sem erro | `config --no-interpolate -q` → exit `0` (validou sem imprimir conteúdo) | ✅ |

### 7.1 Prova adicional de que **não há senha padrão** (complemento read-only)

Executado o `config` **sem** `--no-interpolate` (nenhum recurso criado; apenas interpolação em memória):

```
exit = 1
error while interpolating services.sanit-mysql.environment.MYSQL_ROOT_PASSWORD:
required variable SANIT_MYSQL_ROOT_PASSWORD is missing a value:
SANIT_MYSQL_ROOT_PASSWORD nao definida - crie o arquivo de segredos a partir de
infrastructure/sanitization/env.mysql.example
```

Isto demonstra, de forma **observável**, que o guard `${VAR:?…}` **aborta** a subida quando a variável está ausente — em vez de o container subir com senha insegura/padrão. A mensagem orienta o operador ao molde `env.mysql.example`. **Nenhum valor de credencial aparece** nessa saída.

### 7.2 Escopo do arquivo de configuração

| Verificação | Resultado |
|---|---|
| Uso de `include`/`extends`/`external`/`network_mode`/`volumes_from` | **Ausentes** |
| `depends_on` | **Ausente** |
| `build`/`command`/`entrypoint`/`privileged` | **Ausentes** (defaults da imagem `mysql:8.0` preservados) |
| `/docker-entrypoint-initdb.d` | **não montado** — o ambiente nasce **vazio** |
| Bind mounts do host ou caminhos do repositório | **Nenhum** — apenas volume nomeado |
| Ocorrências de nomes do ambiente oficial | **4, todas em comentários** (§6.4) |

---

## 8. Testes desta etapa (T-D)

| # | Verificação | Instrumento (read-only) | Resultado |
|---|---|---|---|
| **T-D1** | Docker Engine disponível | `docker info` | ✅ Bloco `Server` completo, sem erro |
| **T-D2** | Versões identificadas | `docker info`, `docker version`, `docker compose version` | ✅ Client `29.2.1`; Server `29.2.1`; Compose `v5.0.2`; Buildx `v0.31.1-desktop.1` |
| **T-D3** | Suporte ao Compose | `docker compose version`; `docker compose config --no-interpolate -q` | ✅ Suportado; validação exit `0` |
| **T-D4** | Inventário de containers | `docker ps -a` (32 registros) | ✅ Nenhum `gpros_sanit_*` |
| **T-D5** | Inventário de redes | `docker network ls` (29 registros) | ✅ Nenhuma `gpros_sanit_network` |
| **T-D6** | Inventário de volumes | `docker volume ls` (62 registros) | ✅ Nenhum `gpros_sanit_mysql_data` |
| **T-D7** | Colisão por nome | Filtros `--filter name=gpros_sanit` em containers/redes/volumes | ✅ Três saídas **vazias** |
| **T-D8** | Colisão por label | Filtros por `com.gpros.ambiente=descartavel` e `com.gpros.projeto-compose=gpros-grafica-sanit` | ✅ Saídas **vazias** |
| **T-D9** | Colisão de projeto Compose | `docker compose ls -a` | ✅ 10 projetos, **nenhum** `gpros-grafica-sanit` |
| **T-D10** | Referências ao ambiente principal | `grep -nE 'include\|extends\|external\|network_mode\|volumes_from\|depends_on'` | ✅ **Nenhuma** chave; 4 nomes oficiais apenas em comentários |
| **T-D11** | Ausência de portas publicadas | `grep -nE '^[[:space:]]*ports:'` e busca por `host:container` | ✅ **Nenhuma** ocorrência / nenhum mapeamento |
| **T-D12** | Projeto Compose exclusivo | `config --no-interpolate` (top-level `name:`) | ✅ `gpros-grafica-sanit` |
| **T-D13** | Serviço único e imagem | `config --services`, `config --images` | ✅ `sanit-mysql` / `mysql:8.0` |
| **T-D14** | Rede interna exclusiva | `config --no-interpolate` | ✅ `gpros_sanit_network`, `bridge`, `internal: true` |
| **T-D15** | Volume exclusivo | `config --no-interpolate` | ✅ `gpros_sanit_mysql_data` (`type: volume`, `/var/lib/mysql`) |
| **T-D16** | `restart: "no"` | `config --no-interpolate` | ✅ `restart: "no"` |
| **T-D17** | Sem senha padrão | `config --variables` + `config` sem `--no-interpolate` | ✅ `REQUIRED=true`, *default* vazio; interpolação **aborta** (exit `1`) |
| **T-D18** | Credenciais independentes do ambiente oficial | `config --variables` nos dois arquivos | ✅ `SANIT_*` × `DB_*` — **interseção vazia** |
| **T-D19** | `healthcheck` autenticado | `config --no-interpolate` | ✅ `SELECT 1` com `gpros_sanit` + `MYSQL_PWD`, `start_period: 60s` |
| **T-D20** | Propriedade do `gpros_mysql` | `docker inspect` (metadados, sem env) | ✅ Projeto `gpros-crm-base`; rede/volume prefixados — **sem colisão** |
| **T-D21** | Imagem disponível localmente | `docker image inspect mysql:8.0` | ✅ Presente (`sha256:7dcddc0…`, `2026-05-04`) — mesmo ID do ambiente oficial |
| **T-D22** | Ausência de arquivos de ambiente locais | `ls -la .env`, `ls -la infrastructure/sanitization/.env*` | ✅ **Inexistentes** — nenhuma injeção silenciosa de credenciais |
| **T-D23** | Integridade do repositório | `git diff --stat -- docker-compose.yml .env.example backend frontend nginx scripts` | ✅ **Vazio** — nenhuma alteração funcional |
| **T-D24** | Colisão no workspace | `find` nível 2 + `grep` em projetos irmãos | ✅ **Nenhuma** ocorrência de `gpros_sanit*`/`gpros-grafica-sanit` |
| **T-D25** | Ausência de recursos residuais de tentativas anteriores | Filtros por label `com.gpros.*` (containers/redes/volumes) | ✅ **Vazio** — nenhum ensaio anterior sobrevivente |

---

## 9. Riscos identificados

| # | Risco | Prob. | Impacto | Mitigação / observação |
|---|---|---|---|---|
| **R-D1** | `docker volume prune` / `docker system prune` no host compartilhado atingir volumes de **outros projetos** | Média | **Crítico** | Há **10 volumes anônimos** e 52 nomeados de outros projetos (§4.4). Manter a **proibição absoluta** registrada na M2.10-B §5.5: nenhum `prune`; nenhum `down -v` sem `-p gpros-grafica-sanit` |
| **R-D2** | `docker compose down -v` a partir da raiz do repositório derrubar serviços errados | Baixa | **Crítico** | Comandos futuros **sempre** com `-p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml`; o descarte usa `-v` **somente** com esses parâmetros explícitos |
| **R-D3** | `mysql:8.0` é tag flutuante **dentro** da série: novo `pull` pode alterar patch/defaults | Média | Baixo/Médio | Imagem local atual = `sha256:7dcddc0…` (a **mesma** do ambiente oficial). Registrar `@@version` na criação (M2.10-B C-7/ID-6) e evitar `pull` desnecessário |
| **R-D4** | Docker Desktop **compartilhado**: 4 containers ativos e 28 parados de outros projetos | Média | Médio | Sem colisão de nomes/portas (§5, §6). Repetir `docker ps -a --filter name=gpros_sanit` **imediatamente antes** do `up` (precondição C-3 / E1–E8) |
| **R-D5** | Operador criar `infrastructure/sanitization/.env` (auto-carregado pelo Compose, por ser o diretório do projeto) | Baixa | Baixo | Já coberto por `infrastructure/sanitization/.gitignore` (`/.env`); o caminho **preferencial** permanece `--env-file "$HOME/.config/gpros-grafica-sanit/env.mysql"` (modo `600`, fora do repositório) |
| **R-D6** | Confundir `gpros_mysql` (recursos do `gpros-crm-base`) com o ambiente descartável | Baixa | Alto | Conjuntos **disjuntos** e prefixados (§6); usar sempre os filtros por label `com.gpros.ambiente=descartavel` para listar/derrubar **apenas** o ambiente descartável |
| **R-D7** | Compose `v5.0.2` é linha **nova**; comportamentos validados aqui com `config`, não com `up` | Baixa | Baixo | Repetir `config --no-interpolate` imediatamente antes da criação, na janela autorizada |
| **R-D8** | Rede `internal: true` limita a rede, mas **não** impede acesso via `docker exec` | Baixa | Baixo | Comportamento **esperado e desejado**: a inspeção futura é feita **de dentro** do container; nenhuma porta é publicada no host |

**Nenhum dos riscos exige STOP nesta etapa** — todos são de **governança de operação futura**, não de **colisão técnica de recursos**.

---

## 10. Condições de STOP (`SPEC §3` e `§6`) — avaliação

| Condição de STOP | Avaliação |
|---|---|
| **Docker indisponível** | **Não se aplica** — Engine `29.2.1` respondendo, Compose `v5.0.2` presente (T-D1/T-D3) |
| **Colisão de recursos** | **Não se aplica** — `gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data` e o projeto `gpros-grafica-sanit` **inexistem**; filtros por nome **e** por label vazios (T-D7..T-D9) |
| **Configuração inesperada** | **Não se aplica** — a configuração validada corresponde **integralmente** ao previsto na M2.10-C (§7); nenhum desvio de serviço, imagem, porta, rede, volume, `restart` ou credencial |
| **Risco de interferência em outros projetos** | **Não se aplica** — conjuntos de recursos **disjuntos**; nenhuma porta publicada; nenhuma referência a recursos do `gpros-crm-base` fora de comentários; nenhum comando de escrita executado (T-D10, T-D11, T-D20, T-D23) |

**Conclusão:** **nenhuma condição de STOP foi acionada** — a verificação **conclui sem STOP**.

---

## 11. Restrições respeitadas e governança

### 11.1 Comandos **executados** (integralmente de leitura)

`docker info`; `docker version`; `docker context ls`; `docker ps -a` (+ filtros `--filter name/label`); `docker network ls`; `docker volume ls`; `docker image inspect mysql:8.0`; `docker inspect gpros_mysql` (**apenas metadados**, `--format` restrito a nome/projeto/serviço/arquivo/imagem/estado/rede/volume — **sem** `.Config.Env`); `docker compose version`; `docker compose ls -a`; `docker compose ... config --no-interpolate` e complementos read-only (`--services`, `--images`, `--variables`, `-q`, e uma execução **sem** `--no-interpolate`); leitura de arquivos, `grep`, `ls` e `find` locais; `docker` **não** produziu alteração de estado.

### 11.2 Comandos **NÃO executados** (`SPEC §6`)

| Proibição | Estado |
|---|---|
| `docker compose up` / `down` / `build` / `pull` / `run` | ✅ **Não executados** |
| Criar / iniciar / parar / reiniciar / excluir containers | ✅ Nenhum |
| Criar / modificar / excluir redes e volumes | ✅ Nenhum |
| Acessar bancos de dados | ✅ Nenhum |
| Executar migrations ou seeders | ✅ Nenhum |
| Alterar código ou configurações existentes | ✅ Nenhum |
| Modificar o projeto `gpros-crm-base` | ✅ Nenhum |
| `git add` / `commit` / `push` | ✅ Nenhum |
| Exibir valores de variáveis de ambiente ou credenciais | ✅ Nenhum — apenas **nomes** de variáveis |

### 11.3 Governança Git

| Item | Estado |
|---|---|
| Baseline | `f2af7b1` — `chore: baseline inicial do GPROS Grafica` (`main`, `origin/main`) |
| Modificação do commit inicial | **Não ocorrida** |
| `git add`/`commit`/`push` nesta etapa | **Nenhum executado** |
| Comandos Git usados | Somente leitura: `git log --oneline -3`, `git remote -v`, `git status --porcelain`, `git diff --stat` |
| Alterações desta etapa | **Exclusivamente** o novo arquivo `docs/m2_10_d_verificacao_docker.md` |
| Alterações não commitadas das etapas anteriores | **Preservadas integralmente** (M2.8-A/B, M2.9-B, M2.10-A/B/C) — nenhuma revertida, reescrita ou descartada |
| Segredos na documentação | **Nenhum** — apenas nomes de variáveis e IDs de imagem |

---

## 12. Matriz de rastreabilidade — SPEC M2.10-D

| Exigência | Onde foi atendida | Evidência |
|---|---|---|
| §2.1 `docker info` — disponibilidade do Engine | §3 | T-D1; tabela de versões |
| §2.2 `docker ps -a` — containers existentes | §4.2 | Inventário + conclusão parcial |
| §2.3 `docker network ls` — redes existentes | §4.3 | Inventário + ausência de `gpros_network` global |
| §2.4 `docker volume ls` — volumes existentes | §4.4 | Inventário + ausência de `gpros_mysql_data` global |
| §2.5 `docker compose version` — suporte ao Compose | §3 | T-D3 (`v5.0.2`) |
| §2.6 `docker compose -f infrastructure/sanitization/docker-compose.sanit.yml config --no-interpolate` | §7 | Saída canônica íntegra, sem valores de credenciais |
| §2.7 Inspeção de metadados **somente** para confirmar propriedade/colisões | §6.1 | `docker inspect gpros_mysql` limitado a metadados de propriedade |
| §2 Não exibir valores de variáveis/credenciais | §3, §6.3, §7, §11.1 | Somente **nomes** de variáveis; `--format` sem `.Config.Env` |
| §3 Critérios de isolamento (projeto, container, rede, volume) | §5 | T-D7..T-D9 (filtros por nome **e** label vazios) |
| §3 Se recurso existisse → registrar identidade e interromper | §5, §10 | **Nenhum** recurso existia; nenhum STOP |
| §3 Não reutilizar/remover recursos automaticamente | §11.2 | Nenhum comando de escrita executado |
| §3 Compose descartável **não** referencia recursos do `gpros-crm-base` | §6.1–§6.4 | Conjuntos disjuntos; 4 ocorrências apenas em comentários |
| §4.1 Apenas o serviço `sanit-mysql` | §7 | `config --services` → `sanit-mysql` |
| §4.2 Imagem `mysql:8.0` | §7, §4.5 | `config --images`; Image ID idêntico ao oficial |
| §4.3 Ausência de portas publicadas | §7, §6.4 | Chave `ports:` ausente; nenhum mapeamento `host:container` |
| §4.4 Rede interna exclusiva | §7 | `gpros_sanit_network`, `bridge`, `internal: true` |
| §4.5 Volume exclusivo | §7 | `gpros_sanit_mysql_data` (`type: volume`) |
| §4.6 `restart: "no"` | §7 | `restart: "no"` |
| §4.7 Credenciais obrigatórias sem valores padrão | §7, §7.1 | `${VAR:?…}`; `REQUIRED=true`, *default* vazio; interpolação aborta (exit `1`) |
| §4.8 `healthcheck` com `SELECT 1` autenticado | §7 | `CMD-SHELL` com `gpros_sanit` + `MYSQL_PWD`, `start_period: 60s` |
| §5 Documento `docs/m2_10_d_verificacao_docker.md` com os 6 registros exigidos | **este documento**: §3 (Docker/versões), §4 (recursos, sem segredos), §5 (colisão), §7 (Compose), §9 (riscos), §13 (recomendação) | — |
| §6 Não executar `up/down/build/pull/run`, não criar/alterar recursos, não acessar bancos, não rodar migrations/seeders, não alterar código/configurações, não tocar `gpros-crm-base`, não executar `git add/commit/push` | §11.1, §11.2, §11.3 | Lista positiva e negativa de comandos |
| §6 STOP obrigatório em Docker indisponível, colisão, configuração inesperada ou risco de interferência | §10 | **Nenhuma condição acionada** |
| §6 Encerrar após o relatório e aguardar QA | Encerramento | Nenhum `up`, `git add/commit/push` executado |

---

## 13. Recomendação técnica

> ## ✅ **APTO**
>
> O host Docker local **permite** a futura criação do MySQL descartável do GPROS Gráfica (`SPEC M2.10-C`) **sem interferência** em outros projetos.

**Fundamentos:**

1. **Docker operacional** — Engine `29.2.1` (cliente e servidor), contexto `desktop-linux`, Compose `v5.0.2`; `config --no-interpolate -q` validou a configuração (exit `0`).
2. **Zero colisão** — `gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data` e o projeto `gpros-grafica-sanit` **não existem** (filtros por nome **e** por label vazios; nenhuma ocorrência no restante do workspace).
3. **Isolamento estrutural confirmado** — serviço único `sanit-mysql`, imagem `mysql:8.0`, **nenhuma porta publicada**, rede `gpros_sanit_network` (`internal: true`), volume nomeado exclusivo `gpros_sanit_mysql_data`, `restart: "no"`.
4. **Credenciais sem padrão** — `${SANIT_MYSQL_ROOT_PASSWORD:?…}` e `${SANIT_MYSQL_APP_PASSWORD:?…}`; a interpolação **aborta** sem valores, e as variáveis são **disjuntas** das do ambiente oficial (`DB_*`).
5. **Independência do `gpros-crm-base`** — conjuntos de containers/rede/volume/credenciais **disjuntos** daqueles do projeto base (comprovado por metadados de propriedade).
6. **Integridade preservada** — nenhuma alteração funcional; `docker-compose.yml`, `.env.example`, `backend/`, `frontend/`, `nginx/`, `scripts/` inalterados; baseline Git `f2af7b1` intocado; nenhum `git add`/`commit`/`push`.

**Condições vinculantes para a etapa de criação (não impedem o APTO, mas devem ser observadas):**

- Executar **sempre** com `-p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml` e `--env-file` **explícito** para o arquivo de segredos fora do repositório.
- **Proibido** `docker volume prune`, `docker system prune`, `docker compose down -v` sem `-p gpros-grafica-sanit` e qualquer `compose down` a partir da raiz do repositório (R-D1/R-D2).
- Repetir `docker ps -a --filter name=gpros_sanit`, `docker network ls --filter name=gpros_sanit` e `docker volume ls --filter name=gpros_sanit` **imediatamente antes** do `up` (reconfirmação de ausência de colisão — R-D4).
- Repetir `docker compose ... config --no-interpolate` antes da criação e registrar `SELECT @@version` após a subida (R-D3/R-D7).

---

**Entrega da M2.10-D:** `docs/m2_10_d_verificacao_docker.md`.

**Nada foi criado, iniciado, parado, alterado, comitado ou removido.** Encerrado — **aguardando QA da Gerência**.

