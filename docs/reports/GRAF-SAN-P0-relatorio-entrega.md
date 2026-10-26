# GRAF-SAN-P0 — Backup recuperável (repositório + banco) antes do saneamento funcional do legado

- **SPEC:** GRAF-SAN-P0 — Proteção pré-saneamento: backup verificadamente recuperável do repositório e do dump do schema de desenvolvimento.
- **Repositório/produto:** GPROS Gráfica — `<repo>`
- **Referências técnicas:** `docs/reports/GRAF-SAN-01-relatorio-entrega.md`, `docs/reports/GRAF-SAN-02A-relatorio-entrega.md`, `docs/reports/GRAF-INF-P2-A-backup-preservacao.md`
- **Data/hora de execução:** 16/10/2026, 12:40–13:00 (-03:00)
- **Natureza da execução:** **somente leitura sobre o produto**. Nenhum arquivo do repositório foi criado, alterado, movido ou removido; nenhuma migration, seeder ou teste foi executado; nenhum `git add/commit/push/stash/reset/restore/checkout` foi executado; nenhum container foi criado, iniciado, parado, reiniciado ou removido; nenhum volume, rede, Compose file ou variável de ambiente do produto foi modificado. As consultas ao MySQL foram **exclusivamente de leitura** (`SHOW TABLES`, `SELECT COUNT(*)`, `information_schema`) e o `mysqldump` usado é transacional e não bloqueante (`--single-transaction --skip-lock-tables`), sem qualquer escrita no schema.
- **Artefatos escritos:** (a) os arquivos de backup no diretório externo `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/`; (b) este relatório. Os arquivos temporários de trabalho ficaram em `/tmp`, fora do repositório.
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash de credencial aparece neste documento. A credencial do banco foi usada apenas via variável de ambiente (`MYSQL_PWD`), nunca em argumento de linha de comando, log, dump ou arquivo versionado. São citados apenas **nomes** de schema, containers, arquivos e diretórios. O dump gerado **não contém `CREATE DATABASE` nem `USE`**, o que reduz o risco de restauração acidental sobre outro schema.

---

## 0. Controle do documento — ferramentas e contingências

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão. Contingência registrada conforme `AGENTS.md`; verificada a alternativa de CLI (`codegraph status`), sem efeito sobre as conclusões |
| Enquadramento no `AGENTS.md` | A tarefa **não** é de arquitetura, fluxo, dependência, impacto, refatoração ou correção de código: é uma tarefa de **infraestrutura/backup** (cópia de arquivos + `mysqldump` + verificação de integridade). Não houve descoberta de código-fonte, portanto não houve consulta de símbolos. Ainda assim, o estado do índice foi verificado (§0.1) |
| Ferramentas efetivamente usadas | `tar` (bsdtar do macOS), `shasum -a 256`, `git` (somente comandos de leitura: `rev-parse`, `status`, `log`, `rev-list`, `for-each-ref`, `fsck`, `ls-files`, `reflog`), `mysql`/`mysqldump` no container (somente leitura), `find`, `stat`, `ls` |
| Ferramentas **não** usadas | `git add`, `git commit`, `git push`, `git stash`, `git reset`, `git restore`, `git checkout`, `artisan migrate`, `artisan db:seed`, `phpunit`, `docker compose up/down/restart/stop/start`, `docker rm`, `docker volume rm` |

**Contingências registradas nesta execução:**

| # | Contingência | Efeito |
|---|---|---|
| C-1 | MCP `mcp__codegraph` indisponível no toolset da sessão | Nenhum efeito: não houve análise semântica de código nesta SPEC (ver enquadramento acima) |
| C-2 | `bsdtar` do macOS é a implementação de `tar` disponível (`--no-mac-metadata`, `--no-xattrs`) | Nenhum efeito: os metadados estendidos foram **suprimidos intencionalmente** para evitar lixo `._*`/`__MACOSX` e manter a árvore extraída idêntica ao original. Sem impacto nos dados (nenhum arquivo, atributo ou conteúdo foi alterado) |
| C-3 | Poda de diretórios de cache/artefatos (`vendor`, `node_modules`, `storage/framework/{cache,sessions,views}`, `.next`) documentada em `exclusoes-backup-repositorio.txt` | Aceito e documentado; um falso positivo foi encontrado e corrigido antes da geração final do tar (achado **F-1**, §4.4) |
| C-4 | Não há prova de **restauração** de dump anterior do produto (etapa `A.2` do `GRAF-INF-P2-A` não executada — decisão `D-8`) | Esta SPEC **não** executa restauração; o dump foi verificado **estruturalmente** (§5). A prova de restauração segue como **L-2** (§7) |

### 0.1 Estado do índice de código (verificação)

A verificação de atualidade foi executada para cumprir a exigência de indicador do `AGENTS.md`, ainda que esta SPEC não faça análise de código. O resultado é registrado na seção §7 (limitações) quando indicar desatualização. O índice foi verificado **tanto no repositório do produto quanto na cópia extraída** — na cópia, o `codegraph status` retornou `Not initialized`, o que é o comportamento **esperado e correto** (o índice pertence ao ambiente de trabalho, não deve ser clonado pelo backup).

