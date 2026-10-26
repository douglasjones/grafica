# GRAF-INF-CLEAN-02 — Limpeza final dos recursos Docker legados (relatório de entrega)

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-INF-CLEAN-02 — limpeza final dos recursos Docker legados
**Ambiente:** Mac local + Docker Desktop (Engine `linuxkit`, Compose v5.0.2)
**Data de execução:** 19/10/2026, 12:27 (UTC−03) · **Idioma:** português do Brasil (pt-BR)
**Branch/HEAD:** `main` / `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25`
**Natureza das ações:** **1 volume removido** (`gpros_sanit_mysql_data`, 215,8 MB). **Nenhuma imagem, container ou rede removida**; nenhum `prune`, `down -v` ou limpeza global executado; nenhuma migration, banco, código, Git ou configuração Docker alterada; nenhum `commit`/`push`.
**Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash consta neste documento — apenas nomes, IDs, labels e métricas.

---

## 0. Controle do documento — CodeGraph (regra obrigatória do projeto)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência aplicada conforme `AGENTS.md` |
| Ferramenta aplicada | `codegraph` CLI 1.4.1 — `codegraph status` e `codegraph explore "run-suites.sh docker-compose.tests.yml gpros-grafica-runtime"` |
| Resultado da consulta | `status`: 212 arquivos / 2.202 nós / 3.808 arestas (índice disponível). `explore`: 17 símbolos em 2 arquivos, **nenhum** relacionado a recursos Docker |
| Limite do índice | O CodeGraph indexa **código** (PHP/Next), **não** Compose/YAML/SH; não há grafo útil para containers, imagens, redes ou volumes |
| Complemento usado | Leitura direta de `docker-compose.yml`, `infrastructure/dev/docker-compose.dev.yml`, `infrastructure/tests/docker-compose.tests.yml`, `infrastructure/tests/run-suites.sh` e `infrastructure/sanitization/docker-compose.sanit.yml`; inspeção **somente leitura** (`docker ps -a`, `docker inspect`, `docker volume inspect`, `docker system df -v`, `docker compose ls -a`, `curl`) |

**Ferramentas do CodeGraph utilizadas:** `codegraph status` e `codegraph explore` (via CLI, em contingência). O restante da descoberta foi feito por leitura direta e comandos Docker de inspeção, por se tratar de infraestrutura não indexável.

---

## 1. Resumo executivo

| # | Item da SPEC | Resultado |
|---|---|---|
| 1 | Confirmar por nome, labels e vínculos a propriedade exclusiva dos recursos residuais | ✅ executada **antes** de qualquer remoção — §2 |
| 2 | Remover o volume legado `gpros_sanit_mysql_data` | ✅ **removido** — 0 containers vinculados, 215,8 MB, projeto `gpros-grafica-sanit` |
| 3 | Remover a imagem `gpros-grafica-runtime:local` | ⚠️ **PRESERVADA** — nenhum container a utiliza, mas é a imagem-base do **runner efêmero da suíte de testes** (`run-suites.sh`); removê-la quebraria a infraestrutura de testes que a SPEC manda preservar — §2.2 e §8 |
| 4 | Remover containers residuais dos projetos `gpros-grafica` e `gpros-grafica-sanit` | ✅ **nenhum existia** — filtros por label retornaram 0 containers; nada removido |
| 5 | Preservar `gpros-grafica-dev` e `gpros-grafica-tests` e seus volumes | ✅ 5 containers do dev `running` (MySQL e Redis `healthy`), 2 parados pré-existentes; MySQL de testes parado e volumes intactos |
| 6 | Confirmar `http://127.0.0.1:8090/login` acessível | ✅ **HTTP 200** (16.781 bytes, `<title>Gpros - SaaS</title>`) — §6 |

**Recursos removidos:** 1 volume (`gpros_sanit_mysql_data`).
**Recursos preservados:** imagem `gpros-grafica-runtime:local`, 7 containers do `gpros-grafica-dev`, 1 container do `gpros-grafica-tests`, todos os volumes do dev/testes, 7 containers do projeto `gpros-crm-base` e recursos dos demais projetos.
**Espaço liberado:** **215,8 MB** (volume local; 70 → 69 volumes; 135,5 → 135,3 GB no `docker system df`).
**HTTP do login:** **200** antes e depois; corpo **idêntico** (`cmp`).

---

## 2. Verificação de propriedade e vínculos (antes da remoção)

### 2.1 Volume `gpros_sanit_mysql_data` — REMOVIDO

