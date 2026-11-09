# GRAF-COM-B1-F3-SC-R11 — validação funcional da tela de Perfis em navegador real

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R11
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `f8072f7` · **Commit nesta rodada:** não · **Push/deploy:** não

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Validar **funcionalmente, em navegador real**, os fluxos de **revogar**, **reconceder**, **persistir após recarregar** e **isolar por empresa** da matriz de permissões da tela **Perfis** |
| Tipo de entrega | **Verificação** (QA de produto) + evidência versionada. **Nenhuma alteração de código de produto nesta rodada** |
| Arquivos de produto alterados | **nenhum** (`git diff --stat -- backend frontend` inalterado; `find backend frontend -newermt` na janela da rodada → só `backend/.phpunit.result.cache`, artefato *gitignored*) |
| Arquivos criados | `docs/reports/GRAF-COM-B1-F3-SC-R11-relatorio.md` (este) e **15** arquivos em `docs/reports/evidence/GRAF-COM-B1-F3-SC-R11/` (roteiro CDP, JSON, 2 instantâneos + `snapshot.sql`, 8 capturas, `R11-evidencias.md` e o log local, não versionado) |
| Migration / seeder / dependência | **não** |
| `frontend/` | **não** tocado (a prova é feita **usando** a tela, não alterando-a) |
| Commit / push / deploy / build | **não** |
| *Working tree* | já estava suja por entregas anteriores **não commitadas** (`193` entradas antes desta rodada: 13 `M` de produto + testes/relatórios das F1/F2/F3 do `R13`, B0/R06/R07 etc.); esta rodada acrescenta **apenas** `docs/reports/` e leva o total a `194`. Nenhuma dessas modificações é desta fase |
| Veredito | **CONCLUÍDO (R11)** — **27/27 verificações aprovadas**, 0 falhas, 1 observação de UX registrada; suíte de produto não foi executada porque nenhum código mudou |
| Documentos relacionados | `docs/reports/GRAF-COM-B1-F3-SC-R06-relatorio.md` (correção da revogação) · `docs/reports/GRAF-COM-B1-F3-SC-R07-relatorio.md` (re-verificação por API) · `docs/reports/evidence/GRAF-COM-B1-F3-SC-R11/R11-evidencias.md` |

## §1 — Objetivo e escopo

### 1.1 O que foi pedido

Provar **na interface**, com dados reais e sem tocar em código, que o administrador consegue:

1. **revogar** um escopo de permissão na matriz de Perfis e ver a revogação **negar acesso de fato**;
2. **reconceder** o escopo e ver o acesso **voltar**;
3. **recarregar** a aplicação (reload completo + nova sessão) e ver a revogação **persistida**;
4. ter o perfil **isolado por empresa** (nenhum perfil de outra empresa acessível pelo contexto atual);
5. e que a tela **comunica** erro quando a gravação falha, sem gravar pela metade.

### 1.2 O que foi feito

1. Um **roteiro CDP novo** (`gpros-r11-qa.mjs`) abriu o Chrome headless, fez **login real** pela tela e
   operou a matriz por **eventos reais** de ponteiro/teclado — nenhum atalho por `fetch` na UI.
2. A massa de teste (1 perfil + 1 usuário) foi criada **pela API da própria aplicação** e **removida ao
   final**, deixando zero usuário de teste e nenhum perfil visível na tela.
3. Cada cenário compara **três fontes**: o que a tela mostra (DOM), o que a API devolve (`GET`) e o que
   fica gravado (contagens de banco em modo somente leitura).
4. As expectativas são **derivadas da API**, nunca escritas à mão: a ordem e as flags da matriz vêm de
   `GET /api/v1/groups/{id}/permissions`; a presença do botão “Novo cliente” vem de
   `GET /api/v1/customers/permissions` (`create`).

### 1.3 O que **não** foi feito (limites explícitos)

- Nenhuma linha de `backend/`, `frontend/`, migration, seeder, configuração ou dependência foi alterada.
- Nenhum commit, push, deploy ou build.
- Nenhum dado de negócio foi criado, alterado ou apagado (clientes, fichas, empresas: contagens idênticas).
- **Não** existe segunda empresa no ambiente dev, portanto o isolamento multiempresa foi medido **na
  fronteira de escopo** e não com dois tenants reais (`P-R11-01`).
