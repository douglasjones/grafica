# GRAF-COM-B1-FE-01-HOM-ISO-01 — Isolamento multiempresa das configurações comerciais do item

**Entrega:** `GRAF-COM-B1-FE-01-HOM-ISO-01`
**Objeto:** fechar a pendência `HOM02-P01` do relatório
`GRAF-COM-B1-FE-01-HOM-02-relatorio.md` — provar, com **duas empresas reais
coexistindo**, que as configurações comerciais de item
(`/api/v1/commercial/configurations`) respeitam a fronteira multiempresa em todas
as verificações `ISO-01`…`ISO-10`.
**Tipo:** prova de isolamento em **banco de testes efêmero**, pelo caminho de
produção (login real + HTTP real), **sem** alteração de produto.
**Data da execução:** 17/11/2026 14:13–14:18 (America/Sao_Paulo, UTC−03).
**Commit de referência:** `20e2c6b`.
**Instrumento novo:** `backend/tests/Feature/ItemConfigurationMultiCompanyIsolationTest.php`
(1.049 linhas, `DatabaseTransactions` + `VerifiesCompanyIsolation`).
**Veredito:** **APROVADO** — `ISO-01`…`ISO-10` executadas com **duas empresas**
(10 testes / **174 asserções**, 0 falhas), **8 controles negativos** executados
(**5 mutações detectadas**; as 3 inócuas são defesa em profundidade documentada),
e o banco de desenvolvimento permaneceu **intocado** por leitura antes/depois.

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-FE-01-HOM-ISO-01-relatorio.md` |
| Revisão | **R0** — emissão |
| Papel | Relatório de prova de isolamento; **não** propõe alteração de produto |
| Pendência fechada | `HOM02-P01` (isolamento com duas empresas não executável no `dev`) |
| Produto alterado nesta fase | **nenhum arquivo** (`backend/app`, `frontend/`, migrations, seeders, rotas, permissões, dependências) |
| Arquivo criado | `backend/tests/Feature/ItemConfigurationMultiCompanyIsolationTest.php` |
| Migration criada/aplicada | **nenhuma** |
| Commit / push / deploy | **não executados** |
| Banco usado | `gpros_grafica_tests` (container `gpros_grafica_tests_mysql`, rede `internal`, sem porta publicada) |
| Banco de desenvolvimento | **somente leitura** (`SELECT COUNT`), antes e depois — sem escrita |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-ISO-01/` |

## 1. Mapa de leitura (entregáveis exigidos)

| # | Entregável | Onde está |
|---|---|---|
| 1 | Prova de ambiente (banco de testes ≠ `dev`, migrations aplicadas, infra verificada) | §3 |
| 2 | Método: duas empresas reais, login real, controles positivos, `404` comparado a id inexistente | §4 |
| 3 | Fixtures criadas nas duas empresas (composição e identificação) | §5 |
| 4 | Matriz `ISO-01`…`ISO-10` — HTTP **e** estado persistido | §6 |
| 5 | Testes executados, contagens e falhas | §7 |
| 6 | Controles negativos (o artefato detecta o vazamento quando ele existe) | §8 |
| 7 | Prova de **não escrita** (rollback integral; `dev` intocado) | §9 |
| 8 | Contenção — o que **não** foi tocado e como isso é medido | §10 |
| 9 | Evidências versionadas e higiene | §11 |
| 10 | Achados, pendências com ID e **veredito** | §12 e §13 |

## 2. Objeto e fronteira

### 2.1 O que esta entrega fecha

`HOM02-P01` registrava que a fronteira “A não vê dado de B / B não vê dado de A”
ficou **não executada** porque a base de desenvolvimento tem **uma** empresa
(`companies_total = 1`). A homologação anterior provou a derivação da empresa a
partir do token, mas **não** a segregação entre dois tenants coexistentes.

Esta entrega cria as duas empresas no **banco de testes** (efêmero, sob
transação), com o **mesmo perfil de permissões** nas duas — de modo que qualquer
`404` só pode ser atribuído a **isolamento**, nunca a falta de permissão — e
executa as dez verificações da matriz pelo caminho de produção:

```
POST /api/v1/auth/login                     (token real de cada empresa)
GET  /api/v1/commercial/configurations          (listagem)
GET  /api/v1/commercial/configurations/{id}     (detalhe)
POST /api/v1/commercial/configurations          (criação)
PUT  /api/v1/commercial/configurations/{id}     (edição substitutiva)
GET  /api/v1/commercial/configurations/options  (payload CB1-08)
```

### 2.2 O que **não** é objeto desta entrega

