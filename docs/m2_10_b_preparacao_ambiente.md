# M2.10-B — Preparação do ambiente isolado e consolidação das decisões

**Projeto:** GPROS Gráfica
**Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**SPEC de origem:** M2.10-B — Preparação do ambiente isolado e consolidação das decisões
**Documentos-base:** `docs/m2_10_a_consolidacao_dominio.md`, `docs/m2_8_a_inventario_schema.md`, `docs/m2_8_a_plano_saneamento.md` (revisado em M2.8-B e M2.10-A), `docs/m2_8_b_validacao_plano.md`, `docs/m2_9_b_saneamento_credenciais.md`, `docs/m2_9_c_commit_inicial.md`
**Baseline Git:** `f2af7b155a34e6e81ced118adf7394024200e632` (`chore: baseline inicial do GPROS Grafica`) — **não modificado**
**Natureza:** **exclusivamente análise, documentação e verificação local não destrutiva.**

---

## 1. Objetivo, escopo e natureza

Este relatório consolida as decisões **O-1 a O-4** aprovadas pela Gerência, inventaria as configurações de ambiente já existentes no repositório e especifica — **sem executar** — a arquitetura do ambiente descartável que servirá à inspeção futura do banco legado, com o consequente plano de inspeção, riscos de isolamento e pré-condições de autorização.

| Indicador | Valor |
|---|---|
| Bancos/c containers/volumes criados, iniciados ou alterados | **nenhum** |
| Comandos Docker executados (inclusive `ps`/`volume ls`) | **nenhum** |
| Acesso ao banco atual | **nenhum** — nenhuma conexão, `mysql`, `mysqldump`, `migrate`, `db:*` |
| `php artisan` executado | **nenhum** (nem `route:list`, nem `migrate`/`migrate:status`, nem PHPUnit) |
| DDL/DML executado | **nenhum** |
| Migrations/seeders criados ou alterados | **nenhum** |
| Código funcional modificado | **nenhum** (nada em `backend/app`, `backend/routes`, `frontend/`) |
| Arquivos de configuração alterados (`.env.example`, `docker-compose.yml`, `Dockerfile`, `nginx/`, `scripts/`) | **nenhum** |
| `.env` criado | **nenhum** |
| Dependências instaladas | **nenhuma** |
| Projeto `gpros-crm-base` (e demais projetos) | **apenas leitura de arquivos** — nada modificado |
| Deploy | **nenhum** |
| `git add` / `commit` / `push` | **nenhum** — alterações **apenas documentais e não commitadas** |
| Saneamento físico | **não iniciado; não autorizado** |

> **Distinção fundamental (SPEC §5).** A remoção das três tabelas D (`work_sites`, `shift_types`, `scale_types`) é uma **decisão definitiva de domínio** (DD-1/DD-2/DD-3, M2.10-A §3). **Decisão não é autorização de execução:** nenhum `DROP` está autorizado; a F5 continua sujeita às pré-condições de dados (F2P, backup, exportações, ensaio de restauração) e à aprovação expressa da Gerência (§8).

---

## 2. Método, instrumentos e contingência CodeGraph

**Ordem obrigatória de análise (AGENTS.md).** A primeira ação de descoberta foi `codegraph explore` no terminal (a ferramenta MCP `mcp__codegraph.codegraph_explore` não está disponível na sessão). Retorno literal:

```
$ codegraph explore "docker-compose mysql backend env example backup restore"
✗ CodeGraph isn't available here — no .codegraph/ index exists in
  /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica.
  (… do not run it yourself …)
```

**Contingência aplicada:** o índice `.codegraph/` **não existe** nesta cópia e **não foi criado** (decisão do proprietário). Toda a extração veio de leitura direta e de comandos de leitura do sistema operacional, conforme permite o AGENTS.md após a falha do CodeGraph.

| Instrumento | Finalidade | Escrita? |
|---|---|---|
| `read_files` | `docker-compose.yml`, `.env.example`, `backend/.env.example`, `.gitignore`, `backend/Dockerfile`, `frontend/Dockerfile`, `nginx/default.conf`, `backend/config/database.php`, `backend/composer.json`, `codegraph.json`, docs M2.8-A/B, M2.9-A/B/C, M2.10-A, `m1_inventario_base.md` | não |
| `grep -rn` | Referências a `8080`, `crm-db`, `compose up -d db`, `DB_HOST=db`, `3306`, `healthcheck`, colunas residuais | não |
| `find` / `ls` | Dumps `*.sql` no workspace, `.env` existentes (só presença), pasta `database/`, contagem de migrations (**87**) | não |
| `lsof -nP -iTCP -sTCP:LISTEN` | Portas efetivamente em escuta nesta máquina | não |
| `git --no-pager status/log` | Confirmar baseline e ausência de commits | não |

**Não foram executados** comandos Docker de qualquer espécie (nem de leitura como `docker ps`/`docker volume ls`), em conformidade com a SPEC §3 (“somente inspeções de arquivos e configurações existentes”) e §8. Consequência: **o estado real de containers/volumes/imagens permanece não verificado** e é tratado como pendência **D-B1** (§12).

---

## 3. Decisões O-1 a O-4 incorporadas

As quatro decisões estão **encerradas** e substituem, onde houver divergência, os itens homônimos que a M2.10-A §11 registrava como “em aberto”.

| # | Decisão (SPEC §2) | Redação vinculante | Efeito no plano | Fases |
|---|---|---|---|---|
| **O-1** | **Dados comerciais de `work_sites`** | Preservar **integralmente** por **exportação antes** da exclusão futura; **não migrar automaticamente** para `client_addresses`; planejar a identificação de **vínculos com clientes**, **duplicidades** e **endereços comerciais válidos**; qualquer migração comercial dependerá de **inspeção real + mapeamento determinístico + QA específico**. A **exclusão de `work_sites` permanece bloqueada até a preservação ser comprovada** | Confirma e **amplia** a F2P: além do dump, exige **relatório de vínculos/duplicidades/endereços válidos**. **Nenhuma migração automática** é autorizada. `client_addresses` **não** é destino automático | F2P → **bloqueia F5** |
| **O-2** | **`clients.estimated_work_sites`** | **Remover na futura fase F2**, após **confirmação do schema real**, **análise de dados** e **backup**; **não reutilizar** o campo no domínio Gráfica | F2 **deixa de ser condicional**: a coluna é removida (FK→índice→coluna). O campo **não** é reaproveitado nem renomeado | F2 |
| **O-3** | **Tabelas operacionais Facilities** | **Antes de qualquer exclusão:** backup integral do banco + **exportação individual das 20 tabelas da classe C** + **registro de contagens, estrutura e integridade** + **ensaio de restauração em ambiente descartável** | Substitui a antiga “D-3” (que admitia apenas o dump): a exportação das 20 tabelas é **obrigatória e incondicional**, com registro de contagens/estrutura e ensaio de restauração | F0 + F3/F4 |
| **O-4** | **Histórico de migrations** | **Preservar as 87 migrations históricas**; o saneamento será implementado por **novas migrations**, **sem modificar o histórico existente** | Fecha formalmente a **D-4 = Opção A** (era “encaminhada” na M2.10-A). Nenhuma migration histórica é editada, consolidada ou removida | F7 |

