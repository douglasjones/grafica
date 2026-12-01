# G-3 — Ator de plataforma (`gpros:create-superadmin`) — relatório de entrega

**Fase:** G-3 — degrau 3 da receita de instalação do ERR-01 (`DG-02`)
**Contrato de referência:** `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` (§2, §3, §7.2, §7.4, §7.5)
**Data:** 17 de novembro de 2026
**Revisões:** **R0** — entrega
**Veredito:** **CONCLUÍDO** (executável e testado) — **sem homologação** e **sem deploy**
**Commits:** nenhum (árvore não commitada, ver §8)

---

## §0 Controle

| Item | Exigência | Situação |
| ---- | --------- | -------- |
| `DG-02` | **1** usuário `role = 'superadmin'` com `must_change_password = true`, sem empresa/grupo/concessão/serviço; senha por arquivo `0600` fora do repositório **ou** `--password-stdin` | entregue e provado por `T-SA-01`, `T-SA-04` |
| `I-4` | `G-3` **não** cria tenant: `companies`/`groups`/`group_module_permissions`/`company_module_settings`/`user_company_access` inalteradas | `T-SA-04` (snapshot de 8 contagens) |
| `I-5` | fora de `local`/`development`/`testing` exige `--force`; `--dry-run` dispensa | `T-SA-05` (2 casos) + **NC-3** + execução real de CLI em §7.2 |
| `I-7` | nenhum segredo versionado; senha fora de stdout, `Artisan::output()` e `audit_log`; arquivo `0600` quando usado | `T-SA-03` (5 casos) + **NC-9**, **NC-10** |
| `I-8` | falha no meio **não** deixa estado parcial: usuário + auditoria na mesma transação, com verificação de contagem ao final | caso `I-8` + **NC-4**, **NC-4b** |
| `DG-09` | **1** linha de auditoria por execução real, `origin = 'system'`, só contadores e e-mail mascarado | `T-SA-01` |
| `T-SA-02` | 2ª execução **inerte**; e-mail com outro papel **aborta** sem elevar privilégio; e-mail de registro removido **aborta** | 3 casos + **NC-8** |
| `RG-3`/`G-4` | nenhuma opção de remoção/revogação (`--prune`, `--revive-revoked`, `--reset-password`…) | caso `G-4` + **NC-7** |
| — | sem migration, sem schema, sem dependência, sem `frontend/`, sem alterar **G-2** | §8 |
| — | sem commit, push, deploy ou homologação | declarado em §10 |

---

## §1 O que foi entregue

### 1.1 Arquivos novos

| Arquivo | Linhas | Papel |
| ------- | -----: | ----- |
| `backend/app/Console/Commands/CreateSuperAdminCommand.php` | 396 | comando `gpros:create-superadmin`: gate de ambiente (`I-5`), `--dry-run`, idempotência (`T-SA-02`), transação única usuário + auditoria (`I-8`), verificação de contagem e de persistência, relatório com contadores |
| `backend/app/Support/Provisioning/SuperAdminCredentials.php` | 186 | leitura da senha inicial pelos dois canais aprovados (`--password-file` `0600` **fora** do repositório e `--password-stdin`), com `MIN_LENGTH = 8` e erros que citam apenas caminho/modo |
| `backend/tests/Feature/CreateSuperAdminCommandTest.php` | 641 | **15 casos / 111 asserções** (`T-SA-01`…`T-SA-04`, `T-NI-02`, `I-8`, `G-4`) |

### 1.2 Arquivos alterados

**Nenhum.** Nenhum arquivo de G-2 (`ProvisionInstanceCommand`,
`InstanceCatalogProvisioner`, `InstanceProvisioningReport`,
`InstanceProvisioningTest`), nenhum controller/model/request/rota, nenhum seeder,
nenhuma migration, nenhum arquivo de `frontend/`, nenhuma dependência
(`composer.json`/`package.json` intactos). `SuperAdminCredentials` entra na pasta
`app/Support/Provisioning/`, que já era **não rastreada** desde a G-2 — o diretório
inteiro continua `??` no `git status` (§8).

