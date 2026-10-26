# GRAF-COR-R2-D — Relatório de entrega: remoção integral do legado **Contratos**

| Campo | Valor |
|---|---|
| **ID** | GRAF-COR-R2-D |
| **Data** | 14/10/2026 |
| **Produto** | GPROS Gráfica |
| **Base** | SPEC GRAF-COR-R2-D + **Adendo Executivo GRAF-COR-R2-D-UI** (análise UI/UX) + inventário `GRAF-COR-R2-C` |
| **Branch** | `main` |
| **`HEAD`** | `06ed875a3d2ad824e5d0a12d12842691ff06ae32` (inalterado — nenhum commit executado) |
| **Status** | Implementação, testes e validação concluídos — **devolvido à Engenharia** (STOP) |
| **Backup pré-alteração** | `$HOME/gpros-backups/GRAF-COR-R2-D-20261014-171634/` (tarball + `shasum` + `git status` antes) |

## 1. Objetivo e resultado

Remover **integralmente** o domínio legado Contratos: superfície HTTP, models, services,
persistência (tabelas), metadados de módulo/permissões, provisionamento, serviço de frontend e
a massa contratual da página de detalhe do cliente — **preservando** as cinco abas válidas, o
grid de Propostas, os modais, o `ServiceCardBuilder` e todos os componentes compartilhados.

**Resultado:** o domínio não existe mais em nenhuma camada. Nenhum dado de negócio foi
destruído (as duas tabelas estavam vazias); a remoção aborta automaticamente se houver
registros; e o rollback foi **provado** com recriação das tabelas e restauração de módulos e
permissões.

### 1.1 Ordem de execução (conforme adendo §2)

| # | Etapa | Situação |
|---|---|---|
| 1 | Frontend — consumidores e referências contratuais | ✅ |
| 2 | Backend — API, models, services e sincronização legada | ✅ |
| 3 | Provisionamento e migration — persistência e permissões | ✅ |
| 4 | Testes integrados e relatório | ✅ |

Nenhuma etapa ficou com dependência quebrada: a suíte completa está verde e o frontend
compila sem erros.

---

## 2. Correções incorporadas da análise UI/UX

### 2.1 Achados A1–A4 (o que mudou em relação ao inventário R2-C)

| # | Achado da análise UI/UX | Consequência | Tratamento nesta entrega |
|---|---|---|---|
| **A1** | O inventário R2-C afirmava que nenhuma tela renderiza conteúdo contratual. **Falso**: a aba *Visão Comercial* renderizava um card “Contratos” (`page.tsx` L1447–1453) e dois textos visíveis citavam contratos (L1353 e L1427). | A remoção por “apagar só o que está morto” deixaria UI contratual viva em produção. | Card removido (restam **3**) e os dois textos reescritos com a redação aprovada. Cobertura automatizada adicionada (`ContractsLegacyRemovalTest`). |
| **A2** | `loadPageData()` (L560) e `handleSaveProposal()` (L924) faziam parte de `Promise.all` com `loadContracts()`. Reverter a ordem (backend/migration antes do frontend) faria `GET /clients/{id}/contracts` responder 404 → `catch` → `router.push('/comercial/clientes')` → **regressão de redirecionamento de página inteira**. | Risco de regressão invisível ao usuário (redirect silencioso). | Ordem **frontend → backend → migration** executada (adendo §2). `loadContracts` não existe mais e as duas cadeias foram reduzidas. |
| **A3** | O único ganho visível do R2 anterior era o item “Contratos” na sidebar levando a 404 (rota fantasma remanescente em `.next`). | Entrega anterior sem valor de produto e com artefato de build enganoso. | `frontend/.next` **deste projeto** foi removido antes do build (adendo §6); o build final não contém `/comercial/contratos` nem o tipo fantasma em `.next/types`. |
| **A4** | 8 itens do inventário R2-C estavam sem classificação (mistura de massa morta em arquivo vivo, artefatos de build, seeders fora do fluxo e metacódigo de teste). | Escopo ambíguo na SPEC original. | Todos foram classificados e resolvidos explicitamente (§2.3 e §6 deste relatório). Recomenda-se **adendo formal** ao inventário R2-C. |

### 2.2 Decisões D-A–D-E