**Leitura combinada O-1 + O-3 (regra de preservação definitiva):**

1. **Nada é excluído com base em “a funcionalidade foi removida do código”.** A prova exigida é **medição no banco real** + **exportação verificável**.
2. A ordem de preservação é: **backup integral** → **exportação individual das 20 tabelas C (O-3)** → **exportação comercial de `work_sites` + relatório de vínculos/duplicidades/endereços válidos (O-1)** → **exportação das 5 colunas resíduo (V4)** → **só então** desacoplamento e remoção.
3. **Exportação ≠ migração.** Nenhum dado comercial entra em `client_addresses` sem **mapeamento determinístico** e **QA específico** autorizados em tarefa própria (O-1).

**O que muda em relação à M2.10-A:**

| Item | M2.10-A | M2.10-B (estado atual) |
|---|---|---|
| O-1 | Pergunta à Gerência; `DROP` de `work_sites` bloqueado por indefinição | **Respondida:** preservação integral por exportação, **sem** migração automática; bloqueio permanece por **comprovação** de preservação |
| O-2 | Pergunta à Gerência; F2 condicional | **Respondida:** remover na F2 (com schema real + análise de dados + backup); não reutilizar |
| D-3 / O-3 | Pendente (dump bastaria?) | **Decidida:** backup + exportação individual das 20 tabelas + contagens/estrutura/integridade + ensaio de restauração |
| D-4 / O-4 | Encaminhada (Opção A), faltava registro formal | **Decidida e registrada:** 87 migrations preservadas; saneamento por **novas** migrations |

---

## 4. Inventário das configurações existentes

### 4.1 Serviços declarados em `docker-compose.yml` (raiz)

| Serviço | Imagem / build | `container_name` | Portas publicadas | Volume montado | Rede |
|---|---|---|---|---|---|
| `frontend` | build `./frontend/Dockerfile` (node:18-alpine) | `gpros_frontend` | — (interna: 3000) | `./frontend:/app` + `gpros_frontend_node_modules`, `gpros_frontend_next` | `gpros_network` |
| `backend` | build `./backend/Dockerfile` (php:8.3-fpm) | `gpros_backend` | — (interna: 9000) | `./backend:/var/www/html` | `gpros_network` |
| `nginx` | `nginx:alpine` | `gpros_nginx` | **`80:80`** | `./nginx/default.conf`, `./backend:/var/www/html` | `gpros_network` |
| `mysql` | `mysql:8.0` | `gpros_mysql` | **`3306:3306`** | `gpros_mysql_data:/var/lib/mysql` | `gpros_network` |
| `redis` | `redis:7-alpine` | `gpros_redis` | — (não publicado) | — | `gpros_network` |
| `worker` | build `./backend/Dockerfile` | `gpros_worker` | — | `./backend:/var/www/html` | `gpros_network` |
| `scheduler` | build `./backend/Dockerfile` | `gpros_scheduler` | — | `./backend:/var/www/html` | `gpros_network` |

- **Rede:** `gpros_network` (driver `bridge`), declarada no arquivo.
- **Volumes nomeados:** `gpros_mysql_data`, `gpros_frontend_node_modules`, `gpros_frontend_next`.
- **Dependências (runtime):** `backend`, `worker` e `scheduler` dependem de `mysql` + `redis`; `nginx` depende de `backend`.
- O arquivo **não declara `version:`** (formato Compose V2) e **não declara `healthcheck`** em nenhum serviço.
- Roteamento HTTP (`nginx/default.conf`): `/` → `frontend:3000`; `/api/` → `backend:9000` (`/var/www/html/public/index.php`).

### 4.2 Versão e configuração do MySQL

| Item | Valor |
|---|---|
| Imagem | `mysql:8.0` (tag flutuante na série 8.0) |
| Versão observada em artefato local | **8.0.46** (`MySQL dump 10.13 Distrib 8.0.46 … (aarch64)`, header do dump legado do projeto base) |
| Base criada | `MYSQL_DATABASE: gpros` (**literal** no Compose) |
| Usuário criado | `MYSQL_USER: gpros` (**literal** no Compose) |
| Senhas | `MYSQL_ROOT_PASSWORD` ← `${DB_ROOT_PASS:?…}` e `MYSQL_PASSWORD` ← `${DB_PASS:?…}` — **exigidas**: sem `.env`, o Compose **falha** de propósito (nenhuma senha padrão no arquivo) |
| Charset | Não fixado no Compose; Laravel usa `utf8mb4`/`utf8mb4_unicode_ci` (`backend/config/database.php`); o dump legado usa `utf8mb4` |
| Porta | `3306:3306` — **publicada em todas as interfaces do host** |
| Volume de dados | `gpros_mysql_data` → `/var/lib/mysql` |
| `healthcheck` | **ausente** |

### 4.3 Dependências entre backend e banco

| Dependência | Evidência |
|---|---|
| Driver PHP | `pdo_mysql` instalado na imagem (`backend/Dockerfile`) |
| Configuração | `backend/config/database.php` → conexão `mysql`: `DB_HOST` (default `127.0.0.1`), `DB_PORT` (`3306`), `DB_DATABASE` (default `laravel`), `DB_USERNAME` (default `root`), `DB_PASSWORD` |
| Origem dos valores | **`backend/.env`** (não versionado) — o Compose **não** define `env_file`/`environment` de banco para `backend`, `worker` ou `scheduler` |
| Compatibilidade | PHP 8.3 (`php:8.3-fpm`) × `"php": "^8.2"` e Laravel `^11.31` (`backend/composer.json`) — ok |
| Serviços dependentes de banco | `backend`, `worker` (`queue:work redis`), `scheduler` (`schedule:run` a cada 60 s) |
| Estado real | **`backend/.env` ausente** hoje no disco → a aplicação não conecta até esse arquivo existir |

### 4.4 Variáveis exigidas pelos arquivos `.env.example`

| Arquivo | Variáveis | Situação |
|---|---|---|
| `.env.example` (raiz) | `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_ROOT_PASS` (opcional `DB_ROOT_USER`) — todos **placeholders** | Consumidas pelo **Compose** (`DB_PASS`, `DB_ROOT_PASS`) e pelos **scripts** (`DB_NAME`, `DB_ROOT_PASS`) |
| `backend/.env.example` | Esqueleto Laravel 11 (`APP_*`, `LOG_*`, `DB_CONNECTION=sqlite`, `SESSION_*`, `QUEUE_*`, `CACHE_*`, `REDIS_*`, `MAIL_*`, `AWS_*`, `VITE_*`) | **`DB_CONNECTION=sqlite`** e blocos `DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD` **comentados** |
| `frontend/.env.example` | **não existe** | — |

**Divergências operacionais identificadas (não corrigidas: são arquivos de configuração, fora do escopo documental desta tarefa):**

