# GRAF-COM-B1 · F3-CF-02F — VALIDAÇÃO TÉCNICA PRÉ-COMMIT DOS 16 ARQUIVOS DO MANIFESTO CF-02E

**Objeto:** validar tecnicamente, **sem preparar commit**, os **16 arquivos** do manifesto
`docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md` (§8.1 + §8.2) — contrato **R3/R4** do
`GRAF-COM-B1-ARQ-02`, lint, PHPUnit direcionado e suíte oficial no **banco isolado de testes** — e emitir
este relatório único.

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-CF-02F-validacao-pre-commit.md` (**este**, único arquivo criado) |
| SPEC de origem | **`GRAF-COM-B1-F3-CF-02F`** — validação técnica pré-commit |
| Natureza | **Somente leitura sobre o produto.** Nenhum dos 16 arquivos foi criado, alterado ou removido nesta rodada; nenhum arquivo de código, teste, migration, configuração, `.gitignore`, evidência ou relatório anterior foi modificado |
| Trabalho validado | **`F3-CF-02B`** (núcleo de configuração do item) + **`F3-CF-02D`** (correções A01–A04), manifestados pela **`F3-CF-02E`** |
| Contrato de referência | `docs/reports/GRAF-COM-B1-ARQ-02.md` **R4** (§8.2 linha 16, §11.1, §11.3) com a **R3** no mesmo arquivo |
| Data | 5 de novembro de 2026 |
| Produto | GPROS Gráfica |
| Skill aplicada | `senior-fullstack-developer` |
| Base do repositório | branch **`main`**, HEAD **`cfd65d23221636064fe47d2b0978030a6fc7f425`** |
| Operações proibidas e **não executadas** | `git add`, `git commit`, `git push`, `git reset`, `git clean`, `git stash`, `git checkout`, `git restore`, deploy, build de produção, migration em `dev` |
| Veredito | **APTO PARA COMMIT — SEM AUTORIZAÇÃO DE COMMIT** (§10): validação técnica **verde** nos 5 eixos; a execução do commit continua **não autorizada** por esta SPEC e depende de **S01** + homologação da **R4** |

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| # | Fonte | Uso |
|---|---|---|
| 1 | `AGENTS.md` (working tree) | CodeGraph primeiro, `migrations-core`, pt-BR, proibição de commit sem autorização |
| 2 | `docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md` | **manifesto** dos 16 arquivos (§8), checks (§6.5), limitações (§6.6) e impedimento **S01** (§7.1) |
| 3 | `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R4** no working tree; **R2** no HEAD) | contrato: §8.2 linha 16, §11.1, §17.1/§17.2, §0 (estado de homologação) |
| 4 | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` (859 linhas) | objeto de código nº 1 |
| 5 | `backend/app/Modules/Commercial/Support/ItemCostCodes.php` (214 linhas) | catálogo dos 16 códigos L2 |
| 6 | `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` (88 linhas) | envelope §11.3 |
| 7 | `backend/tests/Feature/ItemConfigurationServiceTest.php` (1.986 linhas) | 24 cenários / 590 asserções |
| 8 | `docs/reports/GRAF-COM-B1-F3-CF-02{,B,C,D}-*.md` + 6 evidências (`f3cf02b-*.txt`, `f3cf02d-concorrencia.php`) | rastreabilidade e prova documental |
| 9 | `infrastructure/tests/run-suites.sh` + `~/.config/gpros-grafica-tests/runner.env` | execução oficial no banco **isolado** de testes |
| 10 | `git status --porcelain -uall`, `git rev-parse`, `git cat-file`, `git ls-tree`, `git show`, `git grep`, `git check-ignore` | estado do versionamento e resolução de dependências **contra o HEAD** |
| 11 | `docker inspect` / `docker port` / `docker network inspect` | prova de isolamento do ambiente de testes |

### 0.2 Ferramentas de análise

| Ferramenta | Uso nesta rodada |
|---|---|
| **`mcp__codegraph.codegraph_explore`** | consultado no **início** desta linha de trabalho (núcleo `ItemConfigurationService`, `ItemCostCodes`, `ItemConfigurationException` e teste associado; `ITEM_MULTIPLE_ACTIVE_VERSIONS` **sem cobertura direta**, 2 chamadores em `ItemCostCodes.php`). Os **4 arquivos PHP** da entrega estão **não versionados** (`git status` = `??`), logo **não** são indexados pelo CodeGraph — o índice não serve, aqui, como prova de dependência |
| Resolução de classes **contra o HEAD** (§6.1) | script próprio que mapeia `FQCN → caminho` e consulta `git cat-file -e HEAD:<caminho>`: **39** referências nos 4 arquivos (20 no HEAD, 5 da própria entrega, 14 de framework/interno, **0 ausentes**) |
| Busca convencional com escopo declarado | `grep -rn 'ItemConfigurationService' --include='*.php' backend/` → **0** chamadores fora do teste (nenhum controller, nenhuma rota) |
| Comandos Git **read-only** | `rev-parse`, `status`, `diff --cached`, `cat-file -e`, `ls-tree`, `show`, `grep`, `check-ignore` |
| `php -l` | lint dos **4** PHP — **limpo** (§5.1) |
| **PHPUnit 11.5.55 / PHP 8.3.33** em `gpros-grafica-runtime:local` | 24 testes / 590 asserções (§5.2) |
| **`infrastructure/tests/run-suites.sh suites`** | suíte oficial completa (§5.3) |
| **`infrastructure/tests/run-suites.sh verify`** | 6 provas de isolamento (§5.4) |

### 0.3 Marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado nesta rodada, com arquivo:linha, hash, contagem ou comando |
| **[INFERÊNCIA]** | dedução a partir de fato verificado |
| **[RECOMENDAÇÃO]** | proposta da Engenharia, sujeita a decisão do Gerente |
| **RS-0n** | risco residual registrado nesta validação |
| **V01…V05** | eixos de validação desta SPEC |

---

## 1. Item 1 — Objeto, método e limites da validação

### 1.1 O que esta SPEC pediu

Validar tecnicamente o **manifesto fechado** pela `F3-CF-02E` — **16 arquivos** em **2 commits** (§8.1
documental com **6**; §8.2 código + prova com **10**) — cobrindo cinco eixos: **V01** integridade do
manifesto, **V02** integridade do contrato, **V03** execução (lint + direcionado + suíte oficial), **V04**
equivalência `HEAD + 16` e **V05** fronteira de escopo/separabilidade — **sem** autorizar staging, commit,
push ou deploy.

### 1.2 Método

1. **V01** — cada um dos 16 caminhos foi conferido por existência, tamanho, linhas, **SHA-256**, *mtime* e
   situação no Git (`M`/`??`);
2. **V02** — o catálogo de `ItemCostCodes` foi comparado **por programa** com a tabela **§11.1** da ARQ-02
   (conjunto de códigos, `status` HTTP e presença do trecho das mensagens) e a linha **16** de **§8.2** foi
   conferida **literalmente**;
3. **V03** — lint nos 4 PHP; PHPUnit direcionado `ItemConfigurationServiceTest`; **suíte oficial** pelo
   caminho operacional (`infrastructure/tests/run-suites.sh suites`), que usa o **MySQL de testes isolado**;
   *snapshot* do banco de testes **antes** e **depois**; provas de isolamento (`verify`);
4. **V04** — resolução de **todas** as classes importadas contra o **HEAD**, verificação de colunas nas
   migrations do HEAD, verificação de chamadores e **declaração de limitação** onde a prova executável é
   impossível sem alterar o working tree;
5. **V05** — exclusões obrigatórias (`frontend/`, migrations, `AuditLogService.php`, `AGENTS.md`, `*.log`),
   índice vazio e separabilidade dos 2 commits.

### 1.3 Limites explícitos desta rodada

| Limite | Situação |
|---|---|
| Preparar, commitar, empurrar ou publicar | **não executado** — índice permaneceu **vazio** (§2.1, §10.4) |
| Alterar qualquer um dos 16 arquivos | **não executado** — SHA-256 e *mtime* conferidos (§3.2) |
| Migration no banco **de dev** | **não executado** — `dev` sequer foi reiniciado (§5.5) |
| Alterar o working tree para simular o commit | **não executado** — a limitação equivalente foi **declarada** em **RS-01** (§6.5) |
| Decidir **S01** (ARQ-02 com R3 + R4 no mesmo arquivo) | **fora do escopo** — segue pendente do Gerente (§8.3) |
| Homologar a **R4** | **fora do escopo** — o documento declara-se **aguardando homologação** (§4.4) |

---

## 2. Item 2 — Estado do Git antes e depois

### 2.1 Identidade do repositório

| Item | Valor |
|---|---|
| Branch | **`main`** |
| HEAD | **`cfd65d23221636064fe47d2b0978030a6fc7f425`** |
| Mensagem do HEAD | `feat(commercial): cria persistencia L2 do B1 (GRAF-COM-B1-F2-09)` |
| Caminhos afetados (`-uall`) | **453** no início da rodada → **454** no fechamento (**+1** = este relatório; nenhum outro caminho apareceu) |
| *Fingerprint* atual (`status -uall \| shasum -a 256`, **sem** este relatório) | **`8f0f33c26491255fbec99aafcbfc4dd9d5b2a1932904dd66f47b67fd2afd1cbb`** |
| *Fingerprint* sem o relatório **CF-02E** | **`e27255ed235083b2f178c180d591396e596cd5575686d0e91a0dfcec2fac8138`** — **idêntico** ao registrado no início da `F3-CF-02E` (§1.1 daquele documento) |
| Índice (*staging*) | **vazio** — `git diff --cached --name-only` → **0** linhas, **antes e depois** desta rodada |

**[FATO] Prova de que nada além do relatório da 02E mudou entre as duas rodadas:** excluindo a linha
`?? docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md`, o `shasum -a 256` do
`git status --porcelain -uall` devolve **exatamente** `e27255ed…c2fac8138`, o *fingerprint* registrado no
início da `F3-CF-02E`. Ou seja: **nem outra frente, nem esta validação**, alteraram qualquer outro caminho do
working tree entre a emissão do manifesto e o fim desta rodada.

### 2.2 Situação dos 16 arquivos no Git

| # | Caminho | Situação |
|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | **`M`** — rastreado: HEAD tem **R2**, working tree tem **R4** |
| 2-6 | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` · `…-02B-relatorio.md` · `…-02C-auditoria.md` · `…-02D-relatorio.md` · `…-02E-manifesto-versionamento.md` | **`??`** (não rastreados) |
| 7-10 | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` · `backend/app/Modules/Commercial/Support/ItemCostCodes.php` · `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` · `backend/tests/Feature/ItemConfigurationServiceTest.php` | **`??`** |
| 11-16 | 5 × `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-*.txt` · `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` | **`??`** |

**[FATO]** **1** arquivo rastreado-modificado + **15** não rastreados = **16**, exatamente o conjunto do
manifesto §8.1/§8.2. Nenhum deles foi tocado nesta rodada (§3.2).

---

## 3. Item 3 — V01 · integridade do manifesto (16 arquivos)

### 3.1 Documentais (commit 1 — 6 arquivos)

| # | Caminho | Sit. | Linhas | Bytes | *mtime* | SHA-256 |
|---|---|---|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | `M` | 2.407 | 203.270 | 05-Nov-2026 13:13:20 | `e3c705aff173c1d1662eaf6ddb757c95e32cf43089eab87a762a04888e50ff90` |
| 2 | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` | `??` | 408 | 34.495 | 05-Nov-2026 13:00:29 | `3ee2fa546d7b63ba4612f6d663962b08977b093292bd08161532f5663cbcfcbc` |
| 3 | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` | `??` | 391 | 34.457 | 05-Nov-2026 15:07:43 | `8ab59a0fc4db9bf117f762ebd19d3101ea917cfde7f1f5715012a728a6b0378b` |
| 4 | `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` | `??` | 402 | 40.213 | 05-Nov-2026 15:24:32 | `66d897f0d20ee0c3910cfc739b0cb063fd622f209f21ac003f755005b82117fa` |
| 5 | `docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md` | `??` | 500 | 26.305 | 05-Nov-2026 15:39:04 | `67603ccdbd5ec5caff9152c39630c39f855bbd4c44839d39b068512020d5df03` |
| 6 | `docs/reports/GRAF-COM-B1-F3-CF-02E-manifesto-versionamento.md` | `??` | 633 | 45.768 | 05-Nov-2026 15:56:14 | `44d5dc1288d102422548734ed0c0da26182dc633ccef06e730ea12b7a4f1e789` |

### 3.2 Código e prova (commit 2 — 10 arquivos)

| # | Caminho | Sit. | Linhas | Bytes | *mtime* | SHA-256 |
|---|---|---|---|---|---|---|
| 7 | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | `??` | 859 | 35.113 | 05-Nov-2026 15:33:12 | `ef7db384897936405e5bb01547d8d1e838f68fd64025d0fcb83bed4fa1f113de` |
| 8 | `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | `??` | 214 | 9.488 | 05-Nov-2026 14:28:28 | `c23449776e8b2f8b4ce9c68a3cd397b5930983298823e98f64ed21546407b26f` |
| 9 | `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` | `??` | 88 | 3.136 | 05-Nov-2026 14:28:44 | `02518171b1612113a6eeb503695b7fbee6a473c4f09c772e6c82814f04c3bc2c` |
| 10 | `backend/tests/Feature/ItemConfigurationServiceTest.php` | `??` | 1.986 | 80.328 | 05-Nov-2026 15:32:07 | `e0b721fe7261d511dc6fbcf413ff354ed9bd064306fc9bef3bdd7e34d75eec05` |
| 11 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt` | `??` | 31 | 1.012 | 05-Nov-2026 15:06:25 | `fa3aabb2b14ca6956fb4fe63d52f45000ad3e82673ce33f5e745b8d3888028ca` |
| 12 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-testes-direcionados.txt` | `??` | 32 | 1.484 | 05-Nov-2026 15:06:25 | `290de1761519e98fd5eb7084e79d278bf3a61122e5f0eb0f6c2d526d83e8ff56` |
| 13 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-controle-negativo.txt` | `??` | 35 | 2.211 | 05-Nov-2026 15:06:25 | `60b4938f74e53f0b163d9a443a79dd4ae14fcb9d12f9b29c2221357b172d12ed` |
| 14 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-lint.txt` | `??` | 6 | 387 | 05-Nov-2026 15:06:25 | `2c90d95df028ce30880da776317bbafd064ae6aa3f25cd8536178254768dbc8c` |
| 15 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-varredura-codigos.txt` | `??` | 24 | 1.509 | 05-Nov-2026 15:06:30 | `eab65ec8c730b4a52a41a3ebc05d21fcb04fde6f33b3b2624bf64fbac5612088` |
| 16 | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` | `??` | 344 | 11.253 | 05-Nov-2026 15:34:41 | `4604456e9098191d08762f53b1cddc181fc6eb666e25478ab30496eb5f4a40d8` |

