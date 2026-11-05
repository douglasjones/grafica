# GRAF-COM-B1 · F3-CF-02D — CORREÇÃO DOS ACHADOS A01–A04 DO NÚCLEO DE CONFIGURAÇÃO DE ITEM

**Objeto:** fechar os quatro achados técnicos da auditoria **GRAF-COM-B1-F3-CF-02C**
(`docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md`) sobre o núcleo de domínio entregue em
**F3-CF-02B** — `ItemConfigurationService` — **sem** tocar na arquitetura R4 do
`GRAF-COM-B1-ARQ-02` (contrato, códigos de erro, envelope, isolamento, auditoria) e **sem**
migration, dependência, `frontend/`, controller, rota ou commit.

**Data:** 5 de novembro de 2026.
**Veredito:** **F3-CF-02D CORRIGIDA — AGUARDANDO HOMOLOGAÇÃO** (§10).

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| Fonte | Uso |
| --- | --- |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` (859 linhas) | objeto corrigido |
| `backend/tests/Feature/ItemConfigurationServiceTest.php` (1.986 linhas) | 18 → **24 cenários** |
| `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` §5.2–§5.4, §4.2 | definição de A01–A04 |
| `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` §4–§7 | contrato congelado e padrão de evidência |
| migrations de `quote_item_configurations` | `decimal(15,4)` e `varchar(255)` |
| `infrastructure/tests/run-suites.sh` + `~/.config/gpros-grafica-tests/runner.env` | execução oficial |

### 0.2 Marcadores de verificação

Toda afirmação deste relatório tem lastro em um destes artefatos:

- **`[T]`** teste automatizado (`ItemConfigurationServiceTest`, 24 cenários / 590 asserções);
- **`[NC]`** controle negativo por mutação (4 experimentos, §5);
- **`[P]`** probe de concorrência com duas conexões reais (§6);
- **`[H]`** prova de hash/`diff` (§7);
- **`[S]`** suíte oficial completa (§4.3).

### 0.3 Ferramentas de análise

- **CodeGraph** — não houve exploração nova: as quatro correções são locais a **um** arquivo já
  lido por inteiro nesta linha de trabalho, e o índice não cobre arquivos não versionados
  (`git status` os mostra como `??`). A varredura de impacto foi feita por busca convencional com
  escopo declarado (`grep -rln 'ItemConfiguration' app routes database tests`), que é exatamente o
  complemento previsto no protocolo.
- **PHPUnit 11.5.55 / PHP 8.3.33** dentro de `gpros-grafica-runtime:local`;
- **MySQL de testes** (`gpros_grafica_tests`) para o probe de duas conexões.

---

## 1. Objetivo e método

A auditoria CF-02C classificou quatro defeitos no serviço recém-entregue:

| ID | Defeito | Efeito observável |
| --- | --- | --- |
| **A01** | `bcadd()` recebe notação exponencial (`1e5`) | `ValueError` → **HTTP 500** |
| **A02** | `bcadd(..., 4)` **trunca** a 5ª casa (`0.12345` → `0.1234`) | perda silenciosa, `201` mentindo |
| **A03** | `value_text` cortado em 255 (`mb_substr`) sem aviso | 300 caracteres viram 255, `201` mentindo |
| **A04** | `update`/`archive` leem o estado **sem** trava | duas escritas concorrentes, `before` falso na auditoria |

O encargo proibiu explicitamente:

- alterar o contrato R4 (códigos `configuration.*`, envelope `{code, message, errors}`, filtro de
  empresa, trilha de auditoria) — **intocado**;
- alterar schema/migrations — **nenhuma**;
- "consertar" A01/A02/A03 com `try/catch` genérico ou arredondamento: a regra é **recusar** a
  entrada inválida no mesmo código já usado para tipo incompatível
  (`configuration.choice_type_mismatch` em `choices.<i>.value`), preservando §8.2 linha 4 sem
  inventar código novo.

Método: (1) corrigir no ponto de origem de cada defeito; (2) cobrir cada correção com cenário de
teste **e** com o caso limite legítimo (255 caracteres, `-0.9999`, `12345678901.9999`), evitando
teste que passa por acidente; (3) provar por mutação que o teste **depende** da correção; (4) provar
concorrência fora do PHPUnit, com duas conexões reais, já que o harness transacional não permite
(§6).

---

## 2. Achados e correções

### 2.1 A01 — notação exponencial derrubava a requisição (500)

**Correção (linhas 108 e 685-687):**

```php
private const NUMBER_PATTERN = '/^-?\d{1,11}(\.\d{1,4})?$/';   // :108
...
if (preg_match(self::NUMBER_PATTERN, $candidate) !== 1) {      // :685
    throw $this->typeMismatch($index, $name);                  // :686
}
$normalized = bcadd($candidate, '0', 4);                       // :689 — só recebe forma decimal
```

O padrão valida a **forma** antes da aritmética: `1e5`, `1E5`, `1e-3`, `+-2`, `.5`, `5.` deixam de
chegar a `bcadd` e passam a bater em `configuration.choice_type_mismatch` / **422** — nunca em
`ValueError` / **500**. O sinal negativo é aceito porque a coluna é `decimal(15,4)` **com sinal** e
desconto é valor legítimo no contrato.

### 2.2 A02 — quinta casa decimal truncada em silêncio

Mesma guarda: `\.\d{1,4}` fecha em **4** casas. O padrão é o **espelho** de `decimal(15,4)` — 11
dígitos inteiros + ponto + 4 decimais —, e a redundância fica registrada em comentário e em código
(linhas 691-696):

```php
if (strlen(ltrim($normalized, '-')) > 16) {   // :694 — decimal(15,4): 11 + 1 + 4
    throw $this->typeMismatch($index, $name);
}
```

Duas proteções independentes de propósito: se o padrão for afrouxado um dia, a largura da coluna
continua barrada aqui. `0.12345` deixa de ser "normalizado" para `0.1234` e passa a ser recusado.

### 2.3 A03 — `value_text` acima de 255 era cortado

```php
private const TEXT_MAX_LENGTH = 255;                            // :111
...
if (mb_strlen($text) > self::TEXT_MAX_LENGTH) {                 // :660
    throw $this->typeMismatch($index, $name);                   // :661
}
$row['value_text'] = $text;                                     // :664 — íntegro
```

- `mb_strlen` (não `strlen`): o limite é de **caracteres**, coerente com `varchar(255)` em
  `utf8mb4`;
- o `mb_substr` de corte **desapareceu**: 300 caracteres não viram mais "255 com `201`".

### 2.4 A04 — leitura do estado sem trava em `update`/`archive`

Antes: `update` e `archive` chamavam `find()`, que é leitura simples. Dois `archive` concorrentes
liam `draft`, gravavam `archived` duas vezes, e a **segunda** auditoria publicava
`before.status = draft` — um `before` falso, porque a linha já estava arquivada quando a segunda
transação efetivou a escrita.

Depois — uma única leitura para os dois modos:

```php
public function find(int $companyId, int $id): QuoteItemConfiguration            // :191
{
    return $this->resolveConfiguration($companyId, $id, lock: false);            // :193
}
...
private function findForUpdate(int $companyId, int $id): QuoteItemConfiguration  // :379
{
    return $this->resolveConfiguration($companyId, $id, lock: true);             // :381
}