| # | Divergência | Impacto |
|---|---|---|
| **DV-1** | `.env.example` (raiz) traz **`DB_HOST=db`**, mas o serviço do Compose chama-se **`mysql`** (não existe serviço `db`) | Quem copiar o arquivo para `backend/.env` obtém host inexistente → falha de conexão. Herdado do projeto base (já registrado como **I-1** na M2.9-B) |
| **DV-2** | Não existe `.env.example` para **`backend/.env`** com os valores do Compose (`DB_CONNECTION=mysql`, `DB_HOST=mysql`, `DB_PORT=3306`, `DB_DATABASE=gpros`, `DB_USERNAME=gpros`, `DB_PASSWORD` ← `DB_PASS`) | O `backend/.env.example` atual leva a SQLite; a configuração MySQL precisa ser montada à mão |
| **DV-3** | `MYSQL_DATABASE=gpros` e `MYSQL_USER=gpros` são **literais** no Compose, enquanto `DB_NAME`/`DB_USER` existem no `.env.example` | Divergência silenciosa se `DB_NAME` for trocado (o container continua criando `gpros`) — decisão **D-2** da M2.9-B, ainda aberta |
| **DV-4** | `implantar_no_mac_m1.sh` e `preparar_para_hd.sh` usam o serviço **`db`** e o container **`crm-db`** (inexistentes) e anunciam `http://localhost:8080` (porta que o Compose **não** publica) | Scripts **não executáveis** como estão; herança do projeto base (M2.9-B **I-1**) |

### 4.5 Volumes e caminhos persistentes declarados

| Volume / caminho | Uso | Persistência |
|---|---|---|
| `gpros_mysql_data` | Dados do MySQL (`/var/lib/mysql`) | **Persistente** — objeto de maior valor |
| `gpros_frontend_node_modules` | `node_modules` do frontend | Descartável |
| `gpros_frontend_next` | `.next` do frontend | Descartável |
| `./backend:/var/www/html` | **bind mount** do código | `backend/storage/` (logs, cache, sessions, views) grava **no host** |
| `./frontend:/app` | **bind mount** do código | idem |

> **Atenção:** volumes nomeados recebem o **prefixo do projeto Compose** (nome do diretório, p. ex. `gpros-grafica_gpros_mysql_data`). Como `gpros-crm-base/docker-compose.yml` declara **os mesmos nomes internos**, podem coexistir **dois volumes MySQL de mesmo nome lógico em projetos distintos** — ver §6, R-1. O volume efetivamente em uso **não foi verificado** (nenhum comando Docker foi executado): **D-B1**.

### 4.6 Scripts existentes (inicialização, backup e restauração)

| Script | Papel declarado | Comandos que dispara | Conformidade com este repositório |
|---|---|---|---|
| `scripts/dump_database.sh` | **Backup** (`mysqldump` → `database/crm_db_dump_<ts>.sql`) | `docker ps`, `docker compose up -d mysql`, `docker inspect`, `docker compose exec -T mysql … mysqldump` | **Alinhado** ao Compose atual (`mysql`/`gpros_mysql`), sem senha em linha de comando (`MYSQL_PWD` dentro do container). **Porém:** (a) depende da pasta `database/`, **inexistente** hoje (M2.9-B **I-3**); (b) espera `State.Health.Status == healthy`, mas o Compose **não declara `healthcheck`** → o laço percorre 60 tentativas (~2 min) e aborta |
| `scripts/implantar_no_mac_m1.sh` | **Inicialização/restauração destrutiva:** `down -v` → build `--no-cache` → `up -d db` → importa dump → `up -d` | `docker compose down -v`, `build --no-cache --pull`, `up -d db`, `mysql -uroot -p"$DB_ROOT_PASS"` | **Desalinhado** (DV-4): serviço `db`, container `crm-db`, porta 8080; ainda passa a senha como argumento visível em `ps` (M2.9-B **I-4**). **`down -v` apaga o volume MySQL** do projeto em que for executado → **risco de perda de dados** (R-2) |
| `scripts/preparar_para_hd.sh` | **Empacotamento** para transferência (dump + `tar.gz` do projeto) | `docker compose up -d db`, `mysqldump -uroot -p…`, `tar` | **Desalinhado** (DV-4) + senha em linha de comando (I-4) |

**Cobertura:** existe **backup** e **restauração** (legada, desalinhada). **Não existe** script de **restauração verificável** nem de **descarte** do ambiente de testes — ambos exigidos pela estratégia de §5.

### 4.7 Estado relevante no disco (verificações de leitura)

| Item | Verificação | Resultado |
|---|---|---|
| Migrations históricas | `ls backend/database/migrations \| wc -l` | **87** (primeira `2026_04_22_160000`, última `2026_09_15_090400`) — coerente com O-4 |
| Colunas resíduo | `grep` nas migrations por `work_site_id`/`shift_type_id`/`scale_type_id`/`estimated_work_sites` | Presentes em `contracts`, `site_shifts`, `site_base_journeys`, `schedules`, `schedule_entries`, `employee_assignments`, `work_scale_allocations`, `implantations`, `client_occurrences` (FK `nullOnDelete`) e `clients.estimated_work_sites` — matriz detalhada na M2.10-A §4 |
| `.env` reais | `ls .env backend/.env frontend/.env` | **nenhum existe** (raiz, backend e frontend) |
| Pasta `database/` | `ls -ld database` | **não existe** |
| Portas em escuta | `lsof -nP -iTCP -sTCP:LISTEN` (80/3306/3300-3400/3000/6379/8080/9000) | **nenhuma** dessas portas ocupada **neste momento** |
| Dump legado disponível | `find … -name '*.sql'` no workspace | `gpros-crm-base/database/crm_db_dump_20260603_121142.sql` (188 KB, **outro projeto**, somente leitura) — análise abaixo |
| Baseline Git | `git log --oneline -1` / `git status --short` | `f2af7b1` **intacto**; árvore apenas com alterações **documentais** |

**Análise (somente estrutural, sem conteúdo) do dump do projeto base** — insumo para o plano de inspeção; **não** é prova sobre o banco real:

| Medida | Resultado |
|---|---|
| Cabeçalho | `MySQL dump 10.13 Distrib 8.0.46`, `Database: gpros` |
| Tabelas com DDL | **47** |
| Tabelas-alvo com DDL | `work_sites`, `shift_types`, `scale_types`, `contracts`, `contract_services`, `clients`, `implantations`, `schedules`, `site_shifts`, `employees`, `posts`, `occurrences` |
| Tabelas-alvo **sem nenhum `INSERT`** | `work_sites`, `contracts`, `contract_services`, `schedules`, `site_shifts`, `employees`, `posts`, `occurrences` (vazias **nesse snapshot**) |
| Tabelas **ausentes** do dump | `module_functionalities`, `client_occurrences`, `operational_implantations`, `implantation_tasks` |
| Tabelas **com** `INSERT` | 27 (incl. `users`, `companies`, `clients`, `implantations`, `shift_types`, `scale_types`, `migrations`) |

**Conclusões relevantes:**

1. O dump é de **03/06/2026**, **anterior** a `module_functionalities`, `client_occurrences` e à trilha de implantação (set/2026) — **não descreve o schema atual** e **não pode** justificar “tabela vazia, pode dropar”.
2. É de **outro projeto**; não foi copiado para este repositório por decisão da M1 (`m1_inventario_base.md` §G).
3. A prova de vazio/sem-vínculo **deve** vir do banco real, via V3–V6 (§7) — exatamente o que a O-1 exige (“inspeção real”).

