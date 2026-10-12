# M2.9-B — Saneamento de credenciais de desenvolvimento

**Projeto:** GPROS Gráfica
**Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Executado por:** Codex — Desenvolvedor
**SPEC de origem:** M2.9-B — Saneamento de credenciais de desenvolvimento
**Etapa anterior:** `docs/m2_9_a_preparacao_git.md` (M2.9-A) — risco **R-1** ("credenciais locais de desenvolvimento versionadas")

---

## 1. Objetivo e escopo

Eliminar as credenciais fixas dos arquivos de infraestrutura e scripts **antes do primeiro commit Git**, preservando a configuração local do projeto. Nenhum `add`, `commit` ou `push` foi executado (SPEC §5).

As 3 ocorrências apontadas em M2.9-A (§4.2 / R-1) e o tratamento aplicado — **valores omitidos deliberadamente neste documento** (ver §3.4):

| Arquivo (estado anterior) | Linha | Item | Tratamento |
|---|---|---|---|
| `docker-compose.yml` | 50 | `MYSQL_ROOT_PASSWORD: <senha-root literal>` | parametrizado (`"${DB_ROOT_PASS:?…}"`) |
| `docker-compose.yml` | 53 | `MYSQL_PASSWORD: <senha-app literal>` | parametrizado (`"${DB_PASS:?…}"`) |
| `scripts/dump_database.sh` | 18 | `DB_ROOT_PASS="<senha-root literal>"` | removida; credencial passa a vir do `.env` |

Ocorrência **adicional** encontrada na varredura desta tarefa (não prevista na SPEC §2): os mesmos literais estavam citados como **evidência** em `docs/m2_9_a_preparacao_git.md` (§4.2 e linha R-1). Como esse relatório é **candidato ao commit**, sem mascará-lo a correção no Compose/script seria anulada no próprio histórico do Git. As citações foram mascaradas (§3.4).

## 2. Estado inicial (evidências)

```
$ grep -rInE '<senha-root>|<senha-app>' . --exclude-dir=.git --exclude-dir=node_modules \
      --exclude-dir=vendor --exclude-dir=.next
./docker-compose.yml:50:      MYSQL_ROOT_PASSWORD: <senha-root>
./docker-compose.yml:53:      MYSQL_PASSWORD: <senha-app>
./scripts/dump_database.sh:18:DB_ROOT_PASS="<senha-root>"
./docs/m2_9_a_preparacao_git.md:156,157,158,191   (evidência do próprio relatório M2.9-A)
```

```
$ ls -la .env
(inexistente)   -> nenhum .env com credenciais foi criado (SPEC §3)
```

Contexto relevante: o projeto **já depende** de um `.env` local na raiz — `scripts/preparar_para_hd.sh` e `scripts/implantar_no_mac_m1.sh` abortam sem ele — e o `.env` já é ignorado pelo Git (M2.9-A §2). O `docker-compose.yml` era a única peça que **não** dependia do `.env`, e era exatamente onde estavam as senhas literais.

## 3. Alterações realizadas

### 3.1 `docker-compose.yml` (serviço `mysql`)

```diff
   mysql:
     image: mysql:8.0
     container_name: gpros_mysql
     restart: unless-stopped
     environment:
-      MYSQL_ROOT_PASSWORD: <senha-root literal>
+      # Credenciais obrigatorias, definidas no arquivo .env local (veja .env.example).
+      # Sem senha padrao no Compose: se a variavel faltar, o compose falha com erro
+      # claro de configuracao em vez de subir com uma senha insegura.
+      MYSQL_ROOT_PASSWORD: "${DB_ROOT_PASS:?DB_ROOT_PASS nao definida - crie o arquivo .env a partir do .env.example}"
       MYSQL_DATABASE: gpros
       MYSQL_USER: gpros
-      MYSQL_PASSWORD: <senha-app literal>
+      MYSQL_PASSWORD: "${DB_PASS:?DB_PASS nao definida - crie o arquivo .env a partir do .env.example}"
     ports:
       - "3306:3306"
```

Decisões:

- **Sem valor padrão** (`:-`) — conforme SPEC §3, a ausência da variável gera erro de configuração; o Compose não sobe com senha insegura.
- `MYSQL_DATABASE`/`MYSQL_USER` (`gpros`) foram **mantidos literais**: não são segredos e a SPEC §3 pede "preservar os demais parâmetros". (Se a Gerência quiser parametrizá-los, são 2 linhas — ver §7, D-2.)
- Nenhum outro serviço, volume, porta, dependência ou rede foi alterado (`backend`, `frontend`, `nginx`, `redis`, `worker`, `scheduler` intactos).

### 3.2 `scripts/dump_database.sh`

A finalidade é preservada (dump completo do banco em `database/crm_db_dump_<timestamp>.sql`) e a credencial passa a vir da configuração local:

```diff
-# Define credenciais diretamente do docker-compose.yml
-DB_HOST="127.0.0.1"
-DB_PORT="3306"
-DB_ROOT_USER="root"
-DB_ROOT_PASS="<senha-root literal>"
-DB_NAME="gpros"
-CONTAINER_NAME="gpros_mysql"
+SERVICE_NAME="mysql"
+CONTAINER_NAME="gpros_mysql"
+
+# Carrega as credenciais do .env da raiz (mesmo padrão dos demais scripts).
+ENV_FILE="${ROOT_DIR}/.env"
+if [[ ! -f "$ENV_FILE" ]]; then
+  echo "ERRO: arquivo .env nao encontrado em ${ROOT_DIR}" >&2
+  echo "      Crie o .env a partir do .env.example antes de executar o dump." >&2
+  exit 1
+fi
+
+set -a
+source "$ENV_FILE"
+set +a
+
+DB_ROOT_USER="${DB_ROOT_USER:-root}"
+
+# Ausência de variável obrigatória => erro claro de configuração.
+: "${DB_NAME:?ERRO: defina DB_NAME no arquivo .env}"
+: "${DB_ROOT_PASS:?ERRO: defina DB_ROOT_PASS no arquivo .env}"
```

```diff
-docker compose exec -T mysql mysqldump \
-  -u"${DB_ROOT_USER}" \
-  -p"${DB_ROOT_PASS}" \
-  "${DB_NAME}" \
+docker compose exec -T "${SERVICE_NAME}" \
+  sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump \
+      -u"$1" "$2" \
       --add-drop-database \
       --add-drop-table --comments --complete-insert --routines --triggers \
       --events --hex-blob --single-transaction --order-by-primary \
-      --default-character-set=utf8mb4 \
+      --default-character-set=utf8mb4' \
+  sh "${DB_ROOT_USER}" "${DB_NAME}" \
   > "${DUMP_FILE}"
```

- A senha **não** aparece em nenhuma linha de comando (nem no host, nem no container), terminal ou log: `MYSQL_PWD` é resolvido **dentro** do container a partir de `MYSQL_ROOT_PASSWORD`, que o Compose alimenta com o mesmo `.env` (§3.1). Verificado em §5.5.
- `DB_ROOT_PASS` continua **obrigatório** no `.env` (erro claro se ausente) e é usado numa checagem de coerência read-only: se divergir da senha já configurada no container, o script avisa (sem imprimir senha) e segue com a senha do container — a que efetivamente funciona.
- Banner: `Host: 127.0.0.1:3306` (não usado — o dump roda via `docker compose exec`) virou `Serviço: mysql (container gpros_mysql)`; `DB_HOST`/`DB_PORT` deixaram de existir como variáveis hardcoded do script.
- Todas as demais flags do `mysqldump`, o timestamp, o caminho do arquivo e as mensagens de progresso foram preservados.
- **Nenhum dump real foi executado** (SPEC §5); a execução foi simulada em sandbox com stub de `docker` (§5.4).

### 3.3 `.env.example` (raiz)

Já usava apenas placeholders (auditado em M2.9-A §4.2 — **nenhuma senha real**). Foi complementado com documentação, sem valores sensíveis:

```diff
+ # ============================================================================
+ # Exemplo de configuracao local.
+ # Copie este arquivo para .env, na raiz do projeto, e preencha com os valores
+ # do ambiente local. O .env NAO deve ser versionado (ver .gitignore).
+ # Use apenas placeholders neste exemplo: nunca grave senhas reais aqui.
+ # ============================================================================
  DB_HOST=db
  DB_NAME=seu_nome_de_banco
  DB_USER=seu_usuario
+ # Senhas: o docker-compose.yml as usa em MYSQL_PASSWORD e MYSQL_ROOT_PASSWORD,
+ # e os scripts em scripts/ as usam para dump/importacao (via ambiente).
  DB_PASS=sua_senha
  DB_ROOT_PASS=senha_forte_de_root
+ # Opcional: usuario administrativo usado pelos scripts de dump/importacao
+ # (padrao: root, quando nao definido).
+ # DB_ROOT_USER=root
```

Comentários foram colocados **em linhas próprias** (nunca após o valor) para não afetar o parsing do `.env` pelo Compose, pelo `dotenv` do Laravel ou pelo `source` dos scripts.

**Nenhum `.env` foi criado** (SPEC §3): `ls -la .env` → inexistente (§2).

### 3.4 `docs/m2_9_a_preparacao_git.md` (mascaramento)

Evidência que citava os literais foi higienizada, preservando o histórico técnico:

| Local | Antes | Depois |
|---|---|---|
| §4.2 (bloco de evidência) | valores literais das senhas | `MYSQL_ROOT_PASSWORD: "${DB_ROOT_PASS:?…}" (parametrizado em M2.9-B)` / `DB_ROOT_PASS fixa (removida em M2.9-B)` |
| §5.2 linha **R-1** | descrição com os literais e status "não corrigido" | descrição sem literais e status "**tratado em M2.9-B**", apontando para este relatório |

Os números de linha de `.env.example` citados no bloco de evidência foram ajustados (§3.3 mudou o arquivo).

### 3.5 Arquivos deliberadamente **não** alterados

| Arquivo | Motivo |
|---|---|
| `scripts/implantar_no_mac_m1.sh`, `scripts/preparar_para_hd.sh` | **não** contêm senha fixa (leem `DB_ROOT_PASS` do `.env`); apenas o *método* de passagem é o antigo (`-p"${DB_ROOT_PASS}"`) — ver I-4 |
| `backend/.env.example`, `backend/*` | já sem segredos; código de negócio fora de escopo (SPEC §5) |
| `.gitignore` | auditado na SPEC §2/§4 — resultou em **uma** regra aditiva (`/.env*`), ver §3.6 |
| `nginx/default.conf`, `Dockerfile`s, `backend/docker/*` | varredura: 0 credenciais literais |

### 3.6 `.gitignore` (raiz) — lacuna de `.env` fechada

A SPEC §2 inclui o `.gitignore` e a §4 exige confirmar que nenhum arquivo sensível está entre os candidatos. Na revalidação das regras apareceu uma **lacuna real** (não coberta em M2.9-A): o template original ignora `.env`, `.env.local`, `.env.development.local`, `.env.test.local` e `.env.production.local`, e o bloco M2.9-A cobria `/backend/.env.*` e `/frontend/.env.*` — mas **`.env.production`, `.env.staging`, `.env.test` e `.env.development` na raiz não eram ignorados**. Um `.env.production` real (uso comum com Compose) seria candidato ao commit.

```diff
 /frontend/.env.*
 !/frontend/.env.example
+
+ # --- M2.9-B: variantes de .env na raiz (antes só '/.env' e as quatro do template) ---
+ /.env*
+ !/.env.example
```

Verificação por exit code de `git check-ignore -q`:

| Caminho | Situação |
|---|---|
| `.env`, `.env.local`, `.env.production`, `.env.staging`, `.env.test`, `.env.development`, `.env.qa` | **IGNORADO** |
| `backend/.env`, `backend/.env.production`, `frontend/.env.local`, `frontend/.env.production` | **IGNORADO** |
| `.env.example`, `backend/.env.example` | **versionável** (preservados) |

