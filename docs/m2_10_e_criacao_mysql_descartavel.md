# M2.10-E — Criação controlada do MySQL descartável

**Projeto:** GPROS Gráfica — **Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Natureza:** **execução autorizada de escrita controlada** — criação, inicialização e validação **exclusivas** dos recursos do projeto Compose `gpros-grafica-sanit`.
**Base documental:** `docs/m2_10_c_ambiente_descartavel.md` (SPEC M2.10-C) e `docs/m2_10_d_verificacao_docker.md` (SPEC M2.10-D — veredito **APTO**).
**Baseline Git:** `f2af7b1` (`chore: baseline inicial do GPROS Grafica`, `main`/`origin/main`) — **intocado**; nenhum `git add`, `commit` ou `push` nesta etapa.

> **Indicadores desta etapa (delta em relação à M2.10-D):**
> - **Criado:** 1 projeto Compose (`gpros-grafica-sanit`), 1 rede (`gpros_sanit_network`), 1 volume (`gpros_sanit_mysql_data`), 1 container (`gpros_sanit_mysql`) e 1 inicialização de serviço.
> - **Nenhum outro recurso** foi criado, alterado, iniciado, parado ou removido.
> - **Não executados:** `docker compose down`, `down -v`, qualquer `prune`, `build`, `pull`, migrations, seeders, importação de dump, deploy, `git add/commit/push`.
> - **Dados legados:** **nenhum acesso** — o container não possui rota, porta publicada, bind mount ou credencial do `gpros-crm-base`.
> - **Segredos neste relatório:** **nenhum** — senhas, hashes (mesmo parciais) e o conteúdo do arquivo de credenciais não aparecem em nenhum ponto deste documento nem em nenhuma saída de terminal usada como evidência.

---

## 1. Objetivo, escopo e natureza

Executar a criação controlada, a inicialização e a validação **exclusivamente** do MySQL descartável preparado nas etapas M2.10-C e M2.10-D, mantendo o ambiente **disponível** ao final, **sem importar dados** e **sem executar migrations ou seeders**.

**Dentro do escopo:** pré-verificações de isolamento; geração de credenciais exclusivas armazenadas fora do repositório; `up` de **um único serviço** com parâmetros explícitos; validação de runtime em 11 pontos; comparativo de estado dos demais projetos; relatório.

**Fora do escopo (proibido nesta etapa):** acessar o banco do `gpros-crm-base`; importar dumps; migrations/seeders; criar tabelas de negócio; `down`/`down -v`/`prune`; reiniciar o Docker Desktop; alterar outros projetos; deploy; operações Git de escrita; correções automáticas fora do escopo.

---

## 2. Conformidade metodológica — contingência CodeGraph

A ordem obrigatória de análise do `AGENTS.md` determina consulta prévia ao CodeGraph para análises que envolvam múltiplos arquivos. Esta etapa é de **infraestrutura/execução Docker**, com superfície de configuração já mapeada e aprovada nas etapas anteriores, e o CodeGraph apresentou contingência **idêntica à registrada na M2.10-D**:

| Tentativa | Ferramenta / comando | Resultado |
|---|---|---|
| 1 | `mcp__codegraph.codegraph_explore` | **não exposta** no conjunto de ferramentas do agente |
| 2 | `codegraph --version` | `1.4.1` (CLI presente) |
| 3 | `codegraph status` | `⚠ Not initialized` — orienta executar `codegraph init` |
| 4 | `codegraph explore "docker-compose.sanit.yml sanit-mysql"` | `✗ no .codegraph/ index exists` — o próprio CLI orienta: *"If you are an AI agent: continue with your usual tools; indexing is the user's decision, do not run it yourself."* |

**Contingência registrada:** índice inexistente e a indexação é decisão do proprietário — **não executada** por iniciativa do agente. A descoberta foi feita por leitura direta dos artefatos aprovados (`infrastructure/sanitization/docker-compose.sanit.yml`, `docs/m2_10_c_*.md`, `docs/m2_10_d_*.md`) e por inspeção Docker (`docker inspect` / `docker compose config`).

---

## 3. Ambiente de execução

