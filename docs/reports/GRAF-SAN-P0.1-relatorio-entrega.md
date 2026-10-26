# GRAF-SAN-P0.1 — Segunda cópia independente dos backups da GRAF-SAN-P0 e ensaio de restauração do dump em ambiente temporário isolado

- **SPEC:** GRAF-SAN-P0.1 — Segunda cópia independente dos backups da P0 + comprovação de restauração do dump MySQL em ambiente temporário, isolado e descartável + validação de integridade contra o baseline P0.
- **Repositório/produto:** GPROS Gráfica — `<repo>`
- **Referências obrigatórias:** `docs/reports/GRAF-SAN-02A-relatorio-entrega.md`, `docs/reports/GRAF-SAN-P0-relatorio-entrega.md`, `docs/reports/GRAF-INF-P2-A-backup-preservacao.md`
- **Data/hora de execução:** 16/10/2026, 13:53–14:05 (-03:00)
- **Ambiente:** Mac, exclusivamente local.
- **Natureza da execução:**
  - **Produto (repositório e Git): somente leitura.** Nenhum arquivo de código, configuração, Compose file, `.env` ou migration foi criado, alterado, movido ou removido; nenhum `git add/commit/push/stash/reset/restore/checkout` foi executado.
  - **Banco oficial `gpros_grafica_dev`: somente consultas de leitura** (`information_schema`, `SELECT COUNT(*)`, `SELECT` das listas de baseline, `mysqldump --single-transaction` **no lado oficial para comparação A/B**). Nenhum `INSERT/UPDATE/DELETE/DDL`, nenhuma migration, nenhum seeder, nenhuma restauração sobre o schema oficial.
  - **Containers oficiais: nenhum foi criado, iniciado, parado, reiniciado, removido, reconectado ou modificado.** Um único container foi criado nesta SPEC (`gpros_grafica_san_p01_restore_mysql`, ambiente de restauração de teste) e foi encerrado e removido ao final (§6).
  - **Nenhum comando global de limpeza** (`docker system prune`, `docker volume prune`, `docker network prune`, equivalentes) foi executado. Nenhum volume ou rede foi criado, removido ou alterado.
  - **Nenhum outro projeto foi acessado.** O comando `docker ps -a` foi usado apenas para leitura comparativa de estado (§7).
  - **Nenhum procedimento foi executado na VPS.**
- **Artefatos escritos:** (a) a segunda cópia dos backups, em volume físico independente, fora do repositório (`/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1/`, §2); (b) arquivos de trabalho temporários em `/tmp/gpros-san-p01/` (§6), posteriormente removidos; (c) **este relatório — único arquivo criado dentro do repositório**.
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash de credencial aparece neste documento; são citados apenas **nomes** de container, schema, arquivo, volume, rede, label e variável de ambiente. A credencial do banco oficial foi consumida **dentro do container oficial** (`MYSQL_PWD="$MYSQL_ROOT_PASSWORD"`) e nunca impressa. O container temporário recebeu senha **aleatória de uso único** (`openssl rand -hex 24`), gravada em arquivo `0600` em diretório temporário `0700`, fornecida por **arquivo** (nunca por argumento de linha de comando), ausente de `docker inspect` e destruída junto com o diretório temporário. O conteúdo do dump **não foi impresso** em nenhum momento.

---
## 0. Controle do documento — CodeGraph e contingências

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência aplicada conforme `AGENTS.md` |
| `codegraph status` (CLI) | Índice presente e legível: **296 arquivos / 3.329 nós / 6.070 arestas** (10,65 MB, `node:sqlite` WAL) — exatamente os mesmos números dos relatórios `GRAF-SAN-02A` e `GRAF-INF-P2-A`, reforçando que **o código do produto não foi alterado** |
| `codegraph explore 'CoreMigrationPaths migrations-core gpros:provision-core' --max-files 4` | **Primeira ação de descoberta** (contingência + diligência): 30 símbolos em 4 arquivos; *blast radius* de `CoreMigrationPaths` (9 chamadores, incl. `CoreMakeMigrationCommand`, `ResolvesCoreMigrationPath`; testes `CoreMigrationPathsTest`, `CoreSaasBootstrapTest`) |
| Enquadramento no `AGENTS.md` | A SPEC **não** tem escopo de código: é tarefa de **infraestrutura e recuperação** (cópia de arquivos de backup, container MySQL descartável, comparação de banco, relatório). Não houve necessidade de análise de fluxo/arquitetura/dependência do produto; ainda assim o índice foi consultado e seu estado registrado |

**Ferramentas do CodeGraph utilizadas:** `codegraph status` e `codegraph explore` (ambas via CLI, pela indisponibilidade do MCP). Leitura direta e comandos convencionais (`shasum`, `docker`, `mysql`, `diff`, `awk`, `stat`) foram usados **apenas como complemento**, para o que não é indexável (arquivos de backup, `docker inspect`, dados de banco).

### 0.1 Contingências e desvios registrados

| # | Contingência / desvio | Efeito |
|---|---|---|
| C-1 | MCP `mcp__codegraph` indisponível → uso da CLI | Nenhum efeito sobre as conclusões (índice consultado e estado registrado) |
| C-2 | O shell da sessão é **zsh 5.9**, que **não faz word-splitting** de variáveis não entre aspas. A 1ª rodada do comparativo de conteúdo lógico passou `$DUMP`/`$OPTS` como argumento único ao `mysqldump` do lado oficial (`unknown variable 'no-create-info --skip-extended-insert …'`, exit 7, saída vazia) e produziu **falso negativo "19/19 DIVERGENTE"** | **Corrigido** com arrays do zsh (`OPTS=(...)`); a rodada defeituosa foi descartada e o comparativo foi **re-executado do zero**, resultando **19/19 OK** (§5.5). Nenhuma conclusão deste relatório depende da rodada defeituosa |
| C-3 | `docker inspect --format` com `\n` literal dentro de aspas simples quebrou o comando (shell aguardando fechamento de aspas) | Comando refeito em **linha única**; nenhum efeito — o comando interrompido era exclusivamente de leitura |
| C-4 | Volume `/Volumes/<VOLUME2>` é **ExFAT** (não preserva modo `0600`) e está **no mesmo drive físico externo** (`disk6`) do volume `MACWORK` | Descartado como destino da 2ª cópia; escolhido `/Volumes/<VOLUME>` (APFS, preserva permissões) — justificativa em §2.1 |
| C-5 | Não existia destino prévio de backup em volume externo: o diretório `/Volumes/<VOLUME>/backups/` foi **criado por esta SPEC** | Registrado; nenhum backup pré-existente foi sobrescrito (destino criado vazio e verificado antes da cópia) |
| C-6 | Para não colocar a senha temporária em argumento de linha de comando nem em `docker inspect`, o diretório de segredos foi enviado ao container por **bind mount somente-leitura** de diretório temporário exclusivo | Recurso temporário exclusivo, fora de qualquer volume do produto, removido com o container (§6) |