Regra **aditiva** (`/.env*` + negação `!/.env.example`, avaliada depois de `/.env`): nenhum arquivo saiu do disco ou deixou de ser candidato — a comparação `comm` das listas de candidatos mostrou **apenas** a entrada deste novo relatório. No disco não existe nenhum `.env*` além dos dois `.env.example` (`find . -name '.env*'`).

## 4. Variáveis utilizadas

| Variável | Definida em | Consumida por | Obrigatória |
|---|---|---|---|
| `DB_ROOT_PASS` | `.env` da raiz (documentada em `.env.example`) | `docker-compose.yml` → `MYSQL_ROOT_PASSWORD`; `scripts/dump_database.sh` (validação + coerência); `scripts/preparar_para_hd.sh` e `scripts/implantar_no_mac_m1.sh` | **Sim** — Compose falha sem ela; scripts idem |
| `DB_PASS` | `.env` da raiz | `docker-compose.yml` → `MYSQL_PASSWORD`; `backend/.env` (aplicação) | **Sim** no Compose |
| `DB_NAME` | `.env` da raiz | `scripts/*.sh` (dump/importação) e `backend/.env` | **Sim** nos scripts |
| `DB_HOST`, `DB_USER` | `.env` da raiz | `backend/.env` (aplicação) e documentação | Não para o Compose (parâmetros literais preservados) |
| `DB_ROOT_USER` **(nova, opcional)** | `.env` da raiz (opcional) | `scripts/dump_database.sh` (default `root`) | Não |

Nenhuma senha padrão foi introduzida em qualquer arquivo.

## 5. Validações

### 5.1 Sintaxe

```
$ for f in scripts/*.sh; do bash -n "$f" && echo "OK  $f"; done
OK  scripts/dump_database.sh
OK  scripts/implantar_no_mac_m1.sh
OK  scripts/preparar_para_hd.sh

$ ruby -ryaml -e 'd=YAML.load_file("docker-compose.yml"); puts d["services"].keys.sort'
YAML OK - servicos: backend,frontend,mysql,nginx,redis,scheduler,worker
```

- `shellcheck` não está instalado no ambiente; a checagem de shell foi feita com `bash -n` (parser oficial do `bash`) **e** pelas execuções reais em sandbox (§5.4).
- `python3` não tem PyYAML instalado; o YAML foi validado com o parser YAML do Ruby (stdlib).
- `docker compose config` **não** foi executado (SPEC §5 proíbe Docker). A sintaxe `${VAR:?mensagem}` é a interpolação padrão do Compose (v1/v2); o projeto usa a invocação `docker compose` (v2) em todos os scripts — a validação **de runtime** dessa interpolação fica na primeira subida real do stack (ver §6, I-5).

### 5.2 Varredura de senhas literais (arquivos ativos)

```
$ grep -rInE '<senha-root>|<senha-app>' . --exclude-dir=.git \
      --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=.next
OK: 0 ocorrencias
```

Cobre os 4 arquivos tratados (`docker-compose.yml`, `scripts/dump_database.sh`, `.env.example`, `docs/m2_9_a_preparacao_git.md`) e todo o restante do repositório. Varredura complementar de outros padrões de credencial em infra/scripts (`PASSWORD|PASS|PWD|SENHA` atribuídos) retornou **apenas** placeholders (`sua_senha`, `senha_forte_de_root`, `null` do `backend/.env.example`) e referências a variáveis.

### 5.3 Coerência Compose × script × `.env.example`

```
$ grep -oE '\$\{[A-Z_]+' docker-compose.yml | tr -d '${' | sort -u
DB_PASS
DB_ROOT_PASS
OK   DB_PASS documentada no .env.example
OK   DB_ROOT_PASS documentada no .env.example
```

| Fonte | Variáveis | Coerência |
|---|---|---|
| `docker-compose.yml` (serviço `mysql`) | `${DB_ROOT_PASS}`, `${DB_PASS}` | ambas presentes no `.env.example` e usadas pelos scripts reais |
| `scripts/dump_database.sh` | exige `DB_NAME`, `DB_ROOT_PASS`; opcional `DB_ROOT_USER`, `DB_NAME` usado no dump | iguais aos do Compose/app; carrega o mesmo `ENV_FILE="${ROOT_DIR}/.env"` |
| `.env.example` | `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_ROOT_PASS` (+ `DB_ROOT_USER` comentada) | superset do exigido pelo Compose |

