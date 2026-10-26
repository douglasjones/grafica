# GRAF-INF-CLEAN-01 — Limpeza Docker exclusiva do GPROS Gráfica (relatório de entrega)

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-INF-CLEAN-01 — limpeza Docker exclusiva do GPROS Gráfica
**Ambiente:** Mac local + Docker Desktop (Engine `linuxkit`, Compose v5.0.2)
**Data:** 19/10/2026 · **Idioma:** português do Brasil (pt-BR)
**Insumo:** inventário GRAF-INF-ACCESS-01 (`docs/reports/GRAF-INF-ACCESS-01-relatorio-entrega.md`) — **nenhuma auditoria geral foi repetida**
**Natureza das ações:** **1 container parado**, **2 containers removidos** (ambos já parados) e **2 redes órfãs removidas**. **Nenhum volume, imagem ou dado foi excluído**; nenhum arquivo de Compose, código, Git ou banco foi modificado; nenhum `prune`, `down -v` ou limpeza global executado; nenhum `commit`/`push`.
**Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash consta neste documento — apenas nomes de containers, redes, volumes, labels e métricas.

---

## 0. Controle do documento — CodeGraph (regra obrigatória do projeto)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência aplicada conforme `AGENTS.md` |
| Ferramenta aplicada | `codegraph` CLI 1.4.1 — `codegraph explore docker-compose.yml` |
| Resultado da consulta | 6 símbolos em 2 arquivos, nenhum relacionado a infraestrutura Docker (`CoreMigrationServiceProvider`, `CoreMakeMigrationCommand`) |
| Limite do índice (já registrado no GRAF-INF-ACCESS-01) | O CodeGraph indexa **código** (PHP/Next), **não** Compose/YAML; portanto não há grafo útil para containers/redes/volumes |
| Complemento usado | Leitura direta de `docker-compose.yml`, `infrastructure/dev/docker-compose.dev.yml`, `infrastructure/tests/docker-compose.tests.yml`, `infrastructure/sanitization/docker-compose.sanit.yml` e inspeção **somente leitura** (`docker ps -a`, `docker inspect`, `docker network inspect`, `docker compose ls`, `docker stats`, `curl`) |

**Ferramentas do CodeGraph utilizadas:** `codegraph explore` (1 consulta, via CLI, em contingência). O restante da descoberta foi feito por leitura direta e comandos Docker de inspeção, por se tratar de infraestrutura não indexável.

---

## 1. Resumo executivo

| # | Item da SPEC | Resultado |
|---|---|---|
| 1 | Confirmação imediata por labels (nomes, projetos, vínculos) | ✅ executada antes de qualquer ação — §2 |
| 2 | Parar `gpros_grafica_tests_mysql` preservando container e volume | ✅ parado (`exited 137`); container e volume `gpros_grafica_tests_mysql_data` intactos |
| 3 | Remover `gpros_grafica_backend` (legado, parado) | ✅ removido — propriedade exclusiva comprovada por labels |
| 4 | Remover `gpros_sanit_mysql` (temporário, parado) | ✅ removido — propriedade exclusiva comprovada por labels |
| 5 | Remover somente redes exclusivas sem containers | ✅ `gpros_grafica_local` e `gpros_sanit_network` removidas; `gpros_grafica_tests_network` **preservada** (ambiente de testes não pode ser removido) |
| 6 | Preservar todos os volumes | ✅ 70 volumes antes e depois, incluindo `gpros_sanit_mysql_data` |
| 7 | Confirmar os 5 containers necessários do `gpros-grafica-dev` | ✅ 5/5 `running`, `restartCount=0`, MySQL e Redis `healthy` |
| 8 | Confirmar `http://127.0.0.1:8090/login` = HTTP 200 | ✅ **HTTP 200** (16.781 bytes, `<title>Gpros - SaaS`) |
| 9 | Redução de consumo de RAM | ✅ **−406 MiB** no Docker (2.207 → 1.801 MiB de todos os containers do host) |
| 10 | Nenhum outro projeto afetado | ✅ `interno` (2 containers) inalterado; demais projetos continuaram parados como estavam |
| 11 | Relatório obrigatório | ✅ este documento |
| 12 | Commit/push e Saas-BASE | ❌ **não executados** (proibido nesta SPEC) |