| # | Decisão | Aplicação verificável |
|---|---|---|
| **D-A** | Remover o 4º card da Visão Comercial (resumo passa a 3 cards) | `summaryGrid` contém exatamente **3** `summaryCard`: “Próxima ação sugerida”, “Contatos”, “Propostas”. Teste: `test_commercial_summary_has_three_cards_without_contracts`. |
| **D-B** | Reescrever os 2 textos aprovados | Subtítulo do `PageHeader`: *“Acompanhe cadastro, relacionamento comercial e propostas em um só lugar.”*; auxiliar do 1º card: *“Use as abas de ocorrências e propostas para acompanhar o relacionamento comercial.”* |
| **D-C** | Remover `companyDocuments` (estado, import e carga) e **manter** `useSearchParams` | Confirmado por varredura: `companyDocuments` tinha apenas declaração (L340), carga (L555/559) e nenhum consumidor — nem o modal contratual o usava (ele lia `linkedCompanies` do `localStorage`). `useSearchParams` permanece intacto. |
| **D-D** | Ordem frontend → backend → migration | Executada literalmente; ver §1.1. |
| **D-E** | `cpanel-tabs`/`cpanel-tab` + acessibilidade: entrega separada | **Não tocado** nesta entrega (fora de escopo). |

### 2.3 Os 8 itens sem classificação do inventário (achado A4) — destino final

| # | Item | Classificação aplicada | Destino |
|---|---|---|---|
| 1 | Card “Contratos” renderizado na aba Visão Comercial | massa morta **em arquivo vivo** (não “código morto”) | removido (D-A) |
| 2 | Textos visíveis citando contratos (subtítulo + auxiliar do 1º card) | superfície de produto | reescritos (D-B) |
| 3 | `companyDocuments` (estado + import + carga sem consumidor) | dependência exclusiva do legado | removido (D-C) |
| 4 | Efeito que populava `linkedCompanies` via `localStorage['gpros_companies']` | efeito exclusivo do modal contratual | removido |
| 5 | Formatadores `formatContractStatusLabel`, `resolveContractBadgeClass`, `resolveContractBadgeVariant` | helpers exclusivos do legado (`resolveContractBadgeClass` já era inalcançável) | removidos |
| 6 | Artefato de build `.next/types/app/(main)/comercial/contratos/page.ts` | resíduo de build (rota fantasma) | eliminado com `rm -rf frontend/.next` + rebuild |
| 7 | `backend/tests/Feature/ContractsExposureRemovalTest.php` (731 linhas) | metacódigo de teste que **protegia** o legado | removido e substituído por `ContractsLegacyRemovalTest` (cobertura inversa) |
| 8 | Mecanismo `'active' => false` no `CoreModuleSeeder` | sinalizador criado só para Contratos; código morto após a remoção | eliminado (`is_active` passa a `true` literal) |

---

## 3. Frontend — o que foi removido e o que foi preservado

Arquivo principal: `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx`
(**2.575 → 2.123 linhas**, −452; 99.553 → 80.242 bytes).

### 3.1 Removido (18 operações ancoradas por conteúdo)

| # | Região | Conteúdo |
|---|---|---|
| R01 | imports | `clientContractService` + tipos `ClientContract` / `ClientContractPayload` |
| R02 | imports | `companyDocumentService` + tipo `CompanyDocumentData` (D-C) |
| R03 | tipos | `ContractStatus`, `ContractCategory`, `LinkedCompanyOption` |
| R04 | constantes | `CONTRACT_STATUS_OPTIONS`, `CONTRACT_CATEGORY_OPTIONS` |
| R05 | helpers | `formatContractStatusLabel`, `resolveContractBadgeClass`, `resolveContractBadgeVariant` |
| R06 | estado | `companyDocuments` e `linkedCompanies` (D-C) |
| R07 | estado | aba `'contratos'` fora do tipo de `activeTab` |
| R08 | estado | `contracts`, `showContractModal`, `isSavingContract`, `editingContract`, `contractMonthlyValueInput`, `contractItems` |
| R09 | memo | `contractSummaryCards` |
| R10 | loader | `loadContracts()` |
| R11 | `loadPageData()` | `companyDocumentService.list()` + `setCompanyDocuments(...)` + `loadContracts()` |
| R12 | efeito | `useEffect` que populava `linkedCompanies` do `localStorage` |
| R13 | `handleSaveProposal()` | `loadContracts()` fora do `Promise.all` |
| R14 | handlers | `openNewContractModal`, `openEditContractModal`, `handleSaveContract` |
| R15 | texto | subtítulo do `PageHeader` (D-B) |
| R16 | texto | auxiliar do 1º card (D-B) |
| R17 | UI | 4º card “Contratos” da Visão Comercial (D-A) |
| R18 | UI | bloco `activeTab === 'contratos'` (cabeçalho, resumo, lista e botões) |
| R19 | UI | modal de contratos (formulário completo + `ServiceCardBuilder` de itens) |