Uma única origem de verdade (`.env` da raiz) alimenta Compose, scripts e aplicação — nenhum valor duplicado em arquivo versionado.

### 5.4 Testes funcionais em sandbox (stub de `docker`) — sem Docker e sem banco

Para validar o script sem violar a SPEC §5 (nada de Docker, containers ou banco), a execução foi feita em `/tmp/gpros_m2tb/sandbox`: cópia do script + `.env` de teste + um `docker` **stub** no `PATH` que apenas registra o argv e devolve saídas simuladas (`ps` → `gpros_mysql`, `inspect` → `healthy`, `compose exec` → 10 linhas de "dump"). **Nada foi executado dentro do repositório.**

| Teste | Cenário | Observado |
|---|---|---|
| **T-1** | `.env` completo | exit **0**; `database/crm_db_dump_20261012_095425.sql` criado (10 linhas, 4,0 K); mensagem "Dump concluído com sucesso!" |
| **T-2** | sem `.env` | exit **1**; `ERRO: arquivo .env nao encontrado em …` + `Crie o .env a partir do .env.example antes de executar o dump.` |
| **T-3** | `.env` sem `DB_ROOT_PASS` | exit **1**; `line 38: DB_ROOT_PASS: ERRO: defina DB_ROOT_PASS no arquivo .env` |
| **T-4** | `DB_ROOT_PASS` divergente da senha do container | `AVISO: DB_ROOT_PASS do .env difere da senha configurada no container gpros_mysql.` (sem imprimir senha) e prossegue com exit **0** |
| **T-5** | `DB_ROOT_PASS=` vazio | exit **1** (mesmo erro de T-3) — variável vazia também falha, não passa silenciosamente |

### 5.5 Ausência de credenciais em linha de comando / terminal / log

`argv` registrado pelo stub `docker` durante o T-1, no host:

```
ARGV: <ps> <--format> <{{.Names}}>
ARGV: <inspect> <-f> <{{range .Config.Env}}{{println .}}{{end}}> <gpros_mysql>
ARGV: <compose> <exec> <-T> <mysql> <sh> <-c> <MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump …> <sh> <root> <gpros>
```

- Ocorrências da senha no `argv` do host: **0** — o comando entregue ao container contém apenas a *referência* `$MYSQL_ROOT_PASSWORD`, expandida **dentro** do container.
- Ocorrências da senha na saída do script (stdout/stderr): **0**.
- O padrão antigo `-p"${DB_ROOT_PASS}"` (que expunha o valor em `ps`) foi eliminado do `dump_database.sh`.
- O aviso de divergência também não imprime nenhum valor.

### 5.6 `.env` ignorado e `.env.example` versionado

Evidência na tabela de §3.6 (mesma execução de `git check-ignore -q`). O comando de proteção previsto no checklist de M2.9-A §6.2 continua válido:

```
$ git check-ignore -q .env backend/.env frontend/.env.local && echo "OK" || echo "ATENCAO"
OK
```

### 5.7 Candidatos ao commit — nenhum arquivo sensível

```
$ git ls-files --others --exclude-standard | wc -l
496          # 494 (M2.9-A, pré-relatórios) + relatório M2.9-A + este relatório
$ git ls-files --others --exclude-standard | grep -E '(^|/)\.env$|\.log$|tsbuildinfo|\.sqlite|\.dump$|\.pem$|\.key$'
(OK: nenhum)
$ git ls-files --others --exclude-standard | grep -c 'backend/database/migrations/.*\.php'   -> 87
$ git ls-files --others --exclude-standard | grep -cE '(^|/)(vendor|node_modules|\.next)/'  -> 0
$ git ls-files --others --exclude-standard | grep -E '(^|/)\.env'                            -> apenas .env.example e backend/.env.example
```

