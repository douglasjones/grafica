# M2.9-A — Preparação do commit inicial (auditoria Git e proteção de sensíveis)

> **Natureza:** tarefa de preparação **sem nenhuma escrita no Git**. Nenhum `git add`, `git commit`, `git push`, `git reset` ou `git clean` foi executado. Nenhum arquivo físico foi removido; somente regras de versionamento foram ajustadas em `.gitignore`. **A execução do commit depende de autorização expressa da Gerência (§6).**

## 1. Estado inicial do repositório

| Item | Valor verificado |
|---|---|
| Raiz real (`git rev-parse --show-toplevel`) | `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica` |
| Ref/branch | `refs/heads/main` (`git symbolic-ref HEAD`) — **branch ainda não nascida** |
| Commits | **0** — `git rev-parse HEAD` → `fatal: ambiguous argument 'HEAD'`; `git status` → "your current branch 'main' does not have any commits yet" |
| Índice (`git ls-files`) | **0 arquivos rastreados** (todo o conteúdo é novo) |
| Working tree (`git status --porcelain -uall`) | **496 não rastreados** (494 após os ajustes de §2) + **8.395 entradas ignoradas** presentes no disco |
| Remotes (`git remote -v`) | **nenhum** (nenhum `origin` configurado) |
| `git config --local` | apenas chaves `core.*` (nenhuma URL/credencial de remote) |
| `.git/info/exclude` | sem regras locais |
| `.gitattributes` na raiz | ausente |
| Projeto original `gpros-crm-base` | **não acessado, não lido, não alterado** |
| `git diff --check` / `git diff --cached --check` | sem saída, exit 0 (index e working tree sem conteúdo rastreável — esperado no estado "sem commit") |

**Regras de ignore preexistentes — 10 arquivos `.gitignore`:**

| Arquivo | Papel |
|---|---|
| `.gitignore` (raiz) | dependências, Next.js, `.env*` da raiz, logs legados, `.DS_Store`, `historicoIA.md`, `.codegraph/`, `*.tar.gz` |
| `backend/.gitignore` | padrão Laravel (`/vendor`, `.env`, `.phpunit.result.cache`, IDEs) |
| `backend/database/.gitignore` | `*.sqlite*` |
| `backend/storage/app{,/private,/public}/.gitignore` | `*` + `!.gitignore` (devem ser versionados) |
| `backend/storage/framework{,/sessions,/testing,/views}/.gitignore` | `*`/artefatos + `!.gitignore` (devem ser versionados) |

> Nota: `backend/storage/logs/.gitignore` **não existe** neste repositório (difere do esqueleto padrão do Laravel). Por isso o `laravel.log` estava exposto — ver §2/R-2.

## 2. Ajustes realizados no `.gitignore`

**Escopo do ajuste:** um único bloco **aditivo** acrescentado ao `.gitignore` da raiz (linhas 43–112), sob o cabeçalho *"Saneamento M2.9-A"*. Nenhuma regra preexistente foi removida ou reescrita; nenhum arquivo físico foi apagado ou movido; nenhuma dependência foi instalada.

### 2.1 Lacunas encontradas e correção aplicada

