# GRAF-COM-B2-DEV-05 — relatório de homologação ponta a ponta

**SPEC:** GRAF-COM-B2-DEV-05 — **ciclo de vida completo da política de precificação** no
ambiente de **DEV**, com **escrita real**: criar política (`CB1-E15`), ler a listagem
(`CB1-E13`), ler o detalhe (`CB1-E14`) e publicar a versão 2 (`CB1-E16`), provando que a
versão 1 permanece intacta.
**Produto:** GPROS Gráfica · **Ambiente:** DEV (`http://localhost:8090`, `local`)
**Empresa:** `2` — GPROS Gráfica (Teste) · CNPJ `11222333000181` · **Grupo:** `2` Administrador
**Usuário:** `admin@gpros-grafica.test` (`id = 2`)
**Data:** 20 de novembro de 2026
**Escopo:** **nenhum arquivo de produto foi alterado** — nem `backend/`, nem `frontend/`, nem
migration, seeder, rota, controller, model, request ou dependência. A entrega é **evidência**:
um driver CDP novo, dez capturas, o JSON de resultado e este relatório.

---

## §1. Veredito

**HOMOLOGADO PONTA A PONTA EM DEV** — **`53/53` verificações** aprovadas, exit `0`,
**`10` capturas**, **`3` requisições não seguras** observadas (1 `POST /auth/login` + `2` `POST`
de negócio, ambos `201`), **`0` injeções de resposta**, **`0` erros de console**, **`0` exceções
de página** e **`0` respostas `4xx`/`5xx`**.

| Validação | Resultado |
|---|---|
| Driver CDP (`gpros-b2dev05-qa.mjs`, 1.138 linhas) | **53/53** · exit `0` · `b2dev05-qa.json` |
| Sessão provada por `GET /auth/me` | `1` submissão de login · `/auth/me` `200` |
| Permissões da superfície (`GET …/permissions`) | `view=true` · `create=true` · `update=true` |
| `POST /api/v1/commercial/pricing-policies` | **`201`** · política `id = 2` · versão `id = 2` |
| `POST /api/v1/commercial/pricing-policies/2/versions` | **`201`** · versão `id = 3` · `version = 2` |
| Banco do DEV ao final (leitura) | `pricing_policies=2` · `pricing_policy_versions=3` · `pricing_policy_item_markups=0` |
| Delta medido na execução | políticas `1 → 2` · versões `1 → 3` · markups por item `0 → 0` |
| Rastro de auditoria (`audit_log`) | `pricing_policy.created` + `pricing_policy.version_created` · `origin = api` |
| `git status --porcelain backend` | **inalterado** (nada desta rodada; só `M` herdados de entregas anteriores) |

**Registros criados que permanecem no DEV** (por autorização do Gerente para esta homologação):

| Registro | Valor |
|---|---|
| Política | `id = 2` — `HOMOLOG B2-DEV-05 - 20/11/2026 11:32` |
| Versão 1 | `id = 2` — markup **`25.0000`** — hash `f247b6ceceb22273d8977a801866d7f83e41bf629674148c3d0ebf3b2a6a7dee` |
| Versão 2 | `id = 3` — markup **`30.0000`** — hash `451387b90aeb86c017594f7a209d419a51c823a3c68e113d6571be51405c7aa0` |

**Ressalva de linha de base (não é falha, é procedência):** uma execução anterior deste mesmo
roteiro foi **interrompida** depois do `201` da criação e antes de completar a leitura do
detalhe — ela deixou a política `id = 1` (`HOMOLOG B2-DEV-05 - 20/11/2026 11:30`, **só a versão
1**, hash `2ec6ad38…`) no banco. A execução oficial foi refeita **do zero de ponta a ponta** e a
linha de base dela é, portanto, **`1` política / `1` versão** — medida, **não presumida zero**
(`S1-01`), com a garantia adicional de que **não existia nenhuma linha de versão 2** antes do
`POST` do `E16` (`S1-02`). O registro da execução interrompida **permanece** e está declarado em
`§9 P01`; o defeito do roteiro que o causou está em `§8 D-1`.