| Grupo | Candidatos |
|---|---|
| `backend/` | 286 (87 migrations, 17 seeders, 15 testes) |
| `frontend/` | 163 |
| `docs/` | 36 (16 relatórios M1–M2.8-B + M2.9-A + este M2.9-B) |
| `scripts/` | 3 |
| `nginx/` | 1 |
| raiz | 7 |
| **Total** | **496** |

Lista preservada para QA: `/tmp/gpros_m2tb/cand_m2_9_b.txt` (comparável a `/tmp/gpros_m28b/cand_after.txt`).

## 6. Incompatibilidades e observações

| # | Item | Situação / recomendação |
|---|---|---|
| **I-1** | Serviço `db` e container `crm-db` **não existem** neste projeto | `scripts/preparar_para_hd.sh:27,30` e `scripts/implantar_no_mac_m1.sh:41,45,52,58` usam `docker compose … db` / `docker inspect crm-db`, mas o compose tem serviço **`mysql`** e container **`gpros_mysql`** (herança do projeto base). **Pré-existente e não corrigido** (fora do escopo de credenciais da SPEC §2/§3 — mudaria comportamento de scripts não listados). Recomendação: tarefa própria para alinhar os nomes (**encaminhado na M2.10-B** — `docs/m2_10_b_preparacao_ambiente.md` §4.4 DV-4 e §12 D-B6; **não corrigido**, por ser arquivo de script/configuração fora do escopo desta SPEC) |
| **I-2** | Layout de dump inconsistente entre scripts | `preparar_para_hd.sh` grava `crm_db_dump_*.sql` na **raiz**; `dump_database.sh` grava em **`database/`**; `implantar_no_mac_m1.sh` procura na raiz. Ambos os locais já são ignorados pelo Git. Pré-existente, sem impacto de segurança |
| **I-3** | Pasta `database/` **não existe** no disco | `dump_database.sh` falharia no redirecionamento (`No such file or directory`) até a pasta ser criada. **Não corrigido** (comportamento pré-existente; a SPEC pede preservar a finalidade, não ampliar escopo — na execução em sandbox a pasta existia). Recomendação: `mkdir -p database` no script, em tarefa própria |
| **I-4** | `-p"${DB_ROOT_PASS}"` em outros dois scripts | `preparar_para_hd.sh:30` e `implantar_no_mac_m1.sh:58` ainda passam a senha por argumento (visível em `ps`). **Não contêm senha fixa** (leem do `.env`), logo não são alvo da SPEC §3. Recomendação: aplicar o mesmo padrão `MYSQL_PWD` do `dump_database.sh` |
| **I-5** | Interpolação `${VAR:?msg}` do Compose validada só estaticamente | Sem executar Docker (SPEC §5) não é possível rodar `docker compose config`; a validação de runtime ocorre na primeira subida real do stack. Risco baixo: é sintaxe padrão do Compose v1/v2, e o projeto invoca `docker compose` (v2) em todos os scripts |
| **I-6** | `REDIS_PASSWORD=null` / `MAIL_PASSWORD=null` | Placeholders do esqueleto Laravel em `backend/.env.example`; nenhum segredo. Nada a fazer (informativo) |

> **Encaminhamento para a M2.10-B** (`docs/m2_10_b_preparacao_ambiente.md`): os itens **I-1**, **I-3** e **I-4** continuam **pré-existentes e não corrigidos**, mas passaram a ter destino formal no plano de ambiente isolado da M2.10-B:
>
> - **I-1** (serviço `db`/container `crm-db`/porta 8080 inexistentes) → M2.10-B §4.4 (**DV-4**) e §12 (**D-B6**). A M2.10-B acrescenta um risco que agrava o item: `scripts/implantar_no_mac_m1.sh` começa com `docker compose down -v`, que **apaga o volume MySQL** do projeto em que for executado (M2.10-B §6, **R-2**). **Não executar esse script.**
> - **I-3** (pasta `database/` ausente) → M2.10-B §4.6.
> - **I-4** (senha por argumento `-p` em `preparar_para_hd.sh`/`implantar_no_mac_m1.sh`) → M2.10-B §4.6 e §5.4 (padrão obrigatório `MYSQL_PWD`).
>
> A M2.10-B também registra a **ausência de `healthcheck`** no Compose (M2.10-B §4.2/§6, **R-6**), que impede `dump_database.sh` de concluir a espera de prontidão, e reforça que **nenhum `.env` real** deve ser criado nesta fase (M2.10-B §8, E5).