| Item | Por quê |
|---|---|
| Revalidar regras de domínio (§8.2/§5.5) | Já cobertas por `ItemConfigurationServiceTest`; aqui o objeto é a **fronteira** |
| Revalidar transporte/envelope | Já coberto por `ItemConfigurationHttpTest` (`T-IS-01`…`T-IS-03`), em **uma** empresa |
| Rodada de interface (CDP) | A pendência é de fronteira de dados; a tela foi homologada em `HOM-02` |
| Correção de qualquer defeito | Nenhum defeito de isolamento foi encontrado (§12) |
| Criação de tenants no `dev` | Deliberadamente evitado: exigiria dado persistente de homologação (§12, `ISO01-P01`) |

## 3. Ambiente medido

Nada aqui é presumido: cada linha foi lida da infraestrutura no momento da rodada.

| Item | Valor medido | Como |
|---|---|---|
| Container de testes | `gpros_grafica_tests_mysql` — **running**, criado em `2026-10-16T20:14:16Z` | `docker inspect` |
| Portas publicadas | **nenhuma** (`docker port` vazio; `PortBindings={}`) | `run-suites.sh verify` |
| Rede do MySQL de testes | `gpros_grafica_tests_network` — **`internal=true`**, membros `[gpros_grafica_tests_mysql]` | `docker network inspect` |
| Volume | `gpros_grafica_tests_mysql_data` (label `gpros-grafica-tests`), **exclusivo** | `docker volume inspect` |
| Containers persistentes na rede | **nenhum** (o runner é efêmero) | `docker ps` |
| `gpros_grafica_backend` | **ausente** — a rodada não sobe o backend do `dev` | `docker ps` |
| MySQL | `mysql  Ver 8.0.46 for Linux on aarch64` | `docker exec … mysql --version` |
| Docker Engine | `29.2.1` | `docker version` |
| PHP / PHPUnit | `PHP 8.3.33` / `PHPUnit 11.5.55` | cabeçalho do log do runner |
| Banco alvo | `gpros_grafica_tests` (usuário dedicado, credencial fora do repositório) | `snapshot-db.sh` |
| Banco `dev` | `gpros_grafica_dev` — **somente leitura** nesta fase | `snapshot-db.sh` |
| Migrations | aplicadas no banco de testes pela própria suíte (nada aplicado no `dev`) | `migrate` do runner |
| Commit | `20e2c6b` | `git rev-parse --short HEAD` |
| Verificação de infra | `steps_failed=0 suite_exit=0` | `infrastructure/tests/run-suites.sh verify` (`iso01-verify-infra.log`) |

**Por que o banco de testes e não o `dev`:** criar dois tenants no banco de
desenvolvimento exigiria **dado persistente de homologação** (empresas, perfis,
usuários, itens, fichas, configurações) que não deve ser deixado para trás e que
não tem rota de descarte (`HOM02-P02`). O banco de testes roda **o mesmo caminho
de produção** — login real, HTTP real, `CompanyContext` real, middleware real —
sob transação com rollback. A diferença é de **retenção do dado**, não de
código executado. Limite declarado em `ISO01-P01`.

## 4. Método e instrumentação

### 4.1 Como as duas empresas coexistem

O cenário é montado pelo harness de isolamento do produto
(`backend/tests/Support/VerifiesCompanyIsolation.php`, entrega `GRAF-COM-B0` §B0.3),
sem nenhum atalho de banco no lugar da API:

| Passo | Instrumento | O que garante |
|---|---|---|
| Empresa | `createIsolationActor('ISO Empresa A')` / `(…'B')` | `companies` + `groups` + `users` + `user_company_access` + `group_module_permissions` |
| Token | `POST /api/v1/auth/login` real (senha real, `company_id` explícito) | O token é **emitido pelo produto**, não sintético |
| Permissões | `view` + `create` + `update` **idênticas** nas duas empresas, no escopo `commercial.configurations` | Um `404` **não** pode ser atribuído a falta de permissão |
| Troca de ator | `asIsolationActor($token)` → `Auth::forgetGuards()` | O `RequestGuard` não reaproveita o usuário anterior (falso verde de isolamento) |
| Dados de negócio | `POST /api/v1/commercial/configurations` real de cada empresa | As configurações nascem pelo caminho de produção, com `company_id` derivado do token |

### 4.2 Oráculos independentes (a expectativa não é escrita à mão)

O artefato **não** compara a resposta com uma constante inventada; ele compara
com o **próprio dado criado** (`$scenario['configuration_a']`,
`$scenario['fixture_a']['item']->id`, `code = 'ISO-A'`) e com a **base**, por
`DB::table(...)` direto:

