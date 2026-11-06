# GRAF-COM-B1-F3-SC-R15-DOC01 — consolidação documental das evidências R15/FIX01

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R15-DOC01
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `cd88134d885fcaa83ca31ef4c6ff88b397f3d7f6` · **Commit nesta rodada:** não · **Push/deploy/build:** não
**Tipo de entrega:** **exclusivamente documental** — sanitização de evidências, correção de divergências dos dois relatórios da R15 e manifesto de commit. **Nenhum** arquivo de produto, teste, migration, seeder, dependência, configuração ou `frontend/` foi alterado.

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Consolidar com segurança as evidências e os relatórios da R15/FIX01: **remover credenciais** dos artefatos que serão versionados, **corrigir as divergências documentais** e entregar o **manifesto exato** do commit isolado |
| Escopo | `docs/reports/GRAF-COM-B1-F3-SC-R15-relatorio.md` · `docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md` · `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/` · `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/` · `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/` (nova) |
| Arquivos criados | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.sanitized.json` (98.509 bytes) · `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json` (100.619 bytes) · `docs/reports/GRAF-COM-B1-F3-SC-R15-DOC01/{sanitizacao-sha.txt, manifesto-candidatos.txt, consistencia-relatorio-evidencia.txt}` · este relatório |
| Arquivos alterados | os **dois** relatórios da R15 (correções de §0/§3.4/§7/§8/§9/§10 + §11 nova) |
| Arquivos de produto alterados | **nenhum** (`git diff --stat -- backend frontend` mede **13** arquivos, todos com mtime de **26-out a 3-nov**, anteriores a esta fase — §7.1) |
| Migration / seeder / schema / dependência | **não** |
| Banco de dados | **não** consultado (nem `dev`, nem testes) — a fase é documental |
| Suíte / build / `tsc` | **não executados** — nada executável mudou |
| Segredos removidos | **18** ocorrências de `password` (9 + 9) substituídas por `<REDACTED_BY_R15_DOC01>` nas cópias versionáveis |
| Veredito | **CONCLUÍDO (DOC01)** com **STOP** para homologação — manifestos e política de retenção registrados; seção §8 |

## §1 — Objetivo, escopo e limites

### 1.1 O que foi pedido

1. **Sanitizar** as evidências de QA da R15/FIX01 — nenhuma credencial pode entrar no versionamento.
2. **Corrigir divergências** entre relatórios e realidade medida (referência ao arquivo bruto, manifesto,
   mensagem de erro implementada, mensagem de commit executada, status final e pendências).
3. **Entregar o manifesto** dos arquivos que compõem o commit isolado da fase, com proposta de mensagem.
4. **Não** commitar, **não** alterar código de produto, **não** criar migration, **não** tocar `frontend/`.

### 1.2 O que foi feito, em ordem

| # | Passo | Resultado |
| --- | --- | --- |
| 1 | Varredura de segredos em **todos** os artefatos das duas pastas de evidência | 1 achado real: `password` no corpo de `apiCalls[]` dos dois `r15-qa.json` |
| 2 | Prova de que as senhas **não são reutilizadas** fora da stack descartável | 2 senhas distintas, ambas ausentes do restante do repositório → **sem STOP** |
| 3 | Prova de round-trip de serialização (`JSON.stringify(…, null, 2)`) | **byte a byte idêntico** → sanitizar não altera cenários |
| 4 | Geração das cópias sanitizadas + prova de preservação estrutural | `9` substituições por arquivo, estrutura idêntica, `0` segredos remanescentes |
| 5 | Blindagem local contra versionamento acidental do bruto | `.git/info/exclude` (**não versionado**) com os dois caminhos |
| 6 | Correção dos 6 pontos divergentes nos dois relatórios | §6 |
| 7 | Manifesto + consistência relatório↔evidência | §5 e §7.2 |

### 1.3 O que **não** foi feito (limites explícitos)

- **Nenhum** commit, `git add`, `push`, deploy ou build — o índice permanece **vazio**.
- **Nenhum** arquivo de código de produto, teste, migration, seeder, dependência ou `frontend/` tocado.
- **Nenhum** resultado de teste, asserção, captura, tempo ou número de suíte foi **reescrito**: os valores
  de R0 continuam como medidos, e o status pós-`FIX01` foi **acrescentado** (não substituiu o histórico).
- **Nenhum** valor de senha é reproduzido neste relatório ou nas evidências versionadas.
- A `GRAF-COM-B1-F3-SC-R15-DOC01` não decidiu produto: `O-R15-01`/`O-R15-02` seguem como observações.

## §2 — Pré-condições verificadas antes de tocar em qualquer arquivo

| # | Pré-condição | Medido |
| --- | --- | --- |
| 1 | Branch esperada | `main` |
| 2 | `HEAD` | `cd88134d885fcaa83ca31ef4c6ff88b397f3d7f6` — `fix(permissions): corrige contrato da matriz de perfis (GRAF-COM-B1-F3-SC-R15-FIX01)` |
| 3 | Índice de staging **vazio** | `git diff --cached --name-only` → **0** linhas |
| 4 | *Working tree* com entradas não commitadas | **198** no início da fase (**184** `??` em bloco + **14** `M`), herdadas de entregas anteriores |
| 5 | Estado de rastreamento do FIX01 | no **início da fase**, relatório + 22 artefatos **já no HEAD** (commit `cd88134d`, 29 arquivos); nesta fase o relatório passou a `M` |
| 6 | Estado de rastreamento da R15 | **nada** da R15 no HEAD — relatório e pasta inteira **não rastreados** |
| 7 | Integridade dos brutos antes da sanitização | `3abe5214…64e2` (R15, 97.868 bytes) · `8eddd3e4…59fb` (FIX01, 99.978 bytes) |

> A assimetria do item 5 × item 6 é a razão de o manifesto (§5) incluir **a R15 inteira** e, do FIX01,
> **apenas** a cópia sanitizada.

## §3 — Varredura de segredos

### 3.1 Método

Varredura de **49** arquivos (24 na pasta R15, 25 na pasta FIX01) — inclui as duas cópias sanitizadas;
antes da sanitização eram **47** (23 + 24), todas igualmente varridas. Expressões procuradas:

| Categoria | Padrão |
| --- | --- |
| Senha literal | `"password" \| "senha" \| "passwd"` seguido de `:` e valor entre aspas |
| JWT | `eyJ[A-Za-z0-9_-]{10,}` |
| Cabeçalho de autorização | `Bearer <valor>` · `"Authorization"` · `"Cookie"` / `Set-Cookie` |
| Chave privada | `-----BEGIN … PRIVATE KEY-----` |
| Credencial de nuvem | `AKIA[0-9A-Z]{16}` |
| URI com credencial | `esquema://credencial@host` (usuário e senha embutidos) |