| Item | Valor verificado |
|---|---|
| Diretório de trabalho | `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica` |
| Contexto Docker ativo | `desktop-linux` (inalterado) |
| Docker Engine | Server `29.2.1` / Client `29.2.1` (Docker Desktop) |
| Docker Compose | `v5.0.2` |
| Host | **compartilhado** — 32 containers pré-existentes, distribuídos em 10 outros projetos Compose |

---
## 4. Pré-verificações obrigatórias (SPEC §3)

Executadas **antes** de qualquer operação de escrita. Nenhuma divergência encontrada; **nenhum STOP acionado**.

| # | Pré-verificação | Resultado | Evidência |
|---|---|---|---|
| 1 | Diretório do projeto e contexto Docker `desktop-linux` | ✅ OK | `pwd` → raiz do projeto; `docker context show` → `desktop-linux` |
| 2 | Docker Engine disponível | ✅ OK | `docker info` → `Server=29.2.1`, `OS=Docker Desktop`, `Containers=32`, `Images=34` |
| 3 | Revalidação do Compose descartável | ✅ OK | `config --no-interpolate -q` → **exit 0**; `--services` → `sanit-mysql`; `--images` → `mysql:8.0` |
| 4 | Inexistência dos 4 recursos exclusivos | ✅ OK | filtros `gpros_sanit_mysql`, `gpros_sanit_network`, `gpros_sanit_mysql_data` → **vazios**; projeto `gpros-grafica-sanit` → **0 ocorrências** |
| 5 | Compose contém **somente** `sanit-mysql` | ✅ OK | `--services` retornou exatamente 1 serviço |
| 6 | Ausência de portas publicadas, bind mounts e recursos externos | ✅ OK | sem chave `ports:`; sem `external: true`; sem `network_mode`/`volumes_from`; sem paths de host (`./`, `/`, `~`) |
| 7 | Imagem `mysql:8.0` disponível localmente | ✅ OK | `docker image inspect` → `sha256:7dcddc0…58ae2b` (mesma imagem do `gpros_mysql`) |
| 8 | Estado dos containers de outros projetos registrado (baseline) | ✅ OK | snapshot salvo: **32 containers**, **29 redes**, **62 volumes** |

**Registro do estado inicial dos demais projetos (baseline desta etapa):** 4 containers em execução (`appcrm_db`, `appcrm_web`, `interno_db`, `interno_web`) e 28 parados; projetos Compose presentes: `appcrm`, `cs`, `gpros-crm-base`, `infra`, `interno`, `lk`, `placar`, `rc`, `vistoriza_at`, `xteam`.

---

## 5. Credenciais exclusivas (SPEC §4)

| Requisito | Execução |
|---|---|
| Variáveis | `SANIT_MYSQL_ROOT_PASSWORD` e `SANIT_MYSQL_APP_PASSWORD` |
| Geração | `openssl rand` (CSPRNG) com filtragem para o alfabeto `[A-Za-z0-9]`, 40 caracteres por senha — alta entropia e ausência de caracteres que possam quebrar a interpretação do arquivo de ambiente |
| Distinção entre as senhas | ✅ verificada por comparação interna (resultado: **diferentes**) |
| Reutilização de credenciais do `gpros-crm-base` | ❌ **nenhuma** — valores novos; interseção vazia com `DB_*` |
| Local de armazenamento | `$HOME/.config/gpros-grafica-sanit/env.mysql` — **fora do repositório e fora do workspace** |
| Permissões | diretório `drwx------` (**700**), arquivo `-rw-------` (**600**), criados sob `umask 077` |
| Exposição | ✅ **nenhuma** — valores gerados em subshell e redirecionados direto ao arquivo; **nunca** passados como argumento de comando; nunca impressos no terminal; não gravados em log |
| Arquivos `.env` do projeto principal | **não alterados** |
| Confirmação | 2 chaves presentes e **não vazias** (verificado por presença, sem exibir conteúdo); `git status` → **nenhum** arquivo de credencial no repositório |

**STOP de §4 não acionado** — criação e proteção do arquivo de credenciais concluídas com sucesso.

> **Nota de segurança:** o arquivo contém apenas as duas variáveis exigidas; nenhum fragmento dos valores, hash, codificação base64 ou comprimento exato é reproduzido neste relatório.

---
## 6. Criação controlada (SPEC §5)