### 3.3 Resultado do eixo V01

| Verificação | Resultado |
|---|---|
| Os 16 caminhos existem | **sim — 16/16** |
| Tamanho e linhas batem com o manifesto §8 | **sim** — as contagens da §8.2 (`859`, `214`, `88`, `1.986`, `1.012 B`, `1.484 B`, `2.211 B`, `387 B`, `1.509 B`, `11.253 B`) conferem **exatamente** |
| Situação Git coerente com a §8 | **sim** — `ARQ-02` = `M`; os outros **15** = `??` |
| *mtime* anterior a esta rodada | **sim** — a janela dos 16 é **05-Nov-2026 13:00:29 → 15:56:14**; nenhum foi escrito durante a validação |
| Arquivo de outra frente no manifesto | **nenhum** (§7.1) |
| Migration, `frontend/` ou dependência no manifesto | **nenhum** (§7.1, §7.2) |

**[INFERÊNCIA]** O manifesto está **íntegro e congelado**: os *mtime* são todos anteriores ao início desta
rodada e os SHA-256 acima são o **estado validado** — qualquer alteração posterior quebra esta tabela e
invalida a validação (é o que o check 3 da §6.5 do manifesto detecta com `git diff <caminho>` vazio).

---

## 4. Item 4 — V02 · integridade do contrato (ARQ-02 R3 + R4)