---
## 1. Pré-condições e identificação dos ambientes (Etapa A)

Todas as verificações foram feitas **somente por leitura**.

### 1.1 Repositório e Git

| Item | Valor medido | Esperado | Situação |
|---|---|---|---|
| Branch | `main` | `main` | Conforme |
| HEAD | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` | igual ao baseline P0 | Conforme |
| Working tree | **48 entradas** — 29 `??`, 6 `D`, 13 `M` | trabalho novo preservado (M4.1 + correções) | Conforme |
| `git stash` | 0 | 0 | Conforme |

O trabalho novo de **Demandas M4.1** permanece intacto: `backend/app/Modules/Demands/`, `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php`, `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php`, `backend/tests/Feature/CommercialDemandsTest.php`, `frontend/app/(main)/comercial/demandas/`, `frontend/services/commercialDemandService.ts`, `docs/reports/M4.1-relatorio-entrega.md` (todos presentes como não rastreados/modificados, **sem qualquer ação desta SPEC**).

### 1.2 Backup de origem (`~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/`)

| Verificação | Resultado |
|---|---|
| Arquivos presentes | **22/22** (nenhum a menos, nenhum extra) |
| `shasum -a 256 -c manifest-sha256.txt` | **21/21 `OK`, 0 `FAILED`** |
| `LEIA-ME-recuperacao.txt` | **presente** (6.270 B; hash confere com o manifesto) |
| Dump `gpros_grafica_dev_20261016_124046.sql` | 76.154 B; SHA-256 `b96631d7435e0a03452a71d84488ee8c0946be3e76e939a930eae116d8c02b6f` (confere) |
| Arquivo `gpros-grafica_repo_20261016_124046.tar` | 12.721.664 B; SHA-256 `ffa6e5b85d12cea4a30febf4e9e4049047081fb224bbefab8c518973c7a27ba8` (confere) |
| `.sql.err` do `mysqldump` | **0 byte** (nenhum aviso/erro na geração original) |
| Dump contém `CREATE DATABASE`/`USE`? | **Não** (conferido por leitura de cabeçalho) — o schema de destino é sempre explícito |

### 1.3 Container oficial

| Item | Valor medido |
|---|---|
| Nome | `gpros_grafica_dev_mysql` |
| Imagem | `mysql:8.0` — `sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b` |
| Versão/arquitetura | **MySQL 8.0.46** — `aarch64` |
| `StartedAt` / `RestartCount` | `2026-10-16T10:51:10.243850208Z` / **0** (idêntico ao `estado-containers.txt` da P0) |
| Rede | `gpros_grafica_dev_network` (única) |
| Volume de dados | `gpros_grafica_dev_mysql_data` → `/var/lib/mysql` |
| Portas publicadas no host | **nenhuma** (`PortBindings = map[]`) |
| Rótulos de escopo | `com.gpros.ambiente=desenvolvimento`, `com.gpros.escopo=desenvolvimento-oficial`, `com.gpros.etapa=GRAF-INF-DEF-01`, `com.gpros.projeto=gpros-grafica`, `com.gpros.projeto-compose=gpros-grafica-dev` |

### 1.4 Schema oficial `gpros_grafica_dev` (baseline reconferido por leitura)

| Métrica | Baseline P0 | Medido agora | Situação |
|---|---:|---:|---|
| Tabelas | 32 | 32 | Conforme |
| Constraints FK distintas | 40 | 40 | Conforme |
| Vínculos FK por coluna | 44 | 44 | Conforme |
| Registros totais | 167 | 167 | Conforme |
| Tabelas com registros | 19 | 19 | Conforme |
| Tabelas vazias | 13 | 13 | Conforme |
| Migrations aplicadas | 60 (batch máx. 4) | 60 | Conforme |
| `clients` / `commercial_demands` | 1 / 2 | 1 / 2 | Conforme |

**Divergências relevantes na Etapa A: nenhuma. Não houve necessidade de STOP.**

---
## 2. Segunda cópia independente (Etapa B)

### 2.1 Identificação do destino (B.1) e prova de independência

| Destino candidato | Dispositivo | Filesystem | Protocolo | Independência física | Decisão |
|---|---|---|---|---|---|
| Backup P0 (origem) | `/dev/disk3s5` (UUID `B6781CB1-EEFB-4436-9DF3-A195D7699967`) | APFS | Apple Fabric (**interno**) | — | Origem |
| **`/Volumes/<VOLUME>`** | `/dev/disk7s1` (UUID `69067508-D0A3-43FE-BC74-1EEAEB1C6714`; store físico `disk6s3`) | APFS | **USB (externo)** | **Sim** — dispositivo físico distinto do interno | **ESCOLHIDO** |
| `/Volumes/<VOLUME2>` | `/dev/disk6s2` | **ExFAT** | USB | Dispositivo distinto, mas **mesmo drive externo** do `MACWORK` (`disk6`) e **ExFAT** | Descartado (não preserva `0600`; não acrescenta independência real) |
| `/Volumes/electerm 5.6.0/5.6.10-arm64` | `disk4s1` / `disk5s1` | HFS | USB | — | Descartado (volumes de imagem, **somente leitura**, ~3,1 MiB livres) |
| Outro diretório no disco interno (ex.: `~/.config/…`) | `disk3s5` | APFS | interno | **Não** — mesmo volume da origem | Proibido pela SPEC |
| Nuvem / rede / terceiros | — | — | — | — | Não autorizados |

**Prova de independência:** o backup P0 reside no **disco interno** (UUID `B6781CB1-…`, `/dev/disk3s5`); a cópia reside em **volume externo USB** com UUID distinto (`69067508-…`, `/dev/disk7s1`). Não é diretório no mesmo volume/disco. Espaço livre no destino: **251 GiB**.

### 2.2 Execução da cópia (B.2)

- Destino: **`/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1/`** (diretório exclusivo desta P0.1; o pai `/Volumes/<VOLUME>/backups/` foi criado por esta SPEC e não existia antes).
- Verificação prévia: destino **inexistente** → criação condicional (abortaria se já existisse); nenhum backup pré-existente sobrescrito.
- Método: `cp -p` (preserva modo e timestamps), sem interpretar/reescrever conteúdo do dump.
- Permissões no destino: diretório **`0700`**; **21 arquivos `0600`** + **1 arquivo `0644`** (`LEIA-ME-recuperacao.txt`, sem dados sensíveis) — **idênticas à origem**.

| Verificação no destino | Resultado |
|---|---|
| Quantidade de arquivos | **22/22** |
| `shasum -a 256 -c manifest-sha256.txt` (executado **no destino**) | **21/21 `OK`, 0 `FAILED`** |
| SHA-256 do próprio manifesto (origem × destino) | `a678eab051fb61ece8c70224c46504f0074de13e2c9e18e3bfe6f9e593f0033b` em ambos — **idêntico** |
| Comparação nome + tamanho (origem × destino) | **sem diferenças** (`diff` vazio) |
| Originais revalidados **após** a cópia | **21/21 `OK`** (nada foi alterado na origem) |
| Conteúdo do dump impresso | **não** (apenas hash/contagem) |

**Veredito da Etapa B (segunda cópia): APROVADA** — destino em volume físico independente, com validação SHA-256 integral (21/21) na origem e no destino.

---
## 3. Ambiente temporário de restauração: identidade e isolamento (C.1 e C.2)

### 3.1 Identidade do container temporário

| Item | Valor |
|---|---|
| Nome | `gpros_grafica_san_p01_restore_mysql` (nome único, prefixo próprio da SPEC; não colide com `gpros_grafica_dev_mysql` nem com os containers de teste `gpros_grafica_tests_mysql` / `gpros_sanit_mysql`) |
| ID | `c0d7c328021bc1ba43f441324e783d8822f977158a17f2b89e4b759485db5f02` |
| Criado em | `2026-10-16T16:54:22.383729346Z` (13:54:22 -03:00) |
| Imagem | `mysql:8.0` — **`sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b`** — *byte-idêntica* à do container oficial |
| Versão/arquitetura | **MySQL 8.0.46** / `aarch64` (paridade exata com o oficial) |
| Rótulos de rastreio | `com.gpros.projeto=gpros-grafica`, `com.gpros.motivo=SPEC-GRAF-SAN-P0.1`, `com.gpros.temporario=true`, `com.gpros.escopo=GRAF-SAN-P0.1-ensaio-restauracao-teste` |
| Motivo do rótulo | Garantir que a remoção (§6) atingisse **exclusivamente** este container, sem ambiguidade com recursos oficiais |

### 3.2 Isolamento comprovado

| Vetor de isolamento | Configuração efetiva | Comprovação |
|---|---|---|
| Rede | **`--network none`** | `NetworkMode = none`; nenhuma interface além de `lo`; `Networks = {}`; sem DNS/gateway; nenhuma porta publicada |
| Publicação de portas | **nenhuma** | `PortBindings = map[]` |
| Volume Docker nomeado | **nenhum** | `docker volume ls` inalterado (**70** volumes antes e depois); nenhum volume `san_p01` criado |
| Persistência de dados | **`tmpfs`** exclusivo: `/var/lib/mysql` (`rw,size=1024m,uid=999,gid=999,mode=0750`), `/tmp` (`64m`), `/var/run/mysqld` (`16m`) | Dados **nunca tocam o disco**: desaparecem com o container; nenhum dado de desenvolvimento sobrevive ao ensaio |
| Único *bind mount* | `/tmp/gpros-san-p01/secrets → /run/secrets` (**`ro`**), diretório temporário **exclusivo** `0700` | Usado apenas para entregar a senha e o `client.cnf` **por arquivo**; não pertence a nenhum stack/volume do produto |
| Capacidades/limites | `--cpus 2` (`NanoCpus 2000000000`), `--memory 1536m`, `--memory-swap 1536m`, `--pids-limit 512` | Impede consumo descontrolado do host; `--restart no` (`RestartPolicy = no`) |
| Privilégios | `Privileged = false`; nenhum `--cap-add`, nenhum `--device`, nenhum socket Docker montado | Container não pode acessar o host/Docker daemon |
| Container oficial | **Nunca referenciado** por `--volumes-from`, `network`, `links` ou bind de `gpros_grafica_dev_mysql_data` | `docker inspect` do oficial: `Mounts` e `StartedAt` inalterados (§7.3) |
| Credencial | Senha aleatória de uso único (`openssl rand -hex 24`), entregue por `MYSQL_ROOT_PASSWORD_FILE=/run/secrets/pw` | **Ausente de `docker inspect`** (`Config.Env` não contém a senha; apenas o caminho do arquivo). A senha nunca foi impressa nem usada em argumento de linha de comando |
| Schema de destino | `gpros_restore_san_p01` — **nome próprio, distinto de `gpros_grafica_dev`** | Criado **vazio** e verificado: `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='gpros_restore_san_p01'` → **0** (nenhuma tabela pré-existente; nenhum schema do produto replicado pelo container) |

### 3.3 Recursos globais do Docker durante a vigência do container

| Recurso | Antes da criação | Com o container temporário | Situação |
|---|---:|---:|---|
| Containers (total) | 43 | 44 → **43 após a remoção** | Nenhum container oficial foi criado/removido |
| Containers ativos | 9 | 10 → **9** | Os 9 ativos são os 7 `gpros_grafica_dev_*` + `interno_db` + `interno_web` |
| Redes | 33 | **33** | Nenhuma rede criada ou alterada |
| Volumes | 70 | **70** | Nenhum volume criado ou alterado |

**Veredito da Etapa C.1/C.2 (criação e isolamento): CONFORME** — container temporário, isolado (sem rede, sem portas, sem volumes Docker, dados em `tmpfs`, limites de recurso, sem privilégios), com credencial aleatória não exposta e schema de teste próprio criado vazio.

---
> **Nota de rastreabilidade:** as evidências de isolamento acima foram capturadas por `docker inspect` **enquanto o container existia**. Ao final, ele foi **encerrado e removido** (§6), conforme a exigência de ambiente descartável — portanto não é mais inspecionável, **por desenho**.

---

## 4. Restauração do dump no ambiente temporário (C.3)

### 4.1 Procedimento

1. Sobre a **segunda cópia** (a cópia verificada em §2 — os originais não foram manipulados por esta etapa), o hash do dump foi **reconferido** contra o manifesto antes de qualquer leitura de conteúdo.
2. O container temporário foi inicializado e aguardado até `mysqld ready for connections`. **Tentativa de diagnóstico anterior com inicialização parcial foi descartada** — o ensaio só foi considerado iniciado sobre o servidor plenamente inicializado.
3. Schema de destino `gpros_restore_san_p01` criado **vazio** (0 tabelas, verificado) com `utf8mb4`/`utf8mb4_0900_ai_ci` (paridade com o oficial, conforme baseline).
4. Importação: `mysql --defaults-extra-file=<client.cnf> <schema> < <dump>` — **execução única**, sem `--force`, **sem descartar erros**, com `stderr` e código de saída capturados.
5. Nenhum parâmetro de "tolerância a erro" foi usado: qualquer erro de SQL abortaria a execução (`mysql` client aborta no primeiro erro por padrão).

### 4.2 Resultado

| Item | Resultado |
|---|---|
| Código de saída do cliente `mysql` | **0** |
| `stderr` da importação | **vazio (0 byte)** — nenhum erro, nenhum aviso |
| Tabelas existentes no schema de teste após a importação | **32** (igual ao esperado) |
| Volume importado | 76.154 B (dump integral) |
| Instruções não suportadas / objetos ignorados | **nenhum** |
| `DEFINER` de rotinas/views | inexistente no dump (nenhuma view/rotina/procedure/função/trigger/event — baseline de 32 tabelas `BASE TABLE`) |
| Ajustes manuais pós-importação | **nenhum** (nenhuma "correção" foi aplicada: o ensaio mediu a fidelidade do dump, não a capacidade de remendar resultado) |
| `CREATE DATABASE` / `USE` no dump | ausentes → destino sempre explícito, sem risco de escrever no schema errado |
| `LOCK TABLES` | presente no dump (padrão do `mysqldump`) e inócuo no contexto (usuário único, schema descartável) |

**Veredito da Etapa C.3 (restauração): SEM ERROS** — importação íntegra e completa, sem erros, sem avisos, sem ajustes manuais.

---

## 5. Comparação completa com o baseline (C.4)

Comparação **A/B** entre o banco oficial (fonte de verdade, lido **somente por leitura**) e o schema restaurado no ambiente temporário. Todos os comandos de leitura foram idênticos dos dois lados.

### 5.1 Quadro-resumo

| # | Métrica | Baseline P0 (oficial) | Restaurado | Veredito |
|---|---|---|---:|---|
| 1 | Tabelas | 32 | **32** | Idêntico |
| 2 | Registros totais | 167 | **167** | Idêntico |
| 3 | Tabelas com registros | 19 | **19** | Idêntico |
| 4 | Migrations aplicadas | 60 (batch máx. 4) | **60** | Idêntico |
| 5 | Constraints FK distintas | 40 | **40** | Idêntico |
| 6 | Vínculos FK por coluna | 44 | **44** | Idêntico |
| 7 | Órfãos de FK (vínculos violados) | 1 (pré-existente) | **1** (o mesmo) | Idêntico |

### 5.2 Contagens por tabela — comparação textual exata

As 32 contagens foram comparadas **linha a linha** (`diff`) contra `baseline-mysql-contagens.txt`: **arquivos idênticos (0 diferenças)**. Não houve nenhuma tabela com contagem divergente, nem tabela a mais ou a menos.

### 5.3 Lista de tabelas e migrations

| Comparação | Método | Resultado |
|---|---|---|
| Lista das 32 tabelas (nome, engine) | `information_schema.tables` + `diff` contra `baseline-mysql-tabelas.txt` | **Idêntica (0 diferenças)** — nenhuma tabela extra, nenhuma ausente, nenhum nome renomeado |
| Migrations (60 nomes + batch) | `SELECT migration, batch FROM migrations ORDER BY migration` + `diff` contra `baseline-mysql-migrations.txt` | **Idêntica (0 diferenças)** |
| Contagem/batch máximo de migrations | `SELECT COUNT(*), MAX(batch)` | `60` / `4` em ambos |

### 5.4 Vínculos de chave estrangeira e órfãos

| Comparação | Método | Resultado |
|---|---|---|
| 44 vínculos FK por coluna | consulta de `information_schema` (literal `gpros_grafica_dev`) com `diff` contra `baseline-mysql-fk.txt` | **Idêntica (0 diferenças)** |
| Violações de integridade referencial | consulta de órfãos sobre os 44 vínculos, **executada nos dois bancos** | **Saída idêntica byte a byte (44 linhas)** |

**Sobre o único órfão detectado:** existe **1 registro órfão em `clients.company_id`** (referência a uma `companies.id` inexistente). Trata-se de **condição pré-existente do banco oficial**, presente no baseline P0 e **reproduzida fielmente** no restaurado. Ou seja, é **evidência de fidelidade**, não defeito do ensaio. O saneamento `DELETE`/`UPDATE` do registro **não foi executado** — corrigir a origem para "forçar o ensaio a passar" é explicitamente proibido pela SPEC e fica registrado como item de manutenção futura (§8, L-5).

### 5.5 Conteúdo lógico por tabela (comparação A/B de dados)

Para cada uma das **19 tabelas com dados** (as 13 vazias foram validadas pela contagem `= 0` em §5.2), o conteúdo foi extraído **dos dois bancos** com a mesma técnica e comparado de forma determinística:

- extração somente de dados (`--no-create-info`), com uma instrução por registro (`--skip-extended-insert`) e colunas explícitas (`--complete-insert`) — elimina diferenças de formatação/ordem de bloco;
- remoção de comentários e de metadados de *tablespace*;
- ordenação das linhas antes do hash, para neutralizar diferenças de ordem física de retorno;
- hash **SHA-256** do resultado normalizado, comparado tabela por tabela.

| Resultado | Valor |
|---|---|
| Tabelas com dados comparadas | **19** |
| Tabelas com hash normalizado **idêntico** ao oficial | **19/19** |
| Tabelas divergentes | **0** |
| Tabelas com dados no oficial mas ausentes no restaurado | **0** |

> **Contingência registrada (C-2):** a **primeira** rodada desta comparação produziu falso negativo `19/19 DIVERGENTE` por defeito de *shell* (zsh não faz *word-splitting* → `mysqldump` recebeu uma string única de opções e falhou, devolvendo saída vazia dos dois lados). A rodada foi **descartada** e o comparativo foi **re-executado do zero** com arrays; o resultado válido é o de **19/19 idênticos**. Nenhuma conclusão deste relatório se apoia na rodada defeituosa.

### 5.6 Fingerprint estrutural (comparação A/B de esquema)

Foi gerado um **fingerprint estrutural** completo — colunas (nome, tipo, nulidade, default, colação, extra), índices (nome, colunas, unicidade), constraints (PK/UNIQUE/FK/CHECK), vínculos de FK e o **DDL completo** (`SHOW CREATE TABLE`) de `clients` e `commercial_demands` — extraído **dos dois bancos** com o mesmo SQL.

| Verificação | Oficial | Restaurado | Resultado |
|---|---|---:|---|
| Linhas do fingerprint | 810 | 810 | **IDÊNTICO** — mesma contagem |
| SHA-256 do arquivo de fingerprint | `ceee695bfa2b5a165638d22cd84dd4ba8e9f0158377291b8efd1942a0bbaca94` | `ceee695bfa2b5a165638d22cd84dd4ba8e9f0158377291b8efd1942a0bbaca94` | **IDÊNTICO** — byte a byte |
| `CREATE TABLE` de `clients` e `commercial_demands` (DDL) | presentes | presentes | **IDÊNTICO** (2 instruções, conteúdo igual) |
| Colunas de `clients` | 40 | **40** | Idêntico |
| Colunas de `commercial_demands` | 29 | **29** | Idêntico |
| Índices de `clients` | 15 | **15** | Idêntico |
| Índices de `commercial_demands` | 7 | **7** | Idêntico |
| Constraints de `clients` (PK/UNIQUE/FK) | 5 | **5** | Idêntico |
| Constraints de `commercial_demands` (PK/UNIQUE/FK) | 3 | **3** | Idêntico |
| `AUTO_INCREMENT` das duas tabelas | 250 / 163 | **250 / 163** | Idêntico (nenhum dado consumido no ensaio) |
| Órfãos de FK (arquivo separado, 44 linhas) | `6738cf2c…`¹ | `6738cf2c…`¹ | **IDÊNTICO** — byte a byte |

¹ SHA-256 integral: `6738cf2c785221985e1ffb2976561e62d0723e0a05123d0d94f3b8b84bfb9be0`.

**Interpretação:** como o fingerprint cobre colunas, índices, constraints, vínculos e DDL, a igualdade **byte a byte** de 810 linhas prova que o dump reconstruiu **o mesmo esquema** do banco oficial — sem colunas faltantes, sem índices perdidos, sem constraints degradadas, sem diferenças de colação *default* por tabela/coluna.

### 5.7 Veredito da Etapa C.4

| Bloco de validação | Baseline | Restaurado | Veredito |
|---|---|---|---|
| Contagens por tabela (32) | arquivo do baseline | 0 diferenças | **Conforme** |
| Lista de tabelas (32) | arquivo do baseline | 0 diferenças | **Conforme** |
| Migrations (60) | arquivo do baseline | 0 diferenças | **Conforme** |
| Vínculos FK (44) | arquivo do baseline | 0 diferenças | **Conforme** |
| Órfãos de FK | 1 pré-existente (`clients.company_id`) | 1 (o mesmo) | **Conforme** |
| Fingerprint estrutural (810 linhas) | hash `ceee695b…` | hash `ceee695b…` | **Conforme** |
| Conteúdo lógico (19 tabelas com dados) | hash normalizado por tabela | 19/19 idênticos | **Conforme** |

**Veredito da Etapa C.4 (comparação com o baseline): APROVADA** — nenhuma divergência de estrutura, de dados, de migrations ou de integridade referencial. O dump restaura fielmente o estado do banco oficial.

---
## 6. Encerramento e limpeza dos recursos temporários (Etapa D)

### 6.1 Identidade do alvo (verificada antes da remoção)

`docker inspect` do alvo, imediatamente antes das operações destrutivas: `Id = c0d7c328021bc1ba43f441324e783d8822f977158a17f2b89e4b759485db5f02`, `Name = /gpros_grafica_san_p01_restore_mysql`, `label com.gpros.motivo = SPEC-GRAF-SAN-P0.1`, `label com.gpros.temporario = true`, `binds = ["/tmp/gpros-san-p01/secrets:/run/secrets:ro"]`, `tmpfs = {/tmp, /var/lib/mysql, /var/run/mysqld}`, `RestartPolicy = no`, `Created = 2026-10-16T16:54:22.383729346Z`. As três evidências independentes (nome único + ID completo + dois rótulos da SPEC + bind/tmpfs exclusivos) confirmam que **apenas** o container desta SPEC seria atingido.

### 6.2 Operações executadas

| # | Operação | Alvo | Código de saída | Resultado |
|---|---|---|---|---|
| 1 | `docker stop` | `gpros_grafica_san_p01_restore_mysql` (`c0d7c328021b`) | **0** | Container encerrado |
| 2 | `docker rm` | `gpros_grafica_san_p01_restore_mysql` (`c0d7c328021b`) | **0** | Container removido |
| 3 | Verificação pós-remoção | `docker ps -a` | — | Container **ausente** da lista (0 ocorrências de `san_p01`) |
| 4 | `rm -rf /tmp/gpros-san-p01` | Diretório temporário exclusivo (30 arquivos: `sql/`, `secrets/`, `out/`) | 0 | Removido (`No such file or directory` na verificação) |
| 5 | `rm -f /tmp/san-p01-*` | Arquivos auxiliares de comparação criados por esta SPEC | 0 | Removidos |

**Destruição da credencial temporária:** a senha aleatória e o `client.cnf` residiam em `/tmp/gpros-san-p01/secrets/` (diretório `0700`) e foram **eliminados na operação #4** — junto com todos os arquivos de trabalho (dumps exportados para comparação, fingerprints, listas e hashes). Os dados extraídos ficaram exclusivamente em `tmpfs` do container e **desapareceram com a remoção dele**.

### 6.3 Estado dos recursos Docker após a limpeza

| Recurso | Antes da SPEC | Depois da limpeza | Diferença |
|---|---:|---:|---|
| Containers (total) | 43 | **43** | 0 |
| Containers ativos | 9 | **9** | 0 |
| Redes | 33 | **33** | 0 |
| Volumes | 70 | **70** | 0 |
| Imagens | inalterado | **inalterado** | 0 (nenhum `docker pull`/`rmi`; a imagem `mysql:8.0` já existia) |

**Nenhum** comando global de limpeza foi usado em nenhum momento (sem `prune` de containers, volumes, redes, imagens ou builder). **Veredito da Etapa D: CONFORME** — encerramento e remoção exclusivamente do container temporário e de seus recursos próprios, com o host restaurado ao estado inicial de recursos Docker.

---

## 7. Verificação de não intervenção (Etapa E)

### 7.1 Repositório e Git

| Item | Etapa A | Etapa E | Diferença |
|---|---|---|---|
| Branch | `main` | `main` | Nenhuma |
| HEAD | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` | **Nenhuma** |
| Entradas no working tree | 48 (29 `??`, 6 `D`, 13 `M`) | **48** (29 `??`, 6 `D`, 13 `M`) | **Nenhuma** |
| `git stash` | 0 | **0** | Nenhuma |