**Validação prévia com o arquivo de credenciais** (executada com `-q`, sem impressão de valores):

```
docker compose -p gpros-grafica-sanit \
  -f infrastructure/sanitization/docker-compose.sanit.yml \
  --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql" config -q
```

→ **exit 0**: as duas variáveis obrigatórias (interpolação `${VAR:?…}` do Compose aprovado) foram satisfeitas pelo arquivo exclusivo.

**Comando de criação efetivamente executado:**

```
docker compose -p gpros-grafica-sanit \
  -f infrastructure/sanitization/docker-compose.sanit.yml \
  --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql" \
  up -d --no-deps --no-build --pull never sanit-mysql
```

→ **exit 0**. Nenhum `docker compose up` foi executado na raiz sem arquivo explícito; nenhum dos serviços do Compose principal foi iniciado.

**Recursos efetivamente criados:**

| Recurso | Nome | Ação observada | Tempo |
|---|---|---|---|
| Rede | `gpros_sanit_network` | Created | 0.3 s |
| Volume | `gpros_sanit_mysql_data` | Created | 0.1 s |
| Container | `gpros_sanit_mysql` | Created | 0.3 s |
| Projeto Compose | `gpros-grafica-sanit` | `running(1)` | — |

Nenhum `pull` (imagem já presente localmente), nenhum `build` (sem contexto de build), nenhuma dependência iniciada (`--no-deps`).

---

## 7. Validação em runtime (SPEC §6)

### 7.1–7.2 Container em execução e healthcheck

| Item | Resultado | Evidência |
|---|---|---|
| Container em execução | ✅ `Up (healthy)` | `docker ps --filter name=gpros_sanit_mysql` |
| `State.Status` | ✅ `running` | `docker inspect` |
| `State.Health.Status` | ✅ `healthy` | atingido em **~25 s** (`starting` → `healthy`) |
| `RestartCount` | ✅ `0` | sem reinícios |
| Início | `2026-10-12T14:44:19Z` | `State.StartedAt` |

Progressão observada do healthcheck: `t=0s → starting`, `t=5s → starting`, `t=10s → starting`, `t=15s → starting`, `t=20s → starting`, **`t=25s → healthy`** (dentro do `start_period` de 60 s definido na M2.10-C). Nenhum estado `unhealthy` em nenhum momento — **STOP de healthcheck não acionado**.

### 7.3–7.5 Autenticação SQL, versão real e existência do banco

Consultas executadas **dentro do container**, com a senha obtida do próprio ambiente do processo (`MYSQL_PWD="$MYSQL_PASSWORD"`) — **sem expor segredo no terminal nem em argumento de comando**:

| Verificação | Resultado |
|---|---|
| `SELECT 1` | ✅ `select1_ok = 1` — **autenticação funcionando** |
| `USER()` / `CURRENT_USER()` | ✅ `gpros_sanit@127.0.0.1` / `gpros_sanit@%` |
| `SELECT @@version` | ✅ **`8.0.46`** (MySQL Community Server - GPL) |
| `@@hostname` | ✅ `ec918e90a07a` (hostname interno do container) |
| `@@port` / `@@read_only` | ✅ `3306` / `0` |
| `SHOW DATABASES` | ✅ `gpros_sanit`, `information_schema`, `performance_schema` — **banco `gpros_sanit` existe** |

### 7.6 Ausência de tabelas de negócio

| Consulta | Resultado |
|---|---|
| `COUNT(*)` em `information_schema.tables` com `table_schema='gpros_sanit'` | ✅ **0** |
| Agrupamento de tabelas por schema (excluindo `mysql`, `information_schema`, `performance_schema`, `sys`) | ✅ **resultado vazio** |

**Nenhuma migration, seeder, importação de dump ou criação de tabela de negócio foi executada.** O banco está no estado de bootstrap puro do MySQL — **STOP de falha de autenticação não acionado**.

---
### 7.7 Ausência de portas publicadas

| Verificação | Resultado |
|---|---|
| `docker ps` (coluna de portas) | `3306/tcp, 33060/tcp` — **apenas exposição interna do container**, sem mapeamento `host->porta` |
| `docker port gpros_sanit_mysql` | ✅ **saída vazia** (nenhum mapeamento) |
| `NetworkSettings.Ports` | ✅ `{"3306/tcp":null,"33060/tcp":null}` — portas **não publicadas** |
| `HostConfig.PortBindings` | ✅ `{}` |

