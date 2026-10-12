# M2.10-C — Preparação técnica do ambiente descartável

**Projeto:** GPROS Gráfica — **Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Natureza:** **preparação de arquivos** (infraestrutura pronta, **não executada**).
**Base:** `docs/m2_10_b_preparacao_ambiente.md` (§5/§6/§8) e `docs/m2_10_a_consolidacao_dominio.md`.
**Baseline Git:** `f2af7b1` — **intocado** (nenhum `git add`/`commit`/`push`).

> **Indicadores desta etapa:** Docker executado — **não**; `docker compose config` — **não executado**; container/rede/volume/banco criados — **nenhum**; credenciais reais — **nenhuma**; acesso ao banco legado — **nenhum**; alteração funcional (código, `docker-compose.yml`, `.env`, migrations, seeders) — **nenhuma**; projetos de terceiros (`gpros-crm-base` e demais) — **não tocados**.

---

## 1. Objetivo, escopo e natureza

Preparar os **arquivos** necessários a um ambiente MySQL 8.0 **descartável e exclusivo** do GPROS Gráfica, de modo que a futura criação do ambiente **vazio** possa ser autorizada **sem** depender da identificação e do backup do banco legado oficial (esclarecimento incorporado à M2.10-B §8).

O que esta etapa **é:** preparação de arquivos de infraestrutura + validação estática + documentação de procedimentos futuros.
O que esta etapa **não é:** execução de infraestrutura, criação de recursos, carga de dados, inspeção de banco, saneamento ou deploy.

**Autorizado (§2 do SPEC):** criar Compose independente em `infrastructure/sanitization/`; declarar **somente** o serviço MySQL; projeto Compose exclusivo `gpros-grafica-sanit`; banco/usuário `gpros_sanit`; **nenhuma porta** publicada; rede e volume exclusivos; `healthcheck`; molde de credenciais **sem valores reais**; documentar (sem executar) os comandos futuros de criação, verificação e descarte.

---

## 2. Método, instrumentos e contingência CodeGraph

| Etapa | Instrumento | Resultado |
|---|---|---|
| Descoberta de código/arquitetura (AGENTS.md) | `codegraph explore "docker-compose mysql backend environment sanitization infrastructure"` | **Indisponível** — não existe `.codegraph/` neste projeto ("CodeGraph isn't available here"). Índice **não** criado (decisão do dono do projeto). **Contingência registrada**, conforme AGENTS.md |
| Complements | `read_files` (leitura direta) + `grep`/`ls`/`ls -d`/`find` de leitura | Usados para inventário e validações |
| Validação de sintaxe do Compose | **Ruby 2.6.10 + Psych** (`YAML.load_file`) | ✅ YAML válido e estrutura conferida (§9, T-C1/T-C2). **`docker compose config` foi deliberadamente NÃO executado** (SPEC §4) |
| Ambiente | `docker` CLI **presente**, **não executado** | Nenhum comando Docker foi disparado |

---

## 3. Arquivos criados e não alterados

### 3.1 Criados

| Arquivo | Tipo | Conteúdo / finalidade |
|---|---|---|
| `infrastructure/sanitization/docker-compose.sanit.yml` | **novo** (Compose) | Compose **independente** do principal: 1 serviço (`sanit-mysql`, `mysql:8.0`), `container_name: gpros_sanit_mysql`, `restart: "no"`, **sem `ports:`**, rede `gpros_sanit_network` (bridge `internal: true`), volume `gpros_sanit_mysql_data`, `healthcheck` autenticado por `SELECT 1` (**M2.10-C.1**, §3.4), labels `com.gpros.*` |
| `infrastructure/sanitization/env.mysql.example` | **novo** (molde) | Documenta as variáveis exigidas (`SANIT_MYSQL_ROOT_PASSWORD`, `SANIT_MYSQL_APP_PASSWORD`) com **chaves vazias** — nenhum valor real |
| `infrastructure/sanitization/.gitignore` | **novo** | Garante que arquivos de segredos, dumps, CSVs e exportações gerados nessa pasta **nunca** sejam versionados (molde preservado por `!`) |
| `docs/m2_10_c_ambiente_descartavel.md` | **novo** | Este relatório |

### 3.2 Atualizado

| Arquivo | Mudança (mínima e cirúrgica) |
|---|---|
| `docs/m2_10_b_preparacao_ambiente.md` | §5.3 (porta: registrada a decisão da M2.10-C de **nenhuma porta**, sem a opção de loopback) e §8 (novo **§8.1**: a criação do **ambiente vazio** pode ser autorizada **separadamente** da identificação/backup do banco legado oficial; E4/E5 reclassificadas) |