| Atributo | Evidência |
|---|---|
| Nome | `gpros_sanit_mysql_data` |
| Criado em | `2026-10-12T14:44:18Z` |
| Labels | `com.docker.compose.project=gpros-grafica-sanit`, `com.docker.compose.volume=gpros_sanit_mysql_data`, `com.gpros.ambiente=descartavel`, `com.gpros.escopo=inspecao-banco-legado`, `com.gpros.etapa=M2.10-C`, `com.gpros.projeto-compose=gpros-grafica-sanit` |
| Container vinculado | **Nenhum**: `docker ps -a --filter volume=gpros_sanit_mysql_data` → vazio; varredura de `Mounts` em **todos** os 41 containers (inclusive parados) → nenhuma ocorrência |
| Links | `LINKS=0` no `docker system df -v` |
| Tamanho | **215,8 MB** |
| Referências no repositório | Apenas `infrastructure/sanitization/docker-compose.sanit.yml` (ambiente **descartável** de inspeção do banco legado) e documentação M2.10. **Não** é referenciado pelo `docker-compose.yml` raiz, pelo Compose oficial (`infrastructure/dev`) nem pelo Compose de testes |
| Conclusão | Recurso **exclusivo, órfão e desnecessário** ao ambiente oficial e aos testes → removido conforme item 2 da SPEC |

### 2.2 Imagem `gpros-grafica-runtime:local` — PRESERVADA

| Atributo | Evidência |
|---|---|
| ID | `sha256:3686b36b1f3f31bc8a731f83e0fd29c38b291fc67e5d56ba5c7e7410afed96fc` |
| Criada em | `2026-09-11T14:44:27Z` |
| Tamanho | 219.412.553 bytes (≈ 209,3 MiB; 886 MB no `docker images`) |
| Containers vinculados | **Nenhum**: `docker ps -a --filter ancestor=gpros-grafica-runtime:local` → vazio (ativos e parados) |
| Referência no Compose oficial | Nenhuma (`grep` em `docker-compose.yml` e `infrastructure/`) |
| Referência na infraestrutura de testes | **Sim**: `infrastructure/tests/run-suites.sh:37` (`RUNTIME_IMAGE="gpros-grafica-runtime:local"`) e `:283` (`docker run --rm … "$RUNTIME_IMAGE" "$@"`) — é a **imagem-base do runner efêmero** que executa migrations, provisionamento, checks e PHPUnit contra o MySQL de testes |
| Conclusão | Não é usada por container persistente nem pelo Compose oficial, mas é **dependência comprovada da infraestrutura de testes** (item 5 da SPEC). Removê-la quebraria `run-suites.sh` → **preservada**, com impedimento registrado em §8 |


### 2.3 Containers residuais dos projetos `gpros-grafica` e `gpros-grafica-sanit` — NENHUM

| Filtro | Resultado |
|---|---|
| `docker ps -a --filter label=com.docker.compose.project=gpros-grafica` | **0 containers** |
| `docker ps -a --filter label=com.docker.compose.project=gpros-grafica-sanit` | **0 containers** |
| `docker compose ls -a` | Projeto `gpros-grafica-sanit` **ausente**; `gpros-grafica` (raiz) **ausente** |
| Containers com nome `gpros_*` | 7 pertencem ao projeto **`gpros-crm-base`** (`gpros_backend`, `gpros_frontend`, `gpros_nginx`, `gpros_mysql`, `gpros_redis`, `gpros_worker`, `gpros_scheduler`), todos parados — **outro produto, não tocados** |

### 2.4 Rede `gpros_sanit_network` — JÁ INEXISTENTE

`docker network inspect gpros_sanit_network` → `network gpros_sanit_network not found`. A rede já havia sido removida na GRAF-INF-CLEAN-01; não havia recurso de rede a tratar nesta SPEC.

---

## 3. Ações executadas

| Ordem | Comando | Resultado |
|---:|---|---|
| 1 | `docker volume inspect gpros_sanit_mysql_data` | Confirmados nome, labels, criação e `Mountpoint` |
| 2 | `docker ps -a --filter volume=gpros_sanit_mysql_data` + varredura de `Mounts` em todos os containers | **Nenhum vínculo** |
| 3 | `docker ps -a --filter ancestor=gpros-grafica-runtime:local` | **Nenhum vínculo** com a imagem |
| 4 | `docker ps -a --filter label=com.docker.compose.project=gpros-grafica[-sanit]` | **0 containers residuais** |
| 5 | `docker system df -v` (baseline) | Volume: `LINKS=0`, `SIZE=215.8MB`; 70 volumes locais |
| 6 | `docker volume rm gpros_sanit_mysql_data` | **Removido** (saída: `gpros_sanit_mysql_data`) |
| 7 | Verificações pós-remoção | Volume ausente; projeto sanit sem container/rede/volume; 69 volumes locais |
| 8 | `curl` no login e na API | **HTTP 200** em ambos (antes e depois) |