---

## §2 Contrato aplicado, ponto a ponto

### 2.1 Gate de ambiente (`I-5`, `T-NI-02`)

`CreateSuperAdminCommand.php:85`:

```php
if (! $dryRun && ! (bool) $this->option('force') && ! app()->environment(self::UNGUARDED_ENVIRONMENTS)) {
```

- liberado **sem** `--force` apenas em `local`, `development`, `testing`;
- `production` e qualquer ambiente **não declarado** exigem `--force` → `FAILURE` **antes** de qualquer leitura de banco, de senha ou escrita;
- a checagem vem antes da consulta de e-mail existente (linha 108), logo o caminho bloqueado não toca o banco.

### 2.2 `--dry-run`

`--dry-run` retorna `SUCCESS` na linha 133, **antes** de `resolvePassword()`
(linha 137) e antes da transação: a senha **não é lida** nem quando o arquivo
existe. A mensagem declara isso explicitamente (“Simulação: nenhuma escrita foi
feita e a senha não foi lida.”) e o relatório de simulação diz o que **seria** feito.
`T-SA-05` (segundo caso) prova o caminho com `--password-file` apontando para um
arquivo inexistente: o comando passa, o que só é possível se a senha não foi lida.

### 2.3 Execução real (`I-4`, `I-8`, `DG-09`, `T-SA-01`, `T-SA-04`)

Dentro de `DB::transaction` (linhas 140-177):

1. `snapshot()` das **7** contagens (`companies`, `groups`, `grants_live`, `grants_revoked`, `company_access`, `company_services`, `users`);
2. `User::create([... 'company_id' => null, 'group_id' => null, 'role' => 'superadmin', 'status' => 'active', 'must_change_password' => true])`;
3. `assertOnlyUserCreated()` — **qualquer** divergência que não seja `users + 1` aborta a transação;
4. `assertPersisted()` — relê o usuário e exige `role = superadmin` e `must_change_password = true`;
5. `AuditLogService::log(..., origin: ORIGIN_SYSTEM)` na **mesma** transação;
6. devolve usuário + contadores, impressos em tabela no relatório final.

Como a auditoria é gravada dentro da transação, uma falha dela desfaz o usuário —
provado pelo caso `I-8` (stub de `AuditLogService` que lança) e reforçado por
**NC-4b**, que remove a transação e observa o usuário **persistir**.

### 2.4 Idempotência e não escalada (`T-SA-02`)

| Situação | Comportamento | Prova |
| -------- | ------------- | ----- |
| e-mail já é `superadmin` vivo | **inerte**: nenhuma escrita, nenhuma auditoria, `SUCCESS`; avisa se o usuário já trocou a senha | `test_t_sa_02_segunda_execucao_e_inerte` |
| e-mail existe com **outro** papel | `FAILURE`, mensagem de recusa, **zero** escrita — o comando nunca promove usuário existente | `test_t_sa_02_email_existente_com_outro_papel_aborta_sem_alterar` + **NC-8** |
| e-mail existe como registro **removido** (`deleted_at`) | `FAILURE` com instrução de intervenção manual: não restaura nem sobrescreve | `test_t_sa_02_email_removido_aborta_sem_restaurar` |

O caso do registro removido usa **leitura crua** (`DB::table('users')`) de propósito:
`users.deleted_at` existe no schema, mas o model `User` **não** usa `SoftDeletes`,
então a consulta Eloquent devolveria o registro removido e a execução se tornaria
“inerte” com um ator inutilizável. O motivo está comentado no código (linhas 103-107)
e registrado como dívida estrutural em `G3-P09`.

### 2.5 Canal da senha (`I-7`, `DG-02`)

`SuperAdminCredentials` implementa **apenas** dois canais:

- `--password-file`: caminho colapsado (`.`/`..`/barras duplicadas) e comparado com a
  raiz do repositório (`dirname(base_path())`) — recusa arquivo **dentro** da árvore
  antes de ler; exige `fileperms & 0o777 === 0600`; lê e normaliza;