| # | Lacuna (antes) | Evidência | Regra adicionada |
|---|---|---|---|
| G1 | **Log do Laravel exposto** | `backend/storage/logs/laravel.log` (2,5 KB, com caminhos locais) não casava com a regra existente `backend/logs/*.log` (pasta inexistente) | `*.log` + `!/backend/storage/logs/.gitignore` |
| G2 | **Artefato de build do TypeScript** | `frontend/tsconfig.tsbuildinfo` (137,2 KB, gerado em 2026-09-04) | `*.tsbuildinfo` |
| G3 | **`.env` aninhados** cobertos só parcialmente (raiz cobria `.env.local` etc.; `backend/.gitignore` cobria `.env`/`.env.production`) | `.env.example` (raiz e backend) precisam continuar versionados | `/.env`, `/backend/.env`, `/backend/.env.*`, `/frontend/.env`, `/frontend/.env.*` + negações `!/backend/.env.example`, `!/frontend/.env.example` |
| G4 | **Dumps e pacotes dos scripts locais** | `scripts/dump_database.sh` grava `database/crm_db_dump_*.sql`; `scripts/preparar_para_hd.sh` grava `crm_db_dump_*.sql` + `crm-projeto-m1-*.tar.gz` na raiz | `/database/`, `crm_db_dump_*.sql`, `*.sql.gz`, `*.sql.bz2`, `*.dump`, `*.tgz`, `*.bak`, `*.orig`, `*.tmp`, `*.temp`, `*.swp` |
| G5 | **Artefatos de execução do Laravel** sem cobertura na raiz (dependiam de `.gitignore` internos que não existem para todas as pastas) | `backend/bootstrap/cache/` e `backend/storage/framework/cache/` não têm `.gitignore` próprio | `/backend/storage/framework/{cache,sessions,views,testing}/*`, `/backend/bootstrap/cache/*`, `/backend/database/*.sqlite*`, `/backend/public/storage` — **com negação explícita** dos 7 `.gitignore` do Laravel, que continuam candidatos |
| G6 | **Chaves privadas e certificados** | nenhum arquivo físico hoje (verificação preventiva) | `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.keystore`, `*.crt`, `*.cer`, `id_rsa*`, `id_ed25519*` |
| G7 | **Artefatos locais de build/tooling** | `codegraph.json` referencia `frontend/.next_stale_20260507_0946/` (artefato local já removido) | `/frontend/.next_stale_*/`, `/frontend/out/`, `/frontend/.turbo/`, `/frontend/coverage/`, `/coverage/`, `/.idea/`, `/.vscode/`, `/.fleet/`, `/__pycache__/`, `.pytest_cache/`, `Thumbs.db` |

**Decisão de escopo deliberada:** **não** foi adicionada regra genérica `*.sql`, para não excluir `backend/database/seeds/backfill_company_id.sql`, que é script de seed versionado (ver P-2). O bloqueio de dumps é feito por nomes/`/database/`.

### 2.2 Efeito medido (antes × depois)

```
antes=496  depois=494
arquivos que SAIRAM dos candidatos (exatamente 2, ambos artefatos):
  backend/storage/logs/laravel.log        (.gitignore:58  *.log)
  frontend/tsconfig.tsbuildinfo           (.gitignore:101 *.tsbuildinfo)
arquivos que ENTRARAM na lista de ignorados por engano: (vazio)
```

Nenhum outro candidato foi afetado — conferido por `comm -23/-13` entre a lista de candidatos antes e depois.

### 2.3 Validação das regras por código de saída

`git check-ignore -v` **também imprime regras de negação** (linhas iniciadas por `!`), o que induz falso positivo em leitura manual. A validação final foi feita por **exit code** (`git check-ignore -q`: `0` = ignorado, `1` = candidato):

| Caminho testado | Resultado |
|---|---|
| `backend/storage/logs/laravel.log`, `frontend/tsconfig.tsbuildinfo` | IGNORADO |
| `.env`, `backend/.env`, `backend/.env.production`, `frontend/.env.local` | IGNORADO |
| `.env.example`, `backend/.env.example`, `frontend/.env.example` | **INCLUÍDO** (preservados) |
| `database/x.sql`, `crm_db_dump_x.sql`, `copia.tar.gz`, `server.key`, `cert.crt` | IGNORADO |
| `.DS_Store`, `historicoIA.md`, `.codegraph/index.db` | IGNORADO |
| `backend/bootstrap/cache/x.php`, `frontend/node_modules/x`, `backend/vendor/x`, `frontend/.next/x` | IGNORADO |
| `backend/storage/framework/sessions/.gitignore`, `.../views/.gitignore`, `backend/storage/app/private/.gitignore` | **INCLUÍDO** (não foram bloqueados pelas negações) |
| `backend/database/seeds/backfill_company_id.sql`, `docs/template/files/files1.zip` | **INCLUÍDO** (mantidos — ver P-1/P-2) |

## 3. Quantidade e categorias dos arquivos candidatos

**Total: 495 arquivos candidatos** (`git ls-files --others --exclude-standard` = **495** na verificação final, já incluindo este relatório; eram 496 antes dos ajustes de §2 e 494 imediatamente após, antes deste arquivo existir).