### 3.2 Achados

| Achado | Onde | Quantidade | Classificação |
| --- | --- | --- | --- |
| `password` no corpo das requisições de login | `apiCalls[].body` dos **dois** `r15-qa.json` (`.step = boot`, `R15-01`, `R15-06…R15-09`, `logout:*`) | **9** por arquivo (**18** no total) | **credencial de teste real** — tratada nesta fase |
| `Bearer` / `Authorization` / `Cookie` / `Set-Cookie` | — | **0** | as respostas do driver não guardam cabeçalhos |
| JWT | — | **0** | nenhum token em claro |
| Chave privada / `AKIA` / URI com credencial | — | **0** | — |
| `password` em `docker-compose.r15.yml` | variáveis `${VAR:?}` e `env_file` | **0** literais | referência a ambiente |
| `password` em `fixtures.php` | leitura de variável de ambiente + `Hash::make()` | **0** literais | sem valor no arquivo |
| “senha” em textos/relatórios | `desenha`, `desenho` | **0** reais | falso positivo lexical |

O corpo de login tem exatamente três chaves — `email`, `password`, `company_id` —, então a sanitização
pôde ser **cirúrgica**: só o valor de `password` foi substituído, preservando `email` (que é dado de
fixture documentado nos relatórios) e `company_id` (necessário para reproduzir o isolamento multiempresa).

### 3.3 Teste de reuso — a senha aparece em outro lugar?

| Verificação | Resultado |
| --- | --- |
| Senhas distintas nos dois arquivos | **2** |
| Ocorrências de cada senha **fora** dos dois `r15-qa.json` | **0** |
| Ocorrências em `backend/`, `frontend/`, `infrastructure/`, `migrations-core` | **0** |
| Conclusão | as senhas pertencem **exclusivamente** à stack descartável `gpros-grafica-r15` (banco efêmero, `127.0.0.1:8199`) e **não** são credencial de ambiente real → **sem STOP**, prossegue a sanitização |

## §4 — Sanitização aplicada

### 4.1 Política: original preservado local × cópia versionável