- `--password-stdin`: lê o pipe (usado só com `--password-stdin` e um `STDIN` real).

Normalização: remove **apenas** `\r\n` final (`rtrim`) — espaços internos são
preservados, porque senha não é campo de formulário; recusa vazio e comprimento
menor que **8** (`MIN_LENGTH`, a mesma regra de `ChangePasswordRequest::min:8`,
citada em comentário — não é regra nova). Não existe senha por opção de linha de
comando (`--password=`) nem geração automática (`DG-02` não autoriza). Os dois
canais simultâneos são recusados como entrada ambígua.

### 2.6 Auditoria (`DG-09`)

`action = provision.superadmin`, `origin = 'system'`, `user_id = 0`
(a coluna é `NOT NULL` e o serviço coalesce `null` → `0`),
`company_id = null`, `entity = 'users'`, `entity_id` do usuário criado e
`after = { role, must_change_password, email mascarado }`. O `Request` é sintético
(`127.0.0.1`, user agent `gpros:create-superadmin`), porque o degrau não tem
contexto HTTP — nenhum valor do processo é usado.


---

## §3 Prova — matriz de testes (`CreateSuperAdminCommandTest`, 15 casos / 111 asserções)

```
Time: 00:02.062, Memory: 52.50 MB

OK (15 tests, 111 assertions)
```

Todos os casos executam o **comando real** (`Artisan::call`) dentro da transação do
teste (`DatabaseTransactions`) e medem o **efeito no banco**, não o texto do código.
As expectativas vêm do contrato (§7.2 e §3 do `ERR-01`), não do código sob teste.

| # | Caso | Contrato | O que é medido |
| - | ---- | -------- | -------------- |
| 1 | `test_email_obrigatorio_e_valido_antes_de_qualquer_escrita` | pré-condição de `T-SA-01` | sem `--email` e com e-mail inválido: `FAILURE`, mensagem cita `--email`, snapshot idêntico |
| 2 | `test_t_sa_01_cria_um_unico_superadmin_com_troca_de_senha_obrigatoria` | `T-SA-01`, `DG-02`, `DG-09` | 1 linha em `users` com `role/status/must_change_password/company_id/group_id` exatos, hash confere com a senha, `users + 1`, `audit_system + 1`, auditoria `origin='system'`/`entity='users'`/`user_id = 0`/`company_id = null`/e-mail **ausente** do `after_json` |
| 3 | `test_t_sa_02_segunda_execucao_e_inerte` | `T-SA-02` | 2ª execução `SUCCESS` sem escrita: snapshot e `updated_at` idênticos, **nenhuma** auditoria nova |
| 4 | `test_t_sa_02_email_existente_com_outro_papel_aborta_sem_alterar` | `T-SA-02` | `FAILURE`, mensagem de recusa, papel/`must_change_password`/snapshot intactos (sem escalada) |
| 5 | `test_t_sa_02_email_removido_aborta_sem_restaurar` | `T-SA-02` | `FAILURE` citando intervenção manual, `deleted_at` **preservado**, nenhum usuário novo |
| 6 | `test_t_sa_03_senha_nao_aparece_na_saida_nem_no_log` | `T-SA-03`/`I-7` | senha **não** em `Artisan::output()` nem em `after_json`/`before_json`; arquivo em `0600`; banco guarda hash (`Hash::check` verdadeiro, texto claro ausente) |
| 7 | `test_t_sa_03_arquivo_com_modo_diferente_de_0600_e_recusado` | `I-7` | arquivo `0644` ⇒ `FAILURE` citando `0600`, zero escrita |
| 8 | `test_t_sa_03_arquivo_dentro_do_repositorio_e_recusado` | `I-7` | arquivo `0600` **dentro** do repositório ⇒ `FAILURE` citando “dentro do repositório”, zero escrita, arquivo removido no `finally` |
| 9 | `test_t_sa_03_senha_ausente_ou_ambigua_e_recusada` | `DG-02`/`I-7` | sem canal ⇒ `FAILURE` (“Senha inicial obrigatória”); com os dois canais ⇒ `FAILURE` (“apenas um canal”); snapshot idêntico nos dois |
| 10 | `test_t_sa_03_canal_stdin_preserva_espacos_internos_e_recusa_senha_curta` | `I-7` | `fromStream` devolve `"  S3nha com espaco  "` (espaços internos intactos) e recusa `curta` |
| 11 | `test_t_sa_04_nao_cria_empresa_grupo_concessao_nem_servico` | `T-SA-04`/`I-4` | snapshot (8 contagens, incl. `audit_system`): só `users + 1`; o tenant pré-existente (empresa, grupo, concessão viva com os 4 flags) segue intacto; `company_id`/`group_id` nulos e **0** vínculos em `user_company_access` |
| 12 | `test_t_sa_05_producao_sem_force_falha_e_nao_escreve` | `T-NI-02`/`I-5` | com `APP_ENV=production` (forçado e restaurado em `finally`): `FAILURE`, mensagem cita `--force`, snapshot idêntico |
| 13 | `test_t_sa_05_dry_run_nao_escreve_e_nao_le_a_senha` | `I-5`/`I-6` | `--dry-run` com arquivo de senha **inexistente** ⇒ `SUCCESS`, relatório de simulação, snapshot idêntico |
| 14 | `test_g_4_nao_expoe_opcoes_de_remocao_ou_revogacao` | `G-4`/`RG-3` | `--prune`, `--revive-revoked`, `--reset-password`, `--password`, `--restore` **não** existem na definição (por ausência); `--password-file`/`--password-stdin` existem; `--prune` passado ao console ⇒ rejeitado antes de qualquer escrita e snapshot idêntico |
| 15 | `test_i_8_falha_na_auditoria_reverte_a_criacao_do_usuario` | `I-8` | `AuditLogService` stub que lança ⇒ `FAILURE` com a mensagem original, `users` com **0** linhas do e-mail, snapshot idêntico |