Método: **remoção ancorada por conteúdo** (nunca por número de linha), com validação de
ocorrência única por âncora e varredura de resíduos ao final — necessário porque outra entrega
insere linhas neste mesmo arquivo (`HEAD` → working tree).

### 3.2 Removidos (arquivos)

- `frontend/services/clientContractService.ts` (89 linhas) — excluído.
- `frontend/app/(main)/comercial/contratos/page.tsx` — **já removido** pelo R2; diretório não recriado.
- `frontend/services/proposalService.ts` — apenas o comentário do tipo legado ajustado:
  `type: number; // 1=Proposta; o valor 2 (contrato) pertencia ao domínio Contratos, removido na GRAF-COR-R2-D`.

### 3.3 Preservado (verificado por teste automatizado)

- **5 abas exatas**: `visao`, `dados`, `contatos`, `ocorrencias`, `propostas`.
- `DataGrid` de Propostas (filtros, colunas, paginação) e `ServiceCardBuilder` (`availableServices`).
- Modais de **Contatos**, **Ocorrências** e **Propostas** (3 backdrops `client-detail-modal-backdrop`);
  `AlertDialog` de exclusão de contato/proposta.
- `client-detail-modal-backdrop`, `summaryGrid`/`summaryCard`, `IconActionButton`, `Tabs.tsx`,
  `Tabs.module.css`, `ui-kit.css` e demais componentes globais — **não alterados**.
- `useSearchParams` mantido (D-C).
- Alterações anteriores de M4.1 (demandas) intactas.

---

## 4. Backend — superfície HTTP, models e sincronização legada

| Arquivo | Ação | Detalhe |
|---|---|---|
| `backend/app/Models/Contract.php` (124 linhas) | **excluído** | model exclusivo do domínio |
| `backend/app/Models/ContractService.php` (63 linhas) | **excluído** | model exclusivo do domínio |
| `backend/app/Modules/Clients/Controllers/ClientContractController.php` (72) | **excluído** | controller exclusivo |
| `backend/app/Modules/Clients/Services/ClientContractService.php` (269) | **excluído** | service exclusivo |
| `backend/app/Modules/Clients/Routes/api.php` | alterado | import do controller removido; rotas `GET/POST clients/{clientId}/contracts` e `PUT client-contracts/{id}` removidas; título da seção “Propostas e Contratos” → “Propostas”. **Endpoints restantes inalterados.** |
| `backend/app/Modules/Clients/Services/ProposalService.php` (478 → 396) | alterado | imports `App\Models\Contract`, `App\Models\ContractService`, `App\Modules\Settings\Models\Role` removidos; **as 2 chamadas** `syncContractFromProposal()` (create e update) removidas; métodos privados `syncContractFromProposal`, `resolveRoleFromProposalItem` e `normalizeContractServiceNotes` removidos (−82 linhas). Imports `Client`, `Schema`, `Str` preservados (uso legítimo). |
| `backend/app/Modules/Clients/Models/ClientProposal.php` | **não alterado** | ver §9.1 (decisão D1 interrompida e reportada) |
| `backend/app/Modules/Clients/Services/ClientService.php` | **não alterado** | idem (a modificação existente no arquivo é de outra entrega) |

Efeito colateral pretendido: propostas **deixam de criar/sobrescrever** registros contratuais e
deixam de criar `roles` como efeito colateral do fechamento (o auto-provisionamento de `roles`
existia somente dentro de `syncContractFromProposal`). O fluxo de Propostas permanece funcional —
comprovado por `POST /proposals` em teste de integração (HTTP 201).

---

## 5. Provisionamento e persistência

### 5.1 Seeders do fluxo oficial

| Arquivo | Mudança |
|---|---|
| `backend/database/seeders/CoreModuleSeeder.php` (259 → 233) | módulo `contracts` removido do array `MODULES`; as 3 funcionalidades `contracts.cadastro/servicos/aditivos` removidas de `FUNCTIONALITIES`; mecanismo `'active' => false` eliminado (`is_active` agora `true` literal); docblock atualizado para GRAF-COR-R2-D §5 |
| `backend/database/seeders/GroupTemplateSeeder.php` | template **Financeiro** perde os 4 slugs removidos: `$this->viewOnly(['clients', 'clients.cadastro', 'clients.contatos', 'clients.enderecos'])` |
| `ModuleSeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder` (legados) | **intactos** — fora do fluxo oficial (o `DatabaseSeeder` está neutralizado desde o R1); decisão **D4** mantida (§9.2) |

### 5.2 Migration destrutiva (caminho operacional)

`backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php`
(283 linhas) — criada pelo fluxo oficial `php artisan make:migration` (grava em `migrations-core`).

**`up()`**

1. **Proteção obrigatória contra exclusão de dados** — se houver qualquer linha em `contracts` ou
   `contract_services`, **aborta** com `RuntimeException` nomeando a tarefa, sem apagar nada.
2. **Proteção contra dependência não documentada** — consulta `information_schema.KEY_COLUMN_USAGE`
   por FKs de terceiros apontando para `contracts`/`contract_services`; se existirem, **aborta**
   (interromper e reportar).
3. **Snapshot** dos metadados que serão removidos em
   `backend/storage/app/legacy-contracts-domain/metadata-snapshot.json` (área **fora do
   versionamento** — coberta por `backend/storage/app/.gitignore`).
4. **Remoção**: `DELETE` das permissões (`group_module_permissions`,
   `group_template_permissions`), `DELETE` dos módulos `slug LIKE 'contracts%'`,
   `dropIfExists('contract_services')` e `dropIfExists('contracts')`.

**Idempotência:** reaplicar quando o domínio já não existe é no-op (retorno antecipado).

**`down()`** — recria as tabelas **reexecutando as 11 migrations de domínio** do caminho
operacional (mesmo DDL da produção, sem duplicação manual de DDL) e restaura os metadados do
snapshot, **remapeando IDs** e inserindo pais antes de filhos. Snapshot ausente ⇒ nada a
restaurar (banco que nunca teve o domínio).

> **Defeito real encontrado e corrigido durante o Gate 4:** a primeira versão de `down()`
> reinseria os módulos mantendo o `parent_id` original, violando
> `modules_parent_id_foreign` (o ID do módulo raiz muda ao ser recriado). A falha foi detectada
> na prova de rollback — não no `up()` — e corrigida com ordenação pais-antes-de-filhos e
> remapeamento condicional. A prova foi repetida com sucesso (§6.3).

---

## 6. Banco descartável (`gpros_sanit`) — antes × depois

Ambiente comprovadamente isolado: container `gpros_sanit_mysql` (MySQL 8.0), rede
`gpros_sanit_network` **interna** (sem porta publicada, sem rota para o host/Internet), volume
`gpros_sanit_mysql_data`, base `gpros_sanit`. Nenhum contato com o banco persistente do host
(`interno_db`/`interno_web` **intocados**) nem com a VPS.

### 6.1 Antes

| Métrica | Valor |
|---|---|
| Tabelas `contracts` + `contract_services` | **2** |
| Linhas em `contracts` / `contract_services` | **0 / 0** |
| Módulos `slug LIKE 'contracts%'` | **4** |
| Permissões de grupo / de template dos módulos removidos | **4 / 8** |

### 6.2 Depois (`php artisan migrate --force`, 909 ms, sem erro)

| Métrica | Valor |
|---|---|
| Tabelas `contracts` + `contract_services` | **0** |
| Módulos `slug LIKE 'contracts%'` | **0** |
| Permissões de grupo / template desses módulos | **0 / 0** |
| Permissões órfãs (`module_id` inexistente) | **0 / 0** |
| Módulos restantes | **19** — `dashboard`, `comercial`, `clients`, `demands`, `adm`, `users`, `settings`, `cpanel`, `manage-companies`, `global-settings` + funcionalidades de `clients`/`users`/`settings`/`demands` |
| Snapshot gravado | 4 módulos + 4 permissões de grupo + 8 de template |

### 6.3 Prova de reversibilidade (Gate 4)

`php artisan migrate:rollback --step=1` → **DONE (4 s)**, verificado por SQL:

- 2 tabelas recriadas; `fk_contracts_parent_contract` (self-FK) e a FK composta
  `fk_contract_services_role_company` (`company_id, role_id` → `roles`) presentes;
- 4 módulos restaurados com hierarquia correta (`contracts.cadastro/servicos/aditivos` →
  `parent_id` = **novo** ID do módulo `contracts`, id 27);
- 4 permissões de grupo + 8 de template restauradas;
- registro removido de `migrations`.

`php artisan migrate --force` novamente → **DONE (368 ms)**, domínio removido outra vez
(0 tabelas, 0 módulos) — comprovando que o `up()` é idempotente após rollback.

---

## 7. Evidências de teste

### 7.1 Suíte completa (código do repositório, banco descartável saneado)

```
Tests:    129 passed (1668 assertions)
Duration: 15.54s / 24.07s (duas execuções)
0 falhas · 0 warnings
```