O relatório desta SPEC é o único arquivo acrescentado ao repositório (contabilizado após a Etapa E, na consolidação deste documento). Nenhum outro comando de Git foi executado além de leitura (`rev-parse`, `status`, `stash list`).

### 7.2 Banco oficial `gpros_grafica_dev` (leitura comparada ao baseline)

| Comparação (mesmos comandos do baseline, lado oficial) | Resultado |
|---|---|
| Contagens por tabela (`baseline-mysql-contagens.txt`) | **0 diferenças** |
| Lista de 32 tabelas (`baseline-mysql-tabelas.txt`) | **0 diferenças** |
| Migrations (60) (`baseline-mysql-migrations.txt`) | **0 diferenças** |
| Vínculos FK (44) (`baseline-mysql-fk.txt`) | **0 diferenças** |
| Totais | **167 registros / 32 tabelas / 19 com dados / 13 vazias** — idênticos ao baseline |

**Conclusão:** o banco oficial está **byte-equivalente ao baseline** nas quatro dimensões medidas (inclusive `sessions`, `cache` e tabelas de auditoria — que permaneceram com as mesmas contagens, indicando que nem mesmo tráfego normal da aplicação alterou os números durante a janela do ensaio). Nenhuma escrita foi feita pela SPEC.

### 7.3 Containers oficiais