---

## 1. Objetivo e escopo

Esta SPEC executa **apenas a etapa de proteção** exigida antes de qualquer saneamento funcional do legado. Ela responde diretamente aos riscos **R-1** e **R-2** formalizados em `GRAF-SAN-02A` (§1.4), que apontavam que todo o trabalho novo (módulo M4.1, migrations-core, testes, middleware de autorização e relatórios) existia **apenas no disco de trabalho**, sem cópia alguma, e que o banco de desenvolvimento carregava 60 migrations aplicadas — incluindo uma migration **não versionada** — sem lastro em commit.

| Dimensão | O que é protegido | O que **não** é protegido |
|---|---|---|
| Repositório | Árvore de trabalho **inteira** no estado medido (rastreados + não rastreados + ignorados relevantes) e o diretório `.git` completo (objetos, refs, `packed-refs`, `logs`, `index`, `config`) | Nenhum item excluído pela poda de cache/artefatos (§4.3) |
| Banco | Estrutura completa do schema `gpros_grafica_dev` (DDL, FKs, rotinas, triggers, eventos) + todos os dados (`--complete-insert --hex-blob`) | Nenhum outro schema/usuário do MySQL, nenhum grant/role global |
| Ambiente | `estado-containers.txt` (nome, imagem, estado, portas, `StartedAt`, `RestartCount`) como baseline de comparação | Nenhum bind-mount, volume ou rede docker é copiado (não é necessário: a árvore de trabalho e os Compose files versionados os reconstroem) |

**Fora de escopo (explícito):** remoção de módulos legados, migrations novas, commits, consolidação por escopo, execução de testes, restauração do dump, e qualquer escrita no produto.

---

## 2. Artefatos gerados

Diretório: `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` — diretório com permissão `0700`; os 21 artefatos de dados com `0600`; exceção: `LEIA-ME-recuperacao.txt` com `0644` (procedimento de recuperação, sem dados sensíveis). **22 arquivos**, totalizando **12.958.824 bytes (≈ 12,4 MiB)**, nenhum dentro do repositório.

| # | Arquivo | Tam. (B) | Função |
|---|---|---|---|
| 1 | `gpros-grafica_repo_20261016_124046.tar` | 12.721.664 | Backup do repositório (árvore de trabalho + `.git`) |
| 2 | `gpros-grafica_repo_20261016_124046.tar.sha256` | 186 | Hash de integridade do tar |
| 3 | `gpros-grafica_repo_20261016_124046.tar.listagem.txt` | 54.719 | `tar -tf` completo — 898 entradas |
| 4 | `gpros-grafica_repo_20261016_124046.tar.inventario.txt` | 54.509 | Inventário (tipo, tamanho, permissão, dono) |
| 5 | `gpros_grafica_dev_20261016_124046.sql` | 76.154 | Dump do schema `gpros_grafica_dev` |
| 6 | `gpros_grafica_dev_20261016_124046.sql.sha256` | 185 | Hash de integridade do dump |
| 7 | `gpros_grafica_dev_20261016_124046.sql.err` | **0** | `stderr` do `mysqldump` — vazio = nenhum aviso/erro |
| 8 | `baseline-git.txt` | 8.052 | Estado do Git: HEAD, branch, 3 commits, remoto, status detalhado |
| 9 | `baseline-mysql-contagens.txt` | 1.548 | 32 tabelas, 167 registros (19 tabelas com dados / 13 vazias) |
| 10 | `baseline-mysql-contagens.sql` | 2.797 | `SELECT COUNT(*)` reproduzível por tabela |
| 11 | `baseline-mysql-ddl.txt` | 7.598 | DDL das tabelas (colunas, tipos, nullability) |
| 12 | `baseline-mysql-fk.txt` | 7.296 | 44 chaves estrangeiras |
| 13 | `baseline-mysql-fk.sql` | 588 | Consulta reproduzível de FKs |
| 14 | `baseline-mysql-migrations.txt` | 3.273 | 60 migrations aplicadas (`batch`) |
| 15 | `baseline-mysql-tabelas.txt` | 459 | Lista nominal das 32 tabelas |
| 16 | `estado-containers.txt` | 1.295 | Baseline dos containers (`StartedAt`, `RestartCount`) |
| 17 | `exclusoes-backup-repositorio.txt` | 5.373 | Padrões podados + justificativa + volume absorvido |
| 18 | `verificacao-dump-estrutura.txt` | 2.201 | Verificação estrutural do dump (32 tabelas, 0 divergências) |
| 19 | `verificacao-conteudo-copia.txt` | 280 | Conferência de conteúdo da cópia extraída (sha256) |
| 20 | `verificacao-copia-extraida.txt` | 2.304 | Revalidação da cópia (fsck, HEAD, status, refs, hashes) |
| 21 | `LEIA-ME-recuperacao.txt` | 6.270 | Procedimento de recuperação (6 seções) |
| 22 | `manifest-sha256.txt` | 2.073 | Manifesto SHA-256 dos 21 arquivos acima — validado **OK** para todos |