Execução em contêiner **descartável** da imagem oficial (`gpros-grafica-runtime:local`) com o
**repositório montado em `/var/www`**, as variáveis do runner oficial (`DB_HOST=gpros_sanit_mysql`,
`DB_DATABASE=gpros_sanit`) e um `.env` de desenvolvimento **ignorado pelo Git**
(`backend/.gitignore`, linha `/.env`), criado apenas para a execução e **removido ao final** —
o repositório não usa arquivo de ambiente versionado.

> Nota de ambiente: o container `gpros_grafica_backend` (Compose) monta `/tmp/m34/backend`, uma
> **cópia congelada** do backend — o relatório GRAF-COR-R1 já registra que ele “roda código
> desatualizado” e não deve ser usado como evidência. Por isso a validação foi feita em contêiner
> próprio, montando o código do repositório. Nenhum arquivo de `/tmp/m34` foi alterado.

### 7.2 Testes obrigatórios do adendo §6 (itens 1–10)

| # | Requisito | Como foi comprovado | Resultado |
|---|---|---|---|
| 1 | Página do cliente com exatamente as 5 abas válidas | `ContractsLegacyRemovalTest::test_client_page_keeps_exactly_the_five_approved_tabs` (extrai o array `tabs` e compara a lista) | ✅ `['visao','dados','contatos','ocorrencias','propostas']` |
| 2 | Resumo comercial com 3 cards, sem Contratos | `...test_commercial_summary_has_three_cards_without_contracts` (recorta o 1º `summaryGrid` e conta) | ✅ 3 cards; “Contratos” ausente |
| 3 | Nenhum texto contratual legado na tela | `...test_client_page_has_no_legacy_contract_text_or_dependency` (19 tokens proibidos + ausência total de `contract` case-insensitive) | ✅ |
| 4 | `loadPageData()` não chama `loadContracts()` | `...test_client_page_loaders_do_not_touch_the_contract_api` (recorta o bloco e valida o `Promise.all`) | ✅ |
| 5 | `handleSaveProposal()` não chama `loadContracts()` | idem (bloco `handleSaveProposal`) | ✅ |
| 6 | Página não depende da API contratual removida | ausência de `clientContractService`/`ClientContract`; arquivo do serviço inexistente | ✅ |
| 7 | Modais e aba Propostas funcionais | `...test_client_page_keeps_the_tabs_modals_and_proposals_grid` (`<DataGrid`, `<ServiceCardBuilder`, 3 backdrops, 5 ramos de aba) | ✅ |
| 8 | Frontend compila sem erros novos | `npx tsc --noEmit` → **0 erros**; `npm run build` → **✓ Compiled successfully** (31 páginas) | ✅ |
| 9 | Menu não expõe Contratos após saneamento | `...test_core_provision_does_not_recreate_the_contracts_domain` (executa `gpros:provision-core` e afirma 0 módulos `contracts*`) + `CoreSaasBootstrapTest` (menu HTTP `/me/modules`) | ✅ |
| 10 | Backend sem endpoints contratuais legados | `...test_legacy_contract_endpoints_do_not_exist` (lista de rotas do router + HTTP **404** em `GET/POST clients/{id}/contracts` e `PUT client-contracts/{id}`) | ✅ |

### 7.3 Testes criados, adaptados e removidos

| Arquivo | Ação | Conteúdo |
|---|---|---|
| `backend/tests/Feature/ContractsLegacyRemovalTest.php` (**novo**, 322 linhas, 10 testes) | criado | ausência de tabelas; ausência de metadados/órfãos; endpoints inexistentes (404); artefatos e classes ausentes + varredura de resíduos em `app/` e `database/seeders/`; provisionamento não recria o domínio; contratos de UI da página do cliente (itens 1–7) |
| `backend/tests/Feature/ContractsExposureRemovalTest.php` (731 linhas) | **removido** | existia para proteger o legado — o inverso do objetivo |
| `backend/tests/Unit/CoreContractStructureTest.php` | adaptado | `test_contracts_module_keeps_the_contratos_label_outside_the_navigation` → `test_contracts_module_is_fully_removed_from_the_core_seeder` (invertido); `$approved` sem `contracts` + asserção explícita de ausência; teste do placeholder ampliado (service de frontend, models, controller e service) |
| `backend/tests/Feature/CoreSaasBootstrapTest.php` | adaptado | bloco R2 (“existe fora da navegação”) → ausência total (`Module::where('slug','like','contracts%')->first()` é `null`) |

### 7.4 Frontend — build e artefato de build