### 4.1 Catálogo de códigos × tabela §11.1

O catálogo (`ItemCostCodes::CODES`) foi **carregado em PHP** e comparado com a tabela **§11.1** extraída da
ARQ-02, código a código:

| Verificação | Resultado |
|---|---|
| Códigos no catálogo / `status` / mensagens definidos | **16 / 16 / 16** (e **6** com parâmetros obrigatórios) |
| Códigos únicos em §11.1 | **16** |
| **Mesmo conjunto** (catálogo × §11.1) | **SIM** — `faltam_no_catalogo = -`, `sobram_no_catalogo = -` |
| Mensagens com trecho ausente em §11.1 | **0 de 16** |
| `status` divergentes (documento × catálogo) | **0 de 16** |

| Código | §11.1 | Catálogo | Situação |
|---|---|---|---|
| `configuration.item_not_found` | 404 | 404 | **OK** |
| `configuration.item_without_active_version` | 422 | 422 | **OK** |
| **`configuration.item_multiple_active_versions`** | **422** | **422** | **OK** |
| `configuration.required_choice_missing` | 422 | 422 | **OK** |
| `configuration.choice_type_mismatch` | 422 | 422 | **OK** |
| `configuration.choice_foreign_option` | 422 | 422 | **OK** |
| `configuration.choice_foreign_attribute` | 422 | 422 | **OK** |
| `configuration.measure_missing` | 422 | 422 | **OK** |
| `configuration.not_found` | 404 | 404 | **OK** |
| `configuration.locked` | 409 | 409 | **OK** |
| `configuration.rule_effect_unsupported` | 422 | 422 | **OK** |
| `configuration.rule_target_foreign` | 422 | 422 | **OK** |
| `configuration.rule_condition_invalid` | 422 | 422 | **OK** |
| `configuration.rule_conflict` | **409** | **409** | **OK** |
| `configuration.rule_money_forbidden` | 422 | 422 | **OK** |
| `configuration.rule_precedence_duplicated` | 422 | 422 | **OK** |

**[FATO]** O envelope §11.3 é produzido por `ItemConfigurationException::render()`
(`ItemConfigurationException.php:80-87`): `message` + **`code` aditivo** + `errors` ancorado em
`errors.<campo>`, com o `status` vindo de `ItemCostCodes::status($code)`. **404/409/422** preservados.

### 4.2 O item específico da R4 (linha 16 de §8.2)

| Verificação | Resultado |
|---|---|
| `configuration.item_multiple_active_versions` em §11.1 | **1** ocorrência |
| Mesma string em §8.2 linha 16 | **2** ocorrências (código e mensagem), conjunto **idêntico** ao do catálogo |
| `status` da R4 | **422** (esperado 422) — **OK** |
| Mensagem | **literal e idêntica** nas três fontes (§8.2, §11.1, `ItemCostCodes`): *“O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo.”* |
| Campo ancorado | `errors.catalog_item_id` (sem parâmetros obrigatórios) |
| Camada | **L2** (serviço), coerente com §8.2 |