---

## §2. Método (o que este roteiro faz e o que ele **não** faz)

- **Driver próprio em Node 22**, Chrome headless via WebSocket/CDP, viewport **1600 × 1000**,
  `Network.enable` para **observar** cada requisição e resposta, `Runtime.evaluate` para ler o
  DOM e `Page.captureScreenshot` para as capturas.
- **Nenhuma resposta injetada.** O script **não** chama `Fetch.enable` nem
  `Fetch.fulfillRequest`; não há `Network.setRequestInterception`, nem `Fetch.continueRequest`.
  Toda requisição listada neste relatório foi **cumprida pelo servidor** (verificado por
  `grep` no arquivo — as duas únicas ocorrências de `Fetch.` são as linhas de comentário que
  documentam essa ausência).
- **Nenhuma escrita direta no banco.** O helper `sql()` (linha 356) recusa qualquer coisa que
  não comece com `SELECT` — `throw new Error('sql(): apenas SELECT é permitido nesta rodada')` —
  antes de invocar o cliente MySQL do container `gpros_grafica_dev_mysql`. O banco é usado
  apenas como **testemunha** (contagens e linhas nas etapas `S1`, `S4` e `S7`).
- **Escrita só pelo produto.** As duas `POST` de negócio nascem de **clique real** em
  `#pricing-create-submit` e em `Publicar` dentro do `AlertDialog` do `E16`; o corpo enviado é
  o que a tela montou, e o número da versão é o que o **servidor** atribuiu (`S5-08`).
- **Sessão honesta.** Login por **uma única submissão** (`loginSubmissions = 1`), precedida de
  `localStorage.clear()`, e a prova de sessão é `GET /auth/me` — não a existência do token.
- **Espera por convergência, não por `sleep`.** Cada leitura do DOM é precedida de
  `waitUntil` sobre um predicado observável (o cartão de histórico, o valor do campo, o texto do
  markup na versão exibida). Isso foi o que a execução interrompida ensinou (`§8 D-1`).

---

## §3. Contrato aplicado, item por item

| Item do contrato | O que a homologação tinha de provar | Onde foi provado | Resultado |
|---|---|---|---|
| `GET /api/v1/commercial/pricing-policies` (**`CB1-E13`**) | a política criada aparece na listagem real, com a última versão, o markup, a situação e a data | `S1-01`, `S3-02`, `S3-03`, `S3-04` | `200` · 1 linha após a busca por nome · `v1` · `25,0000 %` · `Completa` · `20/11/2026` |
| `GET /api/v1/commercial/pricing-policies/{id}` (**`CB1-E14`**) | o detalhe exibe a versão pedida e o histórico completo | `S2-09`, `S4-01`…`S4-06`, `S6-05`, `S6-06` | `200` · título = nome da política · `v1`/`v2` no histórico · markup e hash batem com o banco |
| `POST /api/v1/commercial/pricing-policies` (**`CB1-E15`**) | criar política **e versão 1** num único ato, com `201` e número atribuído pelo servidor | `S2-04`…`S2-08`, `S7-02`, `S7-03` | `201` · `policy.id = 2` · `version.id = 2` · `version = 1` · hash `f247b6ce…` |
| `POST /api/v1/commercial/pricing-policies/{id}/versions` (**`CB1-E16`**) | publicar a **próxima** versão sem tocar na anterior | `S5-04`…`S5-09`, `S6-01`…`S6-04`, `S7-03` | `201` · `version = 2` · hash `451387b9…` · versão 1 inalterada |
| Imutabilidade (§5.7, decisão `R7`) | a versão 1 continua com o **mesmo** markup, o **mesmo** hash e o **mesmo** `created_at` depois do `POST` da versão 2 | `S6-01`, `S6-04`, `S7-03` | markup `25.0000` · hash `f247b6ce…` · `created_at = 2026-11-20T11:32:36-03:00`, idêntico ao da criação |
| Rastro de auditoria obrigatório (§5.7) | cada escrita deixa **um** registro com sujeito, empresa, ação e conteúdo | `S7-05` | `pricing_policy.created` e `pricing_policy.version_created` · `entity = pricing_policy` · `entity_id = 2` · `origin = api` · `user_id = 2` |
| Escopo multiempresa | política e versões gravadas com o `company_id` do ator e `created_by` do ator | `S7-02`, `S7-04` | `company_id = 2` e `created_by = 2` na política **e** nas duas versões |
| Permissões da superfície | a tela só oferece criação/publicação com `create`/`update` verdadeiros | `S0-02`, `S3-02` | `view/create/update = true` · `permissions` lido pela tela (`200`) |
| Aviso de retorno da criação | o `201` do `E15` chega ao detalhe como confirmação, uma única vez | `S2-10` | `#pricing-detail-flash` = “Política de precificação criada com sucesso.” |