| Categoria | Arquivos | Conteúdo principal |
|---|---:|---|
| `backend/` | 286 | aplicação Laravel completa |
| `frontend/` | 163 | aplicação Next.js |
| `docs/` | 35 | documentação do produto + etapas M1–M2.9-A |
| `scripts/` | 3 | `dump_database.sh`, `implantar_no_mac_m1.sh`, `preparar_para_hd.sh` |
| `nginx/` | 1 | `default.conf` (proxy reverso) |
| raiz (arquivos soltos) | 7 | `.env.example`, `.gitignore`, `AGENTS.md`, `TAREFAS_AGENTS.md`, `codegraph.json`, `docker-compose.yml`, `prompt_codex_clientes_v2.md` |

### 3.1 Detalhamento

**`backend/` (286)** — `app/` 113 (dos quais `Modules/` 97, `Http/` 8, `Models/` 3, `Support/` 2, `Services/` 2, `Providers/` 1); `database/` 107 (**migrations 87**, seeders 17, factories 1, `seeds/backfill_company_id.sql` 1, `.gitignore` 1); `tests/` 15; `config/` 12; `storage/` 7 (os 7 `.gitignore` do Laravel); `resources/` 4; `public/` 4; `routes/` 3; `docker/` 2; `bootstrap/` 2; raiz do backend 17 (`artisan`, `composer.json`, `composer.lock`, `package.json`, `phpunit.xml`, `Dockerfile`, `.dockerignore`, `.editorconfig`, `.gitattributes`, `.gitignore`, `.env.example`, `AGENTS.md`, `README.md`, `README-ARCH.md`, `postcss.config.js`, `tailwind.config.js`, `vite.config.js`).

**`frontend/` (163)** — `components/` 62; `app/` 41; `services/` 28; `public/` 9; raiz 6 (`Dockerfile`, `.dockerignore`, `package.json`, `package-lock.json`, `tsconfig.json`, `next-env.d.ts`); `lib/` 4; `hooks/` 4; `styles/` 3; `contexts/` 3; `assets/` 2 (fontes Inter); `types/` 1.

**`docs/` (35)** — 26 na raiz de `docs/` (incluindo **16 arquivos das etapas M1–M2.8-B**: `m1_inventario_base`, `m2_1`…`m2_5`, `m2_6_a`…`m2_6_d` + `m2_6_remocao`, `m2_7_a`/`m2_7_b`, `m2_8_a_inventario_schema`, `m2_8_a_plano_saneamento`, `m2_8_b_validacao_plano`, além deste `m2_9_a_preparacao_git`); `template/` 5 (UI kit: `ui-kit.css`, `gpros-ui-kit-completo.html`, `gpros-ui-kit-gpros-v2.html`, `CODEX-INSTRUCTIONS.md`, `files1.zip`); `reports/` 4 (T2.1, T3, T17, CHECKPOINT).

### 3.2 Conferência do SPEC §4 (conteúdo exigido)