| Arquivo | Papel | Versionado? |
| --- | --- | --- |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.json` | **bruto** (fonte de verdade local, com senhas) | **não** — `.git/info/exclude` |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.sanitized.json` | cópia sanitizada = **evidência de registro** | **sim** |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.json` | **bruto** | **não** — `.git/info/exclude` |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json` | cópia sanitizada = **evidência de registro** | **sim** |

Decisão de retenção: **não apagar** o bruto (é a fonte primária da medição e permite reauditoria) e
**não** versioná-lo (a credencial é de stack descartável, mas continua sendo credencial). O `.git/info/exclude`
é **local do clone** e não entra em commit — logo a proteção não polui o repositório nem publica o caminho
das senhas; o custo é a pendência **`R15-P10`** (outro clone precisa repetir a exclusão).

### 4.2 Procedimento por arquivo

1. Ler os bytes originais e calcular o **SHA-256**.
2. Parsear o JSON e percorrer **apenas** `apiCalls[].body` quando o corpo cita `password|senha|token|secret`.
3. Substituir **somente o valor**: `"password":"…"` → `"password":"<REDACTED_BY_R15_DOC01>"` (a chave e a
   forma da requisição permanecem, então o payload continua auditável).
4. Varredura defensiva do documento inteiro por chaves nomeadas (`password`, `token`, `authorization`,
   `cookie`, `secret`, `api_key`) — **0** ocorrências adicionais.
5. Acrescentar o bloco `_sanitization` (documento responsável, `originalSha256`, bytes do original,
   contagem de substituições, placeholder, escopo do que foi preservado e política do original).
6. Re-serializar com `JSON.stringify(obj, null, 2)` (round-trip previamente provado **byte a byte**) e
   gravar a cópia.
7. **Prova de preservação:** aplicar a mesma redação ao original **em memória** e comparar as duas
   estruturas por igualdade profunda de JSON.

### 4.3 Resultado medido

| Métrica | R15 | FIX01 |
| --- | --- | --- |
| SHA-256 do bruto (inalterado) | `3abe5214…64e2` | `8eddd3e4…59fb` |
| Bytes do bruto / da cópia | 97.868 / **98.509** | 99.978 / **100.619** |
| SHA-256 da cópia | `9c1326a0…d3d8` | `99f6b845…4c55` |
| Substituições em `apiCalls[].body` | **9** | **9** |
| Substituições por chave nomeada | 0 | 0 |
| Estrutura idêntica ao original redigido | **sim** | **sim** |
| Métricas preservadas | `11` checks · `10` aprovados · `144` asserções · `1` defeito · `2` observações · `36` escritas · `13` capturas · `200` `apiCalls` · `12` 4xx | `11/11` · `144` asserções · `0` defeitos · `2` observações · `36` escritas · `13` capturas · `199` `apiCalls` · `12` 4xx |
| Segredos remanescentes na cópia | **0** | **0** |

O acréscimo de ~640 bytes por arquivo é exatamente o bloco `_sanitization` — nenhum outro byte mudou de
significado (a comparação profunda pós-redação prova isso).

Evidências: `evidence/GRAF-COM-B1-F3-SC-R15-DOC01/sanitizacao-sha.txt` (hashes, contagens, métricas) e
`…/consistencia-relatorio-evidencia.txt` (§7.2).

### 4.4 Blindagem contra versionamento acidental

```
.git/info/exclude:12:/docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.json
.git/info/exclude:13:/docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.json
```

| Verificação | Resultado |
| --- | --- |
| `git check-ignore -v` nos dois brutos | **ignorados** (`.git/info/exclude:12` e `:13`), exit `0` |
| `git check-ignore -v` nas duas cópias sanitizadas | **não** ignoradas, exit `1` (correto — são versionáveis) |
| `git status` após a blindagem | os brutos **desapareceram** do `??`; as cópias aparecem |
| `*.log` (`r15-run.log`, `r15-run-fix01.log`) | já ignorados por `.gitignore:62` (pendência `R15-P04`/`FIX01-P02` mantida) |

## §5 — Manifesto do commit isolado

**29 arquivos.** Nenhum comando de `git add`/`commit` foi executado — o índice segue **vazio**.

### 5.1 Documentação (3)

| # | Arquivo | Situação |
| --- | --- | --- |
| 1 | `docs/reports/GRAF-COM-B1-F3-SC-R15-relatorio.md` | **novo** (não rastreado) — R0→R1 |
| 2 | `docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md` | **modificado** (`M`) — R0→R1 |
| 3 | `docs/reports/GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md` | **novo** — este relatório |