1. **Controle positivo sempre presente.** Cada verificação de recusa é
   acompanhada de uma operação **legítima** que precisa funcionar: `ISO-01`/`ISO-02`
   listam a própria configuração; `ISO-03`/`ISO-06` leem a própria
   (`assertOwnRecordIsAccessible`, com o **mesmo** ator da recusa); `ISO-04` grava
   a própria (`width_m` 0.9000 → 0.9500 **persistido**); `ISO-09` cria a própria e
   confere a empresa da linha. Em `ISO-05` o controle é o próprio cenário: as duas
   configurações nascem de `POST` real (helper `createConfiguration`, com
   `assertCreated`), e as três recusas deixam as contagens de A e de B
   **inalteradas**. Sem isso, um `404` genérico (ou uma rota quebrada) passaria
   como “isolamento”.
2. **`404` comparado a id inexistente.** `ISO-03` exige que o `404` de registro
   estrangeiro seja **idêntico** ao de um id que nunca existiu (`code`,
   `message`, ausência de `data`) — §8.2 linha 8 / §8.4: registro de outra
   empresa é **indistinguível** de inexistente.
3. **Estado persistido, não só HTTP.** `configurationSnapshot($id)` devolve a
   linha de `quote_item_configurations` + as escolhas de
   `quote_item_configuration_choices`; a igualdade `antes === depois` é asserida
   com `assertSame` estrutural, incluindo `updated_at`.
4. **Integridade referencial conferida em SQL.** `ISO-10` fecha com **5 junções**
   que procuram vínculo cruzado (`configuração → item`, `configuração → versão de
   ficha`, `escolha → configuração`, `escolha → atributo`, `escolha → opção`),
   todas com `whereColumn(... '<>')` = **0 linhas**.
5. **Identidades de fixture.** `fixtureIdentityIds()` caminha o cenário inteiro
   (`walkIdentityIds`) e permite provar que nada de uma empresa aparece na
   resposta da outra, sem depender de campo específico.

### 4.3 Isolamento do instrumento

* `DatabaseTransactions` — **rollback integral** ao fim de cada teste: nenhuma
  fixture sobrevive (§9).
* Runner efêmero (`gpros-grafica-runtime:local`) na rede
  `gpros_grafica_tests_network`, com o mesmo env-file e mounts do
  `run-suites.sh`; container removido ao fim de cada execução.
* Credencial de teste lida de `~/.config/gpros-grafica-tests/` (fora do
  repositório) e **nunca** impressa nos logs (§11).

## 5. Fixtures das duas empresas

Mesmo desenho nas duas empresas — se o desenho fosse diferente, uma diferença de
resposta poderia ser atribuída ao dado, não à fronteira.

| Elemento | Empresa A | Empresa B |
|---|---|---|
| Empresa / perfil / usuário | `ISO Empresa A …` + perfil próprio + `isolamento-…@example.com` | `ISO Empresa B …` + perfil próprio + `isolamento-…@example.com` |
| Token | login real de A | login real de B |
| Categoria de catálogo | 1 | 1 |
| Item configurável | code **`ISO-A`** | code **`ISO-B`** |
| Características (5) | `Acabamento A` (seleção única, **obrigatória**, ordem 1), `Papel A` (seleção única, 2), `Observação A` (texto, 3), `Cores A` (número, 4), `Verniz A` (booleano, 5) | idem com sufixo **`B`** |
| Opções | `Fosco A`, `Brilhante A` (ordens 1 e 2) | `Fosco B`, `Brilhante B` |
| Ficha técnica + versão | 1 ficha com **1 versão ativa** | 1 ficha com **1 versão ativa** |
| Configuração | `Configuração da empresa A` — `0.9000 × 1.2000`, 2 escolhas | `Configuração da empresa B` — `1.5000 × 2.0000`, 2 escolhas |

**Identificação dos registros.** Os ids são **efêmeros por construção**: nascem
dentro da transação e são revertidos no fim do teste — não há id estável a
publicar. A identificação é feita por **code/nome com sufixo** (`ISO-A`/`ISO-B`,
`Fosco A`/`Fosco B`), e o teste resolve todo id a partir do objeto retornado pelo
próprio `POST`. Amostra real de ids de empresa observada em execução (controle
`NC-7b`, §8): **A = 10198**, **B = 10199** — sequência crescente, par diferindo em
1, exatamente o que o controle usa para detectar troca de empresa.

Composição final do cenário, por teste: **2 empresas, 2 perfis, 2 usuários, 2
categorias, 2 itens, 10 características, 4 opções, 2 fichas, 2 versões ativas, 2
configurações, 4 escolhas** — tudo revertido.