**O que o servidor devolveu (transcrito do `Network.responseReceived` + corpo lido):**

```
POST /api/v1/commercial/pricing-policies            → 201
  payload enviado : {"name":"HOMOLOG B2-DEV-05 - 20/11/2026 11:32",
                     "default_markup_percent":"25.0000","item_markups":[]}
  versão          : id 2 · version 1 · default_markup_percent 25.0000
  policy_hash     : f247b6ceceb22273d8977a801866d7f83e41bf629674148c3d0ebf3b2a6a7dee

POST /api/v1/commercial/pricing-policies/2/versions → 201
  payload enviado : {"default_markup_percent":"30.0000","item_markups":[]}
  versão          : id 3 · version 2 · default_markup_percent 30.0000
  policy_hash     : 451387b90aeb86c017594f7a209d419a51c823a3c68e113d6571be51405c7aa0
```

O corpo do `E16` **não carrega número de versão**: o `2` foi atribuído pelo servidor e voltou no
envelope (`S5-08`). É o que separa “a tela escolheu a versão” de “o servidor numerou”.

---

## §4. Cenários do roteiro

| Etapa | O que faz | Provas que produz |
|---|---|---|
| **S0** | login (1 submissão), `GET /auth/me`, `GET …/permissions` | `S0-01`, `S0-02` |
| **S1** | linha de base **medida**: contagens no banco, listagem pela API e a tela antes da escrita | `S1-01`…`S1-04` |
| **S2** | `CB1-E15` pela tela: abrir, preencher nome e markup, clicar em criar, observar o `POST` e a chegada ao detalhe | `S2-01`…`S2-10` |
| **S3** | `CB1-E13`: listagem após a criação, busca pelo nome, leitura das colunas | `S3-01`…`S3-04` |
| **S4** | `CB1-E14`: detalhe por `GET` direto e pela tela, confrontado com o banco | `S4-01`…`S4-06` |
| **S5** | `CB1-E16`: abrir a tela de nova versão, provar a cópia da anterior (25,0000), trocar para 30,0000, confirmar no `AlertDialog`, observar o `POST` e a chegada em `?version=2` | `S5-01`…`S5-10` |
| **S6** | histórico: reler v1 e v2 pela API e pela tela, comparar hash e `created_at` | `S6-01`…`S6-06` |
| **S7** | banco como testemunha: contagens, linhas, `company_id`/`created_by`, auditoria | `S7-01`…`S7-06` |
| **R1** | higiene: requisições não seguras, console e erros de página | `R1-01`…`R1-05` |


---

## §5. Resultado por verificação (`53/53`)

Todas as linhas abaixo foram **aprovadas**. A coluna “prova” é o dado que a asserção comparou,
não uma descrição genérica.

### §5.1 Sessão e linha de base (`S0`, `S1`)