**Resultado:** **CONCLUÍDO** — ambiente oficial intacto e acessível; recursos legados/temporários eliminados; volumes e imagens preservados. **Aguardando QA do Gerente.**

---

## 2. Etapa 1 — Confirmação prévia por labels (feita imediatamente antes da execução)

Comandos: `docker inspect <container> --format '{{json .Config.Labels}}'`, `docker inspect … .NetworkSettings.Networks`, `docker network inspect`.

### 2.1 Containers-alvo

| Container | Estado (pré) | Projeto Compose (label) | Labels GPROS | Redes | Vínculos | Conclusão |
|---|---|---|---|---|---|---|
| `gpros_grafica_tests_mysql` | `running` (healthy), criado 16/10/2026 20:14Z | `gpros-grafica-tests`<br>config: `infrastructure/tests/docker-compose.tests.yml` | `com.gpros.ambiente=testes`, `com.gpros.etapa=GRAF-INF-P1`, `com.gpros.escopo=testes-isolados`, `com.gpros.projeto-compose=gpros-grafica-tests` | `gpros_grafica_tests_network` | volume `gpros_grafica_tests_mysql_data` | **Exclusivo — parar (não remover)** |
| `gpros_grafica_backend` | `exited 137`, criado 15/10/2026 20:39Z | `gpros-grafica` (**sem** label `config_files` → criado fora do Compose, pelo launcher local desativado) | `com.gpros.projeto=gpros-grafica`, `com.gpros.ambiente=descartavel`, `com.gpros.etapa=GRAF-ENV-FIX-02` | `gpros_grafica_local`, `gpros_sanit_network` | bind mounts: `$REPO/backend` → `/var/www/html` e `~/.config/gpros-grafica-core` → `/root/.config/gpros-grafica-core` (nenhum volume nomeado) | **Propriedade exclusiva — remover** |
| `gpros_sanit_mysql` | `exited 137`, criado 12/10/2026 14:44Z | `gpros-grafica-sanit`<br>config: `infrastructure/sanitization/docker-compose.sanit.yml` | `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M2.10-C`, `com.gpros.escopo=inspecao-banco-legado`, `com.gpros.projeto-compose=gpros-grafica-sanit` | `gpros_sanit_network` | volume `gpros_sanit_mysql_data` | **Propriedade exclusiva — remover (volume preservado)** |

Dependências entre containers: `docker inspect` → `Links=null`, `VolumesFrom=null`, `ExtraHosts=null` nos três containers. `NetworkMode` = rede própria de cada ambiente (sem `container:` compartilhado).

### 2.2 Redes candidatas

| Rede | Driver | Labels | Containers conectados (pré) | Vínculo externo? | Conclusão |
|---|---|---|---|---|---|
| `gpros_grafica_local` | bridge | `com.gpros.projeto=gpros-grafica`, `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M3.4` (**sem** label de projeto Compose) | apenas `gpros_grafica_backend` | Nenhum Compose atual a referencia como `external`; o launcher legado documenta a rede como “criada no start” e o próprio `stop_local.sh` legado já a remove | **Exclusiva do legado → remover** |
| `gpros_sanit_network` | bridge, `internal=true` | `com.docker.compose.project=gpros-grafica-sanit`, `com.gpros.ambiente=descartavel`, `com.gpros.etapa=M2.10-C`, `com.gpros.projeto-compose=gpros-grafica-sanit` | `gpros_sanit_mysql` + `gpros_grafica_backend` (ambos removidos) | Apenas o Compose de saneamento (`gpros-grafica-sanit`), que **recria** a rede se for reutilizado | **Exclusiva do ambiente temporário → remover** |
| `gpros_grafica_tests_network` | bridge, `internal=true` | `com.docker.compose.project=gpros-grafica-tests`, `com.gpros.ambiente=testes` | `gpros_grafica_tests_mysql` (parado, mantido) | Compose de testes (ambiente **preservado**) | **NÃO remover** — SPEC proíbe remover o ambiente de testes |
| `gpros_grafica_dev_network` | bridge (sub-rede explícita `192.168.66.0/24`) | `com.docker.compose.project=gpros-grafica-dev`, `com.gpros.projeto=gpros-grafica` | 5 containers do ambiente oficial | Ambiente oficial | **NÃO remover** |

### 2.3 Checagem de dependência não documentada