### 4.8 Riscos de conflito com outros projetos locais (levantamento)

Leitura dos `docker-compose*.yml` dos projetos em `/Volumes/MACWORK/gpros-workspace/02-products` (nenhum comando Docker executado):

| Recurso | Declarado por | Observação |
|---|---|---|
| Porta host **3306** | `gpros-grafica`, **`gpros-crm-base`**, `gpros-webserver/gpros_hub_api`, `gpros-command-ia` (`${MYSQL_PORT:-3306}`) | **Quatro** projetos disputam a mesma porta; só um sobe por vez |
| Porta host **80** | `gpros-grafica`, **`gpros-crm-base`** | Idem |
| Nomes de **container** | `gpros-grafica` e **`gpros-crm-base`** declaram **os mesmos 7** (`gpros_frontend`, `gpros_backend`, `gpros_nginx`, `gpros_mysql`, `gpros_redis`, `gpros_worker`, `gpros_scheduler`) | `container_name` é **global** no Docker: os dois stacks **não podem** coexistir. Terceiro projeto usa `crm-frontend-app` (`gpros-app-ponto-web`) |
| Nome de **rede** | `gpros_network` nos dois projetos (prefixada pelo projeto) | Risco baixo, mas confunde diagnóstico |
| Nome de **volume** | `gpros_mysql_data` nos dois projetos (prefixado pelo projeto) | Dois volumes MySQL distintos com **mesmo nome lógico** → **risco de confusão de instância** |
| Portas já usadas por terceiros | 3310 e 6379 (`gpros-tagnotas`), 3317/8094/8095 (`vistoriza_at`), 8085 (`gpros-site`), 8080 (`placar`, `gpros-command-ia`, `gpros_hub_api`), 3000 (`gpros-app-ponto-web`, `gpros-command-ia`) | Restringem a escolha de porta do ambiente descartável (§5) |

---

## 5. Arquitetura proposta para o ambiente descartável

**Execução desta arquitetura: NÃO autorizada nesta tarefa** (SPEC §4). O que segue é especificação para autorização futura.

### 5.1 Princípios

1. **Isolamento total:** nenhum recurso (container, rede, volume, porta, credencial, banco) compartilhado com o ambiente atual ou com qualquer outro projeto.
2. **Descartabilidade:** todo recurso é **exclusivo e nomeado com prefixo próprio**, de modo que o descarte seja inequívoco e reversível por lista explícita.
3. **Não interferência:** o ambiente descartável **não** usa `container_name` já existente, **não** usa a rede `gpros_network` e **não** usa o volume `gpros_mysql_data`.
4. **Somente banco:** o ambiente de inspeção **não precisa** de `nginx`, `frontend`, `backend` PHP-FPM, `worker` nem `scheduler` — a inspeção é SQL. Menos serviços = menos superfície de conflito e nenhuma necessidade de `backend/.env` apontar para lugar algum.
5. **Segredos fora do Git:** credenciais apenas em arquivo ignorado e, preferencialmente, **fora da árvore do repositório**.

### 5.2 Nomes exclusivos propostos

| Recurso | Proposto | Justificativa |
|---|---|---|
| Projeto Compose | `gpros-grafica-sanit` (via `-p`/`COMPOSE_PROJECT_NAME`) | Prefixa rede/volume; não colide com `gpros-grafica` nem `gpros-crm-base` |
| Container | `gpros_sanit_mysql` | Distinto de `gpros_mysql` (global, colide com o projeto base) |
| Rede | `gpros_sanit_network` (bridge, interna) | Sem tráfego com `gpros_network` |
| Volume | `gpros_sanit_mysql_data` | Distinto de `gpros_mysql_data` |
| Base de dados | `gpros_sanit` | **Nunca** `gpros` (nome compartilhado com o projeto base) |
| Usuário da aplicação | `gpros_sanit` | Distinto de `gpros` |

### 5.3 Porta local

- **Padrão: não publicar porta alguma.** Toda a inspeção é feita por `docker compose exec` (`mysqldump`/`mysql`/`SHOW …`), eliminando conflito e exposição.
- **Decidido na M2.10-C** (`docs/m2_10_c_ambiente_descartavel.md` §4.2): o ambiente descartável é criado **sem nenhuma porta publicada** — a chave `ports:` é **omitida** no Compose exclusivo. A opção de loopback (`127.0.0.1:3320:3306`) abaixo fica **revogada**; a rede também é `internal: true`. Publicar porta exigiria **nova autorização** e nova análise de conflito.
- **Opcional (cliente externo, p. ex. ferramenta gráfica) — *revogado pela M2.10-C*:** publicar **ligado ao loopback**, nunca a `0.0.0.0` → `127.0.0.1:3320:3306`. **Não autorizado:** a preparação da M2.10-C entregou o Compose **sem** `ports:`.
- **3320 está livre** entre os valores já usados no workspace (3306, 3310, 3317, 6379, 80, 8080, 8085, 8094, 8095, 3000) e não há listener nessa porta hoje — **ainda assim, a confirmação (`lsof -nP -iTCP:3320`) é pré-condição E4 (§8), refeita imediatamente antes de criar o ambiente.**

### 5.4 Credenciais

| Regra | Detalhe |
|---|---|
| Arquivo de segredos | Fora da árvore do repositório, p. ex. `$HOME/.config/gpros-grafica-sanit/env.mysql` (permissão `600`), passado por `--env-file` |
| Alternativa aceitável | `.env.sanitize` na raiz — já coberto por `/.env*` no `.gitignore` (linha 58), com `!/.env.example` preservado |
| Proibido | Comitar segredos; reutilizar as senhas do ambiente atual; documentar valores reais; usar `-p<senha>` na linha de comando (visível em `ps`) — padrão a seguir: `MYSQL_PWD` dentro do container, como em `dump_database.sh` |
| Vínculo | As senhas do ambiente descartável **não** podem ser iguais às do ambiente atual, ainda que os dados sejam cópia |

### 5.5 Carga de dados (origem do conteúdo inspecionado)

| Fonte | Situação | Uso proposto |
|---|---|---|
| Dump **completo** do ambiente atual (`mysqldump`, F0) | **não existe ainda** | Fonte canônica da cópia, quando autorizado — com backup do volume antes |
| Dump do projeto base (`gpros-crm-base/database/crm_db_dump_20260603_121142.sql`) | existe, **desatualizado** (§4.7) | **Não** usar como fonte de verdade; no máximo referência histórica comparativa |
| Migrations + seeders | existem (87 migrations, 17 seeders) | **Não** substituem a cópia real: banco só-migrado não reproduz os dados legados a preservar |

**Regra:** o ambiente descartável recebe uma **cópia do banco real** (dump → import). Todo o saneamento é **ensaiado** primeiro nessa cópia; o banco real **não** é alterado até a autorização das fases F2–F7.

### 5.6 Backup, restauração e descarte (procedimento verificável)