| # | Verificação | Prova |
|---|---|---|
| `S0-01` | login por **uma** submissão, provado por `GET /auth/me` | `/auth/me` `200` · `submissoes = 1` · token presente |
| `S0-02` | permissões da superfície | `view = create = update = true` (`200`) |
| `S1-01` | listagem da API coerente com o banco **antes** da escrita | `200` · `1` linha na API · `1` política no banco |
| `S1-02` | pré-condição da versão 2 | `0` linhas `version = 2` · `0` markups por item |
| `S1-03` | a tela da listagem abre autenticada | estado vazio **ou** grade com busca presentes |
| `S1-04` | superfície de lista renderizada | `gradeComBusca = true` (a linha de base não está vazia) |

### §5.2 Criação (`S2`)

| # | Verificação | Prova |
|---|---|---|
| `S2-01` | formulário do `E15` abre | `#pricing-create-form` presente |
| `S2-02` | catálogo carregado antes de preencher | `#pricing-create-add-item` presente · `GET` do módulo `200` |
| `S2-03` | campos aceitam o texto do usuário sem erro de validação | `name` = nome carimbado · `markup` = `25,0000` · sem `_error` |
| `S2-04` | o clique em criar é real | `#pricing-create-submit` acionado |
| `S2-05` | `POST /commercial/pricing-policies` | **`201`** · payload com nome + `25.0000` + `item_markups: []` |
| `S2-06` | política e versão 1 devolvidas | `policy.id = 2` · `name` igual ao digitado · `version = 1` |
| `S2-07` | markup e hash da versão 1 | `25.0000` · `f247b6ce…` · `version.id = 2` |
| `S2-08` | o app navega para o detalhe da versão criada | `/configuracoes-comerciais/precificacao/2?version=1` |
| `S2-09` | o detalhe **converge** (sem esqueleto) | `#pricing-detail-versions` presente |
| `S2-10` | confirmação de retorno da criação | “Política de precificação criada com sucesso.” |

### §5.3 Listagem e detalhe (`S3`, `S4`)

| # | Verificação | Prova |
|---|---|---|
| `S3-01` | listagem abre autenticada | `#pricing-list-search` presente |
| `S3-02` | requisições da tela | `permissions` `200` (×2) + `GET pricing-policies` `200` |
| `S3-03` | a política aparece **uma** vez ao buscar pelo nome | 1 linha com o nome carimbado |
| `S3-04` | colunas da listagem | `v1` · `25,0000 %` · cabeçalhos `Política · Última versão · Markup padrão · Situação · Publicada` |
| `S4-01` | detalhe abre por `?version=1` | `#pricing-detail-versions` presente |
| `S4-02` | `GET /commercial/pricing-policies/2?version=1` | `200` · `policy.name` = nome carimbado |
| `S4-03` | versão 1 pelo contrato | `version = 1` · `25.0000` · hash `f247b6ce…` |
| `S4-04` | detalhe exibe o que o contrato disse | título = nome · “25,0000 %” · hash curto `f247b6ceceb2…` |
| `S4-05` | histórico com uma única versão | `#pricing-version-1` = “v1 · 20/11/2026 · 25,0000 % · última · exibida” (`textContent` concatenado) |
| `S4-06` | banco: dono e linhas da versão | `company_id = 2` · `created_by = 2` · 1 versão com `25.0000` |


### §5.4 Publicação da versão 2 (`S5`)