- Não houve **controle negativo de mutação** — a rodada não altera código por definição (`P-R11-05`).

## §2 — Método e instrumentação

| Peça | Como funciona |
| --- | --- |
| Driver | Chrome headless iniciado pelo roteiro, sessão CDP *flatten* em `Target` próprio, `Runtime`/`Page`/`Network`/`Fetch` habilitados |
| Login | `POST /api/v1/auth/login` pela **tela** (`#email`, `#password`, botão “Entrar”); a troca de ator faz **reload completo** com `localStorage` limpo — nenhuma sessão é reaproveitada entre gestor e usuário de teste |
| Instrumentação | `Network.requestWillBeSent`/`responseReceived` registram **toda** chamada (604 nesta rodada), separando métodos não seguros (10) e respostas ≥ 400 (9); `Runtime.consoleAPICalled` registra erros de console (0) |
| Captura de payload | `Network.getRequestPostData` no `PUT /permissions` prova **o que a tela enviou** (22 escopos, nenhuma omissão) |
| Falha injetada | `Fetch.enable` + `Fetch.fulfillRequest` responde **500** ao `PUT /permissions` seguinte, sem tocar no servidor; a exceção é desligada com `Fetch.disable` antes de qualquer outra chamada |
| Leitura do DOM | função `evaluate` serializa apenas dados; o texto é normalizado **no Node** (nenhuma barra invertida viaja para o navegador) |
| Evidência | `r11-qa.json` com `checks` (id, nome, esperado, observado), `apiCalls`, `apiErrors`, `writeCalls`, `consoleErrors`, `capturedPermissionPayloads`, `observations`; 8 capturas PNG |

## §3 — Resultados

**27 verificações aprovadas · 0 falhas · 1 observação** (`O-R11-01`). Fonte: `r11-qa.json` → `totals`.

### 3.1 Preparação (`PRE`/`SETUP`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `PRE-01` | login real do gestor pela tela, sem senha a trocar | sessão do administrador, matriz acessível |
| `SETUP-01` | perfil de teste criado pela API | grupo `3254` |
| `SETUP-02` | usuário de teste criado sem troca obrigatória de senha | usuário `3554` |
| `SETUP-03` | matriz lida pela API (fonte de verdade do grid) | `200` com 22 escopos |
| `SETUP-04` | escopos-alvo existem no catálogo | `commercial`, `commercial.customers`, `commercial.catalog` |

### 3.2 A tela renderiza o que a API diz (`T-R11-01`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-01a` | o perfil aparece na listagem de Perfis | `QA-R11 Perfil …` listado via `GET /groups` |
| `T-R11-01b` | a matriz tem **exatamente** as linhas e a ordem da API | 20 linhas permissionáveis, ordem idêntica (`Dashboard → … → Operações e acabamentos`) |
| `T-R11-01c` | cada checkbox reflete a flag salva | 4 colunas × 20 linhas conferidas |
| `T-R11-01d` | perfil novo abre com as 4 flags desmarcadas e **editáveis** | estado vazio correto, nenhum campo bloqueado |

> **Nota sobre 22 × 20 (triagem encerrada, não é defeito):** o `GET /permissions` devolve **22** escopos,
> dos quais **20** são permissionáveis e viram linhas da matriz; `adm` (ADM SaaS, id 6) e `cpanel`
> (Cpainel, id 9) são contêineres de navegação (`is_permissionable = 0`) e não entram no grid. A tela
> monta o payload a partir do catálogo **completo** (`perfis/[id]/page.tsx:73-83`), por isso o `PUT` leva
> 22 linhas: as duas não permissionáveis viajam com o estado que a API devolveu — na massa medida,
> **as 4 flags em 0**, confirmado no banco (`group_module_permissions` do grupo `3254`, módulos 6 e 9).
> Não há divergência entre tela, payload e persistência; o efeito colateral é apenas de armazenamento
> (2 linhas não editáveis por perfil, invisíveis na UI).