## 6. Matriz `ISO-01`…`ISO-10`

Legenda: **OK** = aprovada na rodada final (`iso01-final.log`).

| # | Verificação | Chamadas HTTP | Asserção de contrato | Asserção de persistência | Resultado |
|---|---|---|---|---|---|
| **ISO-01** | A lista **somente** as configurações de A | `GET /configurations` (token A) | `200`, `meta.total = 1`, `data` com 1 item, `catalog_item.code = 'ISO-A'`, id de B **ausente** | `assertIndexIsScopedToOwnCompany` (invariante do harness B0.3) | **OK** |
| **ISO-02** | B lista **somente** as de B (simétrico) | `GET /configurations` (token B) | idem, `code = 'ISO-B'`, id de A **ausente** | idem | **OK** |
| **ISO-03** | B **não lê** a configuração de A por id | `GET /configurations/{idA}` (B) + `GET` de id inexistente (`999999999`) + `GET` legítimo (B) | `404` com `code = configuration.not_found`, **sem** `data`, `errors.id`, corpo **idêntico** ao de id inexistente, corpo sem `ISO-A` nem nome de atributo de A; controle positivo `200` para B na própria | `assertOwnRecordIsAccessible` (B) — o caminho de leitura não escreve, logo não há estado a conferir | **OK** |
| **ISO-04** | B **não atualiza** a configuração de A | `PUT /configurations/{idA}` (B) + `PUT` legítimo (A) | `404` + `code = configuration.not_found` + `assertJsonMissingPath('data')` | `configurationSnapshot(idA)` **idêntico** antes/depois (linha **e** escolhas), `width_m` segue `0.9000`, `updated_at` inalterado; depois o `PUT` de A grava `0.9500` | **OK** |
| **ISO-05** | B **não usa** atributo/opção de A nem configura item de A | 3 × `POST /configurations` (B) | (1) item B + atributo A → `422 configuration.choice_foreign_attribute` em `choices.1.catalog_item_attribute_id`; (2) item B + opção A → `422 configuration.choice_foreign_option` em `choices.0.option_id`; (3) item A → `404 configuration.item_not_found` em `catalog_item_id`; todos sem `data` e sem citar nome de atributo de A | contagem de configurações de **B** e de **A** inalterada pelas 3 recusas (as 2 do cenário foram criadas por `POST` real antes) | **OK** |
| **ISO-06** | A **não lê** a configuração de B (simétrico de `ISO-03`) | `GET /configurations/{idB}` (A) + `GET` de id inexistente | `404` `configuration.not_found`, `errors.id`, sem `data`, corpo **idêntico** ao de id inexistente e sem `ISO-B` | `assertOwnRecordIsAccessible` (A) na própria configuração | **OK** |
| **ISO-07** | `/options` de B **não expõe** dados de A | `GET /configurations/options` (B) | catálogo configurável de B com **1** item (`ISO-B`) e as **5** características dele; nenhuma característica/opção de A | todo id do fixture de B **presente** e interseção com os ids do fixture de A **vazia** (`collectIdentityIds` em qualquer profundidade) | **OK** |
| **ISO-08** | `/options` de A **não expõe** dados de B | `GET /configurations/options` (A) | idem, `ISO-A`, **1** item, **5** características | idem, simétrico | **OK** |
| **ISO-09** | `company_id` do cliente **não** muda o contexto | `GET`/`POST` com `?company_id`, cabeçalho e corpo forjados (A tentando B e vice-versa) | listagem continua a do token; `POST` cria na empresa do **token**, não na do payload | `assertIndexIsScopedToOwnCompany` + `assertClientCompanyIdIsNotAuthoritative` + `assertStoreIgnoresClientCompanyId` (linha criada com o `company_id` do token) | **OK** |
| **ISO-10** | Conferência final de persistência cruzada | `GET`/`PUT` cruzados nas duas direções | todos `404` | snapshots de A e de B **inalterados**; 1 configuração por empresa; **5 junções** de integridade cruzada = **0** | **OK** |

### 6.1 Cobertura em termos de contrato

| Regra | Onde é provada |
|---|---|
| Empresa derivada **exclusivamente** do token (`CompanyContext`) | `ISO-09` (query, cabeçalho, corpo) |
| Registro de outra empresa = **inexistente** (`404`, sem revelar existência) | `ISO-03`, `ISO-04`, `ISO-06`, `ISO-10` |
| Listagem escopada (total **e** conteúdo) | `ISO-01`, `ISO-02`, `ISO-09` |
| Insumo estrangeiro recusado **sem gravar** (`422` com `code` de contrato) | `ISO-05` |
| Payload de criação (`/options`) escopado nas **duas** camadas (itens + versões ativas) | `ISO-07`, `ISO-08` |
| Integridade referencial entre tenants | `ISO-10` |
| Recusa não altera estado (nem `updated_at`) | `ISO-04`, `ISO-05`, `ISO-10` |