| Etapa | Procedimento | Prova exigida |
|---|---|---|
| **B-1** Backup pré-cópia | `mysqldump` do banco real (`--routines --triggers --events --hex-blob --single-transaction --default-character-set=utf8mb4`), com registro de data/hora | Arquivo + `shasum -a 256` + contagem de linhas + tamanho |
| **B-2** Cópia para o ambiente | Import do dump em `gpros_sanit` | Contagens por tabela (V1–V5) **iguais** às do banco de origem |
| **B-3** Exportações | 20 tabelas C (O-3) + `work_sites` (O-1) + 5 colunas resíduo (V4) | CSV/SQL por objeto + contagens + `shasum` |
| **B-4** Ensaio de restauração (O-3) | Restaurar B-1 em **segunda** instância descartável e recomparar | Relatório de igualdade (contagens + amostragem de checksums) |
| **B-5** Descarte | `docker compose -p gpros-grafica-sanit down -v`, com **lista explícita** dos recursos (`gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data`) | Confirmação de que nenhum recurso do ambiente real ou de outro projeto foi tocado |

**Proibições absolutas no ambiente descartável:** executar `docker compose down -v` de dentro de `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`; usar `docker volume prune`, `docker system prune` ou `docker compose down -v` sem `-p gpros-grafica-sanit` — todos com potencial de atingir volumes de outros projetos.

---

## 6. Riscos e medidas de isolamento

| # | Risco | Prob. | Impacto | Medida de isolamento |
|---|---|---|---|---|
| **R-1** | **Colisão com `gpros-crm-base`:** Compose **idêntico** (mesmos 7 `container_name`, mesmas portas 80/3306, mesmos nomes de rede/volume) | **Muito alta** se ambos subirem | **Alto** — dois stacks não coexistem; risco de operar o banco errado (mesma base `gpros`, mesmo usuário `gpros`) | Ambiente descartável **só com banco**, nomes prefixados `gpros_sanit_*`, projeto Compose próprio e base `gpros_sanit`; nada de `docker compose` sem `-p` explícito (§5.2/§5.3) |
| **R-2** | **`docker compose down -v` apaga volume MySQL** (`implantar_no_mac_m1.sh` faz isso na 1ª linha) | Média | **Crítico** — perda do banco legado | Backup B-1 verificado **antes** de qualquer subida; proibir `down -v` na raiz do repositório; o script legado **não** deve ser executado (DV-4) |
| **R-3** | **Porta 3306 disputada por 4 projetos** | Alta | Médio — falha de bind ou conexão no banco errado | Não publicar porta no ambiente descartável; se necessário, `127.0.0.1:3320` + confirmação E4 |
| **R-4** | **Senhas do ambiente atual com acesso ao banco real** reutilizadas por engano na cópia descartável | Média | Alto — mistura de ambientes; credencial vazada em arquivo possivelmente versionável | Credenciais próprias e distintas; segredo fora do repositório; `MYSQL_PWD` (nunca `-p`) |
| **R-5** | **Confusão de instância** por mesmo nome de base (`gpros`) e mesmo usuário em projetos distintos | Média | Alto — inspeção/exportação no banco errado | Base `gpros_sanit`; registrar `SELECT @@hostname, @@port, DATABASE()` na abertura e no fim das sessões de inspeção |
| **R-6** | **Ausência de `healthcheck`** provoca falso “MySQL pronto”/abortos de ~2 min nos scripts | Alta | Baixo/Médio — operação travada e risco de “correr com o banco subindo” | No ambiente descartável, aguardar prontidão por *probe* real (`mysqladmin ping`/`SELECT 1` em laço) em vez de `State.Health.Status` |
| **R-7** | **Sem `database/`, sem `.env` e com `backend/.env.example` apontando para SQLite** | Alta | Baixo/Médio — tentativa de “resolver” criando `.env` com segredos reais | Não depender da aplicação: inspeção via `exec` do container MySQL; nunca criar `.env` com credenciais reais (SPEC §8) |
| **R-8** | **Dump antigo do projeto base** (03/06/2026, 47 tabelas) tomado como base atual | Média | Alto — conclusões erradas sobre tabelas “vazias” | §4.7: dump **não** é fonte de verdade; prova sempre pelo banco real |
| **R-9** | **Dados pessoais** (contatos, endereços, colaboradores) expostos em exportações/documentos | Média | **Alto** (LGPD) | Exportações ficam fora do repositório (ou em caminhos ignorados); documentos citam apenas **estrutura e contagens**, nunca conteúdo |
| **R-10** | **Arquivos de exportação de `work_sites`** (CNPJ, razão social, endereço) sendo comitados | Média | Alto | Aplicar as regras do `.gitignore` (`*.sql.gz`, `*.dump`, `/database/`) e conferir com `git status` antes de qualquer entrega |
| **R-11** | **Rede Docker exposta** — se o ambiente descartável entrar em `gpros_network`, o MySQL fica visível para os demais serviços | Baixa | Médio | Rede `gpros_sanit_network` exclusiva; nenhum serviço compartilhado |
| **R-12** | **Execução de migrations históricas** na cópia descartável criando schema divergente do real | Média | Médio — falsa sensação de “schema correto” | A cópia vem do **dump real**; `php artisan migrate` **não** é procedimento de preparação da cópia (O-4: histórico preservado, saneamento por novas migrations) |
| **R-13** | **Iniciar o stack atual** para “ver funcionar” e apagar/danificar o volume real | Baixa | Crítico | Inspeção e ensaio **só** no ambiente descartável; o ambiente atual não é iniciado nesta fase |
| **R-14** | **`docker`/`mysqldump` do host ausentes ou client incompatível** | Média | Baixo | Usar sempre o client **dentro** do container (versão 8.0.x = mesma série do servidor) |

---

## 7. Plano de inspeção futura do banco

**Nada aqui foi executado.** O plano encadeia a preparação do ambiente descartável (§5) com as verificações **V1–V10 + V4b** da M2.10-A §8, reordenadas para o ambiente isolado e com as exigências de O-1/O-3.