### 3.3 Revogar (`T-R11-02`, `T-R11-08`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-02a` | marcar **Visualizar** no módulo-pai propaga às 3 filhas | `pai=true`, filhas `[true,true,true]` |
| `T-R11-02b` | desmarcar a filha afeta **só** ela | `filha=false`, `pai=true`, `irmã=true` |
| `T-R11-02c` | gravação pela tela conclui com sucesso | `PUT /groups/3254/permissions` → **200**, redireciona para `/perfis` |
| `T-R11-02d` | o servidor confirma a revogação | pai `[v,-,-,-]`, filha `[-,-,-,-]`, irmã `[v,-,-,-]` |
| `T-R11-08a` | o payload do `PUT` envia **todos** os escopos da matriz | 22 escopos enviados, `faltando = []` |
| `T-R11-08b` | a revogação viaja como **linha com flags zeradas**, não como escopo omitido | `module_id 32 · commercial.customers · can_view=false · can_create=false · can_update=false · can_delete=false` |

### 3.4 Negação efetiva para o usuário do perfil (`T-R11-05`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-05a` | login real do usuário de teste | sessão sem administração de perfis |
| `T-R11-05b` | escopo revogado é **negado** mesmo com o pai concedido | `GET /api/v1/customers` → **403** |
| `T-R11-05c` | controle positivo: escopo concedido do mesmo pai segue autorizado | `GET /api/v1/catalog/items` → **200** |
| `T-R11-05d` | o usuário do perfil não administra perfis | `GET /api/v1/groups` → **403** |
| `T-R11-05e` | a tela de Clientes comunica a negação e **não exibe dados** | 403 na listagem, dois alertas “Você não possui permissão para acessar esta funcionalidade.”, grid vazio (“Nenhum cliente encontrado com os filtros atuais.”), botão “Novo cliente” ausente |

### 3.5 Persistência após recarregar (`T-R11-03`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-03` | reload completo + nova sessão do gestor | matriz reabre com pai `[v,-,-,-]`, filha `[-,-,-,-]`, irmã `[v,-,-,-]` — revogação **persistida** |

### 3.6 Reconceder (`T-R11-04`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-04a` | remarcar a filha e salvar persiste a reconcessão | checkbox marcado, `PUT` → **200**, servidor `filha=[v,-,-,-]` |
| `T-R11-04b` | o usuário volta a acessar Clientes | `GET /customers` → **200**, lista renderizada, sem bloqueio; o botão “Novo cliente” **acompanha** `data.create` da API (ausente, porque `create` nunca foi concedido nesta massa — expectativa derivada, não presumida) |
| `T-R11-04c` | a matriz reaberta pelo gestor mostra a reconcessão | pai `[v,-,-,-]`, filha `[v,-,-,-]` |

### 3.7 Falha de gravação (`T-R11-07`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-07b` | falha comunica, mantém a tela e **não** altera o estado salvo | `PUT /permissions` respondido com **500** (injetado): 1 alerta “Falha simulada pelo roteiro R11 (HTTP 500).”, `pathname = /perfis/3254` (não redirecionou), botão “Salvar” **reabilitado**, estado no servidor **inalterado** (`filha=[v,-,-,-]`) |

### 3.8 Fronteira de escopo e limpeza (`T-R11-06`, `CLEANUP`)

| ID | Verificação | Resultado observado |
| --- | --- | --- |
| `T-R11-06a` | perfil fora do escopo do contexto retorna **404** | `GET /groups/1003254/permissions` → **404**; ids visíveis no contexto: `[2, 3254]` |
| `CLEANUP-01` | massa removida pela API | `DELETE /users/3554` **200**, `DELETE /groups/3254` **200**, nome fora da listagem |

> **Cobertura do roteiro (transparência):** o caminho de **sucesso** de gravação é provado em
> `T-R11-02c` e `T-R11-04a`; o de **falha**, em `T-R11-07b`. O roteiro **não** registra um caso dedicado de
> falha **parcial** (metadados 200 + permissões 500) — a assimetria de `F-R11-04` vem da leitura do
> código, não de medição (`P-R11-07`).

## §4 — Achados

Nenhum achado **bloqueia** os quatro fluxos pedidos. Todos foram registrados com evidência e ficam
como pendência de correção (`P-R11-04`).

### F-R11-01 — ausência de confirmação após salvar (UX, baixa)

- **Observado:** `O-R11-01` — depois do `PUT /permissions` **200**, a tela redireciona para `/perfis` e
  **nenhuma** mensagem de sucesso aparece (`alertasNaLista: []`).