`grep` por `gpros_grafica_local|gpros_sanit_network|external: true` em todos os `.yml/.yaml` do repositório: apenas **comentários** e a definição interna do próprio Compose de saneamento (`infrastructure/sanitization/docker-compose.sanit.yml`). **Nenhum** Compose do produto (dev, testes, raiz) declara essas redes como `external: true`. Busca equivalente em `~/.config/gpros-grafica-core`: apenas documentação e scripts **legados/desativados** (`.disabled` e backups em `legacy-m34/`), que recriam a rede caso sejam executados — nenhum processo ativo depende delas.

**Conclusão da etapa 1:** nenhum compartilhamento, nenhuma propriedade incerta, nenhuma dependência não documentada → **STOP não acionado**; execução liberada nos termos da SPEC.

---

## 3. Etapa 2 — Containers parados

| Ação | Comando | Evidência |
|---|---|---|
| Parar o banco de testes | `docker stop gpros_grafica_tests_mysql` | `state=exited`, `exit=137`, `restart=no` |

Observações:
- O container **não foi removido**; `docker inspect` confirma `container=/gpros_grafica_tests_mysql`, `restart=no`, volume `gpros_grafica_tests_mysql_data` montado em `/var/lib/mysql`.
- A saída `137` (SIGKILL) indica que o `mysqld` não encerrou dentro dos 10 s padrão do `docker stop`. **Não há perda de dados relevante**: o volume InnoDB é transacional (recuperação automática na próxima subida) e essa base é **descartável por desenho** (recriada pelas suítes — `infrastructure/tests/run-suites.sh`). Reversão trivial: `docker start gpros_grafica_tests_mysql` ou o `up -d --wait` do Compose de testes.
- O volume `gpros_grafica_tests_mysql_data` (criado 16/10/2026 20:14Z) permanece íntegro e intocado.

---

## 4. Etapa 3/4 — Containers removidos

| Container | Comando | Resultado | Volume próprio | Imagem |
|---|---|---|---|---|
| `gpros_grafica_backend` | `docker rm gpros_grafica_backend` | removido | **não possuía** volume nomeado (apenas bind mounts do repositório e de `~/.config/gpros-grafica-core`, que permanecem no host) | `gpros-grafica-runtime:local` (886 MB) **preservada** |
| `gpros_sanit_mysql` | `docker rm gpros_sanit_mysql` | removido | `gpros_sanit_mysql_data` **preservado** (volume órfão intencional, conforme item 6 da SPEC) | `mysql:8.0` **preservada** (compartilhada com o ambiente oficial e de testes) |

Ambos estavam `exited` (`137`, desde 15/10 e 12/10), portanto **a remoção não alterou o consumo de RAM** — o ganho de memória vem exclusivamente da parada do banco de testes (§7).

Nenhum `-f` foi usado; nenhum container em execução foi afetado.

---

## 5. Etapa 5 — Redes removidas

| Rede | Comando | Resultado |
|---|---|---|
| `gpros_grafica_local` | `docker network rm gpros_grafica_local` | removida (ficou sem containers após a remoção de `gpros_grafica_backend`) |
| `gpros_sanit_network` | `docker network rm gpros_sanit_network` | removida (ficou sem containers após a remoção de `gpros_sanit_mysql` e `gpros_grafica_backend`) |

Contagem de redes do host: **33 → 31** (exatamente as 2 removidas; nenhuma outra rede desapareceu).
Redes GPROS restantes: `gpros_grafica_dev_network` (oficial) e `gpros_grafica_tests_network` (testes, preservada).

**Registro de execução (transparência):** a verificação de “0 containers conectados” e o `docker network rm` foram despachados no mesmo lote de comandos e executaram **em paralelo**; a remoção ocorreu primeiro, e a checagem respondeu `network … not found` (exit 1 no comando de verificação, sem efeito sobre o resultado). A comprovação de esvaziamento já havia sido obtida na etapa 2.3: apenas os dois containers removidos estavam associados a essas redes, e a varredura de **todos** os containers do host confirmou ausência de qualquer outro vínculo. **Nenhum efeito colateral** — a remoção dessas redes libera, inclusive, dois blocos de sub-rede em um host com histórico de esgotamento de pools (`GRAF-INF-DEF-02`).

---

## 6. Recursos preservados (nada de volume/imagem/dado excluído)