### 5.2 Evidências da R15 (22 — pasta inteira, sem bruto e sem `.log`)

| # | Arquivo |
| --- | --- |
| 4–16 | `01-r15-novo-perfil-preenchido.png` … `13-r15-estado-final.png` (**13** capturas) |
| 17 | `assercoes-por-cenario.txt` (170 linhas, 144 asserções) |
| 18 | `docker-compose.r15.yml` (credenciais por `${VAR:?}`, **sem** literal) |
| 19 | `dump_checks.py` |
| 20 | `fixtures.php` (senha por variável de ambiente) |
| 21 | `r15-qa.mjs` (driver CDP, 64.947 bytes) |
| 22 | **`r15-qa.sanitized.json`** (novo — evidência de registro) |
| 23 | `reset-fixtures.sh` |
| 24 | `summary.out` |
| 25 | `summary.py` |

### 5.3 Evidência do FIX01 (1)

| # | Arquivo | Situação |
| --- | --- | --- |
| 26 | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json` | **novo** — único artefato que falta na pasta, cujos outros 22 já estão no HEAD |

### 5.4 Evidências desta fase (3)

| # | Arquivo |
| --- | --- |
| 27 | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/sanitizacao-sha.txt` |
| 28 | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/manifesto-candidatos.txt` |
| 29 | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/consistencia-relatorio-evidencia.txt` |

### 5.5 Fora do commit (4 — decisão registrada)

| Arquivo | Motivo |
| --- | --- |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.json` | **credenciais de teste** — bruto preservado só no disco local (`.git/info/exclude:12`) |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.json` | idem (`.git/info/exclude:13`) |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-run.log` | `*.log` ignorado (`.gitignore:62`) — `R15-P04` |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-run-fix01.log` | idem — `FIX01-P02` |

### 5.6 Comando proposto (**não executado**)

```bash
git add \
  docs/reports/GRAF-COM-B1-F3-SC-R15-relatorio.md \
  docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md \
  docs/reports/GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md \
  docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/ \
  docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json \
  docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/
```

> O `git add` da pasta `evidence/GRAF-COM-B1-F3-SC-R15/` é **seguro**: os dois únicos arquivos dela que não
> devem entrar já estão ignorados (`.git/info/exclude` para o JSON bruto e `.gitignore:62` para o `.log`).

### 5.7 Mensagem de commit proposta (**não executada**)

```
docs(permissions): consolida evidencias e relatorios da R15/FIX01 com sanitizacao de credenciais (GRAF-COM-B1-F3-SC-R15-DOC01)

- sanitiza as evidencias de QA: 9 corpos de login por arquivo passam a
  <REDACTED_BY_R15_DOC01>; copias r15-qa.sanitized.json sao a evidencia de
  registro e os brutos ficam fora do versionamento (.git/info/exclude)
- corrige 6 divergencias nos relatorios R15 e FIX01: referencia ao bruto x
  sanitizado, manifesto real, mensagem de erro implementada, HEAD e mensagem
  de commit efetiva, status final 11/11 e status das pendencias
- sem alteracao de codigo de produto, migration, seeder ou frontend
```

Alternativa mais curta, se o padrão do projeto preferir subject único:

```
docs(permissions): sanitiza evidencias e corrige relatorios da R15/FIX01 (GRAF-COM-B1-F3-SC-R15-DOC01)
```

## §6 — Divergências documentais corrigidas

**Nenhum resultado medido foi reescrito.** As correções acrescentam o estado real (pós-`FIX01` e pós-sanitização)
e substituem apenas afirmações **factualmente erradas**.