| # | Verificação | Prova |
|---|---|---|
| `S5-01` | a tela de nova versão abre | `#pricing-version-form` presente |
| `S5-02` | a origem vem em “copiar a versão anterior” e o markup já chega preenchido | `startCopyInitiallyChecked = true` · campo em `25,0000` |
| `S5-03` | troca para 30,0000 sem erro de validação | valor do campo `30,0000` · sem `_error` |
| `S5-04` | o clique em publicar é real | `#pricing-version-submit` acionado |
| `S5-05` | confirmação em diálogo, com o texto do contrato | “Publicar nova versão?” + “A versão atual não é alterada: publicar cria a próxima…” |
| `S5-06` | o “Publicar” do diálogo é acionado | botão do `AlertDialog` clicado |
| `S5-07` | `POST /commercial/pricing-policies/2/versions` | **`201`** · payload só com `30.0000` e `item_markups: []` |
| `S5-08` | versão devolvida | `version = 2` · `30.0000` · hash `451387b9…` ≠ `f247b6ce…` |
| `S5-09` | o app navega para a versão publicada | `/configuracoes-comerciais/precificacao/2?version=2` |
| `S5-10` | a tela exibe a versão 2 | “30,0000 %” |

### §5.5 Histórico e persistência (`S6`, `S7`)

| # | Verificação | Prova |
|---|---|---|
| `S6-01` | versão 1 relida pela API | `200` · `version = 1` · `25.0000` · hash **igual** ao da criação |
| `S6-02` | versão 2 relida pela API | `200` · `version = 2` · `30.0000` · hash igual ao da publicação |
| `S6-03` | os dois hashes são distintos | `f247b6ce…` ≠ `451387b9…` |
| `S6-04` | a versão 1 **não** foi reescrita | `created_at` = `2026-11-20T11:32:36-03:00` nas duas leituras |
| `S6-05` | histórico com as duas versões, a última marcada | `v2 … última · exibida` e `v1 … 25,0000 %` |
| `S6-06` | alternar o histórico pela tela devolve o estado de cada versão | v1 → “25,0000 %” / `f247b6ce…` · v2 → “30,0000 %” / `451387b9…` |
| `S7-01` | delta no banco | políticas `1 → 2` · versões `1 → 3` · markups por item `0 → 0` |
| `S7-02` | linha da política | `id = 2` · `company_id = 2` · `created_by = 2` · nome carimbado |
| `S7-03` | linhas das versões | `(1, 25.0000, f247b6ce…)` e `(2, 30.0000, 451387b9…)` |
| `S7-04` | pertença das versões | ambas com `pricing_policy_id = 2` e `company_id = 2` |
| `S7-05` | auditoria das duas escritas | `pricing_policy.created` e `pricing_policy.version_created` · `origin = api` |
| `S7-06` | nenhum markup por item foi inventado | `0` linhas em `pricing_policy_item_markups` para as versões da política |

### §5.6 Higiene da rodada (`R1`)

| # | Verificação | Prova |
|---|---|---|
| `R1-01` | exatamente **duas** escritas de negócio, ambas `201` | `POST /pricing-policies` e `POST /pricing-policies/2/versions` |
| `R1-02` | exatamente **uma** escrita fora do produto | `POST /auth/login` `200` |
| `R1-03` | console limpo | `0` erros |
| `R1-04` | nenhuma exceção de página | `0` |
| `R1-05` | nenhuma resposta de API `≥ 400` | `0` |


---

## §6. Provas

### §6.1 Escritas reais observadas (inventário completo)

```
POST /api/v1/auth/login                                  → 200   (sessão)
POST /api/v1/commercial/pricing-policies                 → 201   (CB1-E15)
POST /api/v1/commercial/pricing-policies/2/versions      → 201   (CB1-E16)
```

Nenhuma outra requisição não segura (`POST`/`PUT`/`PATCH`/`DELETE`) existe no traço de rede da
rodada — `R1-01` e `R1-02` falhariam se existisse. **Zero** injeções: o script não habilita
`Fetch`, portanto toda resposta acima veio do backend em `http://localhost:8090`.

### §6.2 Banco do DEV: antes e depois (somente leitura)

```
-- S1 (antes)
pricing_policies               = 1
pricing_policy_versions        = 1
pricing_policy_item_markups    = 0
pricing_policy_versions (v=2)  = 0

-- S7 (depois)
pricing_policies               = 2
pricing_policy_versions        = 3
pricing_policy_item_markups    = 0
```

Linhas da política homologada (`id = 2`):