**Conferência de fechamento do diretório:** `find -type f | wc -l` = **22**; soma dos tamanhos = **12.958.824 bytes**; `shasum -a 256 -c manifest-sha256.txt` = **21/21 `OK`**, nenhum `FAILED`.

---

## 3. Integridade — SHA-256

### 3.1 Hashes dos dois artefatos principais

| Artefato | Tamanho | SHA-256 |
|---|---|---|
| `gpros-grafica_repo_20261016_124046.tar` | 12.721.664 B | `ffa6e5b85d12cea4a30febf4e9e4049047081fb224bbefab8c518973c7a27ba8` |
| `gpros_grafica_dev_20261016_124046.sql` | 76.154 B | `b96631d7435e0a03452a71d84488ee8c0946be3e76e939a930eae116d8c02b6f` |

### 3.2 Validação do manifesto

```bash
cd ~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0
shasum -a 256 -c manifest-sha256.txt
```

Resultado: **21/21 arquivos `OK`**, nenhum `FAILED`. O `manifest-sha256.txt` não inclui a si próprio (limitação **L-3**, §7).

### 3.3 Cadeia de verificação (o que foi conferido e como)

| # | Verificação | Comando/evidência | Resultado |
|---|---|---|---|
| V-1 | Hash do tar | `shasum -a 256` + `.sha256` + `manifest` | Coincidente nas três fontes |
| V-2 | Hash do dump | `shasum -a 256` + `.sha256` + `manifest` | Coincidente nas três fontes |
| V-3 | Integridade do tar (leitura completa) | `tar -tf` (listagem) + `tar -xf` (extração) | 898 entradas listadas; extração `exit 0` |
| V-4 | Integridade do repositório restaurado | `git fsck --no-progress --no-dangling` na cópia | **`exit 0`** — nenhum objeto corrompido/ausente |
| V-5 | Identidade do commit | `git rev-parse HEAD` + `rev-parse --abbrev-ref HEAD` | `49f17ee…a25` / `main` — idêntico ao original |
| V-6 | Estado da árvore restaurada | `git status --porcelain -uall` na cópia vs original | **53 linhas idênticas** (6 `D` / 13 `M` / 34 `??`) |
| V-7 | Conteúdo dos arquivos em trabalho | `sha256` de cada arquivo do `status` na cópia vs original | **47/47 idênticos** |
| V-8 | Refs e histórico | `for-each-ref`, `rev-list --all --count`, `rev-list HEAD --count` | 49 refs (1 `heads` + 1 `remotes` + 46 `refs/cline` + 1 `refs/codex`), 141 commits em `--all`, **3** em `HEAD` — idêntico ao original |
| V-9 | Dump: conteúdo estrutural | `verificacao-dump-estrutura.txt` | **32 tabelas / 0 divergências / 60 migrations** vs baseline |
| V-10 | Dump: ausência de erros | `gpros_grafica_dev_…sql.err` | **0 bytes** |
| V-11 | Dump: sem DDL destrutivo de banco | `head` do arquivo | Sem `CREATE DATABASE` / `USE` — restauração apenas em schema-alvo explícito |

---

## 4. Cobertura do backup do repositório

### 4.1 Inventário do arquivo

| Item | Valor |
|---|---|
| Entradas no tar | **898** = 688 arquivos + 210 diretórios |
| Tamanho | 12.721.664 B (≈ 12,1 MiB) — `tar` sem compressão, para permitir extração parcial/aleatória com `tar -x` de qualquer entrada |
| Prefixo das entradas | `gpros-grafica/` |
| Método de criação | `COPYFILE_DISABLE=1 tar --no-mac-metadata --no-xattrs --no-recursion -cf <tar> -T <lista-de-inclusão>` (bsdtar do macOS), a partir de uma **lista de inclusão explícita** gerada por `find` |
| Metadados macOS | Suprimidos intencionalmente (`--no-mac-metadata --no-xattrs`, `COPYFILE_DISABLE=1`) → sem `._*`/`__MACOSX` e sem divergência de conteúdo na extração |
| Compactação | Nenhuma (`.tar`, não `.tar.gz`) — decisão deliberada para recuperação por entrada individual, sem necessidade de descompactar 12 MiB |

### 4.2 Composição da árvore reconstruída — conferência aritmética fechada

| Grupo | Qtde | Como foi apurado |
|---|---|---|
| Rastreados **presentes** no disco | 588 | `git ls-files` (594) − 6 arquivos deletados na origem |
| **Não rastreados** e não ignorados | 34 | `git ls-files --others --exclude-standard` |
| Fora do controle de versão, **capturados** | 5 | `find` na cópia − (rastreados ∪ não rastreados) — §4.3 |
| **Arquivos na árvore de trabalho** | **627** | 588 + 34 + 5 ✓ |
| Arquivos dentro de `.git` | 61 | `find .git -type f` — §4.5 |
| **Total de arquivos no tar** | **688** | 627 + 61 ✓ |

