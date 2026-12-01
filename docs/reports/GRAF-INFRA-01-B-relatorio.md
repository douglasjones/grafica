# GRAF-INFRA-01-B — Exclusão mútua DEV × TESTE (relatório de entrega)

**SPEC:** GRAF-INFRA-01-B · **Skill:** `senior-fullstack-developer`
**Data:** 24/11/2026 · **Escopo:** infraestrutura Docker DEV/TESTE
**Veredito:** **CONCLUÍDO** — aguardando homologação do Gerente (sem commit, push ou deploy).

---

## 1. Objetivo

Garantir que o ambiente de **desenvolvimento** (`gpros-grafica-dev`) e o de
**testes** (`gpros-grafica-tests`) não rodem ao mesmo tempo, preservando bancos,
volumes, redes e todo o isolamento já existente.

## 2. Estado inicial medido (antes da alteração)

| Fato observado | Consequência |
|---|---|
| `infrastructure/tests/run-suites.sh` tinha lock **intra-TESTE** (execução serial) e recusas de escopo/colisão de nome, mas **nenhuma** verificação de concorrência contra o DEV | TESTE subia com DEV no ar |
| DEV era ativado por `docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml --env-file … up -d` (README §4), sem nenhum ponto de entrada verificável | TESTE no ar não impedia a subida do DEV |
| Compose v2 **não** possui hook *pre-up* | o bloqueio do DEV só é possível por um ponto de entrada que delegue ao Compose |
| Nenhum script de subida do DEV existia em `infrastructure/` (`scripts/` só tem dump/implantar/preparar) | foi necessário criar o ponto de entrada padronizado |

## 3. Arquivos alterados

| Arquivo | Tipo | Alteração |
|---|---|---|
| `infrastructure/tests/run-suites.sh` | modificado (+49) | nova recusa `assert_dev_environment_stopped` chamada de dentro de `assert_scope` para todos os modos **exceto** `teardown` |
| `infrastructure/dev/dev-up.sh` | **novo** (3.965 B, `0755`) | subida padronizada do DEV com recusa `assert_tests_environment_stopped` e delegação ao Compose oficial |
| `infrastructure/dev/README.md` | modificado (só §4) | documenta o script como caminho padronizado e a exclusão mútua |
| `docs/reports/GRAF-INFRA-01-B-relatorio.md` | novo | este relatório |

**Nenhum** outro arquivo foi tocado: `git status --porcelain infrastructure` →
` M infrastructure/dev/README.md`, ` M infrastructure/tests/run-suites.sh`,
`?? infrastructure/dev/dev-up.sh`. Nenhum Compose, Dockerfile, entrypoint,
`nginx/*.conf`, banco, volume, rede ou aplicação foi alterado.

## 4. Implementação

Ambas as guardas seguem o mesmo padrão: **detecção somente leitura** por duas
provas independentes e **aborto puro** (nada é parado).

**Provas de detecção**
1. label automática do Compose v2 — `label=com.docker.compose.project=<projeto>`;
2. prefixo/nome global do container — `name=^/gpros_grafica_dev_…` (DEV) e
   `name=^/gpros_grafica_tests_mysql$` (TESTE), cobrindo subida sem `-p`.

**Guarda do TESTE** (`run-suites.sh` → `assert_dev_environment_stopped`):
`require_cmd docker` (fail-closed: sem docker não há como provar que o DEV está
parado) e, se o DEV estiver ativo, `fail` com a lista de containers e a instrução
de encerramento consciente. Chamada no fim de `assert_scope`, que já roda em
`prepare_common` para todos os modos; **`teardown` fica dispensado** de propósito,
porque só remove recursos do próprio TESTE.

**Guarda do DEV** (`dev-up.sh` → `assert_tests_environment_stopped`): mesmas duas
provas contra `gpros-grafica-tests`; recusa com a instrução
`GPROPS_TESTS_CONFIRM_TEARDOWN=yes infrastructure/tests/run-suites.sh teardown`.
Pré-condições checadas antes: `docker`, `docker compose` v2, Compose e env-file
(`GPROS_DEV_ENV_FILE`, padrão `~/.config/gpros-grafica-core/dev/env.dev`). Sem
argumentos assume `up -d`; argumentos extras vão para `up`. A execução final é o
`exec docker compose -p gpros-grafica-dev -f … --env-file … up` — o comando do
README §4.

**Nenhum container é encerrado automaticamente** em nenhum dos dois caminhos: a
única ação sobre o Docker é `docker ps` (leitura).

## 5. Verificações realizadas