Observações de implementação do teste que merecem registro:

- `Artisan::output()` é sempre capturado **antes** de nova chamada ao comando (o buffer é reiniciado por `Artisan::call`);
- `$this->app['env'] = 'production'` é usado em `T-SA-05` e restaurado para `testing` em `finally`, para não contaminar os casos seguintes;
- as senhas de teste são aleatórias por caso (`bin2hex(random_bytes(4))`) e o `T-SA-03` verifica que o valor **não** vaza — o caso não é tautológico porque **NC-10** injeta o vazamento e ele falha;
- o trait `VerifiesCompanyIsolation` está no `use` da classe como convenção do projeto, mas **nenhum** método dele foi necessário: `T-SA-04` mede o isolamento por snapshot de contagens (o comando não tem ator HTTP). Registrado em `G3-P08`.


---

## §4 Prova — controles negativos (7 mutações, todas revertidas)

Protocolo herdado de `F3-SC`/`F3`/`G-2`: aplicar a mutação, **coletar o log de falha
antes de restaurar**, restaurar pelo backup e conferir `shasum -a 256` + `diff -q`.

| NC | Mutação temporária | Falha observada (teste / linha) | Contrato que o teste protege |
| -- | ------------------ | ------------------------------- | ---------------------------- |
| **NC-3** | remover o gate de `--force` (`:85`) | `T-SA-05`, linha 514 — `Failed asserting that 0 is identical to 1` (produção sem `--force` saiu `SUCCESS`) | `I-5` |
| **NC-4** | `must_change_password` → `false` (`:151`) | `T-SA-01`, linha 168 — saída `1` ≠ `0`, com `Verificação pós-escrita falhou … Transação revertida (I-8)` | `DG-02` + `I-8` |
| **NC-4b** | `DB::transaction(...)` → `value(...)` (sem transação) | `I-8`, linha 638 — `I-8: sem estado parcial. Failed asserting that 1 is identical to 0`: o usuário **persistiu** | `I-8` (atomicidade) |
| **NC-7** | acrescentar `{--prune}` à assinatura | `G-4`, linha 575 — `G-4: opção não pode existir: --prune` | `G-4`/`RG-3` |
| **NC-8** | remover a checagem de papel do usuário existente (`:205`) | `T-SA-02`, linha 255 — `0` ≠ `1`: houve escalada de privilégio | `DG-02` |
| **NC-9** | remover a exigência de modo `0600` (`SuperAdminCredentials:65`) | `T-SA-03` (modo), linha 343 — arquivo `0644` aceito | `I-7` |
| **NC-10** | imprimir a senha (`$this->line('SENHA=' . $password)`) | `T-SA-03` (vazamento), linha 319 — a saída **contém** a senha | `I-7` |