### 3.3 Preservado sem qualquer alteração

`docker-compose.yml` (principal), `.env.example`, `backend/**`, `frontend/**`, `nginx/**`, `scripts/**`, `backend/database/migrations` (**87**), seeders, `.gitignore` da raiz e **todas** as alterações documentais não commitadas das etapas **M2.10-A** e **M2.10-B** (mantidas íntegras). Nenhum arquivo de outro projeto do workspace foi lido como escrita — `gpros-crm-base` **não** foi alterado.

### 3.4 Corrigido na M2.10-C.1 — `healthcheck` do MySQL por `SELECT 1`

> **Escopo da M2.10-C.1:** correção **pontual e exclusiva** do `healthcheck` de `infrastructure/sanitization/docker-compose.sanit.yml`. Nenhum outro componente, arquivo funcional (`docker-compose.yml`, `backend/**`, `frontend/**`, `nginx/**`, `scripts/**`), migration, seeder ou documento das etapas M2.10-A/M2.10-B foi alterado; **Docker, banco e migrations não foram executados** (nem `docker compose config`).

O `healthcheck` deixou de usar `mysqladmin ping` e passou a executar uma **consulta SQL autenticada** (`SELECT 1`) com o usuário de aplicação **`gpros_sanit`**, cuja senha chega por **`MYSQL_PWD`** (variável `MYSQL_PASSWORD` injetada pelo próprio Compose) — nunca por `-p`.

| | Antes (M2.10-C) | Depois (M2.10-C.1) |
|---|---|---|
| Comando | `MYSQL_PWD="$$MYSQL_ROOT_PASSWORD" mysqladmin ping -h 127.0.0.1 -u root --silent` | `MYSQL_PWD="$$MYSQL_PASSWORD" mysql -h 127.0.0.1 -u gpros_sanit -e "SELECT 1" >/dev/null 2>&1` |
| Usuário | `root` | `gpros_sanit` (usuário de aplicação) |
| Valida a credencial | **Não** — `ping` responde `mysqld is alive` mesmo com autenticação recusada | **Sim** — autenticação recusada → código de saída `≠ 0` → `unhealthy` |
| Falha com servidor indisponível | Sim | Sim |
| Senha em `ps`/argv | Não (`MYSQL_PWD`) | Não (`MYSQL_PWD`) |
| Saída no log do `healthcheck` | Sim (`--silent`) | **Não** (`>/dev/null 2>&1`) |

Demais parâmetros **preservados** byte a byte: `interval: 10s`, `timeout: 5s`, `retries: 12` e **`start_period: 60s`** (T-C17).

---

## 4. Configuração de isolamento

### 4.1 Recursos declarados (exclusivos)

| Recurso | Valor no arquivo | Distinto de (ambiente oficial) | Mecanismo de exclusividade |
|---|---|---|---|
| Projeto Compose | `gpros-grafica-sanit` (top-level `name:`) | `gpros-grafica` | Nome de projeto próprio + comandos futuros sempre com `-p gpros-grafica-sanit` |
| Serviço | `sanit-mysql` | `mysql`, `backend`, … | Nome de serviço próprio |
| Container | `gpros_sanit_mysql` | `gpros_mysql` | `container_name` fixo e distinto |
| Imagem | `mysql:8.0` | `mysql:8.0` (**mesma série**, de propósito) | — |
| Rede | `gpros_sanit_network` (`bridge`, `internal: true`) | `gpros_network` | `name:` global fixo + **não** entra em `gpros_network` |
| Volume | `gpros_sanit_mysql_data` | `gpros_mysql_data` | `name:` global fixo; **nenhum** bind mount do host |
| Banco | `gpros_sanit` | `gpros` | `MYSQL_DATABASE` fixo |
| Usuário | `gpros_sanit` | `gpros` | `MYSQL_USER` fixo |
| Porta publicada | **nenhuma** | 80, 3306 | Chave `ports:` **omitida** |
| Labels | `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M2.10-C`, `com.gpros.escopo=inspecao-banco-legado`, `com.gpros.projeto-compose=gpros-grafica-sanit` | — | Aplicadas em serviço, rede e volume — base da identificação inequívoca (§7) |

### 4.2 Ausência de porta publicada (§2.5 do SPEC)