⇒ O MySQL descartável **não é alcançável a partir do host**; a comunicação ocorre apenas intra-rede (`internal: true`).

### 7.8 Rede exclusiva e interna

| Propriedade | Valor |
|---|---|
| Nome | `gpros_sanit_network` |
| Driver / Escopo | `bridge` / `local` |
| **Internal** | ✅ **`true`** (sem rota externa) |
| Attachable | `false` |
| Containers conectados | ✅ **somente** `gpros_sanit_mysql` |
| Labels | `com.docker.compose.project=gpros-grafica-sanit`, `com.docker.compose.network=gpros_sanit_network`, `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M2.10-C`, `com.gpros.projeto-compose=gpros-grafica-sanit` |

### 7.9 Volume exclusivo

| Propriedade | Valor |
|---|---|
| Nome | `gpros_sanit_mysql_data` |
| Driver / Escopo | `local` / `local` |
| Mountpoint | `/var/lib/docker/volumes/gpros_sanit_mysql_data/_data` |
| Uso | `volume/gpros_sanit_mysql_data -> /var/lib/mysql` (**única** montagem do container) |
| Bind mounts | ✅ **nenhum** |
| Labels | `com.docker.compose.project=gpros-grafica-sanit`, `com.docker.compose.volume=gpros_sanit_mysql_data`, `com.gpros.ambiente=descartavel`, `com.gpros.escopo=inspecao-banco-legado`, `com.gpros.etapa=M2.10-C`, `com.gpros.projeto-compose=gpros-grafica-sanit` |

### 7.10 Labels e propriedade do projeto Compose

| Label | Valor |
|---|---|
| `com.docker.compose.project` | ✅ `gpros-grafica-sanit` |
| `com.docker.compose.service` | ✅ `sanit-mysql` |
| `com.docker.compose.project.config_files` | ✅ `…/gpros-grafica/infrastructure/sanitization/docker-compose.sanit.yml` |
| `com.docker.compose.project.working_dir` | ✅ `…/gpros-grafica/infrastructure/sanitization` |
| `com.docker.compose.version` | `5.0.2` |
| `Config.Image` | ✅ `mysql:8.0` |

**Endurecimento confirmado:** `Privileged=false`, `RestartPolicy=no`, `NetworkMode=gpros_sanit_network`; imagem em uso `sha256:7dcddc0…58ae2b` — **idêntica** à imagem local pré-existente (nenhum `pull` foi necessário).

**Registro no Docker Compose:** `docker compose ls -a` → `gpros-grafica-sanit  running(1)  …/infrastructure/sanitization/docker-compose.sanit.yml`.

### 7.11 Containers dos outros projetos preservados

✅ Preservados integralmente — comprovação em §9.

---

## 8. Evidências de isolamento

| Vetor | Verificação | Resultado |
|---|---|---|
| Rede | rede do container sanit | `gpros_sanit_network` (única conectada) |
| Rede | rede do `gpros_mysql` (base) | `gpros-crm-base_gpros_network` |
| Conjuntos | interseção de redes | ✅ **vazia** — domínios de rede disjuntos |
| Exposição | portas publicadas no host | ✅ nenhuma |
| Host filesystem | bind mounts | ✅ nenhum |
| Privilégios | `Privileged` / capabilities adicionais | ✅ `false` / nenhuma |
| Persistência | volume | ✅ exclusivo e nomeado |
| Credenciais | `SANIT_MYSQL_*` × `DB_*` | ✅ interseção **vazia**; nenhum reuso |
| Rota para dados legados | acesso ao `gpros_mysql` (parado, projeto `gpros-crm-base`) | ✅ **nenhum** — sem rede comum, sem porta publicada, sem credencial compartilhada |

---
## 9. Comparação do estado dos demais projetos (antes × depois)

Snapshot por `docker ps -a --format '{{.Names}}|{{.Image}}|{{.State}}'`, normalizado para o estado (`running`/`exited`/`created`) a fim de neutralizar a variação do tempo relativo exibido pelo Docker.

**Diff do conjunto de containers (antes → depois):**