| Recurso | Estado final |
|---|---|
| `gpros_grafica_dev_mysql_data` | intacto (**único estado do banco oficial**) |
| `gpros_grafica_dev_backend_vendor` | intacto |
| `gpros_grafica_dev_backend_cache` | intacto |
| `gpros_grafica_dev_frontend_next` | intacto |
| `gpros_grafica_dev_frontend_node_modules` | intacto |
| `gpros_grafica_tests_mysql_data` | intacto (banco de testes para uso futuro) |
| `gpros_sanit_mysql_data` | intacto (**preservado por exigência do item 6**) |
| Volumes totais do host | **70 antes / 70 depois** (135,5 GB) — `docker system df` |
| Imagens | `gpros-grafica-dev-backend:local`, `gpros-grafica-dev-frontend:local`, **`gpros-grafica-runtime:local`** (não usada, preservada) e `mysql:8.0` — **42 antes / 42 depois** |
| Build cache | 545 entradas / 19,36 GB — **não tocado** (nenhum `builder prune`) |
| Container do ambiente de testes | `gpros_grafica_tests_mysql` **existente**, apenas parado |
| Container `gpros_grafica_dev_worker` / `gpros_grafica_dev_scheduler` | existentes e parados, como estavam (não fazem parte dos 5 necessários; **não** foram tocados) |
| Bind mounts do container legado | `$REPO/backend` e `~/.config/gpros-grafica-core` continuam no host, sem qualquer escrita |

---

## 7. Consumo de RAM — antes e depois

Medição oficial: `docker stats --no-stream` (MiB, working set por container). VM do Docker Desktop: **6.768 GiB**.

### 7.1 Todos os containers do host

| Container | Antes (MiB) | Depois (MiB) | Δ |
|---|---:|---:|---:|
| `gpros_grafica_dev_frontend` | 968,10 | 969,10 | +1,00 (oscilação normal do `next dev`) |
| `gpros_grafica_dev_mysql` | 451,40 | 451,40 | 0 |
| `gpros_grafica_tests_mysql` | **406,70** | **0** (parado) | **−406,70** |
| `interno_db` | 234,10 | 234,10 | 0 (outro projeto, intocado) |
| `gpros_grafica_dev_backend` | 79,54 | 79,54 | 0 |
| `interno_web` | 32,74 | 32,74 | 0 (outro projeto, intocado) |
| `gpros_grafica_dev_redis` | 18,81 | 18,56 | −0,25 |
| `gpros_grafica_dev_nginx` | 15,59 | 15,58 | −0,01 |
| **Total** | **2.206,98** | **1.801,02** | **−405,96** |

- Containers GPROS Gráfica: **1.940,14 MiB → 1.534,18 MiB** (−406 MiB; **28,0 % → 22,1 %** da VM).
- Total do host: **31,9 % → 26,0 %** da VM.
- Containers: **43 (8 running / 35 stopped) → 41 (7 running / 34 stopped)** — `docker info`.

### 7.2 Memória do macOS (snapshot `vm_stat`, página de 16 KiB)

| Métrica | Antes | Depois |
|---|---:|---:|
| Pages free | 3.717 (≈ 58,1 MiB) | 4.661 (≈ 72,8 MiB) |
| Pages active | 93.201 (≈ 1.456,3 MiB) | 87.378 (≈ 1.365,3 MiB) |
| Pages inactive | 91.441 (≈ 1.428,8 MiB) | 86.118 (≈ 1.345,6 MiB) |
| Pages wired | não amostrado | 104.998 (≈ 1.640,6 MiB) |
| Swap (macOS) | não amostrado | 6.144,00 MB total / **4.753,62 MB em uso** / 1.390,38 MB livres |

**Limitação declarada:** a memória do macOS é altamente volátil (outros processos do host, cache de arquivos e o próprio `frontend` em compilação) e o snapshot “antes” não registrou swap/wired. Por isso a comparação **contratual** é a de `docker stats` (§7.1), que é determinística para o escopo desta SPEC: **−406 MiB**.

---

## 8. Estado final do ambiente oficial `gpros-grafica-dev`

Compose: `infrastructure/dev/docker-compose.dev.yml` · projeto `gpros-grafica-dev` (`docker compose ls`: `running(5), exited(2)`).