- O arquivo **não contém** a chave `ports:` em nenhum serviço, nem qualquer mapeamento `host:container` (verificado em T-C3).
- Consequência: **não existe listener novo no host**; a porta 3306 (disputada por 4 projetos do workspace) e a 3320 **não** são ocupadas.
- Toda a inspeção futura ocorre por `docker compose exec` / `docker exec` (`mysql`, `mysqldump`, `mysqladmin`) — conforme decidido nesta etapa (M2.10-B §5.3).
- Mitigação adicional: rede **`internal: true`**, sem rota para o host/Internet.

### 4.3 Ausência de referências ao Compose principal (§4 do SPEC)

- O arquivo **não** usa `include:`, `extends:`, `external: true`, `network_mode: service:…`, `depends_on` para o stack oficial nem `volumes_from`.
- Nenhuma **chave ou valor** do arquivo referencia recursos do ambiente oficial. As **4 ocorrências** dos nomes oficiais (`gpros_mysql`, `gpros_network`, `gpros_mysql_data`, `3306`) são **exclusivamente comentários explicativos**, marcando que tais recursos **não** são usados (T-C4).
- O Compose principal (7 serviços: `frontend`, `backend`, `nginx`, `mysql`, `redis`, `worker`, `scheduler`) permanece **byte a byte** inalterado; `docker compose up` na raiz continua operando **apenas** o `docker-compose.yml`.

### 4.4 Compatibilidade estrutural com MySQL 8.0 (§4 do SPEC)

| Item | Decisão | Justificativa |
|---|---|---|
| Imagem | `mysql:8.0` | Mesma série do ambiente oficial (`docker-compose.yml`, linha 46) |
| `command`/`entrypoint`/`my.cnf` | **não** definidos | Mantém os defaults da imagem (`utf8mb4` / `utf8mb4_0900_ai_ci`), idênticos aos do oficial — **nenhum** override de charset/collation a divergir do banco real |
| Diretório de dados | `/var/lib/mysql` (volume nomeado) | Caminho padrão da imagem; clone estrutural do oficial |
| `/docker-entrypoint-initdb.d` | **não** montado | O ambiente nasce **vazio** — nenhum DDL/DML nesta etapa |
| Autenticação | padrão da imagem (`caching_sha2_password`) | Sem `--default-authentication-plugin` (*deprecated* na série 8.0.34+); o cliente da inspeção é o do **próprio** container (mesma versão do servidor) |
| Root remoto | `MYSQL_ROOT_HOST` **não** definido | Root restrito ao container (localhost), como no oficial |

---

## 5. Variáveis necessárias e molde de credenciais

| Variável | Obrigatória | Usada em | Regra |
|---|---|---|---|
| `SANIT_MYSQL_ROOT_PASSWORD` | **Sim** (`:?`) | `MYSQL_ROOT_PASSWORD` do container | Distinta das senhas oficiais; definida apenas em arquivo **não versionado** |
| `SANIT_MYSQL_APP_PASSWORD` | **Sim** (`:?`) | `MYSQL_PASSWORD` do container | Idem, e diferente da senha de root |

- `MYSQL_DATABASE` (`gpros_sanit`) e `MYSQL_USER` (`gpros_sanit`) são **fixados no Compose** — não há variável para eles, eliminando divergência entre documentação, inspeção e exportação.
- **Sem senha padrão:** as duas variáveis usam `${VAR:?mensagem}`. Ausente **ou vazia** → o Compose **aborta** com mensagem explícita, apontando `infrastructure/sanitization/env.mysql.example`.
- O molde `env.mysql.example` traz as chaves **vazias** justamente para que uma cópia inadvertida **falhe** em vez de subir com senha insegura.
- Arquivo real (não versionado): preferencialmente **fora da árvore do repositório** (`$HOME/.config/gpros-grafica-sanit/env.mysql`, modo `600`); alternativa aceita, `infrastructure/sanitization/env.mysql.sanit` (coberto pelo `.gitignore` local — T-C7).
- **Nenhuma credencial real existe no repositório** (T-C8).

---

## 6. Procedimento futuro de criação (documentado, **não executado**)

> **Tudo abaixo exige autorização expressa** e as pré-condições **E1–E8** da M2.10-B §8. Nenhum destes comandos foi executado na M2.10-C.

