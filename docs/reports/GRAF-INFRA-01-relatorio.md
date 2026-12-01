# GRAF-INFRA-01 — Consolidação dos ambientes Docker (diagnóstico e proposta)

**Data:** 24/11/2026 · **Tipo:** diagnóstico; **nada implementado**
**Host:** MacBook · macOS 26.7.3 · **8 GiB RAM / 8 CPUs** · Docker Desktop (VM `docker-desktop`: 6,77 GiB / 8 CPUs)
**Método:** `codegraph_explore` (aplicado primeiro; não há índice de infraestrutura Docker) + `docker ps`/`docker stats`/`docker info` + 10 arquivos lidos (limite). Nenhum container iniciado/parado; nenhuma alteração de código, Compose, banco ou configuração.

## 1. Containers ativos e consumo medido

`docker ps` → **0 containers ativos**. `docker stats --no-stream` → **saída vazia (0,00% CPU / 0 B de RAM)**.
`docker info` → `containers=41 running=0 stopped=41`.

| Container (todos parados, ~15 min) | Estado |
|---|---|
| `gpros_grafica_dev_nginx` / `_backend` / `_redis` | Exited (0) |
| `gpros_grafica_dev_frontend` / `_worker` / `_scheduler` / `_mysql` | Exited (137) |
| `gpros_grafica_tests_mysql` | Exited (137) |

`restart: "no"` em **todos** os serviços dos dois Compose ⇒ consumo em repouso = **0**.
**Limite honesto da medição:** sem container ativo não há RAM/CPU real a medir; a comparação da §3 é **topológica** (nº de serviços), não medida. Medir com as stacks de pé exige autorização (fora do escopo deste STOP).

## 2. Por que existem dois ambientes

- **DEV** — `infrastructure/dev/docker-compose.dev.yml` (SPEC GRAF-INF-DEF-01, projeto `gpros-grafica-dev`): 7 serviços (nginx, backend php-fpm, frontend Next.js, worker, scheduler, MySQL 8, Redis), código montado do repositório, **única porta publicada** `127.0.0.1:8090`, MySQL sem porta publicada, volume `gpros_grafica_dev_mysql_data`, banco nasce vazio (migração é passo manual).
- **TESTE** — `infrastructure/tests/docker-compose.tests.yml` (SPEC GRAF-INF-P1, projeto `gpros-grafica-tests`): **apenas 1 serviço** (MySQL 8) + **runner efêmero** `gpros-grafica-runtime:local` via `docker run --rm`. Rede `gpros_grafica_tests_network` com `internal: true`, container/rede/volume/banco/usuário **exclusivos** (`gpros_grafica_tests`), senhas aleatórias geradas fora do repositório, e recusas *fail-stop* em `run-suites.sh` (proíbe `gpros_network`, `gpros_sanit_*`, portas publicadas, colisão de nome, execução concorrente) com 6 provas de isolamento (§5.6/§5.7).
- **Motivo:** os testes precisam de banco **descartável e vazio** (migrations + `gpros:provision-core` por execução) sem tocar o banco persistente de DEV. Não é duplicação acidental: é isolamento deliberado, com SPEC, labels de proveniência e provas automatizadas.
- **Contexto:** `docker-compose.yml` da raiz (7 serviços, herança do CRM base) está **fora de uso** neste produto (declarado nos dois arquivos) e `infrastructure/sanitization/` é ambiente descartável do M2.10-C, também parado — nenhum dos dois entra na conta.

## 3. Alternativa recomendada

**Recomendação: B — stacks separadas com ativação sob demanda (TESTE só durante a execução), somada a exclusão mútua DEV×TESTE.**

| Critério | A — 1 stack DEV com banco de testes dentro do MySQL de DEV | B — 2 stacks, TESTE sob demanda (recomendada) |
|---|---|---|
| Containers em repouso | 0 (iguais) | 0 (iguais) |
| Pico durante a suíte | 7 + runner efêmero = **8** | 1 + runner = **2** (DEV parado) |
| Pico com DEV ligado | 8 (sem stack extra) | **9** (se alguém esquecer o DEV ligado) |
| Economia real | 1 container MySQL (~centenas de MB, a confirmar por medição) **apenas** enquanto a suíte roda | 0 containers extras; ganho vem de não manter DEV ocioso durante testes |
| Isolamento | perde rede `internal`, volume e usuário exclusivos, senha/root compartilhados | preserva 100% das 6 provas de `run-suites.sh verify` |
| Custo de mudança | reescrever runner + identificadores + SPECs + provas de isolamento | ~0 (guarda opcional + documentação) |