### 4.3 Onde R3 e R4 estão no documento

| Item | Local | Conteúdo verificado |
|---|---|---|
| **R3** | tabela de revisão, **linha 113** | **5** itens — `I-13`…`I-17` (escopos por **migration** em `migrations-core`; §9.6 sem `CoreModuleSeeder`; `route = NULL` em M-A; §10.1 sem seeder; gate de F3 por `D-B1-07`), com **§17.1** novo; estado *“Substituída pela R4”* |
| **R4** | tabela de revisão, **linha 114** | **3** itens — `I-18` (linha 16 de §8.2 + §11.1, mesma string/HTTP/camada), `I-19` (**sem seleção automática** de versão), `I-20` (**índice não único** `technical_sheets_company_item_index`, sem migration); com **§17.2** novo; estado **“Vigente”** |
| Rastreabilidade | §17.1 / §17.2 | presentes e coerentes com `I-13`…`I-20` |

**[FATO]** Fora dos 16 arquivos do manifesto, **nenhum** código emite `item_multiple_active_versions` além do
serviço entregue (`grep` no catálogo e no serviço): o erro **nasce** com a R4 e **não existe** no HEAD — é
exatamente o motivo do impedimento **S01** (§8.3) e do achado **A07** da auditoria 02C.

### 4.4 Estado de homologação da R4 — registrado separadamente

**[FATO]** O documento **declara-se não homologado**: `GRAF-COM-B1-ARQ-02.md:19` (tabela de controle do §0)
traz

> **Estado** | **AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R4)** — `D-B1-01`…`D-B1-09` **aprovadas** e já
> incorporadas; `D-B1-10`, `D-B1-11` e `D-B1-12` (§15.2) seguem **pendentes** e **não** bloqueiam F1–F4
> (§10.3). **Nenhuma** fase (F1–F7) começa sem a homologação desta revisão **e** a autorização específica
> do Gerente para a fase (§10.3)

Portanto: o **estado documental está atualizado** (não é o caso de “estado não atualizado”) e a R4 permanece
**sem homologação formal**. Versioná-la **não** a homologa — o commit registra um contrato **vigente por
decisão de engenharia**, pendente de aceite, exatamente como já ocorreu com a **R2** em `be65f6c`. É o risco
**R05** do manifesto, aqui reafirmado como **RS-03** (§9).

---

## 5. Item 5 — V03 · execução (lint + direcionado + suíte oficial)

### 5.1 Lint

```
No syntax errors detected in app/Modules/Commercial/Services/ItemConfigurationService.php
No syntax errors detected in app/Modules/Commercial/Support/ItemCostCodes.php
No syntax errors detected in app/Modules/Commercial/Support/ItemConfigurationException.php
No syntax errors detected in tests/Feature/ItemConfigurationServiceTest.php
```

**[FATO]** `php -l` **limpo nos 4 arquivos** — os 3 de produto e o de teste.

### 5.2 PHPUnit direcionado

Comando (dentro do runtime oficial, mesma rede/mounts do `RUN()` da suíte — script que replica o `RUN()`,
com `--env-file` das credenciais de teste e `APP_ENV=testing`):

```
./vendor/bin/phpunit --colors=never tests/Feature/ItemConfigurationServiceTest.php
```

| Item | Valor |
|---|---|
| Runtime | **PHP 8.3.33** · **PHPUnit 11.5.55** · config `/var/www/html/phpunit.xml` |
| Resultado | `24 / 24 (100%)` — **OK (24 tests, 590 assertions)** |
| Tempo / memória | 1,397 s · 38,00 MB |
| Exit code | **0** |

**[FATO]** Bate **exatamente** com o declarado pela 02D (24 cenários / 590 asserções) e com a evidência
`f3cf02b-testes-direcionados.txt`.

### 5.3 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

| Suíte | Resultado | Duração |
|---|---|---|
| `unit` | `EXIT=0` — **OK (31 tests, 409 assertions)** | 2 s |
| `feature` | `EXIT=0` — **OK (273 tests, 4.666 assertions)** | 16 s |
| `full` | `EXIT=0` — **OK (304 tests, 5.075 assertions)** | 16 s |
| Agregado | **`steps_failed=0 suite_exit=0 suites_ran=1`** | — |

**[FATO] Não-regressão por comparação de execuções:**

| Linha de base | unit | feature | full |
|---|---|---|---|
| **CF-02B** (evidência, antes de A01–A04) | 31 / 409 | **267 / 4.492** | **298 / 4.901** |
| **CF-02D** (execução da entrega anterior) | 31 / 409 | 273 / 4.666 | 304 / 5.075 |
| **CF-02F** (esta rodada) | 31 / 409 | **273 / 4.666** | **304 / 5.075** |

**[INFERÊNCIA]** Os três números são **idênticos** aos da 02D e **estritamente acima** da base CF-02B
(+6 testes / +174 asserções em `feature`, +6 / +174 em `full`, herdados das correções A01–A04): **nenhuma
regressão** e nenhum teste novo de outra frente entrou na conta entre as duas medições.

### 5.4 Prova de isolamento do ambiente de testes (`run-suites.sh verify`)

| # | Prova | Resultado |
|---|---|---|
| 1 | Portas publicadas pelo MySQL de testes | **nenhuma** (`docker port` vazio; `PortBindings={}`) |
| 2 | Redes do MySQL de testes | **apenas** `gpros_grafica_tests_network` |
| 3 | Natureza da rede | **`internal=true`** — sem rota para a internet |
| 4 | Membros da rede | **`gpros_grafica_tests_mysql`** e mais ninguém |
| 5 | Containers persistentes na rede de testes | **nenhum** |
| 6 | Volume | **exclusivo** `gpros_grafica_tests_mysql_data` (label `gpros-grafica-tests`) |
| 7 | Backend de dev na rede de testes | **ausente** (`gpros_grafica_backend` não está na rede; nada foi alterado) |

Exit: **0** — `steps_failed=0 suite_exit=0`.

### 5.5 Banco de testes: *snapshot* antes × depois