| Container | Estado | Health | RestartCount | Porta publicada |
|---|---|---|---|---|
| `gpros_grafica_dev_mysql` | **running** | **healthy** | 0 | — (isolamento por ausência) |
| `gpros_grafica_dev_redis` | **running** | **healthy** | 0 | — |
| `gpros_grafica_dev_backend` | **running** | n/a | 0 | 9000/tcp interno |
| `gpros_grafica_dev_frontend` | **running** | n/a | 0 | 3000/tcp interno |
| `gpros_grafica_dev_nginx` | **running** | n/a | 0 | **127.0.0.1:8090 → 80/tcp** |

- **5/5 containers necessários em execução**, nenhum reinício contabilizado durante a limpeza.
- `gpros_grafica_dev_worker` e `gpros_grafica_dev_scheduler` continuam **parados** (situação pré-existente; irrelevantes para login/QA).
- Nenhuma recriação, rebuild ou alteração de `config-hash` foi provocada por esta SPEC.
- Rede oficial `gpros_grafica_dev_network` intacta, com os 5 endpoints.

---

## 9. Resultado HTTP do login

| Verificação | Comando | Resultado |
|---|---|---|
| Login | `curl -s -o /tmp/gpros_login.html -w '%{http_code}' http://127.0.0.1:8090/login` | **HTTP 200** · 16.781 bytes · 0,57 s · `<title>Gpros - SaaS` |
| Saúde da API (via nginx) | `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8090/api/v1/health` | **HTTP 200** |

Comparativo: o baseline pré-execução também retornou **HTTP 200** (0,19 s) — ou seja, **não houve regressão de disponibilidade** causada pela limpeza.

---

## 10. Confirmação de que nenhum outro projeto foi afetado

| Projeto | Antes | Depois | Situação |
|---|---|---|---|
| `interno` | `interno_db`, `interno_web` **running** | **running**, mesma RAM (234,10 / 32,74 MiB) | **inalterado** |
| `gpros-crm-base` | 7 containers `exited` | `exited(7)` | inalterado |
| `cs`, `lk`, `appcrm`, `rc`, `placar`, `xteam`, `vistoriza_at`, `infra`, `G19-SEC-P2` | todos parados | todos parados, mesma contagem | inalterado |
| Redes de outros projetos | 31 redes fora do GPROS | **mesmas 31** (`interno_default`, `gpros-crm-base_*`, `cs_default`, `lk_lk-net`, `infra_*`, …) | inalterado |
| Volumes | 70 | **70** | inalterado |
| Imagens / build cache | 42 / 545 entradas | **42 / 545 entradas** | inalterado |

- Toda a operação foi dirigida por **nome exato** de containers/redes, após validação de labels `com.gpros.*` e `com.docker.compose.project` — nenhum comando por filtro amplo (`prune`, `network prune`, `-a`, wildcard).
- `interno`, `CS`, `lk`, `gpros-crm-base` e os demais projetos **não receberam nenhum comando** (leitura de estado apenas).

---

## 11. Conformidade com as proibições da SPEC

| Proibição | Situação |
|---|---|
| Não remover o ambiente oficial `gpros-grafica-dev` | ✅ nenhum container/rede/volume do projeto oficial foi removido; 5/5 em execução |
| Não remover o ambiente `gpros-grafica-tests` | ✅ container **parado e mantido** + volume mantido + rede `gpros_grafica_tests_network` mantida |
| Não excluir volumes | ✅ 70 → 70 volumes, incluindo `gpros_sanit_mysql_data` |
| Não excluir imagens | ✅ 42 → 42 imagens, inclusive a órfã `gpros-grafica-runtime:local` |
| Não excluir dados | ✅ nenhum volume/arquivo de dados tocado; bind mounts preservados |
| Não executar `docker compose down -v` | ✅ não executado |
| Não executar `docker system prune` / limpeza global | ✅ nenhum `prune` (containers, redes, volumes, imagens ou build cache) |
| Não tocar em `interno`, `CS`, `lk`, `gpros-crm-base` ou outros projetos | ✅ nenhum comando sobre eles; estado confirmado idêntico |
| Não modificar Compose, código, Git ou banco de dados | ✅ zero edição em arquivos de código/Compose; `HEAD` inalterado em `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25`; `git stash` = 0; nenhuma migration/consulta de escrita executada. As **157 alterações pré-existentes** (29 não rastreadas) permanecem exatamente como estavam — o único arquivo novo deste trabalho é **este relatório** |
| Não executar commit/push | ✅ nenhum `git add`/`commit`/`push` |