| # | Divergência | Onde | Correção aplicada |
| --- | --- | --- | --- |
| 1 | Referência ao **arquivo bruto com credenciais** como evidência versionável | R15 §7 · FIX01 §7 | Distinção explícita **bruto (não versionado)** × **`r15-qa.sanitized.json` (evidência de registro)**, com SHA-256 do original, bytes e contagem de substituições; nota de correção R1 em cada tabela |
| 2 | **Manifesto** de artefatos incompleto/impreciso (“98 KB”, `assercoes-por-cenario.txt` ausente) | R15 §0 | Tamanhos **exatos em bytes** (`r15-qa.mjs` 64.947; bruto 97.868; sanitizado 98.509) e lista completa dos artefatos criados |
| 3 | **Mensagem de erro implementada** citada errada (`"Não foi possível carregar o catálogo de módulos. Tente novamente."` — esse texto **não existe** no código) | FIX01 §3.4 | Texto **real** de `loadErrorMessage` (`page.tsx:56-64`): `"Não foi possível carregar o perfil. Verifique sua conexão e tente novamente."`, e a regra correta — `message` do backend é **preservada**; só falha não-API cai no texto de produto |
| 4 | **Mensagem de commit** proposta como se fosse a executada; `HEAD` desatualizado (`a6fbaea5`) | FIX01 §9.2/§9.3 | `HEAD` real **`cd88134d`**, assunto `fix(permissions): corrige contrato da matriz de perfis (GRAF-COM-B1-F3-SC-R15-FIX01)`, **29 arquivos** / `1199(+)` / `46(−)`; a mensagem antiga ficou marcada como **proposta não usada** |
| 5 | **Status final** ausente no controle do documento (só R0 = 10/11) | R15 §0/§10 | Linhas **Status final (após FIX01)** e **Veredito (R1)**, mais **§10.2** com o consolidado **11/11 · 144/144 · 0 defeitos · suíte oficial · `tsc`**; R0 preservado como histórico |
| 6 | **Pendências** com contagens vencidas (`195`, `204`) e sem as pendências da sanitização | R15 §9 · FIX01 §8 | `R15-P06` → **198** entradas (184 `??` + 14 `M`, medido no início desta fase; **200** ao final — §7.1); `FIX01-P08` → **198**; **novas** `R15-P08` (segredos, **fechada**), `R15-P09` (sanitizador não versionado), `R15-P10` (exclusão local no clone) e `FIX01-P09` (segredos, **fechada**) |

Também foram acrescentadas as seções de revisão — **R15 §11** (correções, o que **não** mudou e
rastreabilidade) e a linha **Revisão** em `§0` dos dois documentos — para que a diferença R0→R1 fique
auditável sem sair do próprio arquivo.

## §7 — Verificações finais

### 7.1 Código de produto intocado

| Verificação | Medido |
| --- | --- |
| `git diff --stat -- backend frontend infrastructure` | **13 arquivos**, `1018(+)` / `109(−)` — **todos herdados** |
| `mtime` desses 13 arquivos | `2026-10-26` a `2026-11-03` (o mais recente é `AuditLogService.php`, 3-nov 12:44) |
| `mtime` dos arquivos desta fase | `2026-11-06` **14:33–14:39** → **nenhuma escrita em código** |
| `migrations-core/`, `migrations/` | **nenhuma** alteração |
| `frontend/package.json`, `composer.json` | inalterados nesta fase (o `M` do `package.json` é de 27-out) |
| Índice de staging | **vazio** (`git diff --cached --name-only` → 0) |
| *Working tree* ao final | **200** entradas (**185** `??` + **15** `M`). Desta fase figuram, exatamente **6**: `M …/R15-FIX01-relatorio.md`; `?? …/R15-relatorio.md`; `?? …/R15-DOC01-relatorio.md`; `?? …/evidence/GRAF-COM-B1-F3-SC-R15/` (pasta, colapsada); `?? …/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json`; `?? …/GRAF-COM-B1-F3-SC-R15-DOC01/` (pasta, colapsada). **Todo o restante é anterior** e exige commits separados (`R15-P06`) |
| Carimbo de tempo dos artefatos gerados | `ISO 8601` em **UTC** (`2026-11-06T17:37Z`), equivalente a **14:37** no fuso local (−03) |

### 7.2 Consistência relatório ↔ evidência — **34/34**

`docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/consistencia-relatorio-evidencia.txt` reexecuta, a partir
dos **JSONs sanitizados** e dos arquivos reais, todas as afirmações numéricas dos dois relatórios:

| Bloco | Verificações | Resultado |
| --- | --- | --- |
| Métricas da R15 (R0) | 9 | `11` checks · `10` aprovados · `144` asserções · `1` defeito · `2` observações · `36` escritas · `13` capturas · `200` `apiCalls` · 4xx = `403×2 + 404×4 + 422×6` |
| Métricas do FIX01 | 6 | `11/11` · `144` · `0` defeitos · `2` observações · `36` escritas · `13` capturas · `199` `apiCalls` · `12` 4xx |
| Tamanhos e SHA-256 citados | 9 | todos conferem (brutos **inalterados**) |
| Mensagem de erro no código × relatório | 4 | texto real presente; texto errado **ausente** dos dois lados |
| `HEAD` e assunto do commit no relatório | 3 | `cd88134d` e o assunto real presentes |
| Sanitização documentada nos dois relatórios | 3 | sim |
| **Total** | **34** | **34 OK · 0 falhas → `VEREDITO: CONSISTENTE`** |