| Item | Antes | Depois |
|---|---|---|
| Schema | `gpros_grafica_tests` (container `gpros_grafica_tests_mysql`) | idem |
| Migrations aplicadas | **103** (batches 13→5, 12→2, 11→1, 10→1) | **103** (idem) |
| Resíduos de teste (`cf02%` e correlatos) | **nenhum** | **nenhum** |
| `diff` do *snapshot* (contagens, somas, `MAX(updated_at)`, tabelas) | — | **idêntico**, fora a linha de carimbo de tempo (`sha256` pós-execução `4d4f5a41…8ac8edb`) |
| Command-and-control | — | **nenhuma** escrita persistente: `DatabaseTransactions` + rollback |

**[FATO] O banco de dev não foi tocado:** `gpros_grafica_dev_mysql` segue `running` / `healthy` com
`StartedAt = 2026-11-04T12:50:26Z` — **anterior** a esta rodada, logo **não** houve reinício, e **nenhuma**
conexão foi aberta contra ele; **nenhuma** migration rodou em `dev` (aplicar migration é ato de *deploy*, não
de validação).

### 5.6 Resultado do eixo V03

**Verde em todos os degraus**: lint **4/4** limpos · direcionado **24/590** · suíte oficial **31/409 ·
273/4.666 · 304/5.075** com `steps_failed=0` · isolamento **7/7** · banco de testes **imutável**.

---

## 6. Item 6 — V04 · equivalência `HEAD + 16 arquivos`

O objetivo é responder: **se os 16 arquivos fossem commitados sobre `cfd65d2`, o conjunto funcionaria?**
Como a SPEC **proíbe** alterar o working tree para simular o commit, a resposta foi construída por
**resolução exaustiva contra o HEAD** — e a limitação está declarada em **§6.5**.

### 6.1 Resolução de classes (`git cat-file -e HEAD:<caminho>`)

Método: extrair todo `use` dos **4** arquivos PHP, mapear `App\` → `backend/app/`, `Tests\` →
`backend/tests/`, e testar a existência do caminho **no HEAD** (não no disco).

| Resultado | Quantidade |
|---|---|
| Referências analisadas | **39** |
| Resolvem **no HEAD** | **20** |
| São **da própria entrega** (os 3 arquivos novos) | **5** |
| **Framework / interno** (`Illuminate\*`, `InvalidArgumentException`) | **14** |
| **Ausentes** | **0** |

Classes externas resolvidas no HEAD: `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`,
`CatalogCategory`, `QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `TechnicalSheet`,
`TechnicalSheetVersion`, `Company`, `User`, `UserCompanyAccess`, `Group`, `AuditLogService`,
`Tests\TestCase` — **14** distintas, **todas** presentes em `cfd65d2`.

**[FATO]** O teste **não** depende de `tests/Support/VerifiesCompanyIsolation.php` nem de qualquer helper
criado por outra frente (o `use` de suporte no teste é apenas `Tests\TestCase` + `DatabaseTransactions`):
ele monta a própria *fixture* (`Company`, `Group`, `UserCompanyAccess`, permissões) dentro do arquivo.

### 6.2 Compatibilidade com o `AuditLogService` **do HEAD**

O serviço de configuração injeta `AuditLogService` e o chama em **3** pontos (`create`, `update`, `archive`).
Cada chamada usa **exatamente 8 argumentos posicionais** (`ItemConfigurationService.php:162-171`,
`:295-304`, `:346-355`), sem `origin`:

| Fonte | Assinatura de `log()` | Chamada de 8 argumentos |
|---|---|---|
| **HEAD** (`cfd65d2`) | 8 parâmetros, `$origin` fixo em `'api'` | **compatível** |
| **Working tree** (alteração **B0.1** de outra frente) | 8 parâmetros **+ `string $origin = self::ORIGIN_API`** no fim | **compatível** (parâmetro opcional) |

**[FATO]** `git diff HEAD -- backend/app/Services/Audit/AuditLogService.php` é **estritamente aditivo**
(constante `ORIGIN_API` + parâmetro opcional + `'origin' => $origin` no *insert*). Conclusão: o conjunto dos
16 arquivos **não depende** da alteração de terceiros e **também não a exige** — os dois estados (HEAD e
working tree) produzem o **mesmo** comportamento para essas chamadas (`origin = 'api'`).

### 6.3 Dependências de banco

| Verificação | Resultado |
|---|---|
| Colunas de `quote_item_configurations` exigidas | **10/10** no HEAD — `company_id`, `catalog_item_id`, `technical_sheet_version_id`, `status`, `width_m`, `height_m`, `linked_to_quote_item`, `created_by`, `updated_by`, `archived_at` |
| Colunas de `quote_item_configuration_choices` exigidas | **6/6** no HEAD — `quote_item_configuration_id`, `catalog_item_attribute_id`, `catalog_attribute_option_id`, `value_text`, `value_number`, `value_boolean` (mais `company_id`) |
| Tabelas com migration **no HEAD** | **3/3** — `2026_11_05_120000_create_quote_item_configurations_table.php`, `…120100_…choices_table.php`, `…120400_create_quote_item_cost_snapshots_table.php` |
| Migrations novas exigidas pela entrega | **nenhuma** |
| `migrations-core` no HEAD × working tree | **101 × 103** — as **2** diferenças são `2026_11_04_120000_*` e `…120100_*`, **não rastreadas** e de **outra frente** (F3-SC), **fora** do manifesto |
| Migrations aplicadas no banco de testes | **103** = **101** do HEAD **+ 2** da F3-SC (§5.5) |

**[INFERÊNCIA]** O schema necessário ao conjunto **já está inteiro no HEAD**: commitar os 16 arquivos não
exige migration, e o banco de testes contém **todas** as 101 migrations versionadas (as 2 extras **não**
criam nem alteram nenhuma das 3 tabelas do núcleo — são escopos de permissão e concessões).

### 6.4 Superfície de acionamento

| Verificação | Resultado |
|---|---|
| Chamadores de `ItemConfigurationService` fora do teste | **0** — `grep -rn 'ItemConfigurationService' --include='*.php' backend/` sem resultado |
| Controller / rota que exponha o serviço | **nenhum** (`grep 'ItemConfiguration'` em `backend/routes` e `backend/app/Modules/Commercial/Controllers` → vazio) |
| Efeito de commitá-lo | **nenhum** efeito em produção nesta fase: a classe é **dormente** (sem registro no container, sem rota, sem gate) |

### 6.5 Limitação declarada (RS-01)