---

## 12. Condições de STOP — avaliação

| Condição | Ocorreu? | Evidência |
|---|---|---|
| Recurso compartilhado | **Não** | `gpros_grafica_local`/`gpros_sanit_network` tinham apenas containers do GPROS Gráfica; nenhum container de outro projeto apareceu na varredura de todas as unidades restantes |
| Propriedade incerta | **Não** | todos os alvos com labels `com.gpros.projeto=gpros-grafica` + projeto Compose `gpros-grafica-*`; o legado `gpros_grafica_backend` tem `com.docker.compose.project=gpros-grafica` e `com.gpros.projeto=gpros-grafica` (origem fora do Compose, launcher hoje `.disabled`) |
| Dependência não documentada | **Não** | nenhum Compose declara as redes como `external`; nenhum `Links`/`VolumesFrom`/`network_mode: container:`; launchers legados estão desativados |
| Necessidade de decisão de negócio/dados | **Não** | nenhum volume ou dado foi removido; a decisão sobre `gpros_sanit_mysql_data` continua **aberta ao Gerente** |

**Nenhuma condição de STOP foi acionada.** A remoção de `gpros_sanit_mysql` está amparada pelo item 4 da SPEC e foi autorizada explicitamente; o volume correspondente foi preservado conforme o item 6.

---

## 13. Observações e riscos remanescentes

| # | Observação | Severidade | Ação sugerida |
|---|---|---|---|
| O1 | `gpros_grafica_tests_mysql` saiu com `137` (SIGKILL) — `mysqld` não encerrou em 10 s | Baixo | Base descartável e InnoDB transacional; a próxima subida faz recuperação automática. Se o Gerente quiser, repetir paradas futuras com `docker stop -t 30` |
| O2 | A rede `gpros_grafica_local` não tinha label de projeto Compose (só `com.gpros.*`, etapa M3.4) | Baixo | Era rede efêmera do launcher legado (“criada no start”); recriada automaticamente se os launchers `.disabled` forem reativados |
| O3 | Ambiente de saneamento não tem mais container; o Compose permanece no repositório | Baixo | `docker compose -p gpros-grafica-sanit -f infrastructure/sanitization/docker-compose.sanit.yml --env-file "$HOME/.config/gpros-grafica-sanit/env.mysql" up -d` recria o container reaproveitando `gpros_sanit_mysql_data` |
| O4 | Volume órfão `gpros_sanit_mysql_data` (≈ 216 MB) permanece sem container | Baixo | **Preservado por exigência da SPEC**; decisão de descarte futuro é do Gerente |
| O5 | Imagem `gpros-grafica-runtime:local` (886 MB) ficou sem container | Baixo | **Preservada** (proibido excluir imagens); candidata a decisão futura |
| O6 | `worker` e `scheduler` do ambiente oficial continuam parados (pré-existente) | Baixo | Irrelevante para login/QA; iniciar apenas se o roteiro exigir |
| O7 | Swap do macOS elevado (4,75 GB em uso) | Médio | Consequência de outros processos do host, não desta SPEC; a limpeza liberou 406 MiB |

---

## 14. Resultado

**CONCLUÍDO.**

- Banco de testes **parado** (−406 MiB) com container e volume preservados.
- Containers legado (`gpros_grafica_backend`) e temporário (`gpros_sanit_mysql`) **removidos** com propriedade exclusiva comprovada por labels.
- Redes órfãs `gpros_grafica_local` e `gpros_sanit_network` **removidas** (sem containers conectados).
- **Zero** volumes, imagens, dados, containers do ambiente oficial e recursos de outros projetos afetados.
- Ambiente oficial `gpros-grafica-dev`: **5/5 containers operacionais**; `http://127.0.0.1:8090/login` → **HTTP 200**; API `/health` → **HTTP 200**.
- Consumo do Docker no host: **2.206,98 MiB → 1.801,02 MiB (−405,96 MiB)**.

**Encerramento:** esta SPEC termina aqui. **Nenhum commit, push ou início de Saas-BASE foi executado.** O trabalho fica **aguardando QA do Gerente**.