`StartedAt`, `RestartCount`, `State.Running` e saúde dos **7** containers oficiais em relação ao `estado-containers.txt` da P0:

| Container | P0 (baseline) | Etapa E | Diferença |
|---|---|---|---|
| `gpros_grafica_dev_mysql` | `10:51:10.243850208Z` / 0 / running / healthy | `10:51:10.243850208Z` / 0 / running / healthy | **Nenhuma** |
| `gpros_grafica_dev_backend` | `11:01:35.294390428Z` / 0 / running | idêntico | **Nenhuma** |
| `gpros_grafica_dev_nginx` | `10:59:21.068892713Z` / 0 / running | idêntico | **Nenhuma** |
| `gpros_grafica_dev_frontend` | `10:59:03.558783677Z` / 0 / running | idêntico | **Nenhuma** |
| `gpros_grafica_dev_redis` | `10:51:10.238211583Z` / 0 / running / healthy | idêntico | **Nenhuma** |
| `gpros_grafica_dev_worker` | `11:01:35.331495553Z` / 0 / running | idêntico | **Nenhuma** |
| `gpros_grafica_dev_scheduler` | `11:01:35.33592947Z` / 0 / running | idêntico | **Nenhuma** |

Nenhum `restart`, `stop`, `start`, `kill`, `update`, `exec` (com escrita) ou `commit` foi executado em qualquer container oficial.