### 7.3 Higiene

| Item | Resultado |
| --- | --- |
| `git diff --check -- docs/` | exit **0** (sem espaço em branco no fim de linha) |
| CRLF nos arquivos novos/alterados | **0** ocorrências de `\r` |
| Linhas em branco consecutivas / no fim do arquivo | normalizadas (1 no máximo; arquivo termina em newline) |
| Segredos nos arquivos **versionáveis** | **0** (`manifesto-candidatos.txt`: **29** candidatos verificados, `segredos_suspeitos=0` em todos) |
| Autorreferência no manifesto | o SHA-256 registrado para `manifesto-candidatos.txt` muda a cada execução (o arquivo se reescreve ao ser gerado); os outros **28** são estáveis e conferíveis |
| `git check-ignore` nos brutos | ignorados (exit `0`) |
| Banco de dados | **não** consultado |

## §8 — Veredito, STOP e pendências

### 8.1 Veredito

**CONCLUÍDO (GRAF-COM-B1-F3-SC-R15-DOC01).**

| Critério da fase | Meta | Medido |
| --- | --- | --- |
| Credenciais removidas do que será versionado | 0 ocorrências | **0** (18 substituídas; 9 + 9) |
| Evidência preservada | cenários/asserções idênticos | **estrutura idêntica** ao original redigido + métricas iguais |
| Bruto preservado para reauditoria | sim, fora do versionamento | **sim** — `.git/info/exclude` + SHA-256 registrado |
| Divergências corrigidas | as 6 apontadas | **6/6** (§6) |
| Consistência relatório ↔ evidência | 100% | **34/34** (§7.2) |
| Código de produto / migration / `frontend/` | intocados | **confirmado** (§7.1) |
| Commit / push / deploy / build | nenhum | **nenhum**; índice **vazio** |

### 8.2 STOP

**STOP para homologação do Gerente.** O manifesto (§5) está pronto e **não executado**. Nada foi
`git add`ado, commitado, enviado, publicado ou aplicado em `dev`/produção. A única alteração fora de
`docs/` foi em **`.git/info/exclude`**, que é **local do clone** e não entra em commit.

### 8.3 Pendências

| ID | Pendência | Impacto | Ação sugerida |
| --- | --- | --- | --- |
| `DOC01-P01` | A proteção do bruto vive em `.git/info/exclude`, **local do clone**: outro clone que reexecute a R15 precisa repetir a exclusão | baixo | registrar no runbook da R15; não mover para `.gitignore` versionado (publicaria o caminho das credenciais) |
| `DOC01-P02` | O **sanitizador não está versionado** (executado a partir de `/tmp`) | médio (reprodutibilidade) | versionar o utilitário de sanitização numa fase própria, fora de `frontend/` |
| `DOC01-P03` | A sanitização foi **pontual** (só `password`); não há *gate* automático que impeça um futuro `r15-qa.json` de ser adicionado | médio | avaliar *hook* local de pré-commit ou verificação no protocolo de QA |
| `DOC01-P04` | O bloco `_sanitization` torna as cópias **estruturalmente diferentes** do bruto (chave nova no topo) | baixo | consumidores de `r15-qa.json` (apenas `summary.py`/`dump_checks.py`) precisam tolerar a chave — já toleram, por leitura por chave |
| `DOC01-P05` | `R15-P03` (`O-R15-01`, “Visualizar” implicado) e `R15-P05` (`O-R15-02`, mensagens em inglês) seguem **abertas** — são de produto | médio (UX) | decisão do Gerente, não desta fase documental |
| `DOC01-P06` | `*.log` continua fora do versionamento (`R15-P04`/`FIX01-P02`) | baixo | manter a convenção `.txt` para o que precisa ser versionado |

### 8.4 Como reconferir em 3 comandos

```bash
git check-ignore -v docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.json \
                    docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.json   # 2 linhas = ignorados
node /tmp/gpros-r15-scan/consistency.cjs "$PWD"    # 34/34 CONSISTENTE (depende do sanitizador local)
git diff --cached --name-only                       # vazio = nada preparado
```