| Etapa | Objetivo | Comando / consulta (propostos) | Evidência a registrar |
|---|---|---|---|
| **I0** | Confirmar ambiente descartável isolado | `docker compose -p gpros-grafica-sanit ps`; `lsof -nP -iTCP:3320` (se publicada) | Saída com `gpros_sanit_*` apenas |
| **I1** | Carregar a cópia (B-1 → B-2) | `docker compose -p gpros-grafica-sanit exec -T mysql sh -c 'MYSQL_PWD=… mysql -u… gpros_sanit' < dump.sql` | `shasum` e contagem de linhas do dump |
| **I2** | Provar identidade da instância | `SELECT @@hostname, @@port, @@version, DATABASE();` | Saída anexada (prova de que **não** é o banco real) |
| **I3** | **V1** Inventário de tabelas | `SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='gpros_sanit' ORDER BY table_name;` | Lista completa |
| **I4** | **V2** DDL real das tabelas-alvo | `SHOW CREATE TABLE` para as 3 tabelas D, as 20 tabelas C e as tabelas com colunas resíduo | DDL completo (arquivo) |
| **I5** | **V3** FKs reais | `information_schema.key_column_usage` filtrando `referenced_table_name IN ('work_sites','shift_types','scale_types')` | Conjunto real de FKs (comparar com M2.10-A §4) |
| **I6** | **V4** Volume das 5 colunas resíduo | `SELECT COUNT(*), COUNT(<col>) FROM <tabela>;` para `contracts.work_site_id`, `client_occurrences.work_site_id`, `contract_services.shift_type_id`, `contract_services.scale_type_id`, `clients.estimated_work_sites` | Contagens total × preenchida → define exportação (bloqueio da F2) |
| **I6b** | **V4b** `clients.estimated_work_sites ≠ 1` | `SELECT COUNT(*) FROM clients WHERE estimated_work_sites <> 1 AND estimated_work_sites IS NOT NULL;` | Contagem + amostra **anonimizada** (apenas `id`/valor) |
| **I7** | **V5** Volume por tabela C (20 tabelas) | `SELECT COUNT(*)` em cada tabela C | Contagens → base do plano de exportação (O-3) |
| **I8** | **V6** FKs pendentes por tabela | Checagem de FKs/índices sobre as colunas antes de cada remoção | Lista por tabela; **0 pendências** exigido para prosseguir |
| **I9** | **V7/V8** Schema × migrations | Comparar `information_schema` com o esperado pelas 87 migrations; `SELECT COUNT(*) FROM migrations` | Divergências listadas (DDL manual não versionado) |
| **I10** | **V9** Índices de retaguarda das FKs `[BD]` | `SHOW CREATE TABLE` das tabelas com FK para as 3 tabelas D | Nome real dos índices implícitos |
| **I11** | **V10** Definição da instância alvo | Confirmar com a Gerência **qual** instância/volume é o banco legado oficial | Registro da definição (hoje **indefinida**) |
| **I12** | **O-1 — relatório comercial de `work_sites`** | Exportar `work_sites` integral e classificar cada registro: (a) vínculo com cliente identificável, (b) duplicidade (mesmo CNPJ/razão social/endereço), (c) endereço comercial válido; cruzar com `clients`/`client_addresses` **somente por leitura** | CSV + relatório de contagens por classe + `shasum`. **Sem** gravar em `client_addresses` |
| **I13** | **O-3 — exportação individual das 20 tabelas C** | `mysqldump`/CSV por tabela + contagens + estrutura + integridade (FKs órfãs) | 20 arquivos + relatório de integridade |
| **I14** | **O-3 — ensaio de restauração** | Restaurar B-1 em segunda instância descartável e recomparar | Relatório de igualdade |
| **I15** | Saneamento **em ensaio** na cópia | Só após I3–I14 e autorização: aplicar a sequência F0–F7 (com F2P) **na cópia**, validando `migrate`, `route:list` (103 rotas) e PHPUnit (6/170) como não regressão | Relatório de ensaio |

**Ordem das colunas residuais (invariante herdado da M2.10-A):** para cada coluna — **remover FK → remover índice → remover coluna**; **nunca** `disableForeignKeyConstraints()` (as migrations rodam em auto-commit no MySQL 8, onde o toggle não protege a execução).

**Critérios de bloqueio (STOP imediato na inspeção):** DDL real divergente das migrations nas tabelas-alvo; qualquer FK às 3 tabelas D além das previstas; contagem inesperada (dados comerciais em tabela tida como vazia); impossibilidade de provar que a instância inspecionada é a **cópia** e não o banco real.

---

## 8. Pré-condições para autorizar a criação do ambiente descartável

Nenhum item abaixo é atendido por esta tarefa (documental). A criação do ambiente exige **todos**, por escrito.

| # | Pré-condição | Estado |
|---|---|---|
| **E1** | Aprovação da Gerência sobre **este relatório** e sobre as decisões O-1..O-4 | **Pendente** |
| **E2** | **Definição da instância alvo** (V10) — qual volume/instância contém o banco legado oficial | **Pendente** (D-B1) |
| **E3** | **Backup integral verificado** do banco real (arquivo + `shasum` + contagens), com o stack atual iniciado e saudável para gerá-lo | **Pendente** |
| **E4** | **Confirmação da porta** (`lsof -nP -iTCP:3320`) e decisão entre “sem porta publicada” e “loopback” | **Decidido na M2.10-C**: **sem porta publicada** — nada a confirmar enquanto essa decisão valer; recriar a análise só se houver pedido de publicação (M2.10-C §4.2) |
| **E5** | **Arquivo de segredos** criado **fora do repositório** (ou `.env.sanitize` ignorado), com credenciais **distintas** do ambiente atual | **Parcial (M2.10-C)**: o **molde** e as regras de ignore existem (`infrastructure/sanitization/env.mysql.example`, `…/.gitignore`); o arquivo **real** com credenciais **ainda não** foi criado |
| **E6** | **Janela de operação** declarada, com ciência de que o stack atual **não** será iniciado durante a inspeção (evitar conflito de `container_name`/porta com `gpros-crm-base`) | **Pendente** |
| **E7** | **Ausência de recursos Docker de outros projetos em uso** no momento da criação, verificada pelo operador autorizado (o agente não executou comandos Docker) | **Pendente** (D-B1) |
| **E8** | **Espaço em disco** suficiente para volume descartável + dump + exportações + segunda instância do ensaio (B-4) | **Pendente** |
| **E9** | **Registro de que F5 é decisão, não autorização**: nenhuma fase de remoção é executada sem autorização específica pós-inspeção | **Registrado** (§1, §9) |

**Enquanto E1–E8 não estiverem atendidas, nenhum container, rede, volume, banco ou credencial pode ser criado.**

### 8.1 Autorização separada: ambiente **vazio** × identificação e backup do banco legado (M2.10-C)

**Esclarecimento incorporado pela M2.10-C** (`docs/m2_10_c_ambiente_descartavel.md`): existem **dois objetos distintos** nesta fase, e eles **não** precisam ser autorizados juntos.

| Objeto | O que exige | O que **não** exige |
|---|---|---|
| **(a) Criação do ambiente descartável VAZIO** | Autorização expressa de criação + janela declarada (E6) + ausência de recursos de terceiros (E7) + espaço em disco (E8) + arquivo de segredos próprio (E5) + incidente **nenhum** sobre dados | **Não** exige **E2** (definição da instância alvo/V10), **nem E3** (backup verificado do banco real), **nem** qualquer leitura do banco legado |
| **(b) Carga da cópia do banco legado + inspeção/exportação** | Tudo de (a) **mais** **E2** + **E3** + as provas B-1/B-2 e I0–I2 | — |

Consequências práticas:

1. A autorização para **(a)** pode ser concedida **separadamente** e **antes** de a Gerência decidir qual é a instância/volume oficial do banco legado (D-B1/D-B2) — o ambiente nasce **vazio** e permanece vazio até (b) ser autorizado.
2. **Nada de dado pessoal ou de produção** entra no ambiente na etapa (a): sem dump, sem exportação, sem conexão a banco existente — exatamente o que a M2.10-C §3/§5 entrega (molde de credenciais **sem valores** e arquivo Compose **sem** `ports:`).
3. A **F5** continua sendo **decisão, não autorização de execução** (§9): nada disso antecipa `DROP`.
4. Continuam **pendentes** E1, E2, E3, E6, E7 e E8; **E4** foi decidida (sem porta) e **E5** está **parcialmente** atendida (molde + regras de ignore), conforme a tabela acima.
5. A **identificação inequívoca** do ambiente vazio (labels `com.gpros.*`, nomes `gpros_sanit_*`, provas ID-1..ID-8 da M2.10-C §7) é pré-requisito de segurança para qualquer passo de (b).