### 7.4 Integridade dos backups

| Verificação | Resultado |
|---|---|
| Backup **original** P0: `shasum -a 256 -c manifest-sha256.txt` | **21/21 `OK`, 0 `FAILED`** — 22 arquivos presentes |
| **Segunda cópia**: `shasum -a 256 -c manifest-sha256.txt` (executado no destino) | **21/21 `OK`, 0 `FAILED`** — 22 arquivos presentes |
| Manifesto (origem × cópia) | SHA-256 **idêntico** (`a678eab051fb61ece8c70224c46504f0074de13e2c9e18e3bfe6f9e593f0033b`) |
| Permissões da cópia | `drwx------` no diretório; arquivos sensíveis `0600` preservados |
| Independência física | Origem: `/dev/disk3s5` (interno, UUID `B6781CB1-…`) × cópia: `/dev/disk7s1` (USB, UUID `69067508-…` — **volumes distintos**) |
| Uso dos backups durante a SPEC | Apenas **leitura**: `shasum` (origem e cópia) e leitura do dump **da cópia** para o ensaio. Nenhum backup foi alterado, movido, renomeado ou removido |

### 7.5 Outros projetos e recursos globais

| Verificação | Resultado |
|---|---|
| Listagem completa `docker ps -a` (43 containers, 10 projetos distintos) | Mesmo **conjunto de nomes** do snapshot da Etapa A; nenhum container criado, removido ou renomeado |
| Status dos containers de **outros projetos** | **Inalterados** (todos os `Exited`, sem transição de estado) |
| Containers iniciados **hoje** (`StartedAt` de 16/10/2026) | Apenas os **7** `gpros_grafica_dev_*` (iniciados entre `10:51` e `11:01` UTC, **antes** do início desta SPEC às `16:53` UTC) e `interno_db`/`interno_web` (`15:02` UTC, também **antes**) — nada foi iniciado por esta SPEC além do container temporário, já removido |
| Containers dos projetos G19, america, appcrm, crm, cs, gpros (legado), lk, placar-g13, rh-restaurante, vistoriza, xteam | Nenhuma operação; nenhuma alteração de estado |
| Redes (33) e volumes (70) | **Inalterados** — nenhum criado, removido ou reaproveitado |
| Imagens Docker | Nenhum `pull`, `tag`, `rmi` ou `build` — a imagem `mysql:8.0` já estava presente |
| VPS / ambientes remotos | **Não acessados** |
| Outros repositórios/produtos fora do GPROS Gráfica | **Não acessados** |