private function resolveConfiguration(int $companyId, int $id, bool $lock): QuoteItemConfiguration  // :394
{
    $query = QuoteItemConfiguration::query()->forCompany($companyId)->with(self::RELATIONS);

    if ($lock) {
        $query->lockForUpdate();                                                 // :401
    }

    $configuration = $query->find($id);
    ...
}
```

Nos dois caminhos de escrita a trava é a **primeira** instrução dentro de `DB::transaction`:

- `update` → `$configuration = $this->findForUpdate($companyId, $id);` (**:258**);
- `archive` → idem (**:331**).

Propriedades preservadas e deliberadas:

1. **ordem de bloqueios:** uma linha, uma tabela, sempre na mesma ordem nos dois métodos →
   inversão de ordem (causa clássica de deadlock) fica impossível;
2. **escopo de empresa:** `forCompany()` vale também para a trava — linha de outra empresa não é
   localizada (**404**) nem bloqueada;
3. **relações sem trava:** `RELATIONS` continuam em consultas próprias sem `FOR UPDATE`; nenhuma
   delas participa da decisão de escrita;
4. **leitura da tela intacta:** `find()` continua **não bloqueante** (listagem/detalhe não paga o
   custo de uma trava);
5. **rollback:** falha em qualquer ponto desfaz escrita e auditoria e **libera** a trava no
   `ROLLBACK` — coberto pelo cenário 24.

---

## 3. Arquivos alterados

### 3.1 Código de produto — **1 arquivo**

`backend/app/Modules/Commercial/Services/ItemConfigurationService.php` (859 linhas):

| Linha(s) | O que está lá | Achado |
| --- | --- | --- |
| 98-111 | docblock + `NUMBER_PATTERN` (:108) + `TEXT_MAX_LENGTH` (:111) | A01/A02/A03 |
| 180-193 | docblock de `find()` explicando o porquê de a leitura da tela **não** travar | A04 |
| 255-258 | `update()` com `findForUpdate()` como primeira instrução da transação | A04 |
| 318-331 | `archive()` idem, com o `before` falso documentado no docblock | A04 |
| 370-382 | `findForUpdate()` — leitura bloqueante escopada por empresa | A04 |
| 386-410 | `resolveConfiguration($companyId, $id, bool $lock)` — leitura única dos dois modos | A04 |
| 656-662 | guarda de comprimento com `mb_strlen` (recusa, não trunca) | A03 |
| 680-696 | guarda de forma (`NUMBER_PATTERN`) + largura `decimal(15,4)` redundante | A01/A02 |

Nenhum outro arquivo de `app/` foi tocado: a varredura
`grep -rln 'ItemConfiguration' app routes database tests` devolve **6** arquivos, dos quais só o
serviço foi modificado — os outros (2 models, 1 model de snapshot, a exceção de domínio e o teste)
estão intactos.

### 3.2 Testes — **1 arquivo**

`backend/tests/Feature/ItemConfigurationServiceTest.php` (1.986 linhas, 18 → **24** cenários):

| Cenário | Linha | O que prova |
| --- | --- | --- |
| 19 | :1133 | expoente (`1e5`, `1E5`, `1e-3`, `2.5E+3`, `1E-5`) → **422** `choice_type_mismatch`, nada gravado |
| 20 | :1170 | 5ª casa (`0.12345`, `9.99999`, `1.00001`, `99999999999.99999`) → **422**, nada gravado |
| 21 | :1207 | aceite legítimo e limites de `decimal(15,4)`: `4.5→4.5000`, `0.0001`, `9.9999`, `12.3456`, `' 4.25 '`, `±99999999999.9999`, `int 7→7.0000`; 12 dígitos inteiros recusados |
| 22 | :1281 | 255 caracteres gravados **íntegros** (com `trim`), `ç`×255 (multibyte) íntegro, 256 recusados, valor anterior preservado |
| 23 | :1360 | estrutura: `FOR UPDATE` presente em `update` e `archive`, é a **primeira** consulta à tabela, **uma** trava, SQL com `` `company_id` = ? `` e binding da própria empresa; vizinho continua **404** e não entra na consulta bloqueante |
| 24 | :1454 | falha no meio não grava medida/escolha, não publica auditoria, **não retém** a trava (a próxima escrita entra), e `archive` repetido não reescreve `archived_at` |

Infraestrutura de teste acrescentada (helpers de query log, linhas 1605-1700):
`queriesOf()` (:1605), `firstQueryIndex()` (:1627), `lockQueries()` (:1644),
`queryBindings()` (:1659), `storedChoiceValue()` (:1672) e `auditCount()` (:1685) — todos leem o
estado **do banco** (`DB::connection()->select`, sem hidratação de model), para que "gravado" no
teste signifique gravado de fato e não cache de objeto.

### 3.3 Evidências — 9 arquivos

`docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/`:

| Arquivo | Conteúdo |
| --- | --- |
| `f3cf02d-testes-direcionados.log` | `OK (24 tests, 590 assertions)` |
| `f3cf02d-suites.log` | suíte oficial (§4.3) |
| `f3cf02d-nc1-expoente.log` … `f3cf02d-nc4-trava.log` | os 4 controles negativos (§5) |
| `f3cf02d-concorrencia.php` | probe de duas conexões (344 linhas) |
| `f3cf02d-concorrencia-run.log` | saída `PASS`/`FAIL` + JSON do probe (§6) |
| `f3cf02d-restauracao.log` | hash antes/depois + `diff` vazio (§7) |

### 3.4 O que **não** foi criado

**Nenhuma** migration, seeder, controller, request, rota, presenter, model, dependência
(`composer.json`/`package.json`), arquivo de `frontend/`, configuração ou infraestrutura. Nenhuma
linha de schema. Nenhum dado de negócio criado, alterado ou removido (§6.3).

---

## 4. Testes

### 4.1 Execução direcionada `[T]`

```
$ backend/tests/../run.sh php vendor/bin/phpunit tests/Feature/ItemConfigurationServiceTest.php
PHPUnit 11.5.55 by Sebastian Bergmann and contributors.
Runtime:       PHP 8.3.33
........................                                          24 / 24 (100%)
Time: 00:01.526, Memory: 38.00 MB
OK (24 tests, 590 assertions)
```

Linha de base: CF-02B entregou **18 cenários / 416 asserções**; esta fase acrescenta **6 cenários**
e **174 asserções**, sem alterar nenhum cenário anterior — os 18 continuam verdes, o que é a prova
de que a correção **não** mudou o contrato para os casos legítimos.

### 4.2 Cobertura dos dois lados de cada guarda

Cada correção tem o teste do valor **recusado** e o teste do valor **limite aceito**: 19/20
recusam, 21 aceita `±99999999999.9999`; 22 aceita 255 (inclusive multibyte) e recusa 256; 23/24
provam a trava e o rollback. Sem esse par, um guarda largo demais (`\d{1,4}` casando qualquer
coisa) passaria nos testes de recusa e quebraria produção.

### 4.3 Suíte oficial `[S]`

```
$ infrastructure/tests/run-suites.sh suites
== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=3s   OK (31 tests, 409 assertions)
feature  EXIT=0 DURATION=16s  OK (273 tests, 4666 assertions)
full     EXIT=0 DURATION=17s  OK (304 tests, 5075 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

Banco de testes exclusivo (`gpros_grafica_tests`), container `gpros-grafica-runtime:local`,
`APP_ENV=testing`. Linha de base CF-02B: unit 31/409 · feature 267/4.492 · full 298/4.901 — esta
fase **não** encolheu nada: `feature` foi a **273/4.666** e `full` a **304/5.075** (+6 testes e
+174 asserções, exatamente os cenários 19-24). `full` = unit + feature.

### 4.4 Lint

`php -l` limpo nos dois arquivos PHP da entrega e no probe (`No syntax errors detected` ×3).

### 4.5 Revalidação no estado final

Depois de escrita deste relatório, a validação foi repetida sobre os **bytes entregues** (hash
`ef7db384897936405e5bb01547d8d1e838f68fd64025d0fcb83bed4fa1f113de`, idêntico ao da referência):

- `ItemConfigurationServiceTest` → **`OK (24 tests, 590 assertions)`**, 1,4 s;
- banco de testes conferido por consulta independente: `cf02d*` = **0** tabelas,
  `quote_item_configurations` = **0** linhas — nenhum resíduo do probe, nenhum dado de negócio.

---

## 5. Controles negativos — 4/4 `[NC]`

Não basta o teste passar: é preciso provar que ele **depende** da correção. Cada experimento
reverteu **uma** correção, rodou **só** o cenário correspondente, capturou o log de falha **antes**
de restaurar, e restaurou o arquivo a partir da cópia de referência (protocolo D-2: o log tem de
existir primeiro, senão a restauração esconde a evidência).

| NC | Mutação aplicada | Cenário que deve quebrar | Resultado observado | Evidência |
| --- | --- | --- | --- | --- |
| **NC-1** | guarda de forma desativada (`preg_match` de `NUMBER_PATTERN` neutralizado) | 19 — expoente | **Error**: `ValueError: bcadd(): Argument #1 ($num1) is not well-formed` em `ItemConfigurationService.php:689` — a assinatura exata do A01 (500), não do 422 | `f3cf02d-nc1-expoente.log` |
| **NC-2** | padrão afrouxado para aceitar 5 casas | 20 — 5ª casa | **Failure**: `Esperava a falha configuration.choice_type_mismatch em choices.1.value` — o valor foi aceito/truncado | `f3cf02d-nc2-quinta-casa.log` |
| **NC-3** | guarda de comprimento trocada por corte `mb_substr` em 255 | 22 — texto | **Failure** (3 asserções, 1 falha): mesma mensagem — o texto foi gravado cortado | `f3cf02d-nc3-texto.log` |
| **NC-4** | `findForUpdate()` substituído por `find()` | 23 — trava | **Failure**: `` `update` precisa emitir `SELECT ... FOR UPDATE`. Failed asserting that null is not null. `` em `ItemConfigurationServiceTest.php:1388` | `f3cf02d-nc4-trava.log` |

Leitura dos resultados:

- **NC-1** quebra por `Error` e não por asserção — é a diferença material entre **500** e **422**,
  exatamente como o docblock do cenário 19 antecipa;
- **NC-2/NC-3** quebram na asserção de ausência do código de §11.1: o defeito original não gerava
  erro nenhum, gerava **sucesso com dado errado**;
- **NC-4** é o único que ataca a trava: sem `lockForUpdate`, a consulta bloqueante simplesmente não
  existe no log de queries.

Depois dos quatro experimentos o arquivo voltou **byte a byte** à referência (§7).

---

## 6. Prova de concorrência real `[P]`

### 6.1 Por que não dentro do PHPUnit

O harness da suíte (`DatabaseTransactions`) executa o teste inteiro em **uma** transação. Uma
segunda conexão não enxerga linha não confirmada em `REPEATABLE-READ`, então qualquer "concorrência"
escrita ali seria sequencial — passaria mesmo **sem** `FOR UPDATE`, isto é, seria evidência falsa.
O cenário 23 fica, portanto, **estrutural** (ordem/escopo da consulta emitida) e a prova de bloqueio
real sai para um roteiro próprio, executado fora do PHPUnit.

### 6.2 Como a prova funciona

`docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php` — **duas conexões PDO
independentes**, `innodb_lock_wait_timeout = 2` para não esperar 50 s por timeout:

- **C0** tabela-sonda `cf02d_probe` criada com `CREATE TABLE ... LIKE quote_item_configurations`
  (mesmo DDL de colunas: 13 = 13);
- **C1** conexão A adquire a trava na forma que `findForUpdate()` emite
  (``SELECT id, status FROM ... WHERE company_id = ? AND id = ? FOR UPDATE``);
- **C2/C3** conexão B, com `FOR UPDATE`, **não** consegue: erro MySQL **1205** (lock wait timeout)
  depois de **2015 ms** — a espera é real, não é erro imediato;
- **C4** após o `COMMIT` de A, B trava o mesmo registro em **1,5 ms** — a trava é liberada;
- **C5/C6** **controle negativo**: com A em leitura simples (o comportamento anterior, via `find()`),
  B trava na hora (**0,3 ms**, sem 1205) — logo quem serializa é o `FOR UPDATE`, e não o roteiro;
- **C7** sonda removida (`cf02d_*` = 0 tabelas) e dados de negócio intactos.

### 6.3 Execução

```
$ docker run --rm --network gpros_grafica_tests_network \
    --env-file ~/.config/gpros-grafica-tests/runner.env -e APP_ENV=testing \
    -v "$PWD/backend":/var/www/html \
    -v "$PWD/docs/reports/evidence/GRAF-COM-B1-F3-CF-02D":/var/www/evidence:ro \
    -w /var/www/html gpros-grafica-runtime:local \
    php /var/www/evidence/f3cf02d-concorrencia.php
...
PASS C7   sonda removida e dados de negócio intactos
{ "verificacoes": 8, "falhas": 0, "servidor": {"version": "8.0.46", "iso": "REPEATABLE-READ"}, ... }
EXIT=0
```

**8/8 verificações, 0 falhas**, MySQL **8.0.46**, `REPEATABLE-READ`, banco `gpros_grafica_tests`,
contadores antes = depois (`quote_item_configurations` 0, `audit_log` 0). Saída completa em
`f3cf02d-concorrencia-run.log`.

### 6.4 Limite honesto desta prova

A sonda é uma **cópia de DDL** (`LIKE`) da tabela real, não a tabela real: `quote_item_configurations`
exige três FKs (`companies`, `catalog_items`, `technical_sheet_versions`) e o banco de testes fica
vazio entre execuções — semear a cadeia significaria escrever dados de negócio no banco de testes,
o que o encargo proíbe. O que a sonda prova é a **semântica de trava de registro do InnoDB para as
duas formas de consulta**; o que garante que o serviço emite a forma bloqueante, na ordem correta e
escopada por empresa, é o cenário 23. As duas evidências são complementares e separadas de propósito.

---

## 7. Restauração e higiene `[H]`

Os quatro controles negativos mutaram o arquivo de produção. A referência foi guardada **antes** de
qualquer mutação (`/tmp/cf02d/orig.php` + `orig.sha256`), e a conferência final está em
`f3cf02d-restauracao.log`:

```
## hash do arquivo antes dos controles negativos
ef7db384897936405e5bb01547d8d1e838f68fd64025d0fcb83bed4fa1f113de  .../ItemConfigurationService.php

## hash depois de todos os controles negativos (estado atual)
ef7db384897936405e5bb01547d8d1e838f68fd64025d0fcb83bed4fa1f113de  .../ItemConfigurationService.php

## diff contra a cópia de referência (vazio = byte a byte idêntico)
(sem diferenças)
```

O estado entregue é, portanto, **exatamente** o estado validado pelas 24/590 asserções e pela suíte
oficial — não há resíduo de experimento no código.

Higiene do diretório de execução (`/tmp/cf02d`, fora do repositório): `orig.php`, `orig.sha256`,
`nc1…nc4.log`, `suites.log` e `run.sh`. Nada disso é versionado; os quatro `nc*.log` e o `suites.log`
foram **copiados** para `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/`.

---

## 8. Estado Git

**Antes e depois desta fase:** nenhuma operação de Git foi executada além de leitura
(`git status --porcelain`, `git diff --stat`, `git check-ignore`). **Sem** commit, **sem** push,
**sem** deploy, **sem** build de frontend, **sem** tag.

Working tree no estado final (`git status --porcelain`):

```
17 M   (entregas anteriores, não commitadas — nenhum destes é desta fase)
193 ??  (idem)
```

Caminhos desta entrega (todos **não rastreados** — os dois arquivos de código nasceram em CF-02B e
nunca foram commitados, portanto `git diff` contra `HEAD` é vazio por construção, não por ausência
de mudança):

```
?? backend/app/Modules/Commercial/Services/ItemConfigurationService.php
?? backend/tests/Feature/ItemConfigurationServiceTest.php
?? docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/
?? docs/reports/GRAF-COM-B1-F3-CF-02D-relatorio.md
```

Commit sugerido (**não executado**):

```
fix(commercial): rejeita expoente e 5ª casa decimal, recusa texto > 255 e trava a linha em update/archive (GRAF-COM-B1-F3-CF-02D)
```

Escopo mínimo do commit isolado: os **2** arquivos PHP + o relatório. O diretório de evidências leva
o probe `.php` (versionável) e os `*.log` **não** entram — `.gitignore:62` (`*.log`) os exclui; é o
mesmo comportamento registrado nas entregas anteriores.

---

## 9. Pendências e riscos residuais

| ID | Item | Severidade | Encaminhamento |
| --- | --- | --- | --- |
| **CF02D-P01** | A prova de bloqueio **real** (§6) roda **fora** da suíte: se a trava regredir, o CI pega apenas pelo cenário 23 (estrutural), que é forte mas não é bloqueio de verdade | média | manter `f3cf02d-concorrencia.php` como roteiro de homologação; ou, em fase futura, promover um teste de integração com duas conexões **fora** de `DatabaseTransactions` |
| **CF02D-P02** | A sonda usa `CREATE TABLE ... LIKE quote_item_configurations` (mesmo DDL, sem FKs) e não a tabela real | baixa | a tabela real exige 3 FKs e o banco de testes está vazio; semear a cadeia seria escrever dado de negócio no banco de testes (proibido) |
| **CF02D-P03** | O serviço **ainda não está ligado a controller/rota** (`grep -rln 'ItemConfiguration' app routes` = 0 referências externas) — as correções foram validadas no domínio, não sobre HTTP | informativa | a validação de borda (422 real, handler de `ValidationException`/`ItemConfigurationException`) pertence à fase que expuser o endpoint; hoje **não** existe request class de configuração para auditar (`grep value_number\|value_text app/Modules/Commercial/Requests` = 0), logo não há segunda via de validação divergente |
| **CF02D-P04** | Evidências `*.log` não são versionadas (`.gitignore:62`) | baixa | herança aceita das entregas anteriores; o conteúdo relevante está transcrito neste relatório (§4.1, §4.3, §5, §6.3, §7) |
| **CF02D-P05** | Working tree já sujo (17 `M` + 193 `??`) de entregas anteriores | média | separar o commit isolado desta fase (2 arquivos PHP + relatório) antes de qualquer outro |
| **CF02D-P06** | O parecer de **homologação** dos 4 achados é do Gerente | — | §10 |

**Nenhum item bloqueia a entrega.** Não há STOP: tudo o que o encargo pediu foi executado, incluindo
a prova que o próprio encargo mandou separar do PHPUnit (concorrência real).

---

## 10. Veredito

### 10.1 Conferência item a item do encargo

| Exigência | Situação |
| --- | --- |
| A01 — expoente não pode gerar 500 | **corrigido** — guarda de forma antes de `bcadd` (§2.1) `[T]` `[NC-1]` |
| A02 — 5ª casa não pode ser truncada | **corrigido** — `\.\d{1,4}` + largura redundante (§2.2) `[T]` `[NC-2]` |
| A03 — texto acima de 255 recusado, nunca cortado | **corrigido** — `mb_strlen` + remoção do `mb_substr` (§2.3) `[T]` `[NC-3]` |
| A04 — `update`/`archive` travam a linha antes de decidir | **corrigido** — `findForUpdate()` como 1ª instrução (§2.4) `[T]` `[NC-4]` `[P]` |
| Contrato R4 preservado (códigos, envelope, isolamento, auditoria) | **sim** — nenhum código novo; 404/409/422 inalterados; 18 cenários antigos verdes |
| Sem migration / seeder / dependência / `frontend/` | **sim** — §3.4 |
| Testes verdes | **sim** — 24/590 direcionados, suíte oficial 31/409 · 273/4.666 · 304/5.075, `steps_failed=0` |
| Controle negativo provando que o teste depende da correção | **sim** — 4/4 (§5), com restauração byte a byte (§7) |
| Sem commit / push / deploy | **sim** — §8 |

### 10.2 Veredito final

> **F3-CF-02D CORRIGIDA — AGUARDANDO HOMOLOGAÇÃO.**

Os quatro achados da auditoria CF-02C estão fechados com correção no ponto de origem, teste dos dois
lados da guarda, controle negativo por mutação e prova de bloqueio com duas conexões reais. O que
depende do Gerente: (a) aceitar formalmente A01–A04 como **encerrados**; (b) decidir sobre
**CF02D-P01** (manter a prova de concorrência como roteiro manual é aceitável?); (c) autorizar o
commit isolado — que **não** foi feito.

---

## 11. Rastreabilidade

| Artefato | Onde |
| --- | --- |
| Serviço corrigido | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` |
| Testes 19-24 + helpers | `backend/tests/Feature/ItemConfigurationServiceTest.php` (:1133, :1170, :1207, :1281, :1360, :1454, :1605-1700) |
| Testes direcionados | `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-testes-direcionados.log` |
| Suíte oficial | `…/f3cf02d-suites.log` |
| Controles negativos | `…/f3cf02d-nc1-expoente.log`, `…-nc2-quinta-casa.log`, `…-nc3-texto.log`, `…-nc4-trava.log` |
| Probe de concorrência | `…/f3cf02d-concorrencia.php` + `…-run.log` |
| Restauração (hash/`diff`) | `…/f3cf02d-restauracao.log` |
| Auditoria de origem | `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` §5.2-§5.4, §4.2 |
| Entrega que originou o núcleo | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` |