```
version  default_markup_percent  policy_hash (16 primeiros)  policy_id  company_id  created_by
1        25.0000                 f247b6ceceb22273            2          2           2
2        30.0000                 451387b90aeb86c0            2          2           2
```

Os hashes integrais são `f247b6ceceb22273d8977a801866d7f83e41bf629674148c3d0ebf3b2a6a7dee`
(versão 1) e `451387b90aeb86c017594f7a209d419a51c823a3c68e113d6571be51405c7aa0` (versão 2) —
os mesmos que a API devolveu nos `201` e nas leituras de `S6-01`/`S6-02`.

### §6.3 Auditoria (o rastro que §5.7 exige)

```
id     action                            entity          entity_id  origin  user_id  company_id
1795   pricing_policy.created            pricing_policy  2          api     2        2
1796   pricing_policy.version_created    pricing_policy  2          api     2        2
```

O `1794` (`pricing_policy.created`, `entity_id = 1`) é da execução interrompida (`§9 P01`).

### §6.4 Console e erros de página

`consoleErrors = 0` · `consoleWarnings = 0` · `pageErrors = 0` · `apiErrors (≥ 400) = 0`.
Nesta rodada **não há erro esperado**: diferente do `DEV-04`, aqui não se injeta `422`, `403`,
`404` nem `500` — o caminho é o positivo, com escrita real.

### §6.5 Evidências em `docs/reports/evidence/GRAF-COM-B2-DEV-05/`

| Arquivo | Conteúdo |
|---|---|
| `gpros-b2dev05-qa.mjs` | driver CDP completo (1.138 linhas), `sql()` restrito a `SELECT` |
| `b2dev05-qa.json` | as 53 verificações com o detalhe de cada asserção |
| `01-lista-antes-da-execucao.png` | listagem antes desta execução (mostra a política `id = 1`, residual) |
| `02-e15-preenchido.png` | `E15` preenchido: nome carimbado + `25,0000` |
| `03-detalhe-apos-201-v1.png` | detalhe após o `201`, já com o aviso de criação |
| `04-lista-com-a-politica.png` | listagem com a política criada (busca pelo nome) |
| `05-detalhe-versao-1.png` | detalhe da versão 1 com histórico de uma linha |
| `06-e16-copia-em-30.png` | `E16` em “copiar a versão anterior”, markup trocado para `30,0000` |
| `07-confirmacao-publicar-dialogo.png` | `AlertDialog` “Publicar nova versão?” |
| `08-detalhe-apos-201-v2.png` | detalhe já na versão 2 (`?version=2`) |
| `09-detalhe-v1-reaberta.png` | versão 1 reaberta **depois** da publicação — a prova visual da imutabilidade |
| `10-detalhe-v2-reaberta.png` | versão 2 reaberta a partir do histórico |

`08` e `10` têm o **mesmo** MD5 (`fc6d281ddc90519bf73861bb709d05e8`) porque retratam o mesmo
estado renderizado (versão 2 exibida); a captura que **diferencia** os dois momentos é a `09`.

---

## §7. Validações executadas (transcrição)

```
$ node --check docs/reports/evidence/GRAF-COM-B2-DEV-05/gpros-b2dev05-qa.mjs
SYNTAX_OK

$ node docs/reports/evidence/GRAF-COM-B2-DEV-05/gpros-b2dev05-qa.mjs
{
  "total": 53,
  "approved": 53,
  "failed": 0
}
policyId=2 nome=HOMOLOG B2-DEV-05 - 20/11/2026 11:32
hashV1=f247b6ceceb22273d8977a801866d7f83e41bf629674148c3d0ebf3b2a6a7dee
hashV2=451387b90aeb86c017594f7a209d419a51c823a3c68e113d6571be51405c7aa0
EXIT=0

$ docker exec -i gpros_grafica_dev_mysql ... mysql -N -B gpros_grafica_dev   (SELECT apenas)
policies        2
versions        3
item_markups    0

$ find backend frontend -newermt '2026-11-20 00:00' -type f \
    -not -path '*/node_modules/*' -not -path '*/.next/*' | wc -l
0

$ git status --porcelain | wc -l
328                      # herdado de entregas anteriores, nenhuma entrada desta rodada
$ git status --porcelain backend frontend | wc -l
84                       # idem: nada tocado por esta homologação
```