---

## 9. Compatibilidade com a sequência F0–F7 e requisitos de preservação/recuperação

| Fase | Objeto (plano M2.8-A) | Decisões aplicáveis | Observação M2.10-B |
|---|---|---|---|
| **F0** | Backup integral + congelação | **O-3** (backup antes de qualquer exclusão) | Nada é executado sem E3 |
| **F1** | Parada do consumo legado | — | Já tratada nas fases anteriores (M2.3/M2.6) |
| **F2** | `clients.estimated_work_sites` | **O-2** — remover após schema real + análise de dados + backup | Deixa de ser condicional; ordem FK→índice→coluna |
| **F2P** | **Exportação comercial de `work_sites`** | **O-1** — obrigatória, integral, **sem migração automática** | Ampliada: exige relatório de vínculos/duplicidades/endereços válidos (I12) |
| **F3 / F4** | 20 tabelas C (dados + estrutura) | **O-3** — exportação individual + contagens + integridade + ensaio de restauração | Antes admitia “dump talvez suficiente” |
| **F5** | `DROP` de `work_sites`, `shift_types`, `scale_types` | **DD-1/2/3** | **Decisão definitiva ≠ autorização imediata.** Exige F2P comprovada (O-1) + exportações O-3 + V6 = 0 + autorização específica |
| **F6** | `module_functionalities` | **DD-4** | **Fora do escopo destrutivo:** preservar + verificar |
| **F7** | Migrations históricas | **O-4** | **87 migrations preservadas**; saneamento por **novas** migrations |

**Requisitos de preservação e recuperação (consolidados):**

1. **Nada é perdido antes de estar exportado e verificado por hash.**
2. **Recuperação é ensaiada** (B-4/I14), não presumida — inclusive para a cópia dos dados comerciais de `work_sites`.
3. **Preservação de dados comerciais (O-1)** é condição de **comprovação**, não de intenção: `work_sites` só sai quando o pacote de exportação estiver aceito pela Gerência.
4. **Histórico (O-4) é intocável:** as 87 migrations permanecem; qualquer alteração de schema entra por migration nova.
5. **Ensaio antes do real:** o saneamento é testado **na cópia** (I15) antes de qualquer aplicação no banco oficial.

---

## 10. Governança Git

| Item | Estado |
|---|---|
| Baseline | `f2af7b155a34e6e81ced118adf7394024200e632` — `chore: baseline inicial do GPROS Grafica` (branch `main`, `origin/main` presente) |
| Modificação do commit inicial | **Proibida e não ocorrida** |
| `git add` / `commit` / `push` nesta tarefa | **nenhum executado** |
| Alterações nesta tarefa | **apenas documentos**: criado `docs/m2_10_b_preparacao_ambiente.md`; atualizados `docs/m2_10_a_consolidacao_dominio.md`, `docs/m2_8_a_plano_saneamento.md`, `docs/m2_8_b_validacao_plano.md` e `docs/m2_9_b_saneamento_credenciais.md` |
| Comandos Git usados | Somente leitura (`git log --oneline -1`, `git status --short`) |
| Segredos na documentação | **Nenhum** — apenas nomes de variáveis, nunca valores |

> **Nota:** o repositório **não** deve receber commit desta etapa antes do QA da Gerência (mesma disciplina da M2.9-C/M2.10-A).

---

## 11. Arquivos alterados e verificações realizadas

### 11.1 Arquivos criados/alterados

| Arquivo | Tipo de mudança | Conteúdo |
|---|---|---|
| `docs/m2_10_b_preparacao_ambiente.md` | **criado** | Este relatório |
| `docs/m2_10_a_consolidacao_dominio.md` | atualizado | O-1/O-2/O-3/O-4 passam de “em aberto” a **decididas** (§3, §4.1, §4.5, §5.3, §6, §7, §9, §11, §12) |
| `docs/m2_8_a_plano_saneamento.md` | atualizado | §6: D-3 e D-4 **decididas**; banner de revisão aponta a M2.10-B; §7.5/§7.6 realinhados (F2 incondicional, F2P ampliada, F5 = decisão ≠ autorização); §11 conferido |
| `docs/m2_8_b_validacao_plano.md` | atualizado | §10: registro de que as decisões D-1..D-4 estão **fechadas** pela M2.10-A/B |
| `docs/m2_9_b_saneamento_credenciais.md` | atualizado | §6: nota de encaminhamento dos itens I-1/I-3/I-4 para o plano de ambiente da M2.10-B |

**Nenhum** outro arquivo foi criado, alterado ou removido: `backend/`, `frontend/`, `nginx/`, `scripts/`, `docker-compose.yml`, `.env.example`, `backend/.env.example`, `Dockerfile`s, `.gitignore`, migrations e seeders permanecem **byte a byte** iguais ao baseline.

> **Revisão posterior (M2.10-C, `docs/m2_10_c_ambiente_descartavel.md`):** este documento foi atualizado **apenas** em **§5.3** (porta: decisão de **nenhuma porta publicada**, opção de loopback revogada) e **§8** (E4/E5 reclassificadas e nova **§8.1** com a autorização separada do ambiente **vazio**). As demais seções permanecem como entregues na M2.10-B.

### 11.2 Verificações realizadas (todas de leitura)

| # | Verificação | Resultado |
|---|---|---|
| T-1 | `codegraph explore` | Indisponível (sem `.codegraph/`) — contingência registrada (§2) |
| T-2 | Leitura integral de `docker-compose.yml` | 7 serviços, sem `healthcheck`, portas 80/3306, rede/volumes `gpros_*` (§4.1) |
| T-3 | Leitura de `.env.example`, `backend/.env.example` | Placeholders; divergências DV-1..DV-3 (§4.4) |
| T-4 | Leitura de `backend/Dockerfile`, `frontend/Dockerfile`, `nginx/default.conf`, `backend/config/database.php`, `backend/composer.json` | Dependências backend↔banco confirmadas (§4.3) |
| T-5 | Leitura dos 3 scripts em `scripts/` | Alinhamento/desalinhamento e riscos documentados (§4.6) |
| T-6 | `ls .env backend/.env frontend/.env` | **inexistentes** |
| T-7 | `ls -ld database` | **inexistente** |
| T-8 | `ls backend/database/migrations \| wc -l` | **87** — consistente com O-4 |
| T-9 | `grep` das 5 colunas resíduo nas migrations | Presentes conforme M2.10-A §4 |
| T-10 | `grep -c healthcheck docker-compose.yml` | **0** → scripts que esperam `healthy` não funcionam (R-6) |
| T-11 | `lsof -nP -iTCP -sTCP:LISTEN` | Nenhuma das portas relevantes em escuta |
| T-12 | Varredura de `docker-compose*.yml` de 17 projetos | Colisões de porta/nome/volume mapeadas (§4.8) |
| T-13 | Análise **estrutural** do dump do projeto base (188 KB) | 47 tabelas, `Database: gpros`, 8 tabelas-alvo sem `INSERT`, 4 tabelas ausentes (§4.7) |
| T-14 | `git status --short` / `git log --oneline -1` | `f2af7b1`; apenas arquivos de documentação modificados/criados |
| T-15 | Conferência final dos documentos editados | Consistência de referências entre M2.10-A, M2.8-A, M2.8-B e M2.10-B |