**[FATO]** A prova **executável** de `HEAD + 16` **não foi realizada** — ela exigiria um *checkout* limpo
(ou `worktree`) com os 16 arquivos aplicados, o que **altera o estado do repositório**, está **proibido** por
esta SPEC e pelo próprio manifesto (§6.6, **L-01**). O que foi provado é **estático**:

1. **0** dependências ausentes no HEAD (**39/39** referências resolvidas — §6.1);
2. **0** dependências de banco ausentes (**16/16** colunas, **3/3** tabelas — §6.3);
3. **0** dependências de alterações de terceiros (**8** argumentos em `log()`; diff **aditivo** — §6.2);
4. **0** chamadores/rotas que mudem de comportamento (§6.4);
5. lint **limpo** e **24/590** testes verdes no estado atual (§5.1–§5.2).

**[RECOMENDAÇÃO]** Se o Gerente quiser a prova executável, o caminho **seguro** é: `git commit` dos 16
arquivos (depois de **S01**) e, **no commit**, rodar `infrastructure/tests/run-suites.sh suites` sobre o
estado commitado — sem tocar no working tree das outras frentes.

---

## 7. Item 7 — V05 · fronteira de escopo, exclusões e separabilidade

### 7.1 Exclusões obrigatórias — conferidas nos 16 caminhos

| Verificação | Comando | Resultado |
|---|---|---|
| `frontend/` no manifesto | `grep -c 'frontend/' <manifesto>` | **0** |
| Migrations no manifesto | `grep -c 'migrations' <manifesto>` | **0** |
| `AuditLogService.php` no manifesto | `grep -c 'AuditLogService' <manifesto>` | **0** |
| `AGENTS.md` no manifesto | `grep -c 'AGENTS.md' <manifesto>` | **0** |
| Conjunto do manifesto | contagem | **16** = **6** documentais + **10** de código/prova |

**[FATO]** Nenhum arquivo das frentes vizinhas entrou: as **2** migrations de provisionamento (F3-SC), o
`AuditLogService` (B0.1), o `frontend/**` (UX-03/R13), `tests/Support/VerifiesCompanyIsolation.php` e o
`AGENTS.md` permanecem **fora** — exatamente a lista de exclusão da §8.3 do manifesto.

### 7.2 Evidências ignoradas

| Verificação | Resultado |
|---|---|
| `*.log` em `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/` no disco | **8** |
| `*.log` **ignorados** por `git check-ignore` | **8/8** — regra `.gitignore:62: *.log` |
| `*.log` no manifesto | **0** — só `.php` e `.txt` entram |
| Risco | **[RECOMENDAÇÃO]** conferir `git diff --cached --name-only \| grep -c '\.log$'` → **0** antes do commit (check 7 da §6.5 do manifesto) |

### 7.3 Separatibilidade dos dois commits

| Commit | Conteúdo | Depende do outro? | Observação |
|---|---|---|---|
| **1º — documental (6)** | `ARQ-02` (**R3+R4**) + relatórios **CF-02**, **02B**, **02C**, **02D** + manifesto **02E** | **não** para ser aplicado — é só documentação | **bloqueado** por **S01**: a ARQ-02 leva **R3** (F3-SC) **e** R4 no mesmo arquivo; sem decisão, resta a opção **B** (5 relatórios, sem ARQ-02) |
| **2º — código + prova (10)** | **4** PHP + **5** evidências `.txt` + `f3cf02d-concorrencia.php` | **não** — §6.1 a §6.4 mostram que o código é **auto-suficiente** sobre `cfd65d2` | pode ser aplicado sozinho; a referência à R4 fica **documental** até o 1º commit |

**[INFERÊNCIA]** Os dois commits são **tecnicamente independentes** e **reversíveis em separado** — é o que
a §6.1 do manifesto chama de “separação por natureza”. A ordem **recomendada** (contrato antes do código)
preserva a regra de que **código não nasce órfão de contrato** (achado **A07**).

### 7.4 Checks de integridade a executar **no momento** do commit (checks 1–7; o 8 já foi executado — §10.5)

| # | Check | Critério |
|---|---|---|
| 1 | `git status --porcelain` | só os caminhos do manifesto preparados |
| 2 | `git diff --cached --name-only` | conjunto **idêntico** à §8 do manifesto (após decisão de **S01**) |
| 3 | `git diff -- <caminho>` para cada um dos 16 | saída **vazia** (sem preparação parcial) |
| 4 | `git diff --cached --name-only \| grep -E '^(frontend/\|backend/database/\|AGENTS\.md\|backend/app/Services/Audit/)'` | **nenhum** resultado |
| 5 | `php -l` nos 4 PHP | “No syntax errors detected” (**já verde** — §5.1) |
| 6 | `./vendor/bin/phpunit tests/Feature/ItemConfigurationServiceTest.php` | **24 verdes** (**já verde** — §5.2) |
| 7 | `git diff --cached --name-only \| grep -c '\.log$'` | **0** |
| 8 | **novo** — SHA-256 dos 16 × tabela da §3 | **idêntico** — **já executado** ao fim desta redação: **16/16 `OK`**, **0 `DIFF`** (§10.5); repetir antes de cada `git add` |

**[RECOMENDAÇÃO]** O check **8** desta tabela é a contribuição desta validação ao protocolo do manifesto: a
§3.1/§3.2 fixa o **estado validado** por hash, e o *fingerprint* da §2.1 (`8f0f33c…`) detecta contaminação
global antes do `git add`.

---

## 8. Item 8 — Rastreabilidade documental e impedimentos herdados

### 8.1 Cadeia de documentos

| Documento | Cita | Situação |
|---|---|---|
| `GRAF-COM-B1-F3-CF-02-relatorio.md` | CF-02 | antecessor (STOP resolvido pela **R4**) |
| `…-02B-relatorio.md` | CF-02, **CF-02A**, 02B | entrega do núcleo |
| `…-02C-auditoria.md` | 02B, 02C | auditoria independente (origem de **A01–A04**) |
| `…-02D-relatorio.md` | 02B, 02C, 02D | correções **C01–C04** |
| `…-02E-manifesto-versionamento.md` | CF-02, 02A, 02B, 02C, 02D, 02E | manifesto dos **16** |

**[INFERÊNCIA]** A cadeia está **completa de ponta a ponta** para o que está no repositório: cada documento
cite o anterior e o manifesto fecha o conjunto.