**O que mudou no repositório nesta rodada:** apenas
`docs/reports/GRAF-COM-B2-DEV-05-relatorio.md` e os 12 arquivos de
`docs/reports/evidence/GRAF-COM-B2-DEV-05/` (driver, JSON e 10 capturas). **Nenhum** arquivo de
`backend/` ou `frontend/`, nenhuma migration, seeder, rota, controller, model, request,
dependência, configuração ou `package.json`. Sem `build`, sem suíte de testes de produto (nada
executável mudou), **sem commit, push ou deploy**.


---

## §8. Defeitos encontrados e corrigidos **no próprio roteiro**

Nenhum defeito foi encontrado **no produto**. Os seis itens abaixo são do driver e da condução
da rodada — todos declarados porque afetam a leitura da evidência.

**`D-1` — leitura antes da convergência da tela (a causa da execução interrompida).**
A primeira execução leu `#pricing-detail-flash` e tentou a captura **assim que a URL** virou
`/precificacao/1?version=1`. O detalhe ainda estava em `PageSkeleton` (a política é lida depois
de navegar), então a leitura do aviso voltou `null` e a captura abortou com
`captura 03-…: alvo #pricing-detail-versions ausente`. O `POST` já havia acontecido — daí a
política `id = 1` residual. Correção: `waitUntil` sobre `#pricing-detail-versions` antes de ler
o aviso e capturar; a convergência virou a verificação `S2-09` e o aviso a `S2-10`.

**`D-2` — linha de base presumida zero.**
`S1-01`/`S1-02` afirmavam `0` políticas e `0` versões. Depois do `D-1` isso deixaria a verificação
vermelha por um motivo legítimo (o residual existe). Correção: a linha de base passou a ser
**medida** (`S1-01` compara a contagem da API com a do banco) e `S1-02` passou a afirmar o que
realmente importa para a prova da versão 2 — **`0` linhas `version = 2` antes do `E16`** — em vez
de “mundo vazio”.

**`D-3` — nome de captura mentiroso.**
A captura `01-lista-antes-vazia.png` passou a retratar uma lista **não** vazia. O arquivo foi
renomeado para `01-lista-antes-da-execucao.png` e o script atualizado. O `b2dev05-qa.json`,
gerado antes da renomeação, ainda lista o nome antigo em `screenshots[0]` — registrado aqui para
que a divergência não seja lida como arquivo faltante.

**`D-4` — origem da cópia no `E16`.**
O roteiro lê `#pricing-version-start-copy` e só clica se o modo “copiar a versão anterior” não
vier selecionado — assim o clique, quando existir, é escolha de usuário e não atalho. Na execução,
`startCopyInitiallyChecked = true`: **nenhum** clique extra foi dado.

**`D-5` — troca de versão no histórico sem espera observável.**
A primeira versão do `S6` lia o markup após `sleep(1000)`, o que é corrida. Passou a aguardar o
texto esperado no próprio elemento (`25,0000` / `30,0000`) antes de ler — `S6-06` só é aprovado
quando **as duas** transições convergem.

**`D-6` — capturas `08` e `10` idênticas.**
São o mesmo estado renderizado (versão 2 exibida), por construção: a `08` vem do `201`, a `10` de
reabrir a versão 2 no histórico. Não foram refeitas; a captura que prova a diferença entre as
versões é a `09`.


---

## §9. Pendências

