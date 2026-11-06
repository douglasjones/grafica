# GRAF-COM-B1-F3-SC-R07 — re-verificação independente do defeito de revogação de escopo

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R07 (re-verificação do R06)
**Produto:** GPROS Gráfica · **Data:** 5 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `ab5f40b` · **Commit nesta rodada:** não · **Push/deploy:** não

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Re-verificar de forma independente a correção do **F3-SC-R06** (revogação explícita de escopo desfeita pela herança do módulo-pai) e fechar a lacuna de teste que deixou o defeito passar |
| Tipo de entrega | **Teste de verificação independente** + consolidação da causa-raiz. **Nenhuma alteração de código de produto nesta rodada** |
| Arquivo criado | `backend/tests/Feature/PermissionMatrixRevocationTest.php` (560 linhas, 5 testes, 67 asserções) |
| Arquivo alterado | nenhum |
| Migration | **não** (schema intocado) |
| `frontend/` | **não** tocado |
| Commit / push / deploy | **não** |
| Veredito | **CONCLUÍDO (R07)** — defeito reproduzido, causa-raiz consolidada, correção provada sensível por 3 controles negativos, suíte oficial verde |
| Documento relacionado | `docs/reports/GRAF-COM-B1-F3-SC-R06-relatorio.md` (correção original) · `docs/reports/GRAF-COM-B1-ARQ-02.md` (contrato de autorização R3/R4) |

## §1 — Objetivo e escopo desta rodada

### 1.1 O que foi pedido

Verificar, de forma independente, a correção do **F3-SC-R06** — revogação explícita de um escopo
de permissão desfeita pela herança do módulo-pai — cobrindo cinco pontos de uma correção de
autorização: **(1)** reprodução do defeito, **(2)** autorização positiva, **(3)** negação sem
permissão, **(4)** isolamento multiempresa e **(5)** regressão dos fluxos afetados.

### 1.2 O que foi feito

1. A causa-raiz do R06 foi **reconsolidada a partir do código** (`§2`) — inclusive o **alcance
   real** do defeito, que é menor do que a primeira leitura sugere (`§2.4`).
2. Foi escrito um **artefato de verificação novo e independente** (`§3`), que exercita o
   **caminho de produto** (HTTP `GET`/`PUT /api/v1/groups/{id}/permissions` + login real), e não
   apenas o serviço interno como no R06.
3. O artefato foi provado **sensível ao defeito** por três controles negativos independentes
   (`§5`), com restauração byte a byte comprovada por SHA-256.
4. A suíte oficial foi reexecutada no estado final (`§4.3`).

### 1.3 O que **não** foi feito (limites explícitos)

- Nenhuma linha de código de produto foi alterada nesta rodada: a correção do R06 já está no
  *working tree* (não commitada) e foi **verificada como suficiente** para os cinco pontos.
- Nenhuma migration, seeder, dependência, configuração, `frontend/` ou infraestrutura.
- Nenhum commit, push, deploy ou build.
- A política de herança para escopo **nunca concedido** (`D-B1-07` / `F2-07 P-01`) **não** foi
  decidida — ela continua aberta e está **travada por teste** (a herança segue valendo).

## §2 — Causa-raiz consolidada

### 2.1 Defeito observado × esperado

| | Comportamento |
| --- | --- |
| **Observado (R06)** | Administrador revoga uma funcionalidade na matriz de Perfis; a linha é gravada como revogada, mas o usuário do perfil **continua autorizado** porque o módulo-pai segue concedido. A revogação é um *no-op* para qualquer escopo com pai concedido. |
| **Esperado (ARQ-02 R3)** | Ordem de resolução `super_admin → concessão viva → revogação explícita → herança`. Uma revogação explícita prevalece sobre a herança (menor privilégio). |

### 2.2 Ponto único de decisão

Toda a autorização do produto passa por **um único ponto**: `PermissionService::hasPermission`.
Os três consumidores delegam nele:

- `App\Http\Middleware\EnsureModulePermission` (linha 36) — barreira de rota, base do 403;
- `MenuService::getUserMenu` (linhas 160 e 170) — publicação do menu;
- `PermissionService::permissionMatrixForGroup` (linhas 358–361) — exibição da matriz.

Isso significa que a correção do R06 no serviço **cobre todos os caminhos de leitura** e que
qualquer controle exercitado por HTTP (403/200) prova o comportamento de fato, não um atalho.

### 2.3 As duas facetas (uma dependia da outra)