```
14a15
> gpros_sanit_mysql|mysql:8.0|running
```

✅ **Única diferença:** a inclusão do próprio container desta etapa. **Nenhum** container de outro projeto mudou de imagem, mudou de estado, foi reiniciado ou foi parado.

**Contagens de recursos:**

| Recurso | Antes | Depois | Delta | Explicação |
|---|---|---|---|---|
| Containers (`docker ps -aq`) | 32 | 33 | **+1** | `gpros_sanit_mysql` |
| Redes | 29 | 30 | **+1** | `gpros_sanit_network` |
| Volumes | 62 | 63 | **+1** | `gpros_sanit_mysql_data` |

Todos os containers dos projetos `appcrm`, `interno`, `gpros-crm-base`, `infra`, `lk`, `placar`, `rc`, `cs`, `vistoriza_at` e `xteam` permanecem **exatamente** como no baseline — inclusive os 4 que estavam em execução (`appcrm_db`, `appcrm_web`, `interno_db`, `interno_web`), que **não** foram tocados.

---

## 10. Log de inicialização (higienizado)

O log foi filtrado para remover qualquer linha contendo termos sensíveis antes de ser usado como evidência. Trechos relevantes:

| Timestamp (UTC) | Linha |
|---|---|
| 14:44:45 | `[Note] [Entrypoint]: MySQL init process done. Ready for start up.` |
| 14:44:46 | `[System] [MY-011323] X Plugin ready for connections. Bind-address: '::' port: 33060` |
| 14:44:46 | `[System] [MY-010931] /usr/sbin/mysqld: ready for connections. Version: '8.0.46'  socket: '/var/run/mysqld/mysqld.sock'  port: 3306  MySQL Community Server - GPL.` |

**Avisos** (não bloqueantes, herdados do entrypoint oficial da imagem): `--skip-host-cache` depreciado (`MY-011068`); `CA certificate ca.pem is self signed` (`MY-010068`); pid-file em diretório acessível a todos os usuários do container (`MY-011810`).

**Erros `[ERROR]` no log:** ✅ **0**.

---

## 11. Riscos e pendências

### 11.1 Riscos herdados da M2.10-D (permanecem válidos)

| ID | Risco | Severidade | Mitigação vigente |
|---|---|---|---|
| R-D1 | `docker volume prune` removeria volumes anônimos de outros projetos | **Crítico** | proibição absoluta; nenhum `prune` executado |
| R-D2 | `docker compose down -v` a partir da raiz atingiria recursos alheios | **Crítico** | uso obrigatório de `-p gpros-grafica-sanit -f <arquivo sanit>` |
| R-D3 | `mysql:8.0` é tag flutuante | Médio | versão real registrada (`8.0.46`); `--pull never` |
| R-D4 | Host compartilhado com containers ativos de terceiros | Médio | baseline antes/depois confirmado idêntico |

### 11.2 Riscos novos desta etapa

| ID | Risco | Severidade | Observação |
|---|---|---|---|
| R-E1 | Perda do arquivo de credenciais (`$HOME/.config/gpros-grafica-sanit/env.mysql`) | **Alto** | senha de root gravada **apenas** nesse arquivo; a perda exigiria recriar o volume |
| R-E2 | Container ativo consumindo RAM e disco | Baixo | host com folga; `restart: "no"`; sem reinício automático |
| R-E3 | Volume `gpros_sanit_mysql_data` persiste após `down` simples | Baixo | comportamento desejado; remoção exige `down -v` **com `-p`** ou `docker volume rm` explícito |
| R-E4 | Rede `--internal` impede diagnóstico a partir do host | Informativo | toda validação deve ocorrer via `docker exec` |

### 11.3 Pendências

1. **QA da Gerência** sobre este relatório — **obrigatório antes de qualquer avanço**.
2. **Aguardar autorização** para a próxima etapa (importação de dados / migrations) — **não iniciada**.
3. Ao fim do ciclo, a remoção controlada exigirá comando explícito com `-p gpros-grafica-sanit` + `-v`, sob **nova autorização**.
4. Recomendação: incluir `$HOME/.config/gpros-grafica-sanit/env.mysql` em backup seguro (R-E1) — **decisão da Gerência**.