**Veredito da Etapa E: CONFORME — nenhuma intervenção, nenhuma alteração não intencional detectada.**

---
## 8. Limitações, bloqueios e riscos residuais

### 8.1 Bloqueios

**Nenhum bloqueio** foi encontrado em nenhuma etapa. Todas as etapas A–E foram concluídas dentro da janela de execução, sem necessidade de STOP.

### 8.2 Limitações do ensaio

| # | Limitação | Impacto | Mitigação / observação |
|---|---|---|---|
| L-1 | **Não há terceira cópia fora do local** (nuvem, rede, mídia externa adicional) | Falha simultânea dos dois dispositivos locais perderia ambos os backups | Nuvem/rede/terceiros **não estavam autorizados** pela SPEC. A segunda cópia atende ao objetivo da P0.1 (independência física local). Recomendação futura: cópia off-site em SPEC própria |
| L-2 | A segunda cópia está no **mesmo disco externo** que hospeda o **repositório de trabalho** (`/Volumes/<VOLUME>`) | Falha do drive externo perde repositório + segunda cópia (mas **não** perde o backup P0, que está no disco interno) | O par (interno + externo) mantém redundância mútua real; o risco de perda combinada é documentado como risco residual R-1 |
| L-3 | O ensaio validou a **restauração do dump de banco**, não a restauração do **repositório** (`.tar`) | A recuperação do código/configuração não foi exercitada (apenas verificação de hash) | Explicitamente **fora do escopo** da P0.1 (o escopo pediu ensaio de restauração **MySQL**). Recomendação: ensaio do `.tar` em SPEC futura (P1) |
| L-4 | O dump **não contém** views, rotinas, procedimentos, funções, triggers ou eventos (o baseline possui apenas 32 `BASE TABLE`) | Nada a validar nesses objetos porque eles não existem na origem | Não é lacuna do ensaio: é característica do schema e do `mysqldump` executado na P0 |
| L-5 | O ensaio **reproduziu, sem sanear**, o **1 órfão pré-existente** em `clients.company_id` | O banco oficial continua com o órfão (não é regressão: é condição de origem) | Sanear corrigiria a origem artificialmente e invalidaria a comparação — **proibido pela SPEC**. Recomendação: saneamento funcional em SPEC própria |
| L-6 | A comparação de conteúdo foi **lógica** (hash de linhas normalizadas por tabela), não binária sobre o arquivo de dump | Dois dumps textualmente diferentes podem representar o mesmo estado lógico | A normalização (ordenação, uma instrução por linha, colunas explícitas, sem comentários) prova igualdade de **conteúdo**, não de formatação — é o critério correto para fidelidade de restauração |
| L-7 | Não foi medida a **duração exata** da importação/validação | Sem métrica de desempenho do ensaio | Irrelevante para o veredito de fidelidade; o ensaio completo (C.1→C.4) ocorreu entre `16:54` e `16:57` UTC |
| L-8 | O container temporário usou **`tmpfs`**: o schema restaurado existiu apenas em memória | Não é possível re-inspecionar o banco restaurado após a remoção | Decisão **deliberada** (isolamento e higiene): nenhum dado de desenvolvimento permanece no disco. As evidências foram capturadas durante a vigência do container (§3, §4, §5) |
| L-9 | MCP do CodeGraph indisponível → uso da **CLI** | Nenhum impacto nas conclusões (tarefa sem escopo de código) | Registrado em §0, conforme `AGENTS.md` |