## 7. Testes executados

| Execução | Comando (dentro do runner efêmero) | Resultado | Tempo | Log |
|---|---|---|---|---|
| Artefato novo, rodada final | `php artisan test tests/Feature/ItemConfigurationMultiCompanyIsolationTest.php` | **OK (10 tests, 174 assertions)** | 5,773 s | `iso01-final.log` |
| Filtro do módulo (regressão do workspace) | `--filter ItemConfiguration` | **OK (54 tests, 1.019 assertions)** | 5,341 s | `iso01-filtro-itemconfiguration.log` |
| Infra de testes | `infrastructure/tests/run-suites.sh verify` | `steps_failed=0 suite_exit=0 suites_ran=0` | — | `iso01-verify-infra.log` |

Distribuição das asserções do artefato (medida no arquivo): 38 `assertSame`,
12 `assertJsonPath`, 10 `assertNotFound`, 8 `assertOk`, 6 `assertJsonMissingPath`,
5 `assertStringNotContainsString`, 5 `assertJsonValidationErrors`,
4 `assertCount`, 3 `assertNotContains`, 3 `assertContains`, 2 `assertStatus`,
2 `assertJsonCount`, 1 `assertCreated` e 6 chamadas do harness B0.3
(`assertOwnRecordIsAccessible` ×2, `assertIndexIsScopedToOwnCompany` ×2,
`assertClientCompanyIdIsNotAuthoritative`, `assertStoreIgnoresClientCompanyId`).

**Falhas na rodada final: nenhuma.** Nenhum `500`, nenhum erro de banco, nenhum
aviso de ambiente no log.

## 8. Controles negativos — o artefato não é tautológico

Cada controle **muta uma linha de produto** que deveria proteger a fronteira,
executa o artefato, registra a falha **antes** de reverter e restaura o arquivo.
A restauração é provada por **SHA-256 idêntico** ao da linha de base
(`iso01-hashes-baseline.sha256` × `iso01-hashes-final.sha256`) e por `git diff`
**vazio** nos dois serviços.

| NC | Mutação (arquivo, ponto) | Esperado | Observado | Asserções |
|---|---|---|---|---|
| **NC-1** | `ItemConfigurationService::resolveConfiguration` **sem** `forCompany($companyId)` | leitura cruzada deixa de ser `404` | **5 falhas** — `ISO-03` (`200` em vez de `404`), `ISO-04` (`configuration.item_not_found` em vez de `configuration.not_found`), `ISO-06`, `ISO-09` (via harness, `VerifiesCompanyIsolation.php:259`) e `ISO-10` | 116 |
| **NC-2** | `ItemConfigurationService::paginate` **sem** `forCompany($companyId)` | listagem passa a mostrar 2 configurações | **3 falhas** — `ISO-01` e `ISO-02` (`2` em vez de `1` em `meta.total`) e `ISO-09` (invariante de listagem, `VerifiesCompanyIsolation.php:251`) | 143 |
| **NC-3** | `ItemConfigurationOptionsService::items()` **sem** `forCompany($companyId)` | `/options` exporia o item da outra empresa | **nenhuma falha** (10/10 OK) — mutação **inócua**: `activeVersionsByItem()` filtra a mesma empresa e elimina o item estrangeiro de qualquer forma | 174 |
| **NC-4** | `activeVersionsByItem()` **sem** o filtro de empresa (versão + `whereHas`) | idem | **nenhuma falha** — mutação **inócua**: `items()` já reduziu o conjunto aos itens da empresa | 174 |
| **NC-5** | NC-3 **+** NC-4 (as duas camadas do `/options`) | `/options` de B exibe dados de A | **2 falhas** — `ISO-07` e `ISO-08`: “O catálogo configurável de B tem um único item. Failed asserting that actual size **2** matches expected size **1**” | 150 |
| **NC-6** | `ItemConfigurationService::resolveItem` **sem** `forCompany($companyId)` | item estrangeiro deixa de ser “inexistente” | **1 falha** — `ISO-05`: `422 configuration.item_without_active_version` (“O item não possui ficha técnica com versão ativa”) em vez de `404 configuration.item_not_found` | 168 |
| **NC-7** | `create()` gravando `$data['company_id']` (payload já validado) | criação na empresa do cliente | **nenhuma falha** — mutação **inócua**: `company_id` **não** sobrevive à validação do `Request`, logo `$data['company_id']` não existe | 174 |
| **NC-7b** | `create()` gravando `$request->input('company_id')` (requisição crua) | criação na empresa do cliente | **1 falha** — `ISO-09`: “O `company_id` do cliente não pode definir a empresa do registro criado. Failed asserting that **10198** is identical to **10199**” (`VerifiesCompanyIsolation.php:285`) | 167 |