## 7. Riscos, decisões e avaliação da regra STOP

### 7.1 Risco de configuração do MySQL existente (mitigado e escalado)

`MYSQL_ROOT_PASSWORD` e `MYSQL_PASSWORD` só têm efeito na **primeira inicialização** de um diretório de dados vazio. O volume `gpros_mysql_data` já foi inicializado com as senhas anteriores. Se o operador preencher o `.env` com senhas **novas e diferentes**, o MySQL **continua com as senhas antigas** → aplicação e scripts deixam de autenticar (os **dados não são perdidos**, mas o acesso é interrompido até um `ALTER USER`).

Mitigações aplicadas nesta tarefa:

1. `scripts/dump_database.sh` detecta a divergência entre `.env` e container e **avisa**, seguindo com a senha que efetivamente funciona (teste T-4);
2. `backend/.env` (credenciais da aplicação) **não foi tocado**;
3. `.env.example` e o aviso do script apontam a origem única de verdade (`.env` da raiz).

**D-1 — decisão necessária da Gerência:** ao criar o `.env` local (passo obrigatório antes da próxima subida do stack, §3.1), preencher com **os mesmos valores já usados hoje pelo ambiente local**. Como o `.env` não é versionado, esses valores não aparecem em nenhum documento deste repositório. Se a Gerência decidir **rotacionar** as senhas, é necessário procedimento próprio: `ALTER USER` dentro do MySQL + atualizar `backend/.env` e `.env`, com janela combinada — fora do escopo desta SPEC.

**D-2 — decisão opcional:** `MYSQL_DATABASE`/`MYSQL_USER` (`gpros`) permanecem literais (parâmetros, não segredos — "preservar os demais parâmetros", SPEC §3). Parametrizá-los via `DB_NAME`/`DB_USER` são 2 linhas, se a Gerência preferir.

### 7.2 Avaliação da regra STOP (SPEC §6)

| Condição de parada | Avaliação |
|---|---|
| "a alteração exige modificar serviços externos" | **Não ocorre** — nenhum container, volume, serviço ou banco foi acessado/alterado; nenhuma senha foi trocada em nenhum lugar |
| "introduz risco concreto de perda de acesso a dados" | **Não há perda de dados** (volume intacto, nada recriado). Existe risco de **perda temporária de acesso**, apenas se as senhas do `.env` divergirem das já inicializadas no volume — risco de **configuração**, mitigado por T-4, `.env.example` e pela decisão D-1 |

Por isso a tarefa foi **concluída** (alteração exigida pela SPEC §3) em vez de interrompida, com a decisão de valores **explicitamente escalada (D-1)**.

**Mudança de comportamento operacional que a Gerência deve conhecer:** hoje não existe `.env` no disco e o stack subia com as senhas literais. Após esta tarefa, a próxima subida **exige** `.env` com `DB_ROOT_PASS` e `DB_PASS` — comportamento intencional da SPEC §3 ("falhar com erro claro em vez de subir com senha insegura").

## 8. Conformidade com as restrições da SPEC §5