**Não executados (por restrição):** qualquer comando Docker, qualquer conexão a banco, `php artisan`, PHPUnit, migrations/seeders, instalação de dependências, DDL/DML, deploy.

---

## 12. Pendências e condições de STOP

### 12.1 Pendências que impedem a criação do ambiente

| # | Pendência | Bloqueia | Encaminhamento |
|---|---|---|---|
| **D-B1** | **Estado real do Docker não verificado** (containers/volumes/imagens existentes, volumes MySQL de `gpros-grafica` × `gpros-crm-base`) — nenhum comando Docker foi executado | E2, E7 | Verificação por operador autorizado, **antes** de criar o ambiente |
| **D-B2** | **Instância alvo (V10) indefinida:** qual volume/instância contém o banco legado oficial | E2, E3, I1 | Decisão da Gerência + inspeção de volumes |
| **D-B3** | **Sem backup verificado** do banco real (não existe dump do ambiente atual nesta cópia) | E3, B-1 | Executar F0 quando autorizado |
| **D-B4** | **Sem script de restauração verificável nem de descarte** do ambiente descartável | B-4, B-5 | Criar (tarefa própria) ou executar manualmente com registro |
| **D-B5** | **`docker-compose.yml` sem `healthcheck`** | R-6, automação de dump | Propor adição de healthcheck ao serviço `mysql` (tarefa própria — altera configuração) |
| **D-B6** | **DV-1..DV-4** (`.env.example` com `DB_HOST=db`; ausência de `.env.example` para `backend/.env`; `MYSQL_DATABASE/USER` literais; scripts com serviço `db`/container `crm-db`/porta 8080) | Operação de qualquer stack | Correções em **tarefa própria** (são arquivos de configuração/script, fora do escopo documental desta SPEC) |
| **D-B7** | **D-1/D-2 da M2.9-B** (valores do `.env` atual e parametrização de `MYSQL_DATABASE/USER`) | E5 (credenciais do ambiente descartável) | Decisão da Gerência |
| **D-B8** | **Dados comerciais de `work_sites` (O-1)** — vínculos/duplicidades/endereços válidos só serão conhecidos na inspeção | F5 (definitivo) | Depende de I12 |
| **D-B9** | **Instância do ensaio de restauração** (segunda cópia descartável para B-4) ainda sem definição de recursos/porta | E8 | Definir junto com E4 |

### 12.2 Condições de STOP (SPEC §8) — avaliação

| Condição | Avaliação |
|---|---|
| Necessidade de **acesso ao banco** | **Não ocorreu** e **não é necessária** nesta etapa. Permanecerá como STOP no momento da inspeção real, exigindo liberação expressa (E1–E3) |
| Necessidade de **criação de recursos** (containers/volumes/redes/credenciais) | **Não ocorreu.** A SPEC §1/§4 proíbe nesta tarefa; a criação fica condicionada a E1–E8 |
| Necessidade de **alteração funcional** (código, `docker-compose.yml`, `.env.example`, scripts, migrations) | **Não ocorreu.** As divergências DV-1..DV-4 foram **documentadas** e encaminhadas como D-B6, sem tocar arquivos de configuração |
| **Operação potencialmente destrutiva** (`down -v`, `DROP`, `prune`, `TRUNCATE`) | **Não ocorreu.** R-2 documentado com proibição explícita |
| **Divergência documental que induziria execução incorreta** | **Corrigida**: decisões O-1..O-4 incorporadas e referências cruzadas atualizadas (§11.1) |

**Conclusão:** a tarefa **conclui sem STOP de execução**, com as pendências D-B1..D-B9 encaminhadas à Gerência. Nenhuma operação de banco, container, código ou Git foi executada.

---

## 13. Matriz de rastreabilidade — SPEC M2.10-B

| Exigência | Onde foi atendida |
|---|---|
| §1 — Preparar tecnicamente a inspeção futura, sem criar/alterar bancos, containers ou volumes | §1 (indicadores), §5 (especificação sem execução), §11.2 |
| §2 — O-1 dados comerciais de `work_sites` | §3, §7 (I12), §9 (F2P/F5) |
| §2 — O-2 `clients.estimated_work_sites` | §3, §7 (I6/V4), §9 (F2) |
| §2 — O-3 tabelas operacionais Facilities | §3, §5.6, §7 (I13/I14), §9 (F3/F4) |
| §2 — O-4 histórico de migrations | §3, §7 (I9), §9 (F7) |
| §3.1 — Serviços do `docker-compose.yml` | §4.1 |
| §3.2 — Versão e configuração do MySQL | §4.2 |
| §3.3 — Dependências backend↔banco | §4.3 |
| §3.4 — Variáveis dos `.env.example` | §4.4 |
| §3.5 — Volumes e caminhos persistentes | §4.5 |
| §3.6 — Scripts de inicialização/backup/restauração | §4.6 |
| §3.7 — Riscos de conflito com outros projetos | §4.8, §6 (R-1..R-14) |
| §3.8 — Condições para o banco descartável | §5, §8 |
| §4 — Proposta de isolamento (nome, container, rede, volume, porta, credenciais, proibições, backup/restauração, descarte) | §5.1–§5.6 |
| §5 — Conferência documental (87 migrations, O-1..O-4, 5 colunas, F0–F7 com F2P, preservação/recuperação) | §4.7, §7, §9, §11 |
| §5 — “F5 é decisão, não autorização imediata” | §1, §9, E9 |
| §6 — Entregável `docs/m2_10_b_preparacao_ambiente.md` | **este documento** |
| §6 — Atualização apenas dos documentos de planejamento necessários | §11.1 |
| §7 — Critérios de aceite (decisões documentadas, ambiente sem conflito conhecido, nada criado/alterado, sem segredos, Git no baseline com alterações documentais não commitadas) | §1, §5, §10, §11, §12.2 |
| §8 — Restrições (sem `git add/commit/push`, sem Docker, sem `.env` real, sem dependências, sem DDL/DML, sem tocar `gpros-crm-base`/outros projetos, sem deploy) | §1, §10, §12.2 |
| §8 — STOP obrigatório para acesso a banco/criação/alteração funcional | §12.2 |

---

**Entrega da M2.10-B:** `docs/m2_10_b_preparacao_ambiente.md` (este relatório) e atualizações documentais em `docs/m2_10_a_consolidacao_dominio.md`, `docs/m2_8_a_plano_saneamento.md`, `docs/m2_8_b_validacao_plano.md` e `docs/m2_9_b_saneamento_credenciais.md`.

**Nada foi criado, iniciado, alterado, dropado ou comitado.** Encerrado — **aguardando QA da Gerência**.