**Nenhum outro comando de escrita Docker foi executado.** Não houve `rm` de imagem, `stop`/`rm` de container, `network rm`, `prune`, `down`, `build` ou `compose up`.

---

## 4. Recursos preservados

| Recurso | Estado após a limpeza |
|---|---|
| `gpros-grafica-dev` — `gpros_grafica_dev_backend` | `Up 4 hours` |
| `gpros-grafica-dev` — `gpros_grafica_dev_nginx` | `Up 3 hours` |
| `gpros-grafica-dev` — `gpros_grafica_dev_frontend` | `Up 3 hours` |
| `gpros-grafica-dev` — `gpros_grafica_dev_redis` | `Up 4 hours (healthy)` |
| `gpros-grafica-dev` — `gpros_grafica_dev_mysql` | `Up 4 hours (healthy)` |
| `gpros-grafica-dev` — `gpros_grafica_dev_worker` / `_scheduler` | `Exited (255) 2 days ago` — parados **antes** da SPEC, inalterados |
| `gpros-grafica-tests` — `gpros_grafica_tests_mysql` | `Exited (137) 3 hours ago` — inalterado (parada da CLEAN-01) |
| Volumes `gpros_grafica_dev_*` (5) e `gpros_grafica_tests_mysql_data` | **Intactos**; labels de projeto confirmados |
| Imagem `gpros-grafica-runtime:local` | **Intacta** (ID `3686b36b1f3f`), dependência do runner de testes |
| Containers do projeto `gpros-crm-base` (7) e dos demais projetos | **Intactos**, nenhum comando aplicado |


---

## 5. Espaço liberado

| Métrica (`docker system df`) | Antes | Depois | Variação |
|---|---:|---:|---:|
| Volumes locais (quantidade) | 70 | **69** | **−1** |
| Volumes locais (tamanho) | 135,5 GB | **135,3 GB** | **−0,2 GB** |
| Volumes locais (reclaimable) | 82,02 GB | **81,81 GB** | **−0,21 GB** |
| Volume `gpros_sanit_mysql_data` | 215,8 MB (`LINKS=0`) | **ausente** | **−215,8 MB** |
| Imagens | 42 / 23,55 GB | 42 / 23,55 GB | inalterado |
| Containers | 41 / 37,13 MB | 41 / 37,13 MB | inalterado |
| Build cache | 545 / 19,36 GB | 545 / 19,36 GB | inalterado |

O valor exato do volume é **215,8 MB**; a diferença de 0,21 GB no `docker system df` é o mesmo montante arredondado. Nenhuma imagem ou camada de build foi removida.

---

## 6. Resultado HTTP do login

| Verificação | Antes da remoção | Depois da remoção |
|---|---|---|
| URL | `http://127.0.0.1:8090/login` | `http://127.0.0.1:8090/login` |
| Código HTTP | **200** | **200** |
| Bytes | 16.781 | 16.781 |
| Tempo | 1,034 s | 0,445 s |
| Título | `<title>Gpros - SaaS</title>` | `<title>Gpros - SaaS</title>` |
| Corpo | — | **idêntico** ao anterior (`cmp` → `body_identical=yes`) |
| API | — | `http://127.0.0.1:8090/api/v1/health` → **HTTP 200** |

O atendimento continua sendo feito pelo nginx do projeto `gpros-grafica-dev` em `127.0.0.1:8090`; nenhum container do ambiente oficial foi reiniciado ou reconfigurado.

---

## 7. Conformidade com as proibições

| Proibição | Situação |
|---|---|
| `docker system prune`, `docker volume prune` ou limpeza global | ✅ **não executados** |
| Remover volumes ou imagens compartilhados | ✅ nenhum removido; apenas o volume órfão exclusivo do projeto sanit |
| Alterar containers de outros projetos | ✅ nenhum comando em `gpros-crm-base`, `interno`, `infra`, `lk`, `appcrm`, `cs`, `placar`, `rc`, `vistoriza_at` ou `xteam` |
| Executar migrations ou modificar bancos | ✅ nenhuma migration; nenhum banco acessado ou alterado |
| Modificar código, Git ou configurações Docker | ✅ nenhum arquivo de código/Compose/configuração alterado; **apenas este relatório foi criado** |
| Acessar a VPS | ✅ nenhum acesso remoto |
| Criar backups adicionais | ✅ nenhum backup criado |
| Commit/push | ✅ nenhum `git add`, `commit` ou `push` |