| Verificação | Comando | Resultado |
|---|---|---|
| Limpeza do artefato | `rm -rf frontend/.next` (somente deste projeto) | executado antes do build |
| Compilação | `npm run build` | **✓ Compiled successfully** — 31 páginas |
| Rota fantasma | `grep 'comercial/contratos'` no log de build | **0 ocorrências**; rotas comerciais presentes: `/comercial/clientes`, `/comercial/clientes/[clientId]`, `/comercial/demandas`, `/comercial/oportunidades` |
| Tipo fantasma | `ls frontend/.next/types/app/(main)/comercial/contratos` | **não existe** |
| Tipagem | `npx tsc --noEmit` | **0 erros** |

### 7.5 Varredura final de resíduos

`grep` por `clientContractService`, `client-contracts`, `ClientContract`, `App\Models\Contract`,
`syncContractFromProposal` e `'slug' => 'contracts'` em todo o repositório (excluindo
`vendor/`, `node_modules/`, `.next/`, `docs/reports/` e o snapshot de metadados):
**apenas asserções de teste** — nenhuma linha de aplicação. Varredura de `contracts` em
`database/seeders/` (excluindo os 3 seeders legados fora do fluxo): **nenhum resultado**.

---

## 8. Inventário consolidado de arquivos

| Arquivo | Estado |
|---|---|
| `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` | modificado (−452 linhas / −19.311 bytes) |
| `frontend/services/clientContractService.ts` | **removido** |
| `frontend/services/proposalService.ts` | modificado (comentário do tipo legado) |
| `frontend/app/(main)/comercial/contratos/page.tsx` | permanece **removido** (R2); diretório não recriado |
| `backend/app/Models/Contract.php`, `ContractService.php` | **removidos** |
| `backend/app/Modules/Clients/Controllers/ClientContractController.php` | **removido** |
| `backend/app/Modules/Clients/Services/ClientContractService.php` | **removido** |
| `backend/app/Modules/Clients/Routes/api.php` | modificado (import + 3 rotas + título da seção) |
| `backend/app/Modules/Clients/Services/ProposalService.php` | modificado (−82 linhas) |
| `backend/database/seeders/CoreModuleSeeder.php` | modificado (−26 linhas) |
| `backend/database/seeders/GroupTemplateSeeder.php` | modificado (template Financeiro) |
| `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` | **novo** (283 linhas) |
| `backend/tests/Feature/ContractsLegacyRemovalTest.php` | **novo** (322 linhas) |
| `backend/tests/Feature/ContractsExposureRemovalTest.php` | **removido** |
| `backend/tests/Unit/CoreContractStructureTest.php`, `backend/tests/Feature/CoreSaasBootstrapTest.php` | adaptados |
| `docs/reports/GRAF-COR-R2-D-relatorio-entrega.md` | **novo** (este relatório) |

Arquivos **não** tocados por esta entrega (apesar de aparecerem modificados na árvore por outras
entregas): `ClientService.php`, `backend/bootstrap/app.php`,
`backend/app/Modules/Company/Routes/api.php`, `backend/database/seeders/DatabaseSeeder.php`,
`frontend/components/layout/Sidebar.tsx`.

---

## 9. Alterações interrompidas e reportadas (STOP parcial)

### 9.1 D1 — `ClientProposal::TYPE_CONTRACT` e `ClientService::validateContractClosing()`

**Situação: não removidos, deliberadamente.** `ClientProposal::TYPE_CONTRACT` (valor 2),
`CONTRACT_STATUSES`, `STATUS_ATIVA/EM_RENOVACAO/ENCERRADO/CANCELADO`, `isContract()` e o gate
`ClientService::validateContractClosing()` permanecem no código.

**Motivo:** o gate é **regra de negócio de um módulo válido (Clientes)** — transição de status
para `em_implantacao`/`implantado`. O inventário R2-C (§12/D1, risco R8) exige decisão explícita
porque remover o símbolo altera o comportamento: hoje a condição
(`client_proposals.type = 2` **e** `status = 'ativa'`) é **insatisfazível** (nenhum caminho de
escrita produz `type = 2` desde o R2), então a transição está permanentemente bloqueada. Remover a
verificação liberaria a transição (mudança de produto); mantê-la exige um gate equivalente.

Conforme o adendo (§5: *“se houver qualquer dependência adicional que envolva módulos válidos,
interromper a alteração correspondente e relatar”*), a alteração foi **interrompida e reportada**,
não executada.

**Decisão necessária (Engenharia/Produto):**