### 8.2 A lacuna da **CF-02A** (herdada, não criada aqui)

**[FATO]** A SPEC `GRAF-COM-B1-F3-CF-02A` — origem da **R4** — **não existe** como arquivo em `docs/`
(`grep -rln 'F3-CF-02A' docs/` devolve apenas a ARQ-02 e o relatório 02B; não há `*CF-02A*` em
`docs/reports/`). O lastro da R4 é o próprio **§17.2** do documento. É exatamente o risco **R05** do
manifesto, reafirmado como **RS-05** (§9).

### 8.3 Impedimento **S01** — segue **aberto**

**[FATO]** `GRAF-COM-B1-ARQ-02.md` é **um só arquivo** que carrega **R3** (F3-SC) e **R4** (F3-CF-02A)
entrelaçadas. Versionar a R4 **implica** versionar a R3 (11 hunks mistos, conforme §4 da 02E).

| Opção | Consequência | Situação |
|---|---|---|
| **A** — commit documental com **R3+R4** | contrato íntegro; declara no commit que a R3 vem de `GRAF-COM-B1-F3-03`/F3-SC | **recomendada** pela 02E; **sem decisão** |
| **B** — excluir a ARQ-02 do commit | 5 relatórios sem contrato; **A07** (código implementando erro inexistente no contrato versionado) assume-se por escrito | alternativa aceitável |
| **C** — acoplar as migrations M-A/M-B | arrasta migration e testes de outra frente | **descartada** |

**[RECOMENDAÇÃO]** Esta validação **não** decide **S01**: ela apenas confirma que **nada do que foi validado
muda** com a escolha — os **10** arquivos de código/prova são independentes (§7.3) e a R3 **não** é
referenciada pelo código entregue (nenhum `commercial.configurations`/`commercial.cost_rules` em
`ItemConfigurationService`, `ItemCostCodes` ou `ItemConfigurationException`).

---

## 9. Item 9 — Riscos residuais e pendências

| ID | Risco | Certeza | Efeito | Mitigação / encaminhamento |
|---|---|---|---|---|
| **RS-01** | Equivalência `HEAD + 16` provada **estaticamente**, não por execução (proibido alterar o working tree) | **certa** | a prova executável fica para o pós-commit | §6.1–§6.4 (**39** referências, **16** colunas, **3** tabelas, **0** chamadores) + §6.5; herda **L-01** da 02E |
| **RS-02** | A suíte rodou sobre o **working tree inteiro** (**453** caminhos, ≥ 8 frentes), não sobre `HEAD + 16` | **certa** | o verde global **não isola** o conjunto | nenhuma alteração de terceiros é dependência do conjunto (§6.2, §6.3) e o **direcionado** (24/590) exercita só o núcleo |
| **RS-03** | **R4 sem homologação formal** — a ARQ-02 declara *“AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R4)”* (`:19`) | **certa** | contrato commitado antes do aceite | registrar no commit, como já se fez com a **R2** em `be65f6c` |
| **RS-04** | **S01** aberto (R3 + R4 no mesmo arquivo) | **certa** | impede a **forma** do 1º commit | decisão do Gerente entre **A** (recomendada) e **B** (§8.3) |
| **RS-05** | SPEC **CF-02A** sem espelho no repositório | **certa** | lastro da R4 é o §17.2 | aceitar por escrito (padrão já usado) ou arquivar a SPEC antes |
| **RS-06** | **Este relatório não está nos 16** do manifesto | **certa** | o commit validado ficaria sem o registro da validação | **[RECOMENDAÇÃO]** incluí-lo no **1º commit** (documental), como 7º arquivo — decisão do Gerente |
| **RS-07** | Evidências da 02D majoritariamente `*.log` **ignoradas** | **certa** | prova numérica entra **transcrita** no relatório | herda **L-03** da 02E; o `.php` de concorrência é versionável e está no manifesto |
| **RS-08** | *Fingerprint* pode mudar por ação de outra frente **antes** do commit | **média** | contaminação do índice | checks 1/2/3/8 da §7.4 + SHA-256 da §3 |
| **RS-09** | `item_multiple_active_versions` **sem teste dedicado** de contrato HTTP | **média** | o código é exercitado no serviço, não por HTTP (não há rota nesta fase — §6.4) | não é regressão desta entrega; a cobertura HTTP nasce quando a rota existir (fase seguinte) |

**[INFERÊNCIA]** Nenhum risco é **defeito** do conjunto validado: **RS-01/RS-02** são **limitações de
método**, **RS-03/RS-04/RS-05** são **decisões pendentes do Gerente**, **RS-06/RS-07** são **de
versionamento** e **RS-08** é **operacional**. Nenhum exige correção de código.

---

## 10. Item 10 — Veredito, autorizações e estado final

### 10.1 Matriz de aceite

| # | Critério | Eixo | Situação |
|---|---|---|---|
| 1 | Os 16 arquivos do manifesto existem e estão íntegros (bytes, hashes, *mtimes*) | V01 | **cumprido** — §3 |
| 2 | Nenhum arquivo de outra frente no manifesto | V01/V05 | **cumprido** — §3.3, §7.1 |
| 3 | Catálogo de 16 códigos idêntico à §11.1 (conjunto, `status`, mensagens) | V02 | **cumprido** — §4.1 (**0** divergências) |
| 4 | R4 da ARQ-02 presente e literal (linha 16 de §8.2 + §11.1, `422`) | V02 | **cumprido** — §4.2/§4.3 |
| 5 | R3 e R4 identificadas e rastreadas (§17.1/§17.2) | V02 | **cumprido** — §4.3 |
| 6 | Estado de homologação da R4 registrado | V02 | **cumprido** — §4.4 (**sem homologação formal**) |
| 7 | Lint limpo nos 4 PHP | V03 | **cumprido** — §5.1 |
| 8 | PHPUnit direcionado verde | V03 | **cumprido** — §5.2 (**24/590**) |
| 9 | Suíte oficial verde no banco isolado, sem regressão | V03 | **cumprido** — §5.3 (**31/409 · 273/4.666 · 304/5.075**, `steps_failed=0`) |
| 10 | Isolamento do ambiente de testes provado | V03 | **cumprido** — §5.4 (**7/7**) |
| 11 | Banco de testes sem modificação persistente; `dev` intocado | V03 | **cumprido** — §5.5 |
| 12 | Equivalência `HEAD + 16` avaliada (ou limitação declarada) | V04 | **cumprido com limitação** — §6 (**RS-01**) |
| 13 | Índice vazio, sem `frontend/`, sem migration, sem `AuditLogService`/`AGENTS.md`, sem `*.log` | V05 | **cumprido** — §2.1, §7.1, §7.2 |
| 14 | Separatibilidade dos 2 commits (6 + 10) | V05 | **cumprido** — §7.3 |
| 15 | Nenhum staging, commit, push ou deploy | — | **cumprido** — §10.4 |