> **Numeração.** `NC-3`, `NC-4` e `NC-7` são os IDs do contrato (§7.4) aplicáveis a
> `G-3`; `NC-1`/`NC-2`/`NC-5`/`NC-6` são mutações de `G-2` e já foram provadas em
> `G2-VAL-01`. `NC-4b`, `NC-8`, `NC-9` e `NC-10` são **acréscimos locais** desta fase
> (rollback real, anti-escalada, modo de arquivo e vazamento de senha).

**Por que NC-4 e NC-4b são diferentes.** NC-4 prova que a **verificação**
pós-escrita detecta divergência e derruba o degrau; mas ele falha na asserção de
*exit code* (linha 168), **antes** de olhar o banco, e sozinho **não** provaria o
rollback. Com a transação trocada por `value(...)`, a asserção de estado (linha 638)
falha com o usuário gravado — é a prova de que o `DB::transaction` é o que garante
`I-8`, e não apenas a mensagem de erro.

Restauração conferida: `sha_cmd = b5815e77…6c5f` e `sha_cred = b659d44a…2641`
**idênticos antes e depois** das 7 mutações, `diff -q` vazio nos dois arquivos,
`grep` por `SENHA=`/`mutacao NC-7` sem resíduo, e a classe voltou a
`OK (15 tests, 111 assertions)` (`g3-lint-e-sha256.log`).

---

## §5 Regressão

### 5.1 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

```
== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=3s OK (36 tests, 476 assertions)
feature  EXIT=0 DURATION=34s OK (466 tests, 8166 assertions)
full     EXIT=0 DURATION=29s OK (502 tests, 8642 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

Delta atribuível à fase: **+15 testes / +111 asserções** — exatamente a classe nova,
medida isoladamente em §3. Linha de base da árvore sem a fase: `unit 36/476`,
`feature 451/8055`, `full 487/8531`. A contagem de **testes** de `feature` volta
exatamente ao valor homologado na G-2 (`451`, `G2-VAL-01` §5.1), o que confirma que
nada além da classe nova entrou na suíte.

### 5.2 Regressão direcionada (`T-REG-01`, `T-REG-02` + G-2)

```
OK (81 tests, 2718 assertions)
Time: 00:03.623, Memory: 62.50 MB
```

| Classe | Casos | Papel |
| ------ | ----- | ----- |
| `CreateSuperAdminCommandTest` | 15 | artefato desta fase |
| `InstanceProvisioningTest` | 13 | **G-2** intacto (`DG-01`, `I-1`…`I-6`, `I-8`, `DG-07`, `DG-09`) |
| `CoreSaasBootstrapTest` | 10 | `T-REG-01` |
| `CommercialProvisioningTest` | 15 | `T-REG-02` |
| `CommercialManagerIdentificationTest` | 12 | `T-REG-02` |
| `CommercialRollbackTest` | 6 | `T-REG-02` |
| `BusinessDomainLegacyRemovalTest` | 10 | `T-REG-02` |

Composição obtida por `phpunit --list-tests` com o mesmo `--filter`
(`g3-lista-selecao-regressao.log`), para que a contagem não dependa de estimativa.

### 5.3 Como reproduzir

Os testes exigem o MySQL 8.0 exclusivo de testes e o `runner.env` fora do
repositório; rodar `./vendor/bin/phpunit` direto no host **não** funciona (o
`phpunit.xml` cai em `sqlite` e aborta com
`SQLiteDatabaseDoesNotExistException: database/database.sqlite` — 15 erros de
ambiente, **0** asserções, nenhuma falha de código). O comando equivalente ao do
runner oficial é:

```bash
docker run --rm --network gpros_grafica_tests_network \
  --label 'com.gpros.projeto-compose=gpros-grafica-tests' \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/CreateSuperAdminCommandTest.php