| Exigência | Situação |
|---|---|
| Backend e frontend do GPROS Gráfica | ✅ 286 + 163 arquivos |
| Infraestrutura técnica necessária | ✅ `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `backend/docker/` (2), `nginx/default.conf`, `scripts/` (3) |
| Testes | ✅ 15 arquivos em `backend/tests/` (10 Feature + 2 Unit + `TestCase.php` + 2 smoke em `tests/`) — ⚠️ **0 testes de frontend** (P-4) |
| Documentação M1–M2.8-B | ✅ 16 documentos + este relatório M2.9-A |
| Migrations históricas preservadas (D-4) | ✅ **87** migrations em `backend/database/migrations/` — nenhuma removida, renomeada ou editada por esta tarefa |
| Sem funcionalidade nova / sem correção de código de negócio | ✅ nenhum arquivo de `backend/app`, `frontend/` ou `backend/database` foi alterado (confirmado por `find -newermt`); a única edição de conteúdo foi o `.gitignore` (§2) |

### 3.3 Arquivos grandes e artefatos gerados

**Nenhum arquivo acima de 1 MB** fora de `.git/`, `backend/vendor/`, `frontend/node_modules/` e `frontend/.next/` (verificado com `find -size +1M`). Maiores candidatos:

| Tamanho | Arquivo |
|---:|---|
| 458,4 KB | `frontend/public/images/logo_g_azul.png` |
| 420,6 KB | `frontend/public/images/logo_g_branco.png` |
| 413,1 KB | `frontend/public/images/logo_gpros_azul.svg` |
| 378,9 KB | `frontend/assets/fonts/Inter/InterVariable-Italic.woff2` |
| 347,4 KB | `frontend/public/images/logo_gpros_azul.png` |
| 344,0 KB | `frontend/assets/fonts/Inter/InterVariable.woff2` |
| 302,1 KB | `backend/composer.lock` |
| 185,9 KB | `frontend/package-lock.json` |
| 155,0 KB | `docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` |

Artefatos gerados que **passaram a ser ignorados** nesta tarefa: `frontend/tsconfig.tsbuildinfo` (137,2 KB) e `backend/storage/logs/laravel.log` (2,5 KB).

## 4. Arquivos sensíveis excluídos do versionamento

### 4.1 O que existe fisicamente no disco e ficou fora

| Categoria (SPEC §3) | Evidência no disco | Como ficou protegido |
|---|---|---|
| **Arquivos `.env` reais e credenciais** | **Nenhum `.env` real existe** — só `./.env.example` e `./backend/.env.example` (preservados) | Regras `/.env`, `/backend/.env*`, `/frontend/.env*` (com negação dos exemplos) — preventivas |
| **Backups e dumps de banco** | **Nenhum** `.sql`/`.sqlite`/`.dump`/`.tar.gz` de dump presente; `/database/` ainda não existe (é criado por `scripts/dump_database.sh`) | `/database/`, `crm_db_dump_*.sql`, `*.sql.gz`, `*.sql.bz2`, `*.dump`, `*.bak`, `*.tar.gz` |
| **`node_modules`, `vendor` e caches** | `backend/vendor/` = **8.392 arquivos**; `frontend/node_modules/` e `frontend/.next/` (referenciados pelos scripts; ausentes no disco agora); `backend/.phpunit.result.cache` | Regras preexistentes (`backend/.gitignore`, `.gitignore`) — confirmado ignorado |
| **Logs e temporários** | `backend/storage/logs/laravel.log` (2,5 KB) | **Corrigido nesta tarefa** (`*.log`) — era o único log exposto |
| **Artefatos locais de execução** | `frontend/tsconfig.tsbuildinfo` (137,2 KB); `.codegraph/`; `historicoIA.md`; `.DS_Store` (ausentes no disco) | `*.tsbuildinfo`, `.codegraph/`, `historicoIA.md`, `.DS_Store` + regras preventivas de `bootstrap/cache`, `storage/framework/*` |
| **Chaves privadas e certificados** | **Nenhum** arquivo `.pem/.key/.p12/.pfx/.crt` presente | Regras preventivas (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.keystore`, `*.crt`, `*.cer`, `id_rsa*`, `id_ed25519*`) |

**Total ignorado presente no disco:** 8.395 entradas (`8.392` em `backend/vendor/**` + `backend/.phpunit.result.cache` + `backend/storage/logs/laravel.log` + `frontend/tsconfig.tsbuildinfo`).

### 4.2 Varredura de segredos nos candidatos

Cobertura: as varreduras foram executadas sobre os **494** candidatos medidos antes da criação deste relatório (462 fora de `docs/` + 34 em `docs/`, sendo 2 deles `.env.example`); este relatório é o 495º e não contém credenciais.

| Varredura | Resultado |
|---|---|
| Chaves privadas / tokens de nuvem / `APP_KEY=base64:` preenchida (nos 462 candidatos fora de `docs/`) | **0 ocorrências** |
| Atribuições `password/secret/api_key/token = "…"` com valor literal (388 candidatos de código/config) | **0 ocorrências** |
| Mesma varredura em `docs/` (34 arquivos) | **0 ocorrências** |
| Credenciais locais de desenvolvimento conhecidas | **3 ocorrências — R-1 (§5)** |

```
== A) credenciais conhecidas de dev (valores mascarados nesta revisao) ==
docker-compose.yml:50:      MYSQL_ROOT_PASSWORD: "${DB_ROOT_PASS:?…}"  (parametrizado em M2.9-B)
docker-compose.yml:53:      MYSQL_PASSWORD: "${DB_PASS:?…}"            (parametrizado em M2.9-B)
scripts/dump_database.sh:18: DB_ROOT_PASS fixa               (removida em M2.9-B)
== B) variáveis sensíveis ==
backend/.env.example:3:APP_KEY=            <- vazia (placeholder)
backend/.env.example:61:AWS_SECRET_ACCESS_KEY=   <- vazia
.env.example:16:DB_PASS=sua_senha           <- placeholder
.env.example:17:DB_ROOT_PASS=senha_forte_de_root  <- placeholder
```

Os dois `.env.example` **não contêm segredos** (apenas placeholders vazios/textuais) e foram deliberadamente mantidos, conforme SPEC §3.

### 4.3 Referências a caminhos locais / projeto original

13 arquivos de **documentação** (`docs/m1_inventario_base.md`, `docs/m2_5…`, `docs/m2_6_a…d`, `docs/m2_6_remocao…`, `docs/m2_7_a/b`, `docs/m2_8_a_inventario_schema.md`, `docs/m2_8_b_validacao_plano.md`, `docs/reports/T2.1…`, `docs/reports/T3…`) citam caminhos locais (`/Volumes/MACWORK/...`) ou o projeto de origem, como **registro histórico de proveniência** das etapas M1–M2.8. Não há segredos nessas referências (R-3).

Nenhum arquivo de código, infra ou script contém caminhos absolutos locais (verificado em `scripts/*.sh`, `docker-compose.yml`, `nginx/default.conf`).

## 5. Pendências e riscos

### 5.1 Pendências (decisões da Gerência — não bloqueiam a preparação, bloqueiam o commit)

| # | Pendência | Evidência | Recomendação |
|---|---|---|---|
| **P-1** | `docs/template/files/files1.zip` (25,6 KB) | O bundle contém exatamente os 3 arquivos que já existem soltos ao lado (`ui-kit.css`, `CODEX-INSTRUCTIONS.md`, `gpros-ui-kit-completo.html`) — é um pacote duplicado | **Manter versionado** (estado atual) ou ignorar com `*.zip` + `!docs/template/files/files1.zip`? Decidir antes do commit; hoje continua candidato |
| **P-2** | `backend/database/seeds/backfill_company_id.sql` (24 linhas) | Script de seed que atualiza tabelas legadas (`usuarios`, `grupos`, `grupo_modulos_permissoes`) — registro da migração de dados | **Manter** (coerente com a decisão D-4 de preservar o histórico). Não foi adicionada regra `*.sql` justamente para não excluí-lo |
| **P-3** | Arquivos de processo na raiz | `prompt_codex_clientes_v2.md` (50,7 KB), `codegraph.json` (212 B), `AGENTS.md`, `TAREFAS_AGENTS.md` | **Manter**: `AGENTS.md`/`TAREFAS_AGENTS.md` registram convenções obrigatórias do projeto; `codegraph.json` não contém segredos; o prompt é registro de trabalho |
| **P-4** | Cobertura de testes de frontend | 0 arquivos `*.test.*`/`*.spec.*` em `frontend/` (há 15 em `backend/tests/`) | Informativo — atender SPEC §4 ("testes") com o que existe; testes de frontend ficam para etapa futura |
| **P-5** | `.gitattributes` ausente na raiz | só existe `backend/.gitattributes` | Opcional: normalizar EOL (`* text=auto eol=lf`) em tarefa futura |
| **P-6** | Destino remoto indefinido | `git remote -v` vazio; nenhuma URL/credencial de remote configurada | Necessário para `push`; definir URL na etapa de publicação, com credencial fora do repositório |

### 5.2 Riscos identificados

| # | Risco | Severidade | Situação / mitigação |
|---|---|---|---|
| **R-1** | **Credenciais locais de desenvolvimento versionadas** | Médio → **tratado em M2.9-B** | `docker-compose.yml:50`/`:53` (`MYSQL_ROOT_PASSWORD`/`MYSQL_PASSWORD`) e `scripts/dump_database.sh` (`DB_ROOT_PASS` fixa) continham senhas **de ambiente local** (serviço MySQL de desenvolvimento), que passariam a existir no histórico do Git. **Tratado na SPEC M2.9-B**: parametrização por `DB_ROOT_PASS`/`DB_PASS` do `.env` da raiz e remoção da senha fixa do script (ver `docs/m2_9_b_saneamento_credenciais.md`). Nesta revisão do relatório os valores literais foram mascarados |
| **R-2** | `backend/storage/logs/.gitignore` ausente (difere do esqueleto padrão do Laravel) | Baixo | Mitigado pela regra `*.log` na raiz; se o padrão Laravel for desejado, criar o arquivo em tarefa própria |
| **R-3** | Documentação cita caminhos locais (`/Volumes/MACWORK/...`) e o projeto de origem | Baixo | 13 arquivos de `docs/`; é registro histórico de proveniência, sem segredos. Anonimização é opcional e não altera o conteúdo técnico das etapas M1–M2.8 |
| **R-4** | 3 arquivos em `docs/template/files/` com permissão `600` no disco | Trivial | Sem impacto no Git (não-executáveis são gravados como `644`); nenhuma ação |
| **R-5** | **Identidade Git não configurada** | Médio (bloqueia o commit) | `user.name`/`user.email` vazios em `--local` **e** `--global`; `commit.gpgsign` não definido. `git commit` falharia ("Please tell me who you are"). Configurar identidade antes do commit (global ou por comando) — não executado nesta tarefa |
| **R-6** | Arquivos ignorados presentes no disco (`vendor/` com 8.392 arquivos) | Informativo | Permanecem no disco e ficam fora do índice; nada a fazer |

### 5.3 Restrições do SPEC §7 — conformidade

| Restrição | Situação |
|---|---|
| Não acessar/modificar banco | ✅ nenhuma conexão ou comando de banco executado |
| Não executar migrations ou seeders | ✅ nenhum `artisan`/`php` de aplicação executado |
| Não instalar dependências | ✅ nenhum `composer`/`npm` executado (nem `docker`) |
| Não iniciar Docker | ✅ nenhum comando `docker` executado |
| Não modificar código funcional | ✅ única alteração de conteúdo: `.gitignore` da raiz (regras aditivas) |
| Não alterar o projeto original | ✅ `gpros-crm-base` não foi tocado |
| Não executar commit/push | ✅ nada de `add`/`commit`/`push`/`reset`/`clean` |
| **Verificações não destrutivas executadas** | `git rev-parse`, `git symbolic-ref`, `git remote -v`, `git config`, `git status -uall`, `git status --ignored -uall`, `git ls-files`, `git ls-files --others --exclude-standard`, `git check-ignore`, `git diff --check`, `git diff --cached --check` |

## 6. Procedimento recomendado para o primeiro commit (NÃO executado)

### 6.1 Pré-condições obrigatórias

1. **Autorização expressa da Gerência** para criar o commit (esta tarefa não a concede — SPEC §1).
2. **R-5 sanado:** identidade Git configurada (`user.name`/`user.email`), hoje inexistente.
3. **P-1, P-2 e P-3 decididos** (e P-5, se for o caso): definem se algum arquivo entra ou sai do primeiro commit.
4. **P-6 (remote)** é pré-requisito apenas do `push`, não do commit local.

### 6.2 Sequência recomendada — commit local, sem push

```bash
cd /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica

# 0) Estado esperado antes de qualquer coisa
git rev-parse --verify HEAD            # deve FALHAR (ainda não há commit)
git status --porcelain -uall | wc -l   # 495 candidatos
git ls-files | wc -l                   # 0 rastreados

# 1) Revalidar as proteções (ignore correto)
git check-ignore -q .env backend/.env frontend/.env.local backend/storage/logs/laravel.log \
  && echo "ATENCAO: arquivo sensivel NAO ignorado" || echo "protecoes OK"

# 2) Preparar o índice (primeira e única escrita no Git — só com autorização)
git add -A -- .

# 3) CONFERÊNCIA OBRIGATÓRIA pós-add, antes de commitar
git status --short | wc -l                        # 495
git ls-files | wc -l                              # 495
git ls-files | grep -Ei '(^|/)\.env'              # SOMENTE .env.example (2 linhas)
git ls-files | grep -Ei '\.(log|tsbuildinfo|sqlite|dump)$'   # vazio
git ls-files | grep -Ei '(^|/)vendor/|node_modules|\.next/'  # vazio
git ls-files | grep -c '^backend/database/migrations/'       # 87
git ls-files | grep -c '^frontend/'               # 163
git ls-files | grep -c '^backend/'                # 286
git diff --cached --check                         # sem saída (sem erro de whitespace)
git diff --cached --stat | tail -1                # 495 files changed
```

> **Atualização M2.9-B (12/10/2026):** com a inclusão de `docs/m2_9_b_saneamento_credenciais.md`, todas as contagens **495** deste bloco (§6.2 e §6.4) passam a **496**; as demais verificações permanecem válidas. As senhas literais citadas em §4.2/R-1 foram parametrizadas/removidas por M2.9-B e o `.gitignore` ganhou a regra `/.env*` (ver `docs/m2_9_b_saneamento_credenciais.md`, §3.1, §3.2 e §3.6).

**Condição de parada:** se **qualquer** linha do passo 3 divergir do esperado, **não commitar** e reportar à Gerência. (Nesse caso o índice só pode ser esvaziado com `git reset`, ação que esta tarefa **não** executou e que exige autorização.)

### 6.3 Commit

```bash
# com identidade já configurada (ou via -c user.name/-c user.email)
git commit -m "chore: baseline do GPROS Grafica — backend, frontend, infra, testes e documentacao M1-M2.9-A"
```

Opcional, antes do commit: a branch `main` ainda é "não nascida"; para usar outro nome, `git symbolic-ref HEAD refs/heads/<nome>` (não executado). O commit deve ser **local** ("versão de referência"), sem `push`.

### 6.4 Verificação pós-commit

```bash
git log --oneline -1
git show --stat --oneline HEAD | tail -3   # resumo do que entrou
git status --short                         # limpo (só ignorados)
git ls-files | wc -l                       # 495
```

### 6.5 Publicação — etapa separada e posterior (só com autorização)

```bash
git remote add origin <url-definida-pela-Gerencia>   # P-6
git push -u origin main
git tag -a m2.9-a -m "M2.9-A: baseline inicial versionado"
git push --tags
```

Credencial de acesso **nunca** no repositório (usar SSH ou credential helper).

### 6.6 Plano de reversão (descrito, não executado)

| Momento | Ação de reversão | Observação |
|---|---|---|
| Após `git add`, antes do commit | `git reset` (esvazia o índice) | exige autorização; nenhum arquivo é perdido |
| Após o commit, **sem push** | `git update-ref -d HEAD` (desfaz o commit, mantém arquivos) | exige autorização |
| Após `push` | tratar como incidente no remoto | jamais `--force` sem aprovação formal |

## 7. Encerramento e pendência de aprovação

- **Entregável desta tarefa:** este relatório + o bloco aditivo do `.gitignore` (§2). Ambos verificados por contagem, `comm` e `git check-ignore` por exit code.
- **Estado do repositório ao final:** inalterado no Git (0 commits, 0 arquivos rastreados, 0 remotes); 495 candidatos prontos (496 após a inclusão do relatório M2.9-B); 8.395 entradas ignoradas (nenhuma removida do disco).
- **Nada foi executado além de leitura e verificação não destrutiva** (§5.3).
- **STOP:** aguardando QA da Gerência e autorização expressa para o primeiro **commit local**. O `push` e qualquer fase de saneamento de banco (M2.8) permanecem bloqueados por decisões próprias.

**Evidências reproduzíveis:** `git status -uall`, `git status --ignored -uall`, `git ls-files --others --exclude-standard`, `git check-ignore -q`, `git diff --check`, `find -size +1M`, `grep` de credenciais (saídas literais em §2.2, §3.3 e §4.2), com listas de candidatos preservadas em `/tmp/gpros_m28b/cand_before.txt` e `/tmp/gpros_m28b/cand_after.txt`.

**Ferramentas e contingência CodeGraph (`AGENTS.md`):** a consulta obrigatória foi feita como **primeira** ação de análise — `mcp__codegraph.codegraph_explore` não está disponível e `codegraph explore` pelo terminal respondeu `✗ CodeGraph isn't available here — no .codegraph/ index exists (…) do not run it yourself`. Contingência registrada: a descoberta foi feita com comandos Git não destrutivos e leitura direta; o índice `.codegraph/` **não foi criado** (decisão do proprietário). Observação: esta é uma auditoria de repositório/versionamento — não há análise de fluxo ou dependência de código nesta tarefa.