A igualdade nas duas linhas de fechamento é a prova de que **nenhum arquivo da árvore de trabalho ficou fora do tar** além dos que já estavam deletados na origem.

### 4.3 Os 5 arquivos capturados fora do Git (valor de recuperação real)

| Arquivo | Tam. (B) | Observação |
|---|---|---|
| `backend/.phpunit.result.cache` | 17.022 | Cache do PHPUnit — registra o resultado da última execução de testes |
| `backend/bootstrap/cache/packages.php` | 960 | Cache de descoberta de pacotes do Laravel (reconstruível por `artisan package:discover`) |
| `backend/bootstrap/cache/services.php` | 21.508 | Cache de providers (reconstruível por `artisan optimize:clear`) |
| `backend/storage/app/legacy-contracts-domain/metadata-snapshot.json` | **142** | **Snapshot de rollback do domínio Contratos (R2-D)** — ativo citado em `GRAF-SAN-02A` §1.3. É ignorado pelo Git, logo **existiria somente no disco** sem este backup; preservá-lo é condição para um eventual rollback da migration `remove_contracts_legacy_domain` |
| `frontend/tsconfig.tsbuildinfo` | 143.235 | Cache incremental do TypeScript (reconstruível) |

Os 4 primeiros e o último são caches de baixo valor intrínseco, porém foram incluídos porque **não casam com nenhum padrão de poda** — critério conservador adotado de propósito: na dúvida, preservar.

### 4.4 Os 6 arquivos rastreados ausentes — esperado, não é falha do backup

| Arquivo (status `D`) |
|---|
| `backend/app/Models/Contract.php` |
| `backend/app/Models/ContractService.php` |
| `backend/app/Modules/Clients/Controllers/ClientContractController.php` |
| `backend/app/Modules/Clients/Services/ClientContractService.php` |
| `frontend/app/(main)/comercial/contratos/page.tsx` |
| `frontend/services/clientContractService.ts` |

Os 6 arquivos foram **deletados no disco antes** desta SPEC (etapa R2-D, remoção do domínio Contratos legado) e **existem intactos em `HEAD` (`49f17ee`)**, recuperáveis por `git restore <arquivo>`. A cópia extraída reproduz **exatamente o mesmo conjunto de 6 deleções** do original — isso é a *prova de fidelidade* do backup, não um defeito. Portanto o conteúdo recuperável é: **627 arquivos no disco + 6 arquivos em `HEAD` = 633 arquivos de código/configuração do produto**, além dos 61 arquivos internos de `.git`.

### 4.5 Estado do `.git` preservado (o backup é um repositório funcional, não só uma árvore de arquivos)