# OK (15 tests, 111 assertions)
```



---

## §6 Integridade de G-2

O degrau anterior não foi tocado. Evidência:

| Verificação | Resultado |
| ----------- | --------- |
| `git status` dos arquivos de G-2 | `ProvisionInstanceCommand.php`, `InstanceProvisioningTest.php` (e o diretório `app/Support/Provisioning/`) continuam **`??` herdados** da G-2, com `mtime` de **16/11** — nenhum foi tocado nesta fase |
| `InstanceProvisioningTest` | **13/13** verdes dentro da seleção de §5.2 |
| `gpros:provision-instance` | nenhuma linha alterada, nenhuma opção nova; o comando continua exigindo `--force` fora de `local`/`development`/`testing` |
| `AuditLogService` | não foi alterado nesta fase; o comando usa a assinatura existente (`origin` já suportado desde `B0.1`) |
| Escopo de escrita | `G-3` escreve **apenas** em `users` e em `audit_logs` (esta última dentro da transação, com `origin = 'system'`) |

Nenhum arquivo de `frontend/`, nenhum controller/model/request/rota, nenhum seeder,
nenhuma migration, nenhuma dependência. Os três arquivos da fase são **novos**.

---

## §7 Comportamento operacional observável

### 7.1 `--dry-run` (exit **0**, senha não lida)

```
  Ambiente ........................................................... testing
  Modo ................................................. simulação (--dry-run)

   INFO  Simulação: nenhuma escrita foi feita e a senha não foi lida.

  Usuário a criar ............................ qa***@example.test (superadmin)
  Empresa / grupo ............................... nenhum (G-3 não cria tenant)
  Troca de senha no 1º acesso ...... obrigatória (must_change_password = true)
```

O e-mail sai **mascarado** (dois primeiros caracteres + `*`, domínio preservado).
Nenhuma consulta de senha é feita e nenhum `INSERT` é emitido.

### 7.2 `production` sem `--force` (exit **1**, zero escrita)

```
  Ambiente ........................................................ production
  Modo .............................................................. execução

   ERROR  Execução bloqueada no ambiente "production" sem --force (I-5).
          Ambientes liberados sem --force: local, development, testing.
```

O bloqueio acontece antes da consulta de e-mail e antes de `resolvePassword()`.

### 7.3 Execução real (relatório final)

`renderReport()` imprime: usuário (`#id` + e-mail mascarado), papel, “Empresa / grupo
— nenhum”, “Troca de senha no 1º acesso — obrigatória”, a tabela
`Tabela | Antes | Depois | Delta` com as **7** contagens e a linha de auditoria
(`provision.superadmin (origin = system)`). Nenhum dado pessoal além do e-mail
mascarado, nenhuma senha, nenhum hash.

### 7.4 O que o comando **não** faz (por contrato)

- não cria empresa, grupo, concessão, serviço ou vínculo de empresa (`I-4`/`DG-02`);
- não redefine senha, não reativa, não promove e não restaura usuário existente;
- não gera senha e não aceita senha por linha de comando;
- não apaga, não revoga e não faz *prune* de nada (`RG-3`/`G-4`);
- não grava auditoria em execução inerte ou em `--dry-run`.

---

## §8 Estado do Git

Arquivos desta fase (nenhum commit feito):