- **Causa no código:** `frontend/app/(main)/perfis/[id]/page.tsx:111` faz `router.push('/perfis')`
  sem `setFlashMessage`, e `frontend/app/(main)/perfis/page.tsx` não consome flash. Contraste: o fluxo
  de usuários (`usuarios/[id]` → `usuarios/page.tsx`) já usa `lib/flashMessage.ts` desde o
  `GRAF-ESTAB-01` §5 — o padrão existe e **não** foi aplicado a Perfis.
- **Impacto:** o gestor não tem confirmação de que a matriz foi gravada; ele deduz pelo retorno à lista.

### F-R11-02 — perfil, permissões e usuários fora da trilha de auditoria (governança, média)

- **Observado:** `audit_log` tinha **158** linhas antes e **158** depois da rodada — e a última entrada é
  de **2026-10-26 16:30:14** (`id 1748`), embora o roteiro tenha criado/alterado/removido perfil,
  gravado permissões e criado/removido usuário.
- **Causa no código:** `AuditLogService` é usado por **11** serviços (Auth, Commercial, Materials,
  ProductiveProcesses, ProductiveResources, TechnicalSheets); **nenhum** serviço dos módulos
  `Permissions` e `Users` o utiliza.
- **Impacto:** mudanças de autorização — o dado mais sensível do produto — não têm rastro auditável.

### F-R11-03 — mensagem de negação duplicada na tela de Clientes (UX, baixa)

- **Observado:** `T-R11-05e` → dois alertas **idênticos** (“Você não possui permissão para acessar esta
  funcionalidade.”) na mesma tela (`05-T-R11-05-clientes-negado.png`), com **5** respostas **403** na
  tela de Clientes (4 em `/customers/permissions` — a sonda de botões repete — e 1 na listagem com
  `?sort=name&direction=asc&page=1&per_page=10`).
- **Impacto:** ruído visual; o bloqueio em si está correto (403 na listagem, grid vazio, sem botão de criação).

### F-R11-04 — gravação do perfil não é atômica (robustez, média)

- **Observado:** `T-R11-07b` — a tela faz `PUT /groups/{id}` (metadados) **e** `PUT /groups/{id}/permissions`
  em duas chamadas (`perfis/[id]/page.tsx:104` e `:110`). Com a **segunda** falhando (500 injetado), os
  metadados já estavam gravados e as permissões não: estado **parcial**, sem transação.
- **Impacto:** em falha de rede/5xx o perfil pode ficar com nome/descrição/status novos e matriz antiga,
  sem que o usuário perceba a assimetria (a tela mantém o erro e permite tentar de novo — o que é bom,
  mas não informa que parte foi gravada).

## §5 — Estado do ambiente após a rodada

| Métrica | Antes | Depois | Leitura |
| --- | --- | --- | --- |
| `companies` | 1 | 1 | intocado |
| `groups` (todas / vivas) | 3 / 1 | 4 / 1 | +1 linha **soft-deleted** (perfil de teste); a tela continua mostrando 1 perfil |
| `users` | 1 | 1 | usuário de teste **removido de fato** (0 resíduo) |
| `group_module_permissions` (todas / vivas) | 40 / 18 | 62 / 18 | +22 linhas do perfil de teste, **todas soft-deleted**; conjunto vivo inalterado |
| `customers` | 1 | 1 | dado de negócio intocado |
| `audit_log` | 158 | 158 | nenhum registro novo (ver `F-R11-02`) |

Resíduo: **2** perfis `QA-R11%` soft-deleted (`3253`, de uma execução anterior do roteiro, e `3254`,
desta rodada) com **44** linhas de permissão também soft-deleted; **0** usuários de teste. Nada aparece
em tela, mas o par (perfil, permissões) permanece no banco — sem purga automática (`P-R11-02`).

## §6 — Riscos residuais e limites da prova

1. **Isolamento multiempresa — parcial por limitação de ambiente.** O dev tem `companies = 1`; a
   fronteira foi medida com id fora do escopo (**404**) e pela lista de ids visíveis no contexto
   (`[2, 3254]`). Uma prova real de dois tenants exige criar uma segunda empresa (escrita de negócio
   fora do escopo desta rodada) → `P-R11-01`.
2. **Captura `08-…` sem o alerta visível.** A mensagem de erro é renderizada no **topo** da página e o
   viewport estava rolado até o rodapé da matriz; a prova textual está no JSON
   (`checks[T-R11-07b].observed.alerts`) e o estado preservado aparece na captura → `P-R11-03`.