**Justificativa:** (a) o objetivo de "não manter DEV e TESTE simultâneos" **já está atendido estruturalmente** (`restart: "no"` e runner efêmero) — o ganho de A é de **1 único container MySQL** e só durante a suíte; (b) A troca esse ganho pela perda das garantias que hoje impedem escrita cruzada, justamente o risco que o produto exigiu eliminar; (c) A não tem mitigação técnica suficiente: `mysqld` compartilhado implica root e volume compartilhados, e um `DB_DATABASE` errado em `runner.env` rodaria `migrate --force`/`gpros:provision-core` no banco de DEV. Portanto: **B, com regra operacional "um ambiente por vez"**.

## 4. Riscos de isolamento de dados

- **A (residual alto):** mesmo processo `mysqld` e **mesmo volume** ⇒ corrupção/restauração afeta DEV e testes juntos; root compartilhado permite operação em nível de instância (`DROP DATABASE`, `GRANT`) alcançando `gpros_grafica_dev`; o runner deixaria de estar em rede `internal` (ganharia rota ao host); a suíte `feature` (285 testes) compete por CPU/IO com o DEV aberto; grants por usuário **não protegem** contra `docker exec -u root`.
- **B (residual baixo):** risco humano (esquecer o DEV ligado ⇒ pico de 9) e disputa de CPU/RAM durante a suíte. Mitigável com guarda no runner e disciplina.
- **Evidência a favor de B:** `grep` em `backend/tests` → **0** referências a `gpros_grafica_dev`, **0** `migrate:fresh` ativos, **47** arquivos com `DatabaseTransactions`, **34** `Artisan::call` (inclui `gpros:provision-core`, que escreve no banco **configurado**). A segurança hoje depende de o ambiente apontar para outro banco — exatamente o que A enfraquece.

## 5. Arquivos que precisariam ser alterados

**Para B (recomendada):** nenhum obrigatório. Opcionais: `infrastructure/tests/run-suites.sh` (guarda "DEV ativo" em `assert_scope`), `infrastructure/tests/README`/`infrastructure/dev/README.md` (regra de exclusão mútua) e nota em `docs/reports/GRAF-INF-P1-isolamento-testes.md`.
**Para A (se autorizada):** `infrastructure/tests/docker-compose.tests.yml`, `infrastructure/tests/run-suites.sh`, `infrastructure/tests/env.mysql.example`, `infrastructure/dev/docker-compose.dev.yml` (criação do banco/usuário de teste — hoje **proibida** ali: nenhum script de init), `infrastructure/dev/README.md`, `backend/phpunit.xml` (só se o `DB_*` deixar de vir de `runner.env`) → **6 arquivos + retrabalho das SPECs** DEF-01/P1.

## 6. Plano de execução e critérios de aceite

- **P0 — medir (sem alteração):** com autorização, subir só DEV → 3× `docker stats --no-stream`; parar DEV; rodar `run-suites.sh suites` → 3× `docker stats`; registrar RAM/CPU/serviços por cenário.
  *Aceite:* números medidos por cenário (repouso DEV, repouso TESTE, pico da suíte) e pico confirmado ≤ 8 containers.
- **P1 — exclusão mútua (B):** guarda opcional no runner (aviso ou recusa quando containers `com.gpros.ambiente=desenvolvimento` estiverem `running`) + documentação da regra.
  *Aceite:* guarda dispara com DEV ativo; `run-suites.sh verify` segue **6/6**; `run-suites.sh suites` com DEV parado mantém a linha de base registrada em `AGENTS.md` (unit 31/409 · feature 285/4.791 · full 316/5.200, `steps_failed=0`); zero alteração em DEV (contagem de linhas antes/depois).
- **P2 — somente se o Engenheiro escolher A:** SPEC nova antes de código; migrar identificadores/recusas; hospedar o banco de teste no MySQL de DEV com usuário restrito.
  *Aceite:* 6 provas de isolamento revalidadas no novo modelo, snapshot de `gpros_grafica_dev` idêntico antes/depois de 3 suítes e queda de RAM medida ≥ custo de 1 MySQL.

**STOP:** implementação **não iniciada**. Aguardando autorização do Engenheiro de Software (e, para A, decisão explícita sobre abandonar as garantias da SPEC GRAF-INF-P1).