| Passo | Ação | Comando futuro | Prova exigida |
|---|---|---|---|
| **C-0** | Confirmar autorização e pré-condições | Checagem documental de E1–E8 (M2.10-B §8) | Registro de autorização |
| **C-1** | Criar o arquivo **real** de segredos (**fora do repositório**) | `mkdir -p "$HOME/.config/gpros-grafica-sanit"`; `cp infrastructure/sanitization/env.mysql.example "$HOME/.config/gpros-grafica-sanit/env.mysql"`; `chmod 600 …`; preencher as 2 senhas | `ls -l` com modo `600`; **nunca** o arquivo aparecendo em `git status` |
| **C-2** | Validar o Compose **estaticamente** | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql" config` | Saída **sem** `ports:`; somente nomes `gpros_sanit_*`; **nenhum** recurso oficial |
| **C-3** | Confirmar ausência de recursos **antes** de subir | `docker ps -a --filter name=gpros_sanit` (vazio); `docker volume ls --filter name=gpros_sanit_mysql_data` (vazio); `docker network ls --filter name=gpros_sanit_network` (vazio) | Três saídas vazias |
| **C-4** | Subir o ambiente **vazio** | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml --env-file … up -d` | Container + rede + volume exclusivos criados |
| **C-5** | Aguardar prontidão **real** | `docker inspect --format '{{.State.Health.Status}}' gpros_sanit_mysql` até `healthy` | `healthy` dentro de `start_period` + `retries` |
| **C-6** | Provar que o ambiente está **vazio** | `docker compose -p gpros-grafica-sanit … exec -T sanit-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -u root -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=\"gpros_sanit\";"'` | **`0`** |
| **C-7** | Registrar identidade da instância | `SELECT @@hostname, @@port, @@version, DATABASE(), CURRENT_USER();` | Saída anexada (§7; mitigação de R-5) |

> **Ambiente vazio ≠ cópia do legado.** A carga de dados (B-1 → B-2 / I1) é etapa **posterior e independente**, condicionada à identificação da instância alvo (**V10/E2**) e ao backup verificado (**E3**). É exatamente esse desacoplamento que a M2.10-B §8.1 passa a registrar.

---

## 7. Procedimento futuro de identificação inequívoca dos recursos

Objetivo: **nunca** confundir o ambiente descartável com o ambiente oficial (risco **R-5** da M2.10-B: mesma imagem, mesma série, bancos de nomes parecidos).