- **Opção A — manter o bloqueio:** nenhuma ação; documentar o gate como definitivo.
- **Opção B — liberar `em_implantacao`/`implantado`:** remover `TYPE_CONTRACT`, `CONTRACT_STATUSES`,
  os `STATUS_*` de contrato, `isContract()` e as entradas correspondentes de `getTypeLabel()` /
  mapas de rótulo/badge; em `ClientService::changeStatus`, substituir `validateContractClosing()`
  por uma validação que mantenha apenas o endereço completo (já existente no método) e cobrir com
  teste o novo comportamento.

### 9.2 D4 — seeders legados fora do fluxo oficial

`ModuleSeeder`, `ModuleFixSeeder` e `ModuleFunctionalitySeeder` **continuam contendo** strings do
domínio (`contracts`, `contracts.cadastro`, `/comercial/contratos`). Eles não são executados por
nenhum caminho oficial (o `DatabaseSeeder` está neutralizado desde o GRAF-COR-R1 e o
provisionamento usa `CoreProvisionSeeder`); a decisão **D4** do inventário os mantém fora do
escopo. Nenhum efeito em runtime — apenas resíduo textual em código legado inerte.

### 9.3 Textos em pt-BR que **não** foram alterados (justificativa)

| Local | Texto | Justificativa |
|---|---|---|
| `page.tsx` — `CLIENT_STATUS_PRESENTATION` | `contrato_fechado: { label: 'Contrato fechado' }` | **vocabulário de status do cliente** (valor legado do ENUM), não UI contratual |
| `page.tsx` — `handleSaveProposal()` | *“Informe a data de inicio do contrato.”* | validação do **fluxo de Propostas** (campo `start_date` do fechamento) — fluxo preservado por ordem do adendo §3 |
| `page.tsx` — modal de Propostas | label *“Data de inicio do contrato”* | idem |
| `frontend/app/(main)/comercial/demandas/page.tsx` | *“…pronta para virar contrato.”* | outra entrega (M4.1) — o adendo proíbe modificar outros workstreams |
| `frontend/app/(main)/configuracoes/page.tsx` | *“…em propostas, contratos e configurações comerciais.”* | módulo Configurações (outro workstream) |
| `ProposalController` (docblock) | *“Create a new version (draft) from an existing proposal/contract”* | comentário em arquivo vivo; alinhado a §9.1 (vocabulário de “tipo”) |

Recomendação: tratar esses 6 pontos em uma **entrega de saneamento textual** (ou junto da decisão
D1) — são alterações de texto/comentário, sem risco funcional, mas pertencem a outros domínios.

### 9.4 Achado de persistência documentado (sem impacto neste produto)

A migration **congelada** `backend/database/migrations/2026_09_15_090100_create_operational_implantations_table.php`
cria a FK `fk_operational_implantations_contract_company` → `contracts(company_id, id)`
(`ON DELETE RESTRICT`). Esse arquivo está no diretório **legado não executado** por este produto
(excluído do `migrations-core` justamente por depender do domínio Facilities —
`migrations-core/README.md`, seção *Exclusões*). Confirmações:

- `backend/app/Modules/` **não** possui módulo Operacional/Implantação;
- `operational_implantations` **não existe** no banco (`gpros_sanit`);
- nenhuma tabela do caminho operacional referencia `contracts` (consulta a
  `KEY_COLUMN_USAGE` retornou apenas as próprias FKs de `contract_services`/`contracts`).

Para cobrir exatamente esse cenário caso o módulo venha a existir, o `up()` da nova migration
consulta FKs de terceiros e **aborta** com mensagem explícita (proteção nº 2, §5.2).

---

## 10. Resíduos e decisões pendentes

| # | Item | Tipo | Responsável | Bloqueia algo? |
|---|---|---|---|---|
| 1 | **D1** — `TYPE_CONTRACT` / gate de status do cliente (§9.1) | decisão de produto | Engenharia/Produto | não — entrega concluída; apenas o símbolo permanece |
| 2 | **D4** — seeders legados inertes com strings do domínio (§9.2) | decisão de escopo | Engenharia | não |
| 3 | 6 textos/comentários pt-BR em outros domínios (§9.3) | saneamento textual | Engenharia | não |
| 4 | Adendo formal ao inventário R2-C (achado A1) | documentação | Engenharia | não |
| 5 | `cpanel-tabs`/`cpanel-tab` inexistentes × AGENTS.md (D-E) | dívida de padrão de UI | Engenharia | não (entrega separada) |
| 6 | Container de Compose `gpros_grafica_backend` monta `/tmp/m34/backend` (código congelado) | infraestrutura local | Engenharia | não, mas invalida seu uso como evidência |

---

## 11. Conformidade com as restrições (adendo §8)