> `NC-7` foi **superado** por `NC-7b`: o primeiro mutou o serviço lendo o **payload
> validado** (`$data`), que já não contém `company_id`; só a leitura da
> **requisição crua** reproduz o ataque. O log intermediário foi preservado em
> `iso01-nc7.log` por transparência do método.

### 8.1 Leitura dos controles

* **5 de 7 mutações isoladas são detectadas** (`NC-1`, `NC-2`, `NC-5`, `NC-6`,
  `NC-7b`) — a matriz cobre leitura individual, listagem, payload de criação,
  resolução de item e autoridade do `company_id`.
* **`NC-3`/`NC-4` inócuas isoladamente = defesa em profundidade, não lacuna.**
  Remover **uma** das duas camadas do `/options` não muda o observável; remover
  **as duas** (`NC-5`) muda. Registrado como achado `ISO01-A01`.
* **`NC-7` inócua e `NC-7b` detectada = a validação já descarta o campo.** O
  `Request` não deixa `company_id` chegar ao serviço; a violação só aparece se o
  serviço ler a requisição crua. Achado `ISO01-A03`.
* **`NC-6` revela o valor da primeira camada.** Sem escopo em `resolveItem`, o
  item estrangeiro cai em `422 item_without_active_version`: a gravação continua
  bloqueada, mas o observável do contrato (item de outra empresa indistinguível
  de inexistente) quebraria. Achado `ISO01-A02`.
* **Nenhum controle produziu efeito colateral**: todas as mutações ficaram
  restritas aos dois serviços, revertidas e conferidas por hash antes da rodada
  final (`iso01-final.log` = 10/174).

## 9. Prova de não escrita

### 9.1 Banco de testes (`gpros_grafica_tests`)

`snapshot-db.sh` lê 12 contagens em **antes** (14:14:59) e **depois** (14:18:11),
cobrindo as **9 execuções** entre as duas leituras (os 8 controles negativos e a
rodada final):

| Tabela | antes | depois |
|---|---|---|
| `companies` | 1 | **1** |
| `users` | 1 | **1** |
| `groups` | 1 | **1** |
| `modules` | 25 | **25** |
| `group_module_permissions` | 21 | **21** |
| `catalog_items` | 0 | **0** |
| `catalog_item_attributes` | 0 | **0** |
| `catalog_attribute_options` | 0 | **0** |
| `technical_sheets` | 0 | **0** |
| `technical_sheet_versions` | 0 | **0** |
| `quote_item_configurations` | 0 | **0** |
| `quote_item_configuration_choices` | 0 | **0** |

**Zero resíduo**: nenhuma empresa, item, ficha ou configuração sobreviveu às 9
execuções (nem à rodada inicial, que precedeu a leitura `antes`) — o
`DatabaseTransactions` reverteu tudo, inclusive os `POST` legítimos do cenário.

### 9.2 Banco de desenvolvimento (`gpros_grafica_dev`) — intocado

| Tabela | antes | depois |
|---|---|---|
| `companies` | 1 | **1** |
| `users` | 1 | **1** |
| `groups` | 4 | **4** |
| `modules` | 24 | **24** |
| `group_module_permissions` | 64 | **64** |
| `catalog_items` | 5 | **5** |
| `catalog_item_attributes` | 2 | **2** |
| `catalog_attribute_options` | 3 | **3** |
| `technical_sheets` | 10 | **10** |
| `technical_sheet_versions` | 12 | **12** |
| `quote_item_configurations` | 1 | **1** |
| `quote_item_configuration_choices` | 1 | **1** |

O `dev` foi **apenas lido** (`SELECT COUNT`). A configuração id 1 que aparece ali
é o rascunho de homologação herdado de `HOM02-P02` — não foi criada, editada nem
removida nesta fase.

## 10. Contenção — o que **não** foi tocado