**Faceta 1 — leitura (`hasPermission`).** O método consultava apenas linhas vivas
(`findPermissionByModuleId` → `forCompany()`, sem `onlyTrashed()`). Como o caminho de escrita
revoga por *soft delete*, a linha revogada era indistinguível de "nunca concedida" e o fluxo
caía na herança do pai. Correção: `hasRevokedPermission()` devolve `true` para linha *trashed*
e o `hasPermission` nega **antes** de consultar o pai.

**Faceta 2 — escrita (`saveGroupPermissions`, descoberta mascarada pela faceta 1).**
`deleted_at` **não** está em `$fillable` (SoftDeletes), então o `updateOrCreate` da reconcessão
gravava os flags mas **não** revivia a linha: a reconcessão era um *no-op* silencioso.
Enquanto a leitura ignorava revogação, ninguém percebia. Ao corrigir só a leitura, a revogação
se tornaria **irreversível**. Correção: `restore()` explícito quando `$permission->trashed()`.

### 2.4 Alcance real do defeito (medido, não presumido)

Esta rodada separa dois caminhos de escrita, porque eles têm semânticas diferentes — e a
distinção importa para não superestimar o defeito:

| Caminho | Semântica | Efeito na linha |
| --- | --- | --- |
| **Contrato do endpoint** (`PUT` só com os módulos desejados) | "o payload é a lista completa" (`whereNotIn(...)->delete()`) | Linha **revogada** (*soft delete*) → é o caso do R06 |
| **Tela Perfis** (`PermissionMatrixEditor` envia **todos** os módulos da matriz) | Desmarcar = enviar o módulo com os quatro flags em 0 | Linha **viva** com flags em 0 (negação explícita) |

Consequência medida: a tela, sozinha, **não** produzia o defeito — a linha viva com flags em 0
já é decisiva em `hasPermission` (`return (bool) $specific->{$column}`). O defeito aparecia pelo
**caminho de contrato do endpoint** (integrações, seeds, chamadas diretas) e por qualquer
sequência em que a tela reenviasse um payload sem o módulo. As duas facetas continuam sendo
necessárias, e o artefato cobre **os dois** caminhos (`§3`), inclusive a sequência mista.


## §3 — Artefato de verificação independente

**Arquivo:** `backend/tests/Feature/PermissionMatrixRevocationTest.php` — 560 linhas, 5 testes,
67 asserções, `DatabaseTransactions`.

Características que o tornam **independente** do artefato do R06:

- Exercita o **caminho de produto**: login real (`POST /api/v1/auth/login`), token real e os
  endpoints `GET`/`PUT /api/v1/groups/{id}/permissions`; as asserções de acesso são de HTTP
  (200/403/404), não de serviço.
- Cada teste monta **empresa própria** + grupo + usuário, sem depender de fixture compartilhada.
- A negação é verificada **pelo middleware** (`EnsureModulePermission`), que é o ponto real de
  barreira — não só pelo retorno de `hasPermission`.
- O estado persistido é verificado diretamente (`assertSoftDeleted`, `assertDatabaseHas`,
  `assertDatabaseMissing`, `onlyTrashed()`), o que separa *soft delete* de negação explícita.

### 3.1 Mapa requisito → teste

| Teste | Requisito | O que prova |
| --- | --- | --- |
| **T-RV2-01** `test_matrix_write_revokes_the_scope_and_denies_the_affected_profile` | §4.1 reprodução · §4.2 positiva · §4.3 negação | 200 antes da revogação (acesso real existe), *soft delete* gravado, **403 depois** pelo middleware, `hasPermission` falso nas 4 ações, e o pai vivo continua autorizando o pai (R4) |
| **T-RV2-02** `test_matrix_endpoints_deny_a_user_without_permission_and_write_nothing` | §4.3 negação sem permissão | Perfil sem concessão recebe **403** no `GET` e no `PUT` da matriz; a tentativa de escrita **não** revoga nem concede (linhas do alvo intactas, zero linhas para o intruso) |
| **T-RV2-03** `test_matrix_endpoints_do_not_cross_companies_and_preserve_the_revocation` | §4.4 isolamento multiempresa | Administrador de B recebe **404** no grupo e na matriz de A (leitura **e** escrita de reconcessão); caminho inverso idem; estado de A intacto (revogação não duplicada, nenhuma linha de B em grupo de A); B segue autorizado no que é de B |
| **T-RV2-04** `test_ui_shaped_matrix_payload_denies_the_child_with_an_explicit_row` | §4.5 regressão do fluxo da tela | Payload no formato real do `PermissionMatrixEditor` (todos os módulos da matriz) desmarcando a funcionalidade → linha **viva** com 4 flags em 0, **sem** *soft delete*, 403 no perfil, `is_overridden = true` na matriz; remarcar devolve o acesso |
| **T-RV2-05** `test_revocation_survives_the_ui_round_trip_after_an_api_revocation` | §4.1 + §4.5 sequência mista | Revogação por contrato (módulo omitido) → 403; operador reenvia a matriz da tela → linha **revivida** (`restore()` exercido), acesso **continua negado**; remarcar autoriza de novo |