### 10.2 Veredito

**`GRAF-COM-B1-F3-CF-02F` — APTO PARA COMMIT, SEM AUTORIZAÇÃO DE COMMIT.**

**[FATO]** Todos os eixos técnicos estão **verdes**: manifesto íntegro (**16/16**, hashes na §3), contrato
íntegro (**16/16** códigos, **0** divergências de `status`, mensagem da R4 literal), lint **limpo**,
direcionado **24/590**, suíte oficial **304/5.075** com `steps_failed=0`, isolamento **7/7** e banco de
testes **imutável**.

**[FATO]** O conjunto é **auto-suficiente sobre `cfd65d2`**: **39/39** referências de classe resolvidas no
HEAD, **16/16** colunas e **3/3** tabelas em migrations do HEAD, **0** dependência da alteração de terceiros
no `AuditLogService`, **0** chamadores — nada exige migration, outra frente ou arquivo fora do manifesto.

**[INFERÊNCIA]** O que **impede** o commit **não** é defeito técnico: é **decisão** — **S01** (R3 + R4 no
mesmo arquivo) e o **aceite formal** da **R4**, hoje **sem homologação** (§4.4). Por isso o veredito é
“**apto para commit**” **e não** “commitado” nem “autorizado a commitar”.

### 10.3 Decisões que aguardam o Gerente

| # | Decisão | Padrão recomendado |
|---|---|---|
| 1 | **S01** — opção **A** (commit documental com ARQ-02 **R3+R4**) ou **B** (5 relatórios, sem ARQ-02) | **A** |
| 2 | Incluir **este relatório (02F)** no 1º commit (**RS-06**) | **sim** |
| 3 | Aceitar a **R4 sem homologação** e a **CF-02A sem espelho** (**RS-03/RS-05**), registrando no commit | **sim**, com registro explícito |
| 4 | Autorizar a execução dos **8 checks** da §7.4 **imediatamente antes** de cada `git add` | **sim** |

### 10.4 Estado final do Git

| Item | Antes desta rodada | Depois |
|---|---|---|
| Branch | `main` | **`main`** |
| HEAD | `cfd65d23221636064fe47d2b0978030a6fc7f425` | **`cfd65d2…`** (inalterado) |
| Índice (*staging*) | vazio (**0**) | **vazio (0)** |
| Caminhos no working tree (`-uall`) | **453** | **454** — a única diferença é **este relatório** |
| *Fingerprint* sem este relatório | `8f0f33c2…2afd1cbb` | **`8f0f33c2…2afd1cbb`** (idêntico) |
| SHA-256 dos 16 | §3 | **inalterados** |
| Deploy / build / migration | — | **nenhum** |

**[FATO — ausência de operações proibidas]** Nesta rodada **não** foram executados `git add`, `git commit`,
`git push`, `git reset`, `git clean`, `git stash`, `git checkout` nem `git restore`; **nenhuma** migration foi
executada (em `dev` ou em qualquer outro banco); **nenhum** arquivo dos 16 foi alterado; **nenhum** build,
**nenhum** deploy. O único arquivo criado é este relatório.

### 10.5 Check 8 da §7.4 — **executado** ao final desta redação

O check de hash foi antecipado (é o único do bloco que **não** depende de `git add`) para provar que a
redação deste relatório **não** tocou no conjunto:

```
$ REPORT=docs/reports/GRAF-COM-B1-F3-CF-02F-validacao-pre-commit.md
$ paste <(sed -n '146,166p' "$REPORT" | grep -oE '`(docs|backend)/[^`]+\.(md|php|txt)`' | tr -d '`') \
        <(sed -n '146,166p' "$REPORT" | grep -oE '`[0-9a-f]{64}`' | tr -d '`') \
  | while IFS=$'\t' read -r p e; do
      a=$(shasum -a 256 "$p" | awk '{print $1}')
      [ "$a" = "$e" ] && echo "OK   $p" || echo "DIFF $p expected=$e actual=$a"
    done
```

| Resultado | Valor |
|---|---|
| Pares (caminho, hash) lidos da §3 | **16** |
| `OK` | **16** |
| `DIFF` | **0** |
| Conclusão | os **16** arquivos estão **byte a byte** no estado validado |

**[FATO — autocorreção da §3.2]** A primeira execução do check encontrou **4** linhas com caminho
**abreviado** (`…/f3cf02b-*`) na tabela da §3.2, o que tornava o check **não reproduzível** por terceiros.
As **4** linhas foram **expandidas para o caminho completo** (os hashes **não** mudaram) — nenhuma linha do
conjunto foi reescrita, só a forma de apresentação do caminho. Registro o episódio porque ele é a única
alteração feita no documento **depois** da coleta de evidências, e ela é **de forma**, não de conteúdo.

**[RECOMENDAÇÃO]** Rodar o mesmo bloco **imediatamente antes** de cada `git add`: qualquer `DIFF` significa
que uma frente vizinha alterou um arquivo do conjunto depois desta validação, e a validação precisa ser
refeita (não apenas o relatório atualizado).

---

**[RECOMENDAÇÃO] Encaminhamento:** (1) Gerente decide **S01** e aceita a **R4**; (2) Engenharia roda os
**8** checks da §7.4; (3) **1º commit** documental (**6** + este relatório = 7, se autorizado) e **2º commit**
código + prova (**10**), com as mensagens da §6.4 do manifesto; (4) pós-commit, reexecutar
`infrastructure/tests/run-suites.sh suites` **sobre o estado commitado** para converter **RS-01** em prova
executável.

---

*Relatório R0 de `GRAF-COM-B1-F3-CF-02F` — emitido em 2026-11-05. Validação **somente leitura sobre o
produto**: nenhum staging, commit, push, deploy, migration (`dev`), build ou alteração dos 16 arquivos foi
executado. As execuções de teste ocorreram exclusivamente no **banco isolado de testes**
(`gpros_grafica_tests`), com `rollback` e *snapshot* idêntico antes/depois.*
