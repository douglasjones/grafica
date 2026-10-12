# M2.9-C — Commit inicial e preparação do GitHub

**Projeto:** GPROS Gráfica
**Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Repositório remoto:** `https://github.com/douglasjones/grafica.git`
**Branch:** `main`
**Executado por:** Codex — Desenvolvedor
**SPEC de origem:** M2.9-C — Commit inicial e preparação do GitHub
**Etapas anteriores:** `docs/m2_9_a_preparacao_git.md` (M2.9-A) e `docs/m2_9_b_saneamento_credenciais.md` (M2.9-B)

---

## 1. Objetivo e escopo

Realizar o **primeiro commit local** do GPROS Gráfica após validação integral dos arquivos e configurar o `origin` do GitHub. Autorizado exclusivamente neste repositório: `git add`, o primeiro `git commit` local e a configuração do `origin`. **Não** autorizado: `push`, alteração de histórico remoto, deploy, mudanças no banco ou criação de credenciais (SPEC §1 e §9).

Este relatório é criado **antes do commit** para integrar o próprio baseline (SPEC §8). O hash do commit e as evidências pós-commit são informados no relatório final da execução (chat), **sem** alterar este documento apenas para inserir o próprio hash.

## 2. Verificações iniciais (SPEC §2)

| Item | Comando de verificação | Resultado |
|---|---|---|
| Raiz Git correta | `git rev-parse --show-toplevel` | `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica` |
| Branch | `git status --short --branch` | `main` (branch ainda sem commits) |
| Commits anteriores | `git log --oneline -1` | `fatal: your current branch 'main' does not have any commits yet` → **0 commits** |
| Índice vazio | `git ls-files` / `git diff --cached --name-only` | **0** arquivos rastreados / **0** no índice |
| Remotes conflitantes | `git remote -v` | **nenhum** remote configurado |
| Candidatos ao commit | `git ls-files --others --exclude-standard -- . \| wc -l` | **496** (confere com M2.9-B) |
| `.gitignore` aplicado | `git status --ignored --porcelain` | `backend/vendor/`, `backend/storage/logs/`, `backend/.phpunit.result.cache`, `frontend/tsconfig.tsbuildinfo` ignorados |
| Segredos entre os candidatos | varredura (§2.1) | **0** `.env` reais, **0** dumps, **0** logs, **0** certificados/chaves privadas, **0** dependências |

Estado remoto verificado com `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/douglasjones/grafica.git`: **exit 0, nenhuma saída** → repositório existe e está **vazio** (sem *branches*, *tags* ou conteúdo). Não há nada a reconciliar. **Nenhum STOP acionado nesta seção.**

### 2.1 Varredura de sensíveis nos 496 candidatos

| Varredura | Padrão | Ocorrências |
|---|---|---|
| Chaves/certificados privados | `BEGIN (RSA/EC/OPENSSH/PGP) PRIVATE KEY`, `BEGIN CERTIFICATE` | **0** |
| Tokens de nuvem/SaaS | `AKIA[0-9A-Z]{16}`, `xox[baprs]-`, `sk_live_`, `ghp_` | **0** |
| Extensões sensíveis | `*.env` (não `.example`), `*.log`, `*.sqlite*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.crt`, `*.cer`, `*.tgz`, `*.bak`, `node_modules/`, `vendor/`, `storage/logs/` | **0** |
| Credencial literal (`password/secret/key = <valor>`) | heurística + revisão manual | apenas **campos de formulário/tipos TypeScript** (`password: string`), **sem** valores literais (M2.9-B parametrizou Compose/script) |

Únicos `.env` presentes: `.env.example` (raiz) e `backend/.env.example` — placeholders, aprovados (§4). Nenhum arquivo ignorado entrou na lista de candidatos (`git check-ignore` sobre todos os candidatos: nenhum).

## 3. Identidade do autor (SPEC §3)

`git config user.name` / `user.email` estavam **vazios** nos escopos `--global`, `--system` e `--local` (sem `GIT_AUTHOR_*`/`GIT_COMMITTER_*` no ambiente). Conforme a SPEC §3, a execução foi **interrompida antes do commit** e os dois dados foram solicitados à Gerência, que respondeu:

| Chave | Valor | Escopo aplicado |
|---|---|---|
| `user.name` | `Douglas Jones` | **local** do repositório (`git config --local`) |
| `user.email` | `douglas.jones.lopes@gmail.com` | **local** do repositório (`git config --local`) |