### 3.2 Armadilhas tratadas no artefato

- **`Auth::forgetGuards()`** obrigatório antes de cada troca de token (helper `asActor`): o
  `RequestGuard` mantém o usuário resolvido entre requisições do mesmo teste e mascararia a
  troca de ator — geraria falso verde no isolamento (armadilha já registrada em B0 e no R06).
- **`users.perfis,update`** é exigido pelo `PUT` da matriz (middleware `module.permission`), por
  isso o perfil administrador recebe `users` + `users.perfis` antes de operar.
- **Payload da tela reconstituído a partir da resposta da API** (`matrixPayload`), não escrito à
  mão: se a matriz mudar de conjunto de módulos, o teste acompanha.
- **`plan_id`** resolvido por `TestCase::planId()` — o fixture textual antigo não existe mais.


## §4 — Resultados

### 4.1 Linha de base (estado corrigido do R06)

Seleção direcionada (`PermissionMatrixRevocationTest` + `PermissionRevocationTest` +
`PermissionsModuleTest`), no runner efêmero aprovado da SPEC GRAF-INF-P1:

```
26 / 26 (100%)
OK (26 tests, 200 assertions)
```

O artefato novo, sozinho: **OK (5 tests, 67 assertions)**.

### 4.2 Sensibilidade ao defeito (controles negativos) — resumo

| Controle | Mutação temporária | Resultado | Testes que caem |
| --- | --- | --- | --- |
| **NC-1** | ramo `hasRevokedPermission` neutralizado em `hasPermission` | **8 falhas** / 26 (160 asserções) | T-RV2-01, T-RV2-03, T-RV2-05 + 5 do R06 |
| **NC-2** | bloco `restore()` removido de `saveGroupPermissions` | **2 falhas** / 26 (191 asserções) | T-RV2-05 + `test_regranting_a_revoked_scope_revives_the_row_and_the_access` |
| **NC-3** | negação explícita deixa de ser decisiva (`if ($specific && $specific->{$column})`) | **2 falhas** / 26 (189 asserções) | T-RV2-04, T-RV2-05 |

Detalhe e trechos em `docs/reports/evidence/GRAF-COM-B1-F3-SC-R07/R07-evidencias.md` (§E2–E4).

Após cada mutação o arquivo foi restaurado a partir de backup e conferido: **mesmo SHA-256**
(`222dd7fe4e9891323a89146ba1dbb745eceba8d055629deb3348747501b8b27d`) e `diff` vazio. O
`git diff --stat` do `PermissionService.php` segue em **39 insertions(+), 2 deletions(-)** — o
delta do R06, sem resíduo das mutações. A seleção voltou a **26/26 (200 asserções)**.

### 4.3 Suíte oficial — `infrastructure/tests/run-suites.sh suites`

| Suíte | Resultado | Linha de base do R06 | Delta |
| --- | --- | --- | --- |
| unit | **OK (31 tests, 409 assertions)** | 31 / 409 | 0 |
| feature | **OK (285 tests, 4791 assertions)** | 280 / 4.724 | **+5 testes / +67 asserções** |
| full | **OK (316 tests, 5200 assertions)** | 311 / 5.133 | **+5 testes / +67 asserções** |

`steps_failed=0 suite_exit=0 suites_ran=1`. O delta corresponde exatamente ao artefato novo;
nenhum teste pré-existente mudou de resultado.

## §5 — Superfície verificada e não verificada

**Verificada por este artefato:** barreira HTTP (`EnsureModulePermission`), matriz de Perfis
(`GET`/`PUT`), persistência da revogação, reconcessão, isolamento entre empresas e o caminho da
tela (negação explícita).

**Coberta indiretamente (mesmo ponto único de decisão, sem teste novo nesta rodada):**
`MenuService::getUserMenu` — consome `hasPermission` (linhas 160/170), portanto a revogação
também remove o item do menu; não há teste de menu deste artefato.