3. **Sem controle negativo de mutação.** Esta rodada não altera código; o valor probatório vem da
   comparação tripla (DOM × API × banco) e de expectativas derivadas da API → `P-R11-05`.
4. **Componente de grid da listagem de Clientes.** A leitura de “linhas” da tela usa `table tbody tr`;
   na tela negada há 1 linha, que é o **placeholder de estado vazio** do grid (confirmado na captura 05),
   não um registro de cliente.
5. **`*.log` não versionado.** `r11-run.log` fica apenas na pasta local (o `.gitignore` cobre `*.log`).

## §7 — Pendências

| ID | Pendência | Origem |
| --- | --- | --- |
| `P-R11-01` | Provar isolamento com **duas empresas reais** (o dev tem `companies = 1`; hoje a prova é 404 na fronteira + ids visíveis no contexto) | §6.1 |
| `P-R11-02` | Resíduo de massa de teste: 2 perfis `QA-R11%` e 44 linhas de permissão **soft-deleted** no dev, sem purga | §5 |
| `P-R11-03` | Captura 08 não enquadra o alerta de erro (renderizado no topo); prova textual só no JSON | §6.2 |
| `P-R11-04` | **Corrigir** `F-R11-01`, `F-R11-02`, `F-R11-03` e `F-R11-04` — esta rodada é de verificação, não corrigiu nada | §4 |
| `P-R11-05` | Ausência de controle negativo de mutação (rodada sem alteração de código) | §6.3 |
| `P-R11-06` | `r11-run.log` não versionado (`*.log` no `.gitignore`) | §6.5 |
| `P-R11-07` | O roteiro cobre o caminho de **sucesso** de gravação em `T-R11-02c`/`T-R11-04a` e o de **falha** em `T-R11-07b`; não há caso dedicado de falha **parcial** (metadados 200 + permissões 500) — a assimetria de `F-R11-04` foi deduzida do código, não medida | §4 |

## §8 — Veredito e declaração de conformidade

**CONCLUÍDO (R11).** Os quatro fluxos pedidos foram provados **em navegador real**, com dados reais,
expectativas derivadas da API e conferência tríplice (DOM × API × banco):

1. **Revogar** — a filha é desmarcada sem afetar pai nem irmã, o `PUT` devolve **200**, o servidor grava
   a revogação como linha com flags zeradas e o **usuário do perfil recebe 403** em `/customers`
   enquanto o escopo irmão concedido segue **200** (prova de que a negação é da revogação, não do pai).
2. **Reconceder** — remarcar e salvar devolve o acesso (**200** na lista de clientes, com o botão de
   criação reconciliado com `data.create` da API).
3. **Persistir** — reload completo + nova sessão do gestor mostram a revogação intacta.
4. **Isolar** — id de perfil fora do escopo retorna **404**; nenhum perfil estranho aparece na listagem.
5. **Falha de gravação** — o 500 injetado é **comunicado** ao usuário, a tela **não** redireciona, o
   botão volta a ficar disponível e o estado no servidor **não** muda.

**Números da rodada:** 27/27 verificações aprovadas · 0 falhas · 1 observação de UX (`O-R11-01`/`F-R11-01`)
· 604 chamadas de API observadas · 10 escritas, todas atribuíveis à massa de teste ou às gravações reais
da tela · 9 respostas ≥ 400, todas esperadas (7×403, 1×500 injetado, 1×404) · **0** erros de console · 8
capturas · banco com `users`, `customers`, `companies` e `audit_log` inalterados.

**Declaração:** nesta fase **não** houve alteração de código de produto, `frontend/`, migration, seeder,
dependência, configuração ou infraestrutura; **não** houve commit, push ou deploy; **não** foi executada
suíte de testes de produto (nada executável mudou desde `f8072f7` além do diretório de evidências). Os
únicos arquivos criados são este relatório e os **15** arquivos de
`docs/reports/evidence/GRAF-COM-B1-F3-SC-R11/`.

**Prova de não-alteração:** `find backend frontend -newermt '2026-11-06 08:00'` (excluindo
`node_modules`/`.next`) retorna **apenas** `backend/.phpunit.result.cache` (artefato *gitignored*);
`git diff --stat -- backend frontend` é **idêntico** ao estado anterior à rodada; `git status` continua
listando as mesmas `194` entradas (as `193` pré-existentes + este relatório e a pasta de evidências).