A configuração **global permanece intacta/vazia** — a identidade foi gravada apenas em `.git/config` deste repositório (SPEC §3). Nenhum nome, e-mail ou identidade foi inventado por este executor.

## 4. Decisões aprovadas (SPEC §4)

Preservados no primeiro commit, sem exceção:

- `docs/template/files/files1.zip` (25.572 bytes).
- `backend/database/seeds/backfill_company_id.sql` (713 bytes).
- `AGENTS.md`, `TAREFAS_AGENTS.md`, `codegraph.json` e os documentos históricos de `docs/`.
- As **87** migrations históricas (`backend/database/migrations/*.php`).
- Backend, frontend, nginx, testes e documentação.

Não alterado: os nomes `MYSQL_DATABASE: gpros` e `MYSQL_USER: gpros` no `docker-compose.yml`. Nenhum `.env` foi criado e nenhum container foi iniciado.

## 5. Preparação e conferência (SPEC §5)

Procedimento executado **somente após** satisfeitas as pré-condições de §2 e §3:

1. `git add -A -- .` na raiz confirmada.
2. Conferência da lista completa de arquivos *staged*.
3. Validação de que nenhum arquivo ignorado/sensível entrou no índice.
4. `git diff --cached --check` (sem erros de espaço em branco).
5. Conferência da quantidade e composição.

**Contagem definitiva esperada (497 arquivos):** 496 candidatos de M2.9-B **+ 1** este relatório (`docs/m2_9_c_commit_inicial.md`).

| Origem | Quantidade |
|---|---|
| `backend/` | 286 |
| `frontend/` | 163 |
| `docs/` | 37 (36 de M2.9-B + este relatório) |
| `scripts/` | 3 |
| `nginx/` | 1 |
| Raiz | 7 |
| **Total** | **497** |

Se a contagem variar, investigar e justificar antes de continuar; o escopo **não** é ajustado automaticamente para alcançar 496/497 (SPEC §5).

## 6. Primeiro commit local (SPEC §6)

Somente após todas as validações:

```bash
git commit -m "chore: baseline inicial do GPROS Grafica"
```

**Sem `push`.** O commit é “local / versão de referência”.

## 7. Verificação pós-commit (SPEC §7)

```bash
git rev-parse HEAD        # hash completo
git log -1 --pretty='%H%n%an <%ae>'   # hash + autor
git rev-parse --abbrev-ref HEAD       # branch
git ls-files | wc -l                  # arquivos versionados
git status                            # estado do working tree
git remote -v                         # URL do origin
```

Também é registrado o estado remoto observado (`git ls-remote`). Confirmado que o projeto original `gpros-crm-base` **não foi acessado, lido ou alterado** (os dados de identidade foram aplicados somente em `gpros-grafica`).

## 8. Restrições e conformidade (SPEC §9)

| Restrição | Situação |
|---|---|
| Nenhum `push` | ✅ nenhum push executado |
| Nenhum deploy | ✅ não executado |
| Nenhum banco acessado | ✅ nenhum comando de banco |
| Nenhuma migration/seeder executada | ✅ não executados |
| Nenhuma instalação de dependências | ✅ nada instalado |
| Nenhuma alteração funcional | ✅ nenhum código de aplicação alterado |
| Nenhum comando destrutivo de Git | ✅ sem `reset`/`clean`/`--force` |
| Nenhuma alteração em outros projetos | ✅ apenas `gpros-grafica` |
| Identidade Git global preservada | ✅ apenas escopo `--local` |

## 9. Ferramentas e contingência CodeGraph (`AGENTS.md`)

A consulta obrigatória foi tentada como primeira ação de descoberta: `mcp__codegraph.codegraph_explore` **não está disponível** neste ambiente e o *fallback* `codegraph explore "docker-compose MySQL MYSQL_DATABASE MYSQL_USER database service"` respondeu `✗ CodeGraph isn't available here — no .codegraph/ index exists (…) do not run it yourself` (exit 1). **Contingência registrada:** a verificação foi conduzida com comandos Git não destrutivos, `grep`/`find` e leitura direta; o índice `.codegraph/` **não foi criado**. Observação: esta é uma tarefa de baseline Git/versionamento — não há fluxo, arquitetura ou dependência de código a analisar.