---
## 12. Confirmação de ausência de operações proibidas (SPEC §7)

| Operação proibida | Executada? |
|---|---|
| Acessar o banco do `gpros-crm-base` | ❌ **não** — `gpros_mysql` permanece no estado inicial, sem conexão |
| Importar dumps | ❌ **não** |
| Executar migrations ou seeders | ❌ **não** (0 tabelas de negócio) |
| Criar tabelas de negócio | ❌ **não** (0 tabelas) |
| `docker compose down` / `down -v` / qualquer `prune` | ❌ **não** |
| Reiniciar o Docker Desktop | ❌ **não** |
| Alterar configurações de outros projetos | ❌ **não** (diff antes×depois = apenas o container sanit) |
| Executar deploy | ❌ **não** |
| `git add` / `git commit` / `git push` | ❌ **não** (baseline `f2af7b1` intocado) |
| Exibir senhas no terminal, em relatório ou no Git | ❌ **não** |
| Correções automáticas fora do escopo | ❌ **não** — nenhum conflito foi encontrado |

---

## 13. Critérios de aceite (SPEC §9)

| # | Critério | Status | Evidência |
|---|---|---|---|
| 1 | MySQL descartável `running` e `healthy` | ✅ | §7.1–7.2 |
| 2 | Autenticação SQL funcionando | ✅ | `SELECT 1` = 1 (§7.3) |
| 3 | Banco `gpros_sanit` existe e não contém tabelas | ✅ | §7.5–7.6 |
| 4 | Rede, volume e container exclusivos | ✅ | §7.8–7.10 e §8 |
| 5 | Nenhuma porta publicada | ✅ | §7.7 |
| 6 | Demais projetos inalterados | ✅ | §9 |
| 7 | Nenhum dado legado acessado | ✅ | §8 e §12 |
| 8 | Nenhuma migration ou seeder executada | ✅ | §7.6 |
| 9 | Relatório completo | ✅ | este documento |

**Veredito:** ✅ **TODOS os critérios de aceite atendidos.**

---

## 14. Governança e continuidade

**Estado entregue:** ambiente MySQL descartável **ativo, saudável e vazio**, isolado por rede `internal`, sem portas publicadas, com credenciais exclusivas mantidas fora do repositório.

**Condições vinculantes para as próximas etapas:**

- Toda operação subsequente (importação / migrations) exige **nova autorização formal** e relatório próprio; **não iniciar agora**.
- Sempre usar `-p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql"`.
- **Proibido** qualquer `prune` global e qualquer `compose down` a partir da raiz do repositório.
- Antes de nova escrita, repetir a reconfirmação de colisão (`--filter name=gpros_sanit`) e `config -q`.
- Remoção do ambiente somente sob autorização explícita, preservando o delta de recursos documentado em §9.
- Manter `$HOME/.config/gpros-grafica-sanit/env.mysql` com `700`/`600` e fora de qualquer repositório.

---

## 15. Rastreabilidade

| Requisito da SPEC | Seção deste relatório |
|---|---|
| §1 Objetivo (manter disponível, sem importar dados/migrations) | §6, §13, §14 |
| §2 Recursos autorizados | §6, §7, §9 |
| §3 Pré-verificações obrigatórias (8 itens) | §4 |
| §4 Credenciais | §5 |
| §5 Criação controlada | §6 |
| §6 Validação em runtime (11 itens) | §7.1–7.11 |
| §7 Restrições de execução | §12 |
| §8 Entregável obrigatório (todos os registros exigidos) | documento integral |
| §9 Critérios de aceite | §13 |
| §10 Condições de STOP (nenhuma acionada) | §4, §5, §6, §7 |

---

**Entrega da M2.10-E:** `docs/m2_10_e_criacao_mysql_descartavel.md`.

**Recursos criados:** exatamente `gpros-grafica-sanit` / `sanit-mysql` / `gpros_sanit_mysql` / `gpros_sanit_network` / `gpros_sanit_mysql_data`. **Nenhum outro recurso foi criado, alterado, iniciado, parado ou removido.** **Nenhum dado legado foi acessado.** **Nenhuma migration ou seeder foi executada.** **Nenhuma credencial foi exposta.**

**Encerrado — aguardando QA da Gerência. Não avançando para importação de dados.**