**`P01` — política `id = 1` residual no DEV.**
Da execução interrompida (`§8 D-1`): `HOMOLOG B2-DEV-05 - 20/11/2026 11:30`, versão 1 apenas,
hash `2ec6ad38…`, auditoria `id = 1794`. **Permanece** (a autorização foi para os registros
ficarem; a política é *append-only* e não existe endpoint de exclusão). **Decisão do Gerente:**
manter como registro da tentativa ou pedir limpeza de DBA (`§11`).

**`P02` — markups por item não exercitados.**
As duas versões foram criadas com `item_markups: []`, logo `pricing_policy_item_markups` segue com
`0` linhas (`S7-06`) e a cobertura por item do `E15`/`E16` **não** foi provada ponta a ponta nesta
rodada — o `DEV-04` a cobriu com resposta injetada. Sugestão para a próxima: escolher ao menos um
item do catálogo na tela.

**`P03` — só o caminho positivo.**
As três permissões estavam verdadeiras (`S0-02`) e não houve recusa. O caminho sem `update`
(botão “Nova versão” ausente) e o `403` de escrita não foram reexercitados aqui; seguem cobertos
pelo `DEV-04` com injeção.

**`P04` — numeração sob concorrência.**
Uma única publicação, um único escritor. A atribuição de `version = 2` foi provada; a corrida de
dois `POST` simultâneos, não.

**`P05` — `screenshots[0]` no JSON com o nome antigo** (`§8 D-3`).

**`P06` — este fluxo não roda em CI.** O driver é manual (depende de Chrome, do DEV no ar e de
credenciais fora do repositório). Não existe teste automatizado de produto cobrindo “criar →
listar → detalhar → publicar v2 → v1 intacta”.

---

## §10. Declarações

1. **Nenhum arquivo de produto foi alterado** nesta rodada: `find backend frontend -newermt
   '2026-11-20 00:00'` devolve **0** arquivos.
2. **Nenhuma migration, seeder, dependência ou configuração** foi criada ou alterada.
3. **Nenhuma escrita direta no banco**: o helper `sql()` recusa qualquer sentença que não comece
   com `SELECT`; as únicas escritas foram as **duas** requisições HTTP do produto, disparadas por
   clique real na interface.
4. **Nenhuma resposta foi injetada**: o driver não habilita `Fetch`.
5. **Os registros permanecem no DEV** (`id = 2` com as versões 1 e 2, e o residual `id = 1`), como
   autorizado para esta homologação, com o nome carimbado `HOMOLOG B2-DEV-05 - 20/11/2026 11:32`.
6. **Sem commit, push ou deploy.** A árvore já estava suja com `328` entradas herdadas de entregas
   anteriores; esta rodada acrescentou **13** arquivos, todos em `docs/reports/`.

---

## §11. Reversão e limpeza (somente se o Gerente pedir)

A política é **append-only**: versões publicadas não são editáveis nem removíveis pela superfície
do produto — não existe `DELETE` para `pricing-policies`. Portanto **não há reversão pelo
produto**; desfazer significa remover linhas, o que é ato de DBA e está **fora** do escopo desta
homologação. Se autorizado, o conjunto a remover é:

```sql
-- NÃO EXECUTADO nesta rodada (registro para eventual limpeza autorizada)
delete from audit_log
 where entity = 'pricing_policy' and entity_id in (1, 2);   -- ids 1794, 1795, 1796

delete from pricing_policy_item_markups
 where pricing_policy_version_id in
       (select id from pricing_policy_versions where pricing_policy_id in (1, 2));

delete from pricing_policy_versions where pricing_policy_id in (1, 2);  -- ids 1, 2 e 3
delete from pricing_policies where id in (1, 2);
```

---

**Veredito final:** **`CB1-E13`/`E14`/`E15`/`E16` homologados ponta a ponta em DEV com escrita
real** — `53/53` verificações, **`2`** escritas de negócio `201`, versão 1 preservada com o mesmo
hash e o mesmo `created_at`, rastro de auditoria presente, `company_id`/`created_by` corretos e
**nenhum** arquivo de produto tocado.