### 8.3 Riscos residuais (após esta SPEC)

| # | Risco | Probabilidade | Impacto | Situação |
|---|---|---|---|---|
| R-1 | Falha física do drive externo USB elimina a 2ª cópia e o repositório de trabalho no mesmo evento | Baixa | Alto para o repositório; **mitigado para o backup** (P0 no disco interno) | Aceito e documentado; cópia em mídia distinta é recomendação (L-1) |
| R-2 | Corrupção silenciosa (*bit rot*) entre verificações | Baixa | Alto se não detectada antes da restauração | Mitigado por SHA-256 contra manifesto — **executada nesta SPEC** com 21/21 OK; recomenda-se **verificação periódica** (não automatizada nesta janela; agendamento não autorizado) |
| R-3 | O órfão `clients.company_id` mascarar um problema funcional em `clients` | — | Baixo/médio | Pré-existente e inalterado; registrado em L-5 para saneamento futuro |
| R-4 | Ausência de ensaio de restauração do repositório (`.tar`) | — | Médio em cenário de desastre total | Fora de escopo (L-3); recomendação registrada |
| R-5 | Risco **introduzido** por esta execução: repositório, Git, banco oficial, containers oficiais, backups e outros projetos alterados | — | Nulo | **Nenhum** — comprovado nas Etapas D e E (§6, §7) |

---
## 9. Veredito final por critério

### 9.1 Critérios de aceite da SPEC

| # | Critério | Esperado | Obtido | Veredito |
|---|---|---|---|---|
| 1 | **Segunda cópia em local independente** | 2ª cópia íntegra em dispositivo físico distinto | `/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1/`: 22 arquivos, 21/21 SHA-256 OK, manifesto idêntico, permissões `0600`/`0700` preservadas, disco externo ≠ interno | **APROVADO** |
| 2 | **Originais preservados** | Backups P0 intactos | 21/21 OK antes e depois; nenhum arquivo movido, renomeado ou alterado | **APROVADO** |
| 3 | **Container temporário isolado e descartável** | Container efêmero, sem rede/portas/volumes do produto, removido ao final | `gpros_grafica_san_p01_restore_mysql` (`c0d7c328021b`): `--network none`, sem portas, sem volumes Docker, dados em `tmpfs`, limites de CPU/memória/pids, sem privilégios, rótulos da SPEC; **removido** (stop 0 / rm 0) | **APROVADO** |
| 4 | **Restauração do dump sem erros** | Importação completa, exit 0, sem erros | Exit **0**, `stderr` **vazio**, **32 tabelas**, nenhum objeto ignorado, nenhum ajuste manual | **APROVADO** |
| 5 | **Validação contra baseline** | Contagens, tabelas, migrations, FK, estrutura e conteúdo idênticos | Contagens 32/32 (0 dif), tabelas 32/32 (0 dif), migrations 60 (0 dif), FK 44 (0 dif), fingerprint 810 linhas com SHA-256 idêntico, conteúdo lógico 19/19 tabelas idêntico, órfãos idênticos (1 pré-existente) | **APROVADO** |
| 6 | **Banco oficial inalterado** | Nenhuma escrita no oficial | 4 comparações com o baseline com **0 diferenças**; 167 registros / 32 tabelas / 60 migrations / 44 FK | **APROVADO** |
| 7 | **Produto e Git inalterados** | Nenhum commit/push, nenhuma alteração de código/config | HEAD `49f17eeb…` inalterado, working tree com 48 entradas (idêntico), stash 0; nenhum comando Git de escrita; nenhum arquivo de código/config/compose/`.env`/migration tocado | **APROVADO** |
| 8 | **Isolamento de outros projetos** | Nenhum outro projeto afetado | 43 containers (mesmo conjunto e estado), 33 redes, 70 volumes, nenhuma imagem alterada, nenhum `prune`, VPS não acessada | **APROVADO** |
| 9 | **Limpeza total do ambiente temporário** | Remover apenas o que foi criado pela SPEC | Container removido (exit 0); `/tmp/gpros-san-p01` (incluindo segredos) e arquivos auxiliares removidos; host no estado inicial de recursos | **APROVADO** |
| 10 | **Evidência sem exposição de segredos** | Nenhum valor sensível em saída ou relatório | Nenhuma senha/`APP_KEY`/token no relatório; senha temporária aleatória entregue por arquivo, ausente de `docker inspect`, destruída; conteúdo do dump nunca impresso | **APROVADO** |

### 9.2 Veredito consolidado