| Verificação (medida, não declarada) | Resultado |
|---|---|
| `git status --porcelain backend/app` — serviços do módulo | **0 alterações nesta fase**: `ItemConfigurationService.php` e `ItemConfigurationOptionsService.php` **não aparecem** no `git status`; `git diff` dos dois = **vazio** |
| Hash dos serviços antes × depois | **idêntico** (`0c5cf198…6c14` e `668dc388…1e07`) — nenhuma mutação sobreviveu |
| `backend/tests/Support/VerifiesCompanyIsolation.php` | **não alterado** (`git diff` vazio) — o harness B0.3 foi **usado**, não modificado |
| `frontend/` | **0 arquivos tocados** nesta fase |
| `backend/database/migrations*`, seeders | **0 arquivos tocados** nesta fase |
| Rotas, `Requests`, `Controllers`, `Models`, permissões | **0 arquivos tocados** nesta fase |
| `composer.json` / `package.json` / dependências | **nenhuma** |
| Migration criada/aplicada | **nenhuma** (nem no `dev`, nem além do que a suíte já aplica no banco de testes) |
| Arquivo novo | **1**: `backend/tests/Feature/ItemConfigurationMultiCompanyIsolationTest.php` |
| Commit / push / deploy / build | **não executados** |

**Árvore de trabalho (herdada).** `git status --porcelain` = **284 entradas**
(39 `M` + 245 `??`), todas anteriores a esta fase, de entregas não commitadas
(F1, F2-09, F3, F4-HTTP, pricing). A contribuição desta entrega é **exatamente
uma** entrada `??` — o arquivo de teste —, o que confirma a contenção: nada mais
no `backend/` ou no `frontend/` foi tocado nesta rodada.

**Ruído de infraestrutura.** O `run-suites.sh verify` registra
`gpros_grafica_backend: status=ausente` — não é falha desta fase: o backend do
`dev` simplesmente não estava de pé no momento da verificação, e a prova roda em
runner efêmero (por isso `suites_ran=0`).

## 11. Evidências versionadas e higiene

Diretório: `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-ISO-01/`

| Arquivo | Conteúdo |
|---|---|
| `iso01-final.log` | Rodada final do artefato — `OK (10 tests, 174 assertions)` |
| `iso01-filtro-itemconfiguration.log` | `--filter ItemConfiguration` — `OK (54 tests, 1.019 assertions)` |
| `iso01-nc1.log` … `iso01-nc7b.log` | Saída de cada controle negativo (8 arquivos; falhas com arquivo:linha) |
| `iso01-saidas.txt` | **Cópia versionada** de todas as saídas acima (260 linhas), porque `*.log` é gitignored |
| `iso01-verify-infra.log` | `run-suites.sh verify` — `steps_failed=0 suite_exit=0` |
| `iso01-db-antes.txt` / `iso01-db-depois.txt` | Contagens do banco de testes **e** do `dev`, antes e depois |
| `iso01-hashes-baseline.sha256` / `iso01-hashes-final.sha256` | SHA-256 dos dois serviços, antes e depois das mutações |

**Higiene de credencial.** As senhas de teste vêm de
`~/.config/gpros-grafica-tests/env.mysql` e `runner.env` (fora do repositório); o
env-file é montado no container em tempo de execução. Nenhuma senha, token ou
cadeia de conexão aparece nos logs versionados — os artefatos contêm apenas
nomes de tabela, contagens, `code` de contrato, nomes de teste e caminhos de
arquivo. Os emails de fixture são gerados por `uniqid()` e não são reais.

**Limitação de rastreabilidade (`ISO01-P02`).** `*.log` é ignorado pelo
`.gitignore` na raiz (linha 62). Por isso as saídas brutas estão consolidadas em
`iso01-saidas.txt`, que **é** versionado.

## 12. Achados e pendências

### 12.1 Achados (observações — **nenhum defeito**)

| ID | Achado | Natureza |
|---|---|---|
| `ISO01-A01` | `/options` protege a fronteira em **duas** camadas redundantes (`items()` por empresa **e** `activeVersionsByItem()` por empresa). Remover uma isolada não altera o observável (`NC-3`, `NC-4`) | Defesa em profundidade — documentada para quem for refatorar o serviço |
| `ISO01-A02` | Sem `forCompany` em `resolveItem`, o item estrangeiro produz `422 item_without_active_version` em vez de `404 item_not_found`. A gravação continua bloqueada pela camada seguinte, mas o observável do contrato muda | Reforça que as **duas** condições são necessárias para a resposta correta |
| `ISO01-A03` | `company_id` enviado pelo cliente **não** chega ao `$data` do serviço (descartado na validação do `Request`); um serviço que leia a requisição crua criaria na empresa do cliente (`NC-7b`) | Documenta onde está a defesa efetiva |
| `ISO01-A04` | O banco `dev` mantém o rascunho de homologação (configuração id 1, 1 escolha) da entrega `HOM-02` | Herdado; rastreado em `HOM02-P02` |