```
?? backend/app/Console/Commands/CreateSuperAdminCommand.php
?? backend/app/Support/Provisioning/            (diretório herdado da G-2; +1 arquivo)
?? backend/tests/Feature/CreateSuperAdminCommandTest.php
```

`backend/app/Support/Provisioning/` já era **não rastreado** antes desta fase (a G-2
criou `InstanceCatalogProvisioner`/`InstanceProvisioningReport` nele); o único arquivo
acrescentado ali é `SuperAdminCredentials.php`.

Documentação da fase:

```
?? docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-G3-relatorio.md
?? docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-ERR-01-G3/
```

O restante da árvore continua com as **53** entradas já acumuladas em `backend/`
antes desta fase (`M` + `??` de `G-2`, `pricing`, `F4-HTTP`, `F3-SC`, `B0`…), mais as
alterações herdadas de `docs/`. Nada disso é desta fase; a separação do commit está
em `G3-P07`.


---

## §9 Pendências

| ID | Descrição | Bloqueia |
| -- | --------- | -------- |
| `G3-P01` | **Aceite formal do Gerente** sobre as duas escolhas não decididas no contrato: (a) comprimento mínimo da senha inicial = **8** (espelho de `ChangePasswordRequest`); (b) `--name` com default `Superadmin` | homologação |
| `G3-P02` | As evidências brutas são `*.log` (regra 62 do `.gitignore`); só o índice `00-evidencias.md` é versionável | auditoria de terceiro |
| `G3-P03` | **Nenhuma execução real** do comando contra banco de homologação/`dev`: o caminho de escrita foi provado em banco de **testes** (transação do PHPUnit) | validação operacional |
| `G3-P04` | `T-NI-01` (junta completa `migrate → provision-instance → create-superadmin → POST /cpanel/companies → login do admin do tenant → GET /me/modules`) **não** foi executado — depende de tenant e é ponta a ponta HTTP | aceite da receita |
| `G3-P05` | O degrau seguinte (`G-3'`) exige o `superadmin` **autenticado** para `POST /api/v1/cpanel/companies`; a senha inicial só existe em canal fora do repositório, então o operador precisa concluir a troca obrigatória do 1º acesso antes de usar a API | operação |
| `G3-P06` | O mascaramento preserva o **domínio** do e-mail na saída e na auditoria; se a política exigir ocultar o domínio, é decisão de produto | privacidade |
| `G3-P07` | Árvore de trabalho não commitada (herdada): separar o commit desta fase com a mensagem sugerida `feat(cli): cria ator de plataforma com gpros:create-superadmin (G-3 / DG-02)` | versionamento |
| `G3-P08` | O trait `VerifiesCompanyIsolation` está no `use` da classe de teste sem uso efetivo (convenção do projeto); avaliar remoção ou uso real quando existir teste HTTP do degrau | higiene |
| `G3-P09` | `users.deleted_at` existe no schema sem `SoftDeletes` no model `User` — o comando contorna por leitura crua; a dívida estrutural permanece | dívida técnica |
| `G3-P10` | `gpros:provision-core` (caminho de desenvolvimento) **não** cria `superadmin`; a receita de produção continua `G-1 → G-2 → G-3 → G-3'`, sem convergência entre os caminhos | simplificação |

---

## §10 Declarações

- **Não** houve commit, push, deploy ou build.
- **Não** houve homologação: o veredito é de implementação + execução + teste automatizado.
- **Não** houve migration, alteração de schema, seeder, dependência nova ou arquivo de `frontend/`.
- Nenhuma escrita no banco `dev`: todas as medições ocorreram no banco de **testes** (`APP_ENV=testing`), dentro de transações do PHPUnit; as duas execuções de CLI de §7 são `--dry-run` e bloqueio de produção, ambas sem escrita.
- Todas as **7** mutações de controle negativo foram revertidas e conferidas por `diff -q` + `shasum -a 256` (`sha` idênticos, **0** resíduos de mutação no código).
- **G-2** permanece intacto (13 casos verdes; nenhum arquivo tocado).
- A árvore de trabalho segue **não commitada**.