**Não verificada nesta rodada:** comportamento da **tela** em navegador real (não houve rodada
CDP), desempenho do `EXISTS` adicional por escopo com pai (`R06-P04`) e qualquer medição em
produção (`R06-P02`).

## §6 — Riscos residuais e pendências

| ID | Descrição | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| **R07-P01** | `hasRevokedPermission` é um `EXISTS` adicional por consulta de escopo **com pai** (apenas quando não há linha viva) — custo não medido nesta rodada | Baixo (uma consulta indexada por escopo com pai) | Medir com `EXPLAIN` antes de carga real; mantém `R06-P04` aberto |
| **R07-P02** | Evidências `*.log` continuam **não versionadas** (`.gitignore:62 *.log`) | Rastreabilidade parcial | Mitigado: o resumo `R07-evidencias.md` é versionado e reproduz números e trechos |
| **R07-P03** | A política de herança para escopo **nunca concedido** segue aberta (`D-B1-07` / `F2-07 P-01`) | Decisão de produto | A herança continua valendo e está **travada por teste** (T-RV-01/T-RV-03 do R06); nenhuma mudança nesta rodada |
| **R07-P04** | A tela Perfis não foi exercitada em navegador real (só o payload dela foi reconstituído por HTTP) | Baixo — o caminho de escrita é o mesmo endpoint | Rodada CDP de Perfis, se o Gerente exigir (`R06-P05` segue aberto) |
| **R07-P05** | `restore()` não devolve `created_by`, e a reconcessão sobrescreve `created_by`/`updated_by` com o autor atual | Informativo (auditoria do ato original fica só em `updated_by`) | Sem ação; registrado para a decisão de auditoria fina |
| **R07-P06** | O *working tree* já estava sujo antes desta rodada (entregas anteriores não commitadas: 206 entradas no `git status`) | Risco de commit misto | Separar o commit do F3-SC-R06/R07 dos demais; **nada commitado aqui** |


## §7 — Estado do Git e confirmações

`git status --porcelain` (fim da rodada) — apenas uma entrada nova em relação ao início da
sessão:

```
?? backend/tests/Feature/PermissionMatrixRevocationTest.php
```

Contexto (pré-existente, de entregas anteriores não commitadas, incluindo a correção do R06 em
`PermissionService.php`): `M AGENTS.md`, `M PermissionService.php`, `M AuditLogService.php`,
`M BusinessDomainLegacyRemovalTest.php`, `M PermissionsModuleTest.php`, 11 arquivos de
`frontend/`, 2 migrations novas em `migrations-core`, testes novos de B0/F3 e relatórios.

Confirmações desta rodada:

- **Nenhum** arquivo de código de produto alterado (o `PermissionService.php` foi mutado e
  restaurado três vezes; SHA-256 idêntico e `diff` vazio em todas).
- **Nenhuma** migration criada ou executada; **nenhum** seeder, dependência, configuração,
  `frontend/`, rota ou controller tocado.
- **Nenhum** commit, push ou deploy; **nenhum** build.
- Banco **`dev` não consultado nem alterado**; toda execução ocorreu no MySQL exclusivo de testes
  (`gpros_grafica_tests_mysql`, rede interna, sem porta publicada) pelo runner efêmero da
  SPEC GRAF-INF-P1.

## §8 — Veredito

**CONCLUÍDO (R07).**

1. **Reprodução do defeito** — provada por controle negativo: neutralizado o ramo de revogação,
   o artefato falha com `Expected response status code [403] but received 200` em três testes
   (8 falhas na seleção), exatamente a assinatura do R06.
2. **Autorização positiva** — 200 em `/api/v1/groups` antes da revogação, em ambos os perfis
   testados (administrador da matriz e perfil afetado).
3. **Negação sem permissão** — 403 no `GET` e no `PUT` da matriz, sem nenhuma escrita.
4. **Isolamento multiempresa** — 404 nos dois sentidos, estado da empresa A preservado e
   autorização de B intacta para o que é de B.
5. **Regressão dos fluxos afetados** — caminho da tela (negação explícita), reconcessão com
   `restore()`, herança preservada para escopo nunca concedido e suíte oficial completa verde
   (`unit 31/409 · feature 285/4.791 · full 316/5.200`, `steps_failed=0 suite_exit=0`).

A correção do R06 foi **verificada como suficiente** para o contrato da ARQ-02 (R3/R4) no
caminho de produto, e o artefato criado **detecta** cada uma das três mutações relevantes —
não é tautológico.

**STOP.** Nada commitado, nada enviado, nada implantado. A próxima fase (F4) **não** foi
iniciada.