| Restrição | Situação |
|---|---|
| Não executar commit | ✅ nenhum `git commit` — `HEAD` permanece `06ed875` |
| Não executar push | ✅ nenhum `git push` |
| Não executar deploy | ✅ nada publicado; nenhum container do Compose foi criado ou alterado |
| Não alterar VPS ou bancos persistentes | ✅ somente o banco **descartável** `gpros_sanit`; `interno_db`/`interno_web` intocados |
| Não alterar componentes compartilhados | ✅ `Tabs.tsx`, `Tabs.module.css`, `ui-kit.css`, `DataGrid.tsx`, `Button`, `Card`, `Badge`, `SectionHeader`, `IconActionButton`, `ServiceCardBuilder` não modificados |
| Não iniciar Kanban ou M4.2 | ✅ |
| Não modificar outros workstreams | ✅ R1/R3/M4.1 preservados; `/tmp/m34` intacto |
| Banco descartável e isolado para a migration | ✅ rede interna, sem porta publicada, volume próprio (§6) |
| Proteção obrigatória contra exclusão de dados | ✅ guarda nº 1 do `up()` (aborta se houver registros) |
| Limpar somente o `.next` deste projeto antes do build | ✅ `rm -rf frontend/.next` |

---

## 12. Rastreabilidade e encerramento

### 12.1 Ferramentas

| Ferramenta | Uso |
|---|---|
| `codegraph status` / `codegraph sync` / `codegraph explore` (CLI) | contingência registrada: o MCP `codegraph_explore` não está disponível nesta sessão. `status` inicial: índice anterior à remoção (299 arquivos). `sync` executado no fechamento: **13 arquivos alterados (Added 1, Modified 6, Removed 6)** → índice atualizado para **294 arquivos / 3.321 nós**. `explore 'ClientContractService Contract ContractService syncContractFromProposal'` **não retorna mais** nenhuma das classes removidas — apenas `Proposal` (`frontend/services/proposalService.ts`), confirmando o domínio fora do grafo. Índice em `.codegraph/` (ignorado pelo Git — nenhuma alteração versionada). |
| Busca por padrão | `contract`, `ClientContract*`, `syncContractFromProposal`, `TYPE_CONTRACT`, `CONTRACT_STATUSES`, `isContract`, `loadContracts`, `companyDocuments`, `linkedCompanies`, ícones e helpers |
| Leitura direta | `ProposalService`, `ClientService`, `ClientProposal`, `ClientContractController`, `CoreModuleSeeder`, `CoreProvisionSeeder`, `GroupTemplateSeeder`, `[clientId]/page.tsx`, `proposalService.ts`, `migrations-core/README.md`, testes e migrations históricas |
| `docker` | inspeção de mounts/redes/containers, imagem `gpros-grafica-runtime:local`, contêiner **descartável** para testes e `mysql` (leituras e a migration autorizada) |
| `php artisan` (via contêiner) | `make:migration`, `migrate:status`, `migrate --force`, `migrate:rollback --step=1`, `test` |
| `npm` / `npx` | `rm -rf .next`, `npm run build`, `npx tsc --noEmit` |
| `python3` | remoção ancorada por conteúdo na página do cliente (validação de âncora única + varredura de resíduos) |

### 12.2 Checklist final

- [x] `grep -rn "clientContractService|client-contracts|ClientContract"` → apenas asserções de teste
- [x] `grep -rn "App\Models\Contract" backend/app` → nenhum resultado
- [x] `SHOW TABLES LIKE 'contract%'` → vazio
- [x] `SELECT * FROM modules WHERE slug LIKE 'contracts%'` → vazio (4 → 0)
- [x] Permissões órfãs em `group_module_permissions` / `group_template_permissions` → 0
- [x] `php artisan route:list` → sem rotas de contrato
- [x] `php artisan migrate --force` → sucesso (909 ms) e idempotente na reaplicação
- [x] `php artisan migrate:rollback --step=1` → tabelas, módulos e permissões restaurados
- [x] `php artisan gpros:provision-core` → nenhum registro `contracts*`
- [x] `php artisan test` → **129 passed / 1668 assertions / 0 falhas**
- [x] `npx tsc --noEmit` → 0 erros (após limpar `.next`)
- [x] `rm -rf frontend/.next && npm run build` → sem rota `/comercial/contratos`
- [x] Página do cliente com as 5 abas e 3 cards no resumo comercial

**STOP.** Implementação, testes e relatório concluídos. Entrega devolvida à Engenharia para
parecer. Pendências que exigem decisão: **D1** (§9.1) e os itens da §10.