| Restrição | Situação |
|---|---|
| Não modificar `gpros-crm-base` | ✅ nenhum acesso/escrita |
| Não alterar código de negócio | ✅ nenhum arquivo em `backend/app`, `backend/routes`, `frontend/*`; alterações restritas a infra (`.gitignore`, `docker-compose.yml`), scripts, `.env.example` e documentos |
| Não executar Docker | ✅ nenhum comando `docker` real — apenas o **stub** em `/tmp/gpros_m2tb/sandbox/bin/docker` |
| Não executar dumps | ✅ dump apenas simulado (stub, 10 linhas) — nenhum banco acessado |
| Não instalar dependências | ✅ nada instalado (`composer`/`npm`/`brew` não executados) |
| Não executar migrations/seeders | ✅ nenhum `artisan`/`php` de aplicação executado |
| Não realizar `git add`/commit/push | ✅ índice vazio, 0 commits, 0 remotes, nada de `reset`/`clean` |
| Não criar `.env` com credenciais | ✅ `.env` inexistente no disco |
| **Verificações usadas** | `bash -n`, `ruby -ryaml`, `grep`, `find`, `comm`, `ls`, `git check-ignore -q`, `git ls-files --others --exclude-standard`, `git status --porcelain`, `git rev-parse`, `git remote -v` — todas não destrutivas |

## 9. Estado final do repositório

| Item | Estado |
|---|---|
| Commit | 0 (branch `main` ainda "não nascida") |
| Arquivos rastreados | 0 (`git ls-files` vazio) |
| Índice (staging) | vazio — nenhum `git add` executado |
| Remotes | 0 (`git remote -v` vazio) |
| Candidatos ao commit | **496** (nenhum sensível) — lista em `/tmp/gpros_m2tb/cand_m2_9_b.txt` |
| `.env` no disco | inexistente (nada criado; nada apagado) |
| Senhas literais em arquivos do repositório | **0** (§5.2) |
| Banco/containers/volumes | intocados |
| Arquivos **alterados** nesta tarefa (5) | `docker-compose.yml`, `scripts/dump_database.sh`, `.env.example`, `.gitignore`, `docs/m2_9_a_preparacao_git.md` (mascaramento) |
| Arquivo **criado** (1) | `docs/m2_9_b_saneamento_credenciais.md` (este relatório) |

**Impacto no checklist de commit (M2.9-A §6.2):** a contagem esperada de arquivos passa de **495 para 496** (entra este relatório); as demais checagens continuam válidas e foram revalidadas aqui (`.env` ignorado, `*.log`/`*.tsbuildinfo` ignorados, 87 migrations, 0 `vendor`/`node_modules`/`.next`). Pré-condições do commit permanecem: **autorização da Gerência** + **R-5** (identidade Git) + **D-1** (valores do `.env`) + **P-1/P-2/P-3** (M2.9-A) e **P-6** para `push`.

## 10. Encerramento

- **Entregável:** este relatório + as alterações de §3 (infra, script, `.env.example`, `.gitignore` e higienização do relatório anterior).
- **Resultado:** nenhuma senha fixa de desenvolvimento permanece em arquivo versionado ou candidato ao commit; nenhuma senha padrão foi introduzida; a configuração local continua vindo do `.env` (ignorado pelo Git).
- **Validações:** sintaxe (`bash -n`, YAML), varredura de literais (0), coerência Compose × script × `.env.example`, 5 testes funcionais em sandbox (incluindo os 3 cenários de erro claro) e ausência de credenciais em `argv`/terminal/log.
- **Aguarda:** QA da Gerência e as decisões **D-1** (§7.1), **D-2** (§7.1) — além de R-5 e P-1/P-2/P-3 herdadas de M2.9-A.

**STOP:** nenhum `git add`, `commit` ou `push` foi executado. Encerrado após o relatório, aguardando QA.

**Ferramentas e contingência CodeGraph (`AGENTS.md`):** a consulta obrigatória foi a **primeira** ação de descoberta de código desta tarefa — `mcp__codegraph.codegraph_explore` não está disponível neste ambiente e `codegraph explore "docker-compose.yml scripts/dump_database.sh credenciais .env sanitizacao"` respondeu `✗ CodeGraph isn't available here — no .codegraph/ index exists (…) do not run it yourself`. Contingência registrada: a descoberta foi feita com `grep`/`find` e leitura direta; o índice `.codegraph/` **não foi criado**. Observação: a tarefa é de infraestrutura/credenciais e documentação — não há fluxo ou dependência de código a analisar; o único grafo relevante (Compose → `.env` → scripts → aplicação) está mapeado em §4/§5.3.