---

## 8. Condições de STOP — avaliação

| Condição | Ocorreu? | Evidência |
|---|---|---|
| Impossibilidade de comprovar propriedade exclusiva | **Não** | Volume com labels `com.docker.compose.project=gpros-grafica-sanit` e `com.gpros.projeto-compose=gpros-grafica-sanit`; container/rede do mesmo projeto já inexistentes |
| Recurso compartilhado | **Não** | Volume com `LINKS=0`; nenhum dos 41 containers o montava; não referenciado pelos Compose oficial/testes |
| Dependência não documentada | **Não para o volume** | Nenhum Compose declara o volume como `external`; apenas o Compose descartável de sanitização o referencia |
| Recurso necessário à infraestrutura de testes | **Sim — imagem `gpros-grafica-runtime:local`** | `run-suites.sh:37` e `:283` a usam como imagem do runner efêmero. **Preservada**; a remoção fica impedida até que o runner seja migrado para outra imagem |
| Necessidade de decisão de negócio/dados | **Não** | O volume era cópia descartável para inspeção do banco legado (M2.10), **não** fonte de verdade do ambiente oficial nem dos testes; a remoção foi expressamente autorizada pelo item 2 da SPEC |

**Nenhuma condição de STOP impediu a execução.** O único recurso não removido por decisão técnica — a imagem runtime — foi **preservado com justificativa comprovada** (dependência da suíte de testes), conforme o item 5 da SPEC e o objetivo de manter a infraestrutura de testes.

---

## 9. Observações e riscos remanescentes

| # | Observação | Severidade | Ação sugerida |
|---|---|---|---|
| O1 | A remoção do volume `gpros_sanit_mysql_data` é **irreversível**; ele continha a cópia de 215,8 MB usada na inspeção do banco legado (M2.10) | Baixo | Nenhuma ação: cópia descartável, sem vínculo com ambiente oficial/testes. Se nova inspeção for necessária, recriar o ambiente vazio via `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql" up -d` e reimportar o legado |
| O2 | A imagem `gpros-grafica-runtime:local` (886 MB) permanece sem container, mas é dependência do runner de testes | Baixo | **Não remover** enquanto `run-suites.sh` a referenciar; uma limpeza futura exige primeiro substituir `RUNTIME_IMAGE` por outra imagem/base |
| O3 | `gpros_grafica_tests_mysql` está `Exited (137)` desde a CLEAN-01 | Baixo | Volume preservado; a próxima execução de `run-suites.sh infra` reinicia o MySQL e o InnoDB recupera automaticamente |
| O4 | `gpros_grafica_dev_worker` e `_scheduler` estão parados (pré-existente) | Baixo | Irrelevante para login/QA; iniciar apenas se o roteiro exigir processamento assíncrono |
| O5 | `git status` já continha **158 entradas pré-existentes** (trabalho das etapas anteriores) | Baixo | Nenhuma alteração de código foi feita nesta SPEC; após este relatório, a única entrada nova é `?? docs/reports/GRAF-INF-CLEAN-02-relatorio-entrega.md` |

---

## 10. Resultado

**CONCLUÍDO.**

- Volume legado `gpros_sanit_mysql_data` **removido**: 215,8 MB, `LINKS=0`, sem container vinculado, exclusivo do projeto `gpros-grafica-sanit`.
- Imagem `gpros-grafica-runtime:local` **preservada** por ser dependência comprovada do runner efêmero da suíte de testes; nenhum container a utiliza.
- **Nenhum** container residual nos projetos `gpros-grafica` e `gpros-grafica-sanit`; nada foi removido nesses projetos.
- Ambiente oficial `gpros-grafica-dev`: **5/5 containers operacionais** (MySQL e Redis `healthy`), volumes intactos; `http://127.0.0.1:8090/login` → **HTTP 200** e `/api/v1/health` → **HTTP 200**.
- Ambiente de testes `gpros-grafica-tests`: container e volume **intactos**.
- **Zero** prune, `down -v`, migrations, alterações de banco, código, Git ou configuração Docker.
- **Recursos removidos:** 1 volume. **Preservados:** 1 imagem, 8 containers do GPROS Gráfica, todos os volumes do dev/testes e todos os recursos de outros projetos. **Espaço liberado:** 215,8 MB. **Login:** HTTP 200.

**Encerramento:** esta SPEC termina aqui, **sem commit e sem push**, aguardando QA do Gerente.