### 12.2 Pendências

| ID | Pendência | Impacto | Encaminhamento |
|---|---|---|---|
| `ISO01-P01` | Prova executada no **banco de testes** (efêmero), não no `dev` | o caminho é o de produção, mas o ambiente não é persistente | aceitar como decisão de higiene; se o Gerente quiser prova no `dev`, autorizar dois tenants persistentes e sua limpeza prévia |
| `ISO01-P02` | `*.log` são gitignored | rastreabilidade | mitigado por `iso01-saidas.txt` (versionado); manter a convenção |
| `ISO01-P03` | `HOM02-P03` (o `PUT` não promove `updated_at`) segue **aberta** | observação de contrato, **não** de isolamento | esta fase só confirma que `updated_at` **não** muda em recusa (`ISO-04`); a decisão sobre promovê-lo na edição legítima é de outra fase |
| `ISO01-P04` | Sem cobertura de descarte/arquivamento | não existe rota `DELETE`/`PATCH` de situação no contrato | fora de escopo; a matriz cobre apenas as rotas existentes |
| `ISO01-P05` | Árvore de trabalho com **284** entradas não commitadas | risco de commit misto | separar o commit desta entrega (mensagem sugerida: `test(commercial): prova isolamento multiempresa das configuracoes comerciais (GRAF-COM-B1-FE-01-HOM-ISO-01)`) |

## 13. Veredito

**APROVADO.**

| Critério | Resultado |
|---|---|
| `ISO-01`…`ISO-10` executadas com **duas empresas** | **10/10** aprovadas, **174 asserções**, 0 falhas |
| Fronteira nas **duas** direções (A↛B e B↛A) | provada em `ISO-01`/`ISO-02`, `ISO-03`/`ISO-06`, `ISO-07`/`ISO-08`, `ISO-10` |
| Recusa **sem** escrita (nem `updated_at`) | provada por snapshot estrutural em `ISO-04`, `ISO-05`, `ISO-10` |
| Registro estrangeiro **indistinguível** de inexistente | provado em `ISO-03` (mesmo `code`, sem `data`, resposta idêntica) |
| `company_id` do cliente **não** é autoridade | provado em `ISO-09` (query, cabeçalho, corpo) |
| Artefato **não** tautológico | **5 de 7** mutações detectadas (`NC-1`, `NC-2`, `NC-5`, `NC-6`, `NC-7b`); as 2 inócuas são defesa em profundidade/validação, documentadas |
| Produto alterado | **nenhum** — serviços com hash idêntico e `git diff` vazio |
| Resíduo em banco | **zero** no banco de testes; **zero** de escrita no `dev` |
| Contrato violado | **nenhum** — todos os `code` observados são do contrato (`configuration.not_found`, `configuration.item_not_found`, `configuration.choice_foreign_attribute`, `configuration.choice_foreign_option`) |

**Pendência fechada:** `HOM02-P01` — a fronteira multiempresa das configurações
comerciais do item está **provada**, e não mais “não executável”. A ressalva da
entrega anterior (“aprovado só para uma empresa”) **deixa de valer** para este
workspace.

**Ressalva de escopo:** a aprovação cobre a **fronteira de dados** do recurso
`/api/v1/commercial/configurations`. Não cobre descarte/arquivamento (rota
inexistente) nem a promoção de `updated_at` na edição legítima (`HOM02-P03`,
seguem abertas por decisão de contrato).

## 14. Declarações finais

* **Nenhum** arquivo de produto foi alterado: `backend/app/` com **0** mudanças
  nesta fase (os dois serviços mutados nos controles voltaram ao hash de origem);
  `frontend/`, migrations, seeders, rotas, `Requests`, permissões e dependências
  **intocados**.
* **Nenhuma** migration, seeder ou alteração de schema foi criada ou aplicada.
* **Nenhuma** suíte completa foi executada nesta fase — apenas o artefato novo, o
  filtro `ItemConfiguration` e o `verify` de infraestrutura; a suíte oficial não
  foi necessária porque nada executável de produto mudou.
* **Nenhum** commit, push, deploy ou build foi executado.
* O banco de desenvolvimento foi **apenas lido** (`SELECT COUNT`), antes e depois.
* As credenciais de teste permanecem **fora do repositório** e não aparecem em
  nenhuma evidência versionada.
* **Não houve STOP**: nenhum sintoma de vazamento entre empresas, `500`, falha de
  persistência ou contrato violado foi observado.

**Fim do relatório.**