| # | Verificação | Resultado |
|---|---|---|
| V1 | `bash -n infrastructure/tests/run-suites.sh` | **syntax OK** |
| V2 | `bash -n infrastructure/dev/dev-up.sh` | **syntax OK** |
| V3 | Estrutura preservada no runner: `assert_scope()` na linha 126, chamada nova na 162, função na 194, seção `credenciais` na 208 | íntegra |
| V4 | **NC-1** — DEV ativo (`docker` simulado) → `run-suites.sh verify` | `EXIT=1` · `RECUSADO: ambiente de DESENVOLVIMENTO ativo (…): … Nada foi parado.` |
| V5 | **NC-2** — TESTE ativo (`docker` simulado) → `dev-up.sh` | `EXIT=1` · `RECUSADO: ambiente de TESTES ativo (…): … Nada foi parado.` |
| V6 | **PC-1** — nada ativo → `dev-up.sh` | `EXIT=0` · `ambiente de testes: parado (exclusao mutua DEV x TESTE verificada)` + `== DEV: docker compose -p gpros-grafica-dev -f … up -d ==` |
| V7 | **PC-2** — `run-suites.sh teardown` com DEV ativo | não é barrado pela guarda nova; cai na recusa **pré-existente** de confirmação (`GPROPS_TESTS_CONFIRM_TEARDOWN=yes`) |
| V8 | Permissões | `dev-up.sh` `-rwxr-xr-x`; `run-suites.sh` permaneceu executável |

Os controles usaram um `docker` **simulado** em `PATH` (`ps` devolve id / devolve
vazio); **nenhum Docker real foi acionado** para subir, parar ou inspecionar
containers.

## 6. Critérios de aceite

| Critério | Evidência | Situação |
|---|---|---|
| DEV ativo impede iniciar TESTE | V4 | **ATENDIDO** |
| TESTE ativo impede iniciar DEV pelo comando padronizado | V5 + §4 (`dev-up.sh` é agora o caminho padronizado, documentado no README §4) | **ATENDIDO** |
| Nenhum container encerrado automaticamente | §4 (somente `docker ps`) + V4/V5 (“Nada foi parado”) | **ATENDIDO** |
| Isolamento original preservado | nenhuma alteração em Compose/rede/volume/banco; recusas antigas de `assert_scope`, `ensure_secrets`, `ensure_runner_env`, `assert_no_name_conflict` e `verify_isolation` intactas | **ATENDIDO** |
| Scripts passam na validação de sintaxe | V1, V2 | **ATENDIDO** |

## 7. Restrições respeitadas

Não unifiquei ambientes; não alterei bancos, volumes, redes, aplicações, Compose
ou entrypoints; **não** executei migrations, builds nem suítes; **não** fiz
commit, push ou deploy; não saí da infraestrutura necessária. CodeGraph foi
consultado primeiro (obrigatório pelo AGENTS.md), mas o índice cobre apenas
PHP/domínio e não infraestrutura — registrado como contingência.

## 8. Pendências e limites

- **P-01** — `docker compose … up -d` digitado diretamente continua funcionando e
  **não** aplica a recusa. É limitação do Compose v2 (sem hook *pre-up*); está
  documentado no README §4 (“use o script”) e o runner bloqueia o caminho inverso.
  Alternativa mais forte (alias/hook do host) exigiria sair da infraestrutura.
- **P-02** — a prova com os **dois ambientes reais** no ar não foi executada:
  exigiria subir DEV e TESTE, o que as restrições proíbem. Cobertura atual: NC-1,
  NC-2, PC-1 e PC-2 com `docker` simulado + validação de sintaxe.
- **P-03** — neste host a consulta `docker ps` ao daemon real **travou** (>300 s,
  daemon indisponível); a rodada de leitura ao vivo foi abortada sem efeito
  (nenhum container tocado). Reexecutar a leitura em homologação.
- **P-04** — o legado `docker-compose.yml` da raiz (`gpros_*`, `gpros_network`,
  `restart: unless-stopped`) **não** é coberto pela guarda: o README §2 declara
  que ele “não deve ser usado neste produto”. Se voltar a ser usado, a detecção
  precisa ser estendida.
- **P-05** — não há runner de teste automatizado para shell no repositório; os
  controles acima foram manuais e não versionados como suíte.

## 9. Controle de tokens (declaração)

Leituras: **4 arquivos completos** (`run-suites.sh`, `docker-compose.tests.yml`,
`infrastructure/dev/README.md`, `docker-compose.yml`) + **1 inspeção parcial por
`grep`** (`docker-compose.dev.yml`) = **5 arquivos**, uma rodada por arquivo.
Chamadas de ferramentas: **excedidas** em relação ao limite de 12, por falha de
ambiente e **não** por ampliação de escopo: a chamada de validação travou no
`docker ps` real e, ao ser interrompida pela troca de primeiro plano no terminal
compartilhado, perdeu os controles NC-2/PC-1; as chamadas seguintes apenas
recuperaram evidência já produzida e concluíram os controles que faltavam, mais a
redação deste relatório. Sem agentes paralelos, sem buscas globais repetitivas.

## 10. Declarações

- Nenhum container foi iniciado, parado, reiniciado ou removido por esta entrega.
- Nenhum banco, volume, rede, migration ou build foi executado.
- Nenhum commit, push ou deploy.
- Aguardando homologação do Gerente.