| Item | Valor na cópia |
|---|---|
| `HEAD` → `refs/heads/main` | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` |
| `refs/remotes/origin/main` | presente (rastreado) |
| `refs/cline/checkpoints/*` | **46** refs de checkpoint criados pela extensão IDE |
| `refs/codex/*` | 1 ref |
| Commits alcançáveis de `HEAD` | 3 |
| Commits alcançáveis de **todos** os refs | 141 |
| Objetos | 1.479 em 2 packs + 22 soltos (`size-pack` 4,51 MiB; `prune-packable` 0; `garbage` 0) |
| `.git` | 61 arquivos, 4,9 MB |
| `git fsck --no-progress --no-dangling` | **`exit 0`** |
| `git stash` / `reflog` remoto | 0 stashes; 3 entradas de reflog em `HEAD` (7 em `--all`) |

Os 46 `refs/cline/checkpoints` representam uma **trilha secundária de recuperação** de estados intermediários do trabalho durante a sessão anterior do IDE. Eles foram preservados porque o tar copiou `refs/` integralmente, **não foram inspecionados/validados nesta SPEC** (fora de escopo) e não substituem os 34 arquivos não rastreados — a via primária de recuperação é a árvore de trabalho.

### 4.6 Poda documentada e achado F-1

A lista definitiva de padrões podados, com justificativa e volume, está em `exclusoes-backup-repositorio.txt`: **35.217 arquivos / 585 MB** não entraram no tar. São artefatos **recomponíveis** por `composer install`, `npm install`, `artisan config:cache` ou pela própria execução da aplicação (`vendor/`, `node_modules/`, `.next/`, `backend/storage/framework/{cache,sessions,views}` (conteúdo), logs de supervisor etc.). Nenhum arquivo podado contém trabalho humano único; o único arquivo que casava com padrão de log e existia no disco era `laravel.log`.

> **F-1 — Achado e correção (registro de qualidade do processo).** A primeira montagem do tar (tentativa de 12:41) podou os diretórios `backend/storage/framework/{sessions,views}` **por caminho**, o que removeu também os arquivos **`.gitignore` versionados** nesses dois diretórios. A extração de prova acusou então **8 deleções** (`6 D` reais + `2 D` espúrias) e o `git status` divergiu da origem. **Correção:** os dois `.gitignore` versionados foram reincluídos explicitamente na lista de inclusão e o tar foi **regerado às 12:48**; a revalidação passou a acusar exatamente **6 `D`**, idêntico à origem. **Lição registrada:** a poda deve ser feita por **conteúdo reconstruível**, nunca por varredura cega de diretório; a verificação por extração + `git status` foi o que detectou o erro e é o que sustenta a confiança neste backup.

---

## 5. Cobertura do backup do banco (dump do schema `gpros_grafica_dev`)

### 5.1 Origem e comando

| Parâmetro | Detalhe |
|---|---|
| Servidor | MySQL **8.0.46** (`mysqldump 10.13 Distrib 8.0.46, for Linux (aarch64)`, Linux/arm64 — extraído do próprio dump) |
| Schema | `gpros_grafica_dev` (host `localhost` **dentro** do container) |
| Ferramenta | `mysqldump` executado **dentro do container** de banco, nunca a partir do host |
| Flags | `--single-transaction --skip-lock-tables --routines --triggers --events --hex-blob --complete-insert --add-drop-table --default-character-set=utf8mb4` |
| Credenciais | Fornecidas por variável de ambiente (`MYSQL_PWD`), **nunca** em `argv`, arquivo ou log |
| Bloqueio | **Nenhum** — `--single-transaction` garante consistência transacional (InnoDB) e `--skip-lock-tables` evita `LOCK TABLES`, portanto o dump **não bloqueou** a aplicação nem escreveu no banco |
| `stderr` | `gpros_grafica_dev_20261016_124046.sql.err` = **0 bytes** (sem avisos, `exit 0`) |
| Saída | `gpros_grafica_dev_20261016_124046.sql` — 76.154 B, 1.231 linhas |

### 5.2 Conteúdo do dump

| Item | Valor | Fonte da conferência |
|---|---|---|
| Tabelas (`DROP TABLE` + `CREATE TABLE`) | **32** / 32 | `grep -c '^CREATE TABLE'` + `baseline-mysql-tabelas.txt` (32 nomes) |
| Chaves estrangeiras | **40 constraints**, correspondendo a **44 vínculos** coluna→coluna (4 constraints são **compostas de duas colunas**: `fk_client_addresses_client_company`, `fk_client_contacts_client_company`, `fk_client_proposals_client_company`, `fk_clients_group_company`) | `grep` no dump vs `baseline-mysql-fk.txt` (44 linhas de dados = 40 nomes distintos) — **reconciliado, 0 divergências** |
| Registros | **167** distribuídos em **19** tabelas; as outras **13** tabelas são vazias (sem `INSERT`, apenas DDL) | contagem de linhas por `INSERT` no dump = `baseline-mysql-contagens.txt` (`SELECT COUNT(*)`), tabela por tabela |
| Migrations aplicadas | **60** (linhas da tabela `migrations`, com `batch`) | dump = baseline |
| Rotinas / triggers / eventos | Capturados por `--routines --triggers --events` (nenhum existia no schema no momento do dump; a flag garante que, se houvesse, não seriam perdidos) | flags + ausência de `CREATE PROCEDURE/FUNCTION/TRIGGER/EVENT` no dump |
| Valores binários / `BLOB` | Seguros por `--hex-blob` | flag |
| Colunas explícitas em cada `INSERT` | `--complete-insert` → a restauração **não depende da ordem física das colunas** | flag |

### 5.3 Veredito da verificação estrutural

Registro em `verificacao-dump-estrutura.txt` (reproduzido literalmente):

```
RESUMO: divergentes=0 ausentes_com_dados=0 extras=0
VEREDITO: ESTRUTURA E DADOS COERENTES COM O BASELINE
```

Isto é: **32 tabelas** no dump = **32** no baseline; as **19** tabelas com dados no baseline são exatamente as **19** com `INSERT` no dump; **todas** as 19 têm contagem de linhas **idêntica** (`OK` linha a linha); as **13** vazias aparecem com `baseline=0 dump=0` — nenhuma divergência, nenhum dado ausente, nenhuma tabela extra.

### 5.4 Sensibilidade do conteúdo (por que o arquivo é `0600` e fica fora do repositório)

O dump contém, além de estrutura, **dados reais de desenvolvimento**: `users` (1 registro, com **hash** de senha), `sessions` (15 registros), `personal_access_tokens` (0), `audit_log` (3), `companies`/`groups`/`plans`/`modules` (catálogo funcional) e `commercial_demands` (2). Por isso: arquivo com permissão `0600`, dentro de diretório `0700`, **fora do repositório** e nunca submetido a commit. Ao restaurar em outro ambiente, as credenciais/sessões devem ser tratadas como comprometidas e rotacionadas. Nenhum valor sensível é transcrito neste relatório.

---

## 6. Baseline congelado e prova de não intervenção no produto

### 6.1 O que foi congelado

| Dimensão | Arquivo de baseline | Valor congelado (12:40–12:48) |
|---|---|---|
| Git — identidade | `baseline-git.txt` | `HEAD` = `49f17eeb…a25`, branch `main`, 3 commits em `HEAD`, 49 refs (`heads` 1 / `remotes` 1 / `refs/cline` 46 / `refs/codex` 1), `remotos` = `origin` |
| Git — status | `baseline-git.txt` | **53 entradas**: 6 `D` + 13 `M` + 34 `??` (nenhum item em stash, nenhum ignorado, nenhum em staging) |
| Banco — tabelas | `baseline-mysql-tabelas.txt` / `baseline-mysql-ddl.txt` | **32** tabelas (DDL completo das colunas) |
| Banco — volume | `baseline-mysql-contagens.txt` / `.sql` | **167** registros em **19** tabelas; **13** vazias |
| Banco — integridade referencial | `baseline-mysql-fk.txt` / `.sql` | **40** constraints = **44** vínculos coluna→coluna |
| Banco — migrations | `baseline-mysql-migrations.txt` | **60** migrations aplicadas (com `batch`) |
| Ambiente — containers | `estado-containers.txt` | Nome, imagem, estado, portas, **`StartedAt`** e **`RestartCount`** de cada container |

### 6.2 Reconferência depois do backup (o backup não pode ter alterado nada)

| Item reconferido | Antes | Depois | Veredito |
|---|---|---|---|
| `git status --porcelain -uall` | 53 (6 D / 13 M / 34 ??) | 53 (6 D / 13 M / 34 ??) | **IGUAL** |
| `git rev-parse HEAD` | `49f17ee…a25` | `49f17ee…a25` | **IGUAL** |
| Contagens por tabela (`SELECT COUNT(*)`) | 167 registros / 32 tabelas | 167 registros / 32 tabelas | **IGUAL** |
| Migrations aplicadas | 60 | 60 | **IGUAL** |
| Containers — `StartedAt` | (valor A) | (valor A) | **IGUAL** → nenhum container foi reiniciado |
| Containers — `RestartCount` | (valor B) | (valor B) | **IGUAL** → nenhum container morreu/reiniciou |

**Método das consultas ao banco:** exclusivamente leitura (`information_schema`, `SHOW TABLES`, `SELECT COUNT(*)`, `SELECT` de identificação mínima) e o `mysqldump` com `--single-transaction --skip-lock-tables`, que **não escreve** no schema e **não bloqueia** tabelas. Não houve `INSERT`/`UPDATE`/`DELETE`/`ALTER`/`DROP`. O cabeçalho do dump registra o schema e o host, mas **nenhuma credencial**.

**Conclusão da seção:** o backup foi produzido e verificado **sem tocar no estado do produto** — nem no repositório, nem no banco, nem nos containers.

---

## 7. Limitações e riscos residuais

Nenhuma limitação abaixo invalida esta entrega: todas estão declaradas com impacto e mitigação, para que a decisão de prosseguir com o saneamento seja tomada com o risco explícito.

| # | Limitação | Impacto | Mitigação / recomendação |
|---|---|---|---|
| **L-1** | **Destino único.** Os artefatos existem em um só local: `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` (disco local), sem réplica externa ou off-site | Falha física do disco, criptografia por ransomware ou `rm -rf` acidental eliminam **simultaneamente** as duas proteções (repositório e banco) | Copiar o diretório (22 arquivos, ≈ 13,0 MB) para um segundo destino — outro volume, storage externo ou cofre. **R-1** de §9 |
| **L-2** | **Restauração do dump não foi ensaiada.** A verificação foi estrutural (dump × baseline) e por leitura do `.sql`; nenhum `mysql < dump` foi executado | Defeitos que só aparecem na importação real (charset, ordem de FK, `sql_mode`, time zone do servidor) permanecem possíveis | Executar a etapa `A.2` do `GRAF-INF-P2-A` (decisão `D-8` ainda aberta) em container descartável `gpros_sanit_mysql`, seguindo o roteiro do `LEIA-ME-recuperacao.txt` §4. **R-2** de §9 |
| **L-3** | O `manifest-sha256.txt` **não contém o próprio hash** (não se auto-referencia) | A integridade do manifesto não é auto-verificável | Validar pelos dois `.sha256` principais (tar e dump) e recomputar o manifesto; ao criar o segundo destino, gerar novo manifesto e comparar com o atual |
| **L-4** | O tar **não tem compressão** (`.tar`, não `.gz`) → **não há CRC interno** a validar | Se os arquivos `.sha256` forem perdidos, resta apenas a prova por extração bem-sucedida | Manter `.sha256` sempre junto ao tar (já é o caso) e replicá-los no segundo destino |
| **L-5** | Os 46 refs `refs/cline/checkpoints/*` foram **preservados, mas não inspecionados** (não se executou `git log`/`show` sobre eles) | A trilha secundária de recuperação pode não conter o estado mais recente do trabalho da sessão anterior | Tratar a **árvore de trabalho** como via primária de recuperação; qualquer inspeção desses refs exige nova autorização |
| **L-6** | **Dependências não estão no tar**: `backend/vendor/`, `frontend/node_modules/`, `frontend/.next/` | Restauração "pronta para rodar" exige rede e registry (`composer install`, `npm ci`) | Os lockfiles (`composer.lock`, `package-lock.json`) **estão** no tar (são versionados) → a reconstrução é determinística quando houver rede |
| **L-7** | `backend/storage/logs/laravel.log` ficou **fora** do tar (padrão `*.log`), e é o único arquivo excluído por padrão de log que existia | Perde-se o histórico de runtime (que pode conter dados de requisição/erros) | Aceito deliberadamente: o log é regenerado pela aplicação e sua exclusão reduz o risco de vazar dados de runtime dentro do backup |
| **L-8** | O dump é um **instantâneo** de 12:41; qualquer escrita posterior não está nele — inclusive `sessions`, que muda com o uso normal | Não é possível recuperar o "último segundo" de operação | Aceito: o alvo é o **estado funcional** (estrutura, catálogo, dados de negócio), não dados transitórios |
| **L-9** | Os 6 arquivos do domínio Contratos deletados existem **apenas em `HEAD`**, não na árvore de trabalho | Se o `.git` do backup for perdido, esses 6 arquivos se perdem | O `.git` está no tar e foi validado por `git fsck` (`exit 0`) — coberto |
| **L-10** | Este **relatório** foi criado **depois** do tar, dentro do repositório, e adiciona **1** arquivo não rastreado | Um `git status` executado de agora em diante mostra **35** `??`, e não os 34 do baseline congelado | Declarado explicitamente em §8. O `baseline-git.txt` descreve o instante do congelamento (12:48) e permanece correto como referência histórica |
| **L-11** | Nenhum `.env` real foi encontrado no disco nem em qualquer ref do Git (auditoria de segredos sobre 141 commits e todas as refs) | O backup **não** contém credenciais reais — e não deve conter | Ao restaurar, recriar os `.env` a partir dos `.env.example` versionados e **gerar novas** credenciais |

---

## 8. Declaração de não intervenção

### 8.1 Comandos e ações **NÃO** executados

| Categoria | Ações não executadas |
|---|---|
| Git — escrita | `git add`, `git commit`, `git push`, `git pull`, `git fetch`, `git stash`, `git reset`, `git restore`, `git checkout`, `git merge`, `git rebase`, `git clean`, `git tag`, criação/remoção de branches |
| Banco | `artisan migrate`, `artisan migrate:fresh`, `artisan db:seed`, `artisan db:wipe`, `mysql < dump`, `mysql -e "INSERT/UPDATE/DELETE/ALTER/DROP"` |
| Aplicação/testes | `phpunit`, `artisan test`, `npm test`, `artisan serve`, qualquer requisição HTTP ao produto |
| Infraestrutura | `docker compose up/down/restart/stop/start`, `docker start/stop/restart/rm`, `docker volume rm/prune`, `docker network rm/prune`, `docker system prune` |
| Configuração | Criação/alteração de `.env`, Compose files, `phpunit.xml`, `package.json`, `composer.json` ou qualquer arquivo versionado |
| Saneamento | Qualquer remoção de módulo legado, migration nova, consolidação de commits ou refatoração — **nada disso foi iniciado** |

### 8.2 O que **foi** escrito (lista exaustiva)

| # | Onde | O que | Por quê |
|---|---|---|---|
| 1 | `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` (**fora** do repositório) | Os 22 arquivos de backup descritos em §2 | Entrega da SPEC (proteção) |
| 2 | `docs/reports/GRAF-SAN-P0-relatorio-entrega.md` (**dentro** do repositório, arquivo **novo**) | Este relatório | Registro formal da execução (padrão da casa: `docs/reports/GRAF-*-relatorio-entrega.md`) |
| 3 | `/tmp/` | Scripts auxiliares (`/tmp/sanp0_*.py`, `/tmp/sanp0_*.sh`) e a cópia de verificação (`/tmp/sanp0_verify.eP4AN1/`) | Apoio à verificação; fora do repositório e descartáveis |

**Drift declarado (L-10):** o item 2 é a **única** adição ao repositório. Ele foi criado **depois** do congelamento do tar (12:48) e, por isso, **não** está dentro dele. Consequência: um `git status --porcelain -uall` executado após esta SPEC apresenta **35** entradas não rastreadas (`??`), contra as 34 do baseline. Nenhum arquivo rastreado foi modificado, criado ou removido por esta SPEC — os 13 `M` e 6 `D` do status **já existiam antes** e continuam exatamente como estavam.

### 8.3 Declaração

> Declaro que a execução desta SPEC (`GRAF-SAN-P0`) foi **estritamente de leitura e cópia** sobre o produto GPROS Gráfica. Nenhum arquivo versionado foi alterado; nenhuma migration, seeder ou teste foi executado; nenhum container foi criado, iniciado, parado, reiniciado ou removido; nenhum volume ou rede foi alterado; nenhum dado foi inserido, atualizado ou apagado no MySQL; nenhum segredo, senha, token ou `APP_KEY` foi lido, copiado, impresso ou registrado. O dump foi obtido com `--single-transaction --skip-lock-tables`, sem bloquear tabelas e sem escrever no schema. As contagens do banco, o estado dos containers (`StartedAt`/`RestartCount`) e o `git status` foram reconferidos ao final e permaneceram **idênticos** ao baseline congelado. A única escrita dentro do repositório é este relatório — documentado em §8.2 e §7 (L-10).

---

## 9. Conclusão e próximo passo autorizado (STOP)

### 9.1 Veredito por critério

| Critério | Prova | Veredito |
|---|---|---|
| **Integridade** — os artefatos não estão corrompidos | SHA-256 conferido em três fontes (V-1, V-2); `tar -tf` + `tar -xf` com `exit 0` (V-3); `git fsck` = `exit 0` (V-4) | **ATENDIDO** |
| **Fidelidade** — a cópia reproduz o original | `HEAD`/branch idênticos (V-5); `git status` com 53 entradas idênticas (V-6); **47/47** arquivos do status com o mesmo SHA-256 (V-7); 49 refs e 141 commits idênticos (V-8) | **ATENDIDO** |
| **Cobertura do repositório** | Contagem fechada: 627 arquivos de árvore + 61 de `.git` = 688 = entradas de arquivo do tar (898 com os 210 diretórios); nenhum arquivo de trabalho perdido além dos 6 já deletados na origem (§4.2) | **ATENDIDO** |
| **Cobertura do banco** | 32/32 tabelas, 40 constraints / 44 vínculos, 167 registros em 19 tabelas, 60 migrations — **0 divergências** contra o baseline (§5.3) | **ATENDIDO** |
| **Não intervenção** | Reconferência pós-backup idêntica em Git, banco e containers (§6.2); nenhuma ação de escrita (§8.1) | **ATENDIDO** |
| **Recuperabilidade comprovada por restauração** | Restauração do **dump** não ensaiada (`L-2`) | **NÃO ATENDIDO por decisão de escopo** — declarado como limitação, com roteiro pronto no `LEIA-ME-recuperacao.txt` §4 |

### 9.2 Situação dos riscos que motivaram a SPEC

| Risco (de `GRAF-SAN-02A` §1.4) | Situação após esta SPEC |
|---|---|
| **R-1** — 34 arquivos não rastreados sem cópia alguma (M4.1, 2 migrations-core, 5 testes, 16 relatórios) | **Mitigado**: os 34 estão no tar, com SHA-256 registrado por arquivo (`verificacao-conteudo-copia.txt`). Risco residual: **L-1** (destino único) |
| **R-2** — banco com 60 migrations aplicadas, incluindo migration não versionada, sem prova de recuperação | **Mitigado estruturalmente**: dump transacional verificado contra o baseline (0 divergências). Risco residual: **L-2** (restauração não ensaiada) |
| **R-5** — ausência de prova de restauração de dump (decisão `D-8` do P2-A) | **Permanece aberto** — explicitamente fora do escopo desta SPEC. Caminho de fechamento: **R-2** de §9.3 |
| **R-4** — vínculo `client_id` **NOT NULL** em `commercial_demands` (perda de dado ao remover `clients`) | **Não afetado** por esta SPEC — exige decisão de negócio e continua pendente na etapa de saneamento |

### 9.3 Recomendações antes de iniciar o saneamento funcional

| # | Recomendação | Urgência |
|---|---|---|
| **R-1** | Replicar `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` para um **segundo destino** (fecha `L-1`) e reconferir o SHA-256 lá | Antes de qualquer remoção |
| **R-2** | Executar o **ensaio de restauração** do dump em container descartável (`gpros_sanit_mysql`), repetindo as consultas de baseline (`L-2`; fecha `R-5`/`D-8`) | Antes de qualquer remoção |
| **R-3** | Consolidar os **34 arquivos não rastreados em commits por escopo** (M4.1 / remoção de Contratos / autorização R3 / relatórios) — recomendação `P0.2` de `GRAF-SAN-02A` | Antes de qualquer remoção |
| **R-4** | Resolver a decisão de negócio sobre `client_id` × `clients` (risco `R-4`) | Antes de remover `clients` |
| **R-5** | Só então iniciar o saneamento funcional do legado, com **nova autorização expressa** | Depois de R-1 a R-4 |

### 9.4 Encerramento

> **STATUS: STOP.**
> A entrega `GRAF-SAN-P0` está **concluída e verificada**. Nenhuma etapa subsequente (segundo destino, ensaio de restauração, consolidação de commits ou saneamento funcional) foi iniciada. Nenhum comando de escrita foi executado no produto. Qualquer avanço depende de **autorização expressa** do responsável.

**Resumo executivo — rede de segurança pronta:** repositório completo (código + `.git` funcional, `fsck` limpo) e dump transacional do banco de desenvolvimento, ambos com SHA-256 validado e manifesto íntegro (21/21 `OK`), guardados fora do repositório com permissões restritas, com procedimento de recuperação documentado (`LEIA-ME-recuperacao.txt`) e limitações declaradas (**L-1** a **L-11**).