| # | Verificação | Comando futuro | Critério |
|---|---|---|---|
| **ID-1** | Listar **somente** o ambiente descartável | `docker ps -a --filter label=com.gpros.etapa=M2.10-C` | Apenas `gpros_sanit_mysql` |
| **ID-2** | Confirmar pelos nomes exatos | `docker ps -a --filter name=^gpros_sanit_mysql$` | 1 container |
| **ID-3** | Redes do ambiente | `docker network ls --filter label=com.gpros.etapa=M2.10-C` | Apenas `gpros_sanit_network` |
| **ID-4** | Volumes do ambiente | `docker volume ls --filter label=com.gpros.etapa=M2.10-C` | Apenas `gpros_sanit_mysql_data` |
| **ID-5** | Estado do projeto Compose | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml ps` | Apenas `sanit-mysql` |
| **ID-6** | Prova **dentro** do banco | `SELECT @@hostname, @@port, @@version, DATABASE(), CURRENT_USER();` | `DATABASE() = gpros_sanit`; `CURRENT_USER()` ≠ usuários do ambiente oficial |
| **ID-7** | Prova de **não** interferência | `docker inspect -f '{{.Name}} {{.HostConfig.NetworkMode}} {{range .Mounts}}{{.Name}} {{end}}' gpros_sanit_mysql` | Rede `gpros_sanit_network`; volume `gpros_sanit_mysql_data`; **sem** `gpros_*` |
| **ID-8** | Regra de ouro antes de qualquer DDL | Registrar a saída de **ID-6** no início **e** no fim de cada sessão de inspeção | Duas saídas idênticas e inequívocas |

- **Proibição correlata:** nenhum comando futuro pode ser emitido sem `-p gpros-grafica-sanit` **e** `-f infrastructure/sanitization/docker-compose.sanit.yml`; nunca `docker compose` "puro" na raiz do repositório.
- Os **labels** (`com.gpros.*`) existem para que a identificação **não** dependa de memória do operador nem de semelhança de nomes: são o critério objetivo de "isto é descartável".

---

## 8. Procedimento futuro de descarte seguro

**Premissa:** só descartar após as exportações exigidas por **O-1/O-3** estarem **fora do volume** e com `shasum` registrado (M2.10-B B-3/B-5).

| Passo | Ação | Comando futuro | Cuidado obrigatório |
|---|---|---|---|
| **D-1** | Parar **sem** apagar o volume | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml down` | **Sem** `-v`: permite retomar/inspecionar |
| **D-2** | Conferir o alvo do descarte | `docker ps -a --filter label=com.gpros.etapa=M2.10-C`; `docker volume ls --filter name=gpros_sanit_mysql_data` | Lista **idêntica** à esperada antes de prosseguir |
| **D-3** | Descarte definitivo do **escopo descartável** | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml down -v` | `-p` **e** `-f` explícitos; arquivo dentro de `infrastructure/sanitization/` |
| **D-4** | Remover resíduos pelos **nomes exatos**, se sobrarem | `docker rm -f gpros_sanit_mysql`; `docker network rm gpros_sanit_network`; `docker volume rm gpros_sanit_mysql_data` | Somente após D-3 e com ID-1..ID-4 conferidos |
| **D-5** | Provar ausência | `docker ps -a --filter name=gpros_sanit`; `docker volume ls --filter name=gpros_sanit`; `docker network ls --filter name=gpros_sanit` | **Três saídas vazias** |
| **D-6** | Provar não interferência | `docker ps -a --format '{{.Names}}' \| sort`; `docker volume ls --format '{{.Name}}' \| sort` | `gpros_mysql`, `gpros_mysql_data`, `gpros_network` e demais recursos de outros projetos **intactos** |

**Proibições absolutas (herdadas da M2.10-B §5.6):**

1. `docker compose down -v` executado **de dentro** da raiz do repositório sem `-p`/`-f` — pode atingir o volume do banco real.
2. `docker volume prune`, `docker system prune`, `docker network prune` — alcançam recursos de **outros** projetos.
3. `docker compose down -v` **sem** `-p gpros-grafica-sanit` **e** sem `-f infrastructure/sanitization/docker-compose.sanit.yml`.
4. Executar `scripts/implantar_no_mac_m1.sh` — a primeira linha é `docker compose down -v` (M2.10-B **R-2**).
5. Descartar o volume **antes** de o pacote de exportações (O-1/O-3) estar aceito e com `shasum` registrado.

---

## 9. Testes estáticos realizados

Nenhum comando Docker foi executado — **incluindo `docker compose config`** (SPEC §4). As validações abaixo foram feitas por leitura, parsing YAML fora do Docker e `grep`.

| # | Verificação (estática) | Instrumento | Resultado |
|---|---|---|---|
| **T-C1** | Sintaxe e estrutura do Compose descartável | Ruby 2.6.10 / Psych (`YAML.load_file`) | ✅ Válido. `name: gpros-grafica-sanit`; `services: [sanit-mysql]`; `networks: {gpros_sanit_network → bridge, internal: true}`; `volumes: [gpros_sanit_mysql_data]` |
| **T-C2** | Conjunto de chaves do serviço | Idem | `[image, container_name, restart, environment, volumes, networks, healthcheck, labels]` → **ausentes**: `ports`, `build`, `command`, `entrypoint`, `depends_on`, `privileged`, `network_mode` |
| **T-C3** | Porta publicada | `grep -nE '^[[:space:]]*ports:\|[0-9]{2,5}:[0-9]{2,5}'` | ✅ **Nenhuma ocorrência** de `ports:` nem de mapeamento `host:container` |
| **T-C4** | Referências ao ambiente oficial | `grep -nE 'gpros_mysql\|gpros_network\|gpros_mysql_data\|gpros_frontend\|gpros_backend\|gpros_nginx\|gpros_redis\|gpros_worker\|gpros_scheduler\|3306\|8080'` | ✅ **4 ocorrências, todas em comentários** (linhas 32, 41, 103, 116 — deslocadas +6 pela M2.10-C.1), explicando que tais recursos **não** são usados. Nenhuma em chave ou valor |
| **T-C5** | Inventário do Compose principal | Ruby/Psych em `docker-compose.yml` | 7 serviços: `frontend, backend, nginx, mysql, redis, worker, scheduler` → **nenhum** colide com `sanit-mysql` |
| **T-C6** | Colisão de nomes com **outros projetos** do workspace | Varredura de 17 projetos irmãos (`gpros-api`, `gpros-crm-base`, `gpros-app-ponto`, … `placar`), arquivos `docker-compose*`/`*.yml`/`*.yaml`/`.env*` até nível 2, buscando `gpros_sanit`, `gpros-grafica-sanit`, `gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data` | ✅ **Nenhuma ocorrência** — nomes livres em todo o workspace |
| **T-C7** | Regras de versionamento local | `git check-ignore -v` | ✅ `env.mysql.example` → **VERSIONÁVEL**; `env.mysql.sanit` → ignorado (`.gitignore:9`); `.env.sanit` → ignorado (`:13`); `dump.sql` → ignorado (`:17`); `exports/tabela.csv` → ignorado (`:24`); `docker-compose.sanit.yml` → **VERSIONÁVEL** |
| **T-C8** | Segredos versionáveis | `grep -nE '^(SANIT_[A-Z_]+)=.+'` no molde | ✅ **Nenhum valor preenchido** — as duas chaves estão vazias de propósito |
| **T-C9** | Conteúdo-chave do Compose | `grep -nE 'MYSQL_DATABASE\|MYSQL_USER\|internal: true\|healthcheck\|start_period\|container_name\|^name:\|image:'` | ✅ `name: gpros-grafica-sanit` (24), `image: mysql:8.0` (30), `container_name: gpros_sanit_mysql` (34), `MYSQL_DATABASE: gpros_sanit` (61), `MYSQL_USER: gpros_sanit` (62), `healthcheck` (75), `start_period: 60s` (91), `internal: true` (108) — linhas após a M2.10-C.1 |
| **T-C10** | Sem senha padrão | Leitura do Compose + do molde | ✅ As duas senhas usam `${VAR:?…}` (aborta se ausente **ou** vazia); **nenhum** literal de senha; `MYSQL_ROOT_HOST` ausente |
| **T-C11** | Compose principal e arquivos funcionais inalterados | `git diff --stat -- docker-compose.yml .env.example backend frontend nginx scripts` e `git status --porcelain` nos mesmos caminhos | ✅ **Vazio** — byte a byte igual ao baseline |
| **T-C12** | Migrations | `ls backend/database/migrations \| wc -l` | **87** (inalterado — O-4 preservada) |
| **T-C13** | Tamanho dos artefatos criados | `wc -l` | `docker-compose.sanit.yml` **123** (**117** + 6 linhas de comentário na M2.10-C.1) · `env.mysql.example` **43** · `.gitignore` **30** |
| **T-C14** | Docker **não** executado | `command -v docker` | CLI **presente**, **não** invocado em nenhum momento (nem `config`, nem `ps`) |
| **T-C15** | Estado do repositório | `git status --short` | Apenas: 3 docs modificados (M2.8-A/M2.8-B/M2.9-B, herdados da M2.10-A/B) e `??` para `m2_10_a`, `m2_10_b`, `m2_10_c` e `infrastructure/` |
| **T-C16** | Baseline | `git log --oneline -1` | `f2af7b1` (`main` + `origin/main`) — **intocado** |
| **T-C17** | **M2.10-C.1** — `healthcheck` por `SELECT 1` autenticado | Ruby 2.6.10/Psych (`YAML.load_file`) + `grep` do campo `test` | ✅ YAML válido; `test` = `CMD-SHELL` + `MYSQL_PWD="$$MYSQL_PASSWORD" mysql -h 127.0.0.1 -u gpros_sanit -e "SELECT 1" >/dev/null 2>&1`; **sem** `mysqladmin`; **sem** `-p`; **sem** literal de senha; `interval/timeout/retries/start_period` intactos |

**Limite declarado destes testes:** são **estáticos**. A validação em runtime do Compose (`config`, criação real, `healthcheck` atingindo `healthy`) pertence à etapa **autorizada** (passos C-2..C-6) e **não** foi feita aqui.

---

## 10. Riscos e condições de STOP

| # | Risco | Prob. | Impacto | Medida |
|---|---|---|---|---|
| **R-C1** | Operador preenche segredos **dentro** do repositório e comita | Média | Alto | `.gitignore` local (T-C7) + molde versionável separado + conferência obrigatória de `git status` antes de qualquer entrega |
| **R-C2** | Rede `internal: true` impede acesso externo: se a inspeção futura exigir cliente gráfico no host, será preciso publicar porta em loopback | Média | Baixo | Decisão **futura e específica** (não autorizada agora); enquanto isso, `exec` cobre a inspeção SQL |
| **R-C3** | Tentativa de "resolver" a ausência de porta publicando 3306 (disputada por 4 projetos do workspace) | Baixa | Alto | Proibido; 3306 **não** aparece como valor no arquivo; qualquer publicação futura exige autorização e `127.0.0.1` |
| **R-C4** | Executar `docker compose up` na raiz acreditando subir o descartável | Baixa | Médio | O arquivo é **independente**: a raiz sobe apenas o stack oficial; o descartável **exige** `-p` **e** `-f` explícitos |
| **R-C5** | `mysql:8.0` é tag flutuante **dentro** da série (novo patch pode mudar defaults) | Média | Baixo/Médio | Mesmo comportamento do ambiente oficial; registrar `@@version` (C-7/ID-6) no relatório de inspeção |
| **R-C6** | Reuso de credenciais do ambiente oficial na cópia | Média | Alto | Senhas obrigatórias e distintas; **nenhuma** senha padrão; arquivo de segredos fora do repositório com modo `600` |
| **R-C7** | Volume `gpros_sanit_mysql_data` sobrevive entre ensaios e contamina o resultado "vazio" | Média | Médio | Passos C-3/C-6 (prova de **0 tabelas**) e D-1..D-5 antes de recarregar |
| **R-C8** | `healthcheck` com `MYSQL_PWD` depende de `MYSQL_PASSWORD` (senha do usuário `gpros_sanit`) no env do container | Baixa | Baixo | A variável é injetada pelo próprio Compose; se a premissa mudar, o teste fica permanentemente `unhealthy` (falha **visível**, não silenciosa). Corrigido em **M2.10-C.1** (§3.4) |
| **R-C9** | Carga futura com dump **errado** (p. ex. o dump desatualizado do projeto base) | Média | Alto | M2.10-B §5.5 mantém a proibição; a fonte canônica é o dump do banco real (B-1) |
| **R-C10** | Outro operador/agente subir o stack oficial durante a inspeção e colidir com recursos | Média | Alto | Pré-condições **E6/E7** (janela declarada + ausência de recursos de terceiros) permanecem **pendentes** na M2.10-B §8 |

### 10.1 Condições de STOP (SPEC §7) — avaliação

| Condição de STOP | Avaliação |
|---|---|
| **Isolamento completo não garantível** | **Não se aplica** — o isolamento está garantido **no arquivo**: nenhuma porta, nenhum recurso compartilhado, rede `internal`, nomes exclusivos verificados contra os 17 projetos do workspace (T-C3..T-C6) |
| Acesso ao banco legado necessário | **Não ocorreu** e **não é necessário** nesta etapa |
| Criação de containers/volumes/redes/credenciais necessária | **Não ocorreu** — a preparação é de **arquivos**; a criação exige autorização + E1–E8 |
| Alteração funcional necessária | **Não ocorreu** — `backend/`, `frontend/`, `nginx/`, `scripts/`, `docker-compose.yml`, `.env.example` e migrations **inalterados** (T-C11/T-C12) |
| Operação destrutiva necessária | **Não ocorreu** — nenhum `down -v`, `DROP`, `prune` ou `TRUNCATE` |

**Conclusão:** a tarefa **conclui sem STOP**, com **uma ressalva documentada**: o isolamento está provado **estaticamente**, não em runtime. A confirmação em runtime (C-2..C-7) pertence à etapa autorizada e exige **E1–E8** atendidas.

---

## 11. Governança Git

| Item | Estado |
|---|---|
| Baseline | `f2af7b155a34e6e81ced118adf7394024200e632` — `chore: baseline inicial do GPROS Grafica` (`main`, `origin/main` presente) |
| Modificação do commit inicial | **Proibida e não ocorrida** |
| `git add` / `commit` / `push` nesta tarefa | **Nenhum executado** |
| Alterações desta etapa | **Apenas** 3 arquivos novos em `infrastructure/sanitization/` e 1 documento novo em `docs/`, além **1 atualização mínima** em `docs/m2_10_b_preparacao_ambiente.md` |
| Alterações **não commitadas da M2.10-A/M2.10-B** | **Preservadas integralmente** (`docs/m2_10_a_consolidacao_dominio.md`, `docs/m2_10_b_preparacao_ambiente.md`, `docs/m2_8_a_plano_saneamento.md`, `docs/m2_8_b_validacao_plano.md`, `docs/m2_9_b_saneamento_credenciais.md`) — **nenhuma** foi revertida, reescrita ou descartada |
| Comandos Git usados | Somente leitura: `git log --oneline -1`, `git status --short`, `git status --porcelain`, `git diff --stat`, `git check-ignore -v` |
| Segredos na documentação / no repositório | **Nenhum** — apenas **nomes** de variáveis, nunca valores (T-C8) |

> **Nota:** o repositório **não** deve receber commit desta etapa antes do QA da Gerência (mesma disciplina da M2.9-C/M2.10-A/M2.10-B).

---

## 12. Matriz de rastreabilidade — SPEC M2.10-C

| Exigência | Onde foi atendida | Evidência |
|---|---|---|
| §2.1 Compose independente em `infrastructure/sanitization/` | `infrastructure/sanitization/docker-compose.sanit.yml` | §3.1, T-C1 |
| §2.2 Declarar **somente** o serviço MySQL | `services: {sanit-mysql}` apenas | T-C1/T-C2 |
| §2.3 Projeto Compose exclusivo `gpros-grafica-sanit` | top-level `name:` + `-p` nos comandos futuros | T-C1, §4.1 |
| §2.4 Banco e usuário `gpros_sanit` | `MYSQL_DATABASE` / `MYSQL_USER` fixos | T-C9 |
| §2.5 **Nenhuma porta** publicada no host | chave `ports:` **omitida** | T-C3, §4.2 |
| §2.6 Rede e volume exclusivos, sem reutilizar recursos | `gpros_sanit_network` (`internal: true`) e `gpros_sanit_mysql_data`, com `name:` fixo | T-C1/T-C6, §4.1 |
| §2.7 `healthcheck` para o MySQL | `SELECT 1` autenticado (`gpros_sanit` + `MYSQL_PWD`), `start_period: 60s` — **M2.10-C.1** (§3.4) | T-C9, T-C17, §5, R-C8 |
| §2.8 Exemplo de credenciais sem valores reais | `infrastructure/sanitization/env.mysql.example` | T-C8 |
| §2.9 Comandos futuros documentados, **sem executar** | §6 (criação), §7 (identificação), §8 (descarte) | §6–§8 |
| §3 Segurança obrigatória (não usar o Compose principal, não tocar `gpros-crm-base`, não compartilhar recursos, não usar `down -v` fora do escopo, sem credenciais reais, sem dumps, sem conectar a bancos existentes) | §2.5/§3.3, §4.1–§4.3, §5, §8 (proibições), §10.1 | T-C4, T-C7, T-C8, T-C11, T-C15 |
| §3 "Exigir credenciais explicitamente, sem senhas padrão" | `${VAR:?…}` nas duas senhas; chaves vazias no molde | T-C10 |
| §4 Validação estática (nomes, ausência de portas, isolamento, ausência de referências ao principal, ausência de segredos, compatibilidade MySQL 8.0) e **sem comandos Docker** | §4.4, §9 | T-C1..T-C14 |
| §5 Documento `docs/m2_10_c_ambiente_descartavel.md` com os 8 registros exigidos | **este documento**: §3 (arquivos), §4 (isolamento), §5 (variáveis), §6 (criação), §7 (identificação), §8 (descarte), §9 (testes), §10 (riscos/STOP) | — |
| §5 Atualizar M2.10-B **somente** para o desacoplamento "ambiente vazio × identificação/backup do legado" | `docs/m2_10_b_preparacao_ambiente.md` §5.3 e **§8.1** (nova) | §3.2 |
| §6 Critérios de aceite (Compose independente; só MySQL 8.0; nenhuma porta; nenhum recurso compartilhado; nenhum segredo real; **nada criado**; nenhum acesso ao legado; nenhuma alteração funcional; Compose principal intacto) | §1 (indicadores), §3.3, §4, §9, §10.1 | T-C2..T-C16 |
| §7 Governança (sem `git add/commit/push`; M2.10-A/B preservados; sem migrations/seeders/Docker/deploy/destrutivos) | §11 | T-C11, T-C15, T-C16 |
| §7 STOP se o isolamento não for garantível | §10.1 — **isolamento garantido no arquivo**; sem STOP, com ressalva de validação em runtime na etapa autorizada | T-C3..T-C6 |

---

**Entrega da M2.10-C:** `infrastructure/sanitization/docker-compose.sanit.yml`, `infrastructure/sanitization/env.mysql.example`, `infrastructure/sanitization/.gitignore`, `docs/m2_10_c_ambiente_descartavel.md` e a atualização mínima de `docs/m2_10_b_preparacao_ambiente.md` (§5.3/§8.1).

**Correção M2.10-C.1 (pontual):** o `healthcheck` de `infrastructure/sanitization/docker-compose.sanit.yml` passou de `mysqladmin ping` para **`SELECT 1` autenticado** (`gpros_sanit` + `MYSQL_PWD`), falhando com servidor indisponível **ou** autenticação recusada, sem expor a senha em argumentos/logs e preservando `start_period: 60s` (ver §3.4 e T-C17). **Nenhum outro componente foi alterado.**

**Nada foi iniciado, criado, alterado funcionalmente, dropado ou comitado.** Encerrado — **aguardando QA da Gerência**.