> ### ✅ **APROVADA**
>
> **GRAF-SAN-P0.1 — Segunda cópia independente dos backups + comprovação de restauração do dump MySQL em ambiente temporário isolado: APROVADA (10/10 critérios).**
>
> - **Segunda cópia:** APROVADA — 22 arquivos, 21/21 SHA-256 `OK`, dispositivo físico independente do backup de origem, permissões preservadas, originais intactos.
> - **Ensaio de restauração:** APROVADO — importação sem erro (exit 0, `stderr` vazio, 32 tabelas) e validação A/B **integral** (contagens, tabelas, migrations, FK, fingerprint estrutural de 810 linhas byte a byte e conteúdo lógico das 19 tabelas com dados).
> - **Não intervenção:** CONFORME — banco oficial, containers oficiais, Git, backups e demais projetos **inalterados**.
> - **Limpeza:** CONFORME — ambiente temporário integralmente removido, host restaurado ao estado inicial.
>
> **Não há APROVAÇÃO PARCIAL nem pendência bloqueante.** O produto dispõe agora de **duas cópias íntegras e independentes** dos backups P0 no nível local, além da **comprovação executada** de que o dump restaura fielmente o estado do banco oficial.

### 9.3 Encerramento

- **STOP:** execução da SPEC GRAF-SAN-P0.1 **encerrada**. Nenhuma etapa das fases seguintes (`GRAF-SAN-P0.2`, `P1`, `P2`, `P3`, saneamento do órfão, restauração do `.tar`, cópia off-site) foi iniciada — todas permanecem **não autorizadas** por esta SPEC e dependem de decisão do solicitante.
- **Recomendações registradas para SPECs futuras:** (a) terceira cópia off-site ou em mídia distinta; (b) ensaio de restauração do repositório (`.tar`); (c) verificação periódica de integridade dos backups; (d) saneamento funcional do órfão `clients.company_id`.
- **Único artefato criado no repositório:** `docs/reports/GRAF-SAN-P0.1-relatorio-entrega.md` (este documento).

---
## Anexo A — Comandos essenciais (sem segredos)

```bash
B="$HOME/.config/gpros-grafica-core/backups/gpros-grafica-san-p0"
D="/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1"

# A — verificação prévia (somente leitura)
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git status --porcelain | wc -l; git stash list | wc -l
shasum -a 256 -c "$B/manifest-sha256.txt"
docker inspect gpros_grafica_dev_mysql --format '{{.State.StartedAt}} {{.RestartCount}} {{.State.Running}}'

# B — segunda cópia em volume físico independente (APFS externo; preserva permissões)
mkdir -p /Volumes/<VOLUME>/backups && mkdir -m 700 "$D"
cp -p "$B"/* "$D"/
( cd "$D" && shasum -a 256 -c manifest-sha256.txt )
shasum -a 256 "$B/manifest-sha256.txt" "$D/manifest-sha256.txt"   # hashes idênticos

# C.1/C.2 — container temporário isolado (senha por ARQUIVO, nunca em argumento)
mkdir -m 700 -p /tmp/gpros-san-p01/{sql,secrets,out} && chmod 700 /tmp/gpros-san-p01/secrets
openssl rand -hex 24 > /tmp/gpros-san-p01/secrets/pw && chmod 600 /tmp/gpros-san-p01/secrets/pw
# (+ client.cnf homólogo, 600, apontando para /run/secrets/pw)
docker run -d --name gpros_grafica_san_p01_restore_mysql \
  --label com.gpros.motivo=SPEC-GRAF-SAN-P0.1 --label com.gpros.temporario=true \
  --network none --cpus 2 --memory 1536m --memory-swap 1536m --pids-limit 512 \
  --tmpfs /var/lib/mysql:rw,size=1024m,uid=999,gid=999,mode=0750 \
  --tmpfs /tmp:rw,size=64m --tmpfs /var/run/mysqld:rw,size=16m \
  -e MYSQL_ROOT_PASSWORD_FILE=/run/secrets/pw \
  -v /tmp/gpros-san-p01/secrets:/run/secrets:ro mysql:8.0

# C.2 — schema de teste próprio, criado VAZIO e conferido (0 tabelas)
docker exec -i gpros_grafica_san_p01_restore_mysql sh -c \
  'mysql --defaults-extra-file=/run/secrets/client.cnf -e "CREATE SCHEMA gpros_restore_san_p01 \
   DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; \
   SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=\"gpros_restore_san_p01\";"'

# C.3 — restauração: execução ÚNICA, sem --force, com exit code e stderr capturados
docker exec -i gpros_grafica_san_p01_restore_mysql sh -c \
  'mysql --defaults-extra-file=/run/secrets/client.cnf gpros_restore_san_p01' \
  < "$D/gpros_grafica_dev_20261016_124046.sql" > /tmp/gpros-san-p01/out/import.out 2> /tmp/gpros-san-p01/out/import.err
echo "exit=$?"; wc -c < /tmp/gpros-san-p01/out/import.err      # stderr = 0

# C.4 — comparação A/B (leituras idênticas dos dois lados; arrays para o zsh)
#   contagens, lista de tabelas, migrations, FK, órfãos e fingerprint estrutural
#   (colunas, índices, constraints, FK e SHOW CREATE TABLE) => arquivos comparados por diff/sha256

# D — encerramento EXCLUSIVO do recurso temporário (identidade conferida antes)
docker inspect gpros_grafica_san_p01_restore_mysql --format \
  '{{.Id}} {{index .Config.Labels "com.gpros.motivo"}} {{index .Config.Labels "com.gpros.temporario"}}'
docker stop gpros_grafica_san_p01_restore_mysql && docker rm gpros_grafica_san_p01_restore_mysql
rm -rf /tmp/gpros-san-p01

# E — verificação final (somente leitura)
git rev-parse HEAD; git status --porcelain | wc -l; git stash list | wc -l
docker exec -i gpros_grafica_dev_mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -t gpros_grafica_dev' \
  < "$B/baseline-mysql-contagens.sql" | diff - "$B/baseline-mysql-contagens.txt"   # 0 diferenças
shasum -a 256 -c "$D/manifest-sha256.txt"
docker ps -aq | wc -l; docker ps -q | wc -l; docker volume ls -q | wc -l; docker network ls -q | wc -l
```

*Observações:* (i) o `openssl` acima gera uma **nova** senha aleatória a cada execução — nenhuma senha real aparece neste anexo; o banco **oficial** é acessado sempre **dentro** do próprio container oficial, por variável de ambiente dele; (ii) o uso de arrays do zsh (`OPTS=(...)`) é obrigatório para passar múltiplas opções ao `mysqldump`/`mysql` (ver contingência C-2).

---

**Fim do relatório — GRAF-SAN-P0.1 — 16/10/2026.**
