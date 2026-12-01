# GRAF-COM-B1-ACEITE-01 — Preparação do aceite operacional do Comercial B1 (DEV)

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-ACEITE-01` |
| Data | 23/11/2026 |
| Ambiente | DEV local (`http://127.0.0.1:8090`), containers `gpros_grafica_dev_*` |
| Escopo | smoke check **somente leitura** no navegador real (Chrome headless + CDP) |
| Veredito | **PRONTO PARA ACEITE HUMANO — STOP** (não declarado aceite) |
| Escritas de negócio | **0** (únicos `POST`: `/auth/login` e `/configurations/{id}/preview`) |
| Código de produto alterado | **nenhum** (`find backend/app backend/database frontend/app frontend/services frontend/lib -newermt '2026-11-23 00:00'` → **0** arquivos) |
| Commit / push / deploy | **não executados** |

## 0. Objetivo e limites desta fase

Preparar o aceite operacional do **Comercial B1** para o Gerente: ambiente no ar, credenciais autorizadas,
funcionalidades conferidas por navegação real e evidência anexada — **sem** criar dados, **sem** alterar
contratos, **sem** modificar código de produto e **sem** declarar aceite. Este documento **não** substitui a
homologação: ele apenas entrega o cenário verificado e o roteiro objetivo para a decisão humana.

Ficaram **fora** do escopo: criação/edição real de configuração, regra de custo ou política de preço; B2
(tela do gestor); `CB1-E09`/`CB1-E11`; migration, seeder ou dependência nova.

## 1. Ambiente publicado

| Item | Situação |
| --- | --- |
| URL de acesso | `http://127.0.0.1:8090` (nginx do DEV) |
| `gpros_grafica_dev_nginx` | Up 4 days |
| `gpros_grafica_dev_backend` | Up 4 days |
| `gpros_grafica_dev_frontend` | **reiniciado nesta fase** para limpar cache SSR (ver §6, incidente B-01) |
| `gpros_grafica_dev_mysql` | Up 4 days (healthy) |
| `gpros_grafica_dev_redis` / `worker` / `scheduler` | Up 4 days |

## 2. Credenciais autorizadas

| Item | Valor |
| --- | --- |
| Usuário | `admin@gpros-grafica.test` — “Administrador de Teste” |
| Perfil (grupo) | `Administrador` (id 2, template `Admin`) |
| Empresa | `GPROS Gráfica (Teste)` — 1 vínculo em `user_company_access` |
| Senha | fora do repositório, em `~/.config/gpros-grafica-core/core-credentials.json` (gerada por `php artisan gpros:provision-core`) |

**Não existe perfil “Gestor” no DEV** — os grupos vivos são `Administrador` (id 2, template `Admin`) e dois
resíduos de teste (`QA-R11 Perfil …`, ids 3253/3254, com permissões comerciais revogadas). O grupo que o F3
provisionou como **G-4R** é o `Administrador`/`admin` (o provisionamento lê o template `admin` e os grupos
cujo nome seja `admin` ou `administrador`). Consequência prática: **o aceite é feito como Administrador**, que é
o ator com `commercial.catalog`, `commercial.configurations`, `commercial.cost_rules`, `commercial.pricing` e
`commercial.pricing_policies` habilitados (view/create/update = 1).

Permissões comerciais medidas no banco (grupo 2): `commercial`, `commercial.catalog`, `commercial.categories`,
`commercial.configurations`, `commercial.cost_rules`, `commercial.customers` com **1/1/1/1**;
`commercial.pricing` e `commercial.pricing_policies` com **1/1/1/0** (sem `delete` — ver §7 O-03).

## 3. Funcionalidades B1 disponíveis para o aceite

| Recurso | Onde | Situação no DEV |
| --- | --- | --- |
| Catálogo com ação “Configurar item” | `/catalogo` | 5 itens (4 ativos, 1 inativo); ação presente nas linhas ativas |
| Configuração do item — criação | `/configuracoes-comerciais/nova?item={id}` | carrega item, ficha e versão fixadas pelo servidor |
| Configuração do item — rascunhos salvos | mesma tela, aba “Configurações salvas” | item 3 com **6** rascunhos, item 5 com **8** |
| Configuração do item — retomada | `/configuracoes-comerciais/{id}` | abre o rascunho com valores gravados, situação e ação de copiar |
| Prévia de custo (motor) | painel lateral da configuração | `ready`, **total R$ 91.401,10** para 1.000 Milheiro, com regra aplicada listada |
| Regras de custo | seção “Regras de custo” da configuração | 1 regra ativa `TESTE-CUSTO-01` (precedência 1, “Sempre”), administração oferecida |
| Políticas de precificação | `/configuracoes-comerciais/precificacao` | **2** políticas (`HOMOLOG B2-DEV-05`, markup 25% e 30%), “Nova política” disponível |
| APIs B1 (admin) | `/api/v1/commercial/*` | `permissions`, `options`, `draft`, `cost-rules`, `pricing-policies` e `preview` → **200** |


## 4. Roteiro objetivo para o Gerente (o que fazer e o que esperar)

1. Abra `http://127.0.0.1:8090`, entre com as credenciais do §2 e confirme a empresa ativa **GPROS Gráfica (Teste)**.
2. **Comercial → Catálogo**: na linha do item `Cartao de visita 4/4 - impressao digital (04.B)` (`HML04B-DIG`)
   clique em **Configurar item** (ícone de engrenagem). Esperado: `/configuracoes-comerciais/nova?item=3`
   com “Identificação” já preenchida (empresa, item `HML04B-DIG · Milheiro`, Ficha #30, versão v1) e o aviso
   “nada aqui é digitado na tela: a ficha e a versão são fixadas pelo servidor na criação”.
3. Ainda na tela de criação, abra a aba **Configurações salvas**: esperado **6 registros** do item 3,
   com ficha fixada `HML04B-DIG-407447 · v1` e característica “Acabamento: Brilhante”.
4. Clique em **Ver resumo** no `#12` e depois em **Continuar preenchimento**. Esperado: `/configuracoes-comerciais/12`
   com situação **Rascunho**, medidas em branco (“Medidas não informadas”), “Acabamento = Brilhante” e
   “Laminação” opcional vazia.
5. No painel **Custo estimado** (lateral), aceite a quantidade sugerida (**1000 Milheiro**) e clique em calcular.
   Esperado: `ready`, **Custo total R$ 91.401,10**, custo unitário **91,4011** por Milheiro, 1.000 lote(s) de
   preparação, totais do servidor (materiais 24.174,10 · tempo 32.227,00 · preparação 35.000,00 · terceirizado 0,00)
   e, em **Detalhes técnicos e regras aplicadas**, a regra **`TESTE-CUSTO-01 — Teste de preparação - 10 minutos —
   (precedência 1)`**.
6. Na mesma tela, abra **Regras de custo → manutenção**: esperado 1 registro (`TESTE-CUSTO-01`, “Sempre”, efeito
   “Tempo de preparação de Impressao digital — cartao de visita 4/4 … 10 min”, situação **Ativa**) e o botão
   **Nova regra** disponível. *Não é necessário criar nada para o aceite.*
7. **Comercial → Precificação** (`/configuracoes-comerciais/precificacao`): esperado a lista com 2 políticas
   (`HOMOLOG B2-DEV-05`, markup padrão 25,0000% e 30,0000%, situação “Completa”, publicadas em 20/11/2026) e
   **Nova política** / **Atualizar** disponíveis.

Observação para o aceite: **nenhum** destes passos grava dados. Se o Gerente quiser também validar a **escrita**
(salvar rascunho, criar regra, criar política), isso passa a ser um ato dele — este roteiro não executa escrita.

## 5. Resultado do smoke read-only (evidência)

Execução: `node gpros-b1-aceite-smoke.mjs` em `docs/reports/evidence/GRAF-COM-B1-ACEITE-01/`, Chrome headless,
viewport 1600 × 1000, login real pela tela, `EXIT=0`. Rodado **três vezes** de forma independente
(`2026-11-23T11:07:32Z`, `11:09:48Z` e `11:10:39Z`, esta última a do JSON anexado) com **resultado idêntico**
em 9/9 verificações e 30/30 asserções — o roteiro é reprodutível. Depois das três execuções o banco continuou
com os mesmos dados: 6 rascunhos no item 3, 8 no item 5, 1 regra (`updated_at` 18/11/2026 16:34:17) e
2 políticas (`updated_at` 20/11/2026 11:32:36).

| Verificação | O que prova | Asserções | Resultado |
| --- | --- | --- | --- |
| **V1** Login real pela tela | saiu de `/login`, token em `localStorage['gpros_token']`, destino `/meu-trabalho` | 3 | OK |
| **V2a** Catálogo oferece “Configurar” ao item ativo | ação “Configurar item Cartao de visita 4/4 …” na linha do item | 2 | OK |
| **V2b** Tela de configuração carrega item e ficha pinada | rota `nova?item=3`, identidade com empresa/item/ficha v1, características “Acabamento: Brilhante” | 3 | OK |
| **V3** Rascunhos existentes oferecidos na criação | 6 linhas na aba “Configurações salvas” (1ª: `#12 · 18/11/2026 08:46 · HML04B-DIG-407447 · v1`) | 2 | OK |
| **V4** Retomada abre a edição com valores gravados | `/configuracoes-comerciais/12`, situação “Rascunho”, copiar disponível, seção de regras renderizada | 4 | OK |
| **V5** Prévia de custo responde pela tela | `ready` sem bloqueio, total **91.401,10**, regra `TESTE-CUSTO-01 (precedência 1)` listada, detalhamento abre | 5 | OK |
| **V6** Regras de custo listam a regra do item/versão | painel abre, `TESTE-CUSTO-01` listada, “Nova regra” oferecida, sem promessa falsa de cálculo na tela | 4 | OK |
| **V8** Políticas de precificação disponíveis | listagem carrega, `2 registro(s)`, sem erro nem negação de acesso, “Nova política” disponível | 4 | OK |
| **V7** Execução sem escrita de negócio | `unexpectedWrites = []`; `POST` só em `/auth/login` e `/configurations/12/preview`; `consoleErrors = []` | 3 | OK |

**Total: 9 verificações aprovadas, 30 asserções, 0 falhas, 0 escritas de negócio, 0 erros de console.**

Evidências anexadas na mesma pasta: `01-catalogo.png`, `02-nova.png`, `03-rascunho-retomado.png`,
`04-previa.png`, `04b-previa-detalhes.png`, `05-regras.png`, `06-politicas.png`, `b1-aceite-smoke.json`,
`b1-aceite-smoke-run.log` e o próprio `gpros-b1-aceite-smoke.mjs`.

## 6. Incidentes tratados nesta fase

| ID | Incidente | Causa | Ação | Situação |
| --- | --- | --- | --- | --- |
| B-01 | `GET /configuracoes-comerciais/nova?item=3` respondia **500** no primeiro acesso do dia | cache SSR do container `frontend` com artefato antigo (não era código nem dado) | reinício do container `gpros_grafica_dev_frontend` (nenhum arquivo alterado); rota passou a responder e o smoke V2b/V3/V4 rodaram | **RESOLVIDO** |
| H-01 | Smoke não autenticava | o harness lia `localStorage['token']`, mas a chave real é `gpros_token` | correção no **harness** | RESOLVIDO (harness) |
| H-02 | Ação “Configurar” não encontrada | `aria-label` da ação usa o **nome** do item, não o código | seletor passou a `button[aria-label^="Configurar item "]` dentro da linha | RESOLVIDO (harness) |
| H-03 | Rascunhos “não detectados” na criação | a lista usa `DataGrid` e o atalho de retomada só existe **depois** de “Ver resumo” | V3 passou a contar linhas da grade; V4 clica “Ver resumo” → “Continuar preenchimento” | RESOLVIDO (harness) |
| H-04 | Regra aplicada “ausente” na prévia | `innerText` de conteúdo dentro de `<details>` **fechado** retorna vazio | V5 abre `#preview-technical-details` e lê `textContent` | RESOLVIDO (harness) |

Nenhuma correção de produto foi necessária: os quatro defeitos encontrados eram do **roteiro de verificação**.

## 7. Observações registradas (não bloqueiam o aceite)

| ID | Observação | Por que não é blocker | Encaminhamento |
| --- | --- | --- | --- |
| **O-01** | **Não existe perfil “Gestor” no DEV.** O grupo vivo é `Administrador` (template `Admin`); o G-4R do F3 recai sobre ele (`name IN ('admin','administrador')` + template `admin`). | o aceite pode ser feito integralmente como Administrador; nada no B1 exige um perfil distinto | se o Gerente quiser aceitar “como gestor”, criar o grupo pela tela **Perfis** (atribuindo os escopos `commercial.*`) e repetir o §4 — ato humano, não executado aqui |
| **O-02** | Os **5** itens de catálogo estão em `modality = standardized` (4 ativos, 1 inativo). Não há item `customizable`. | a ação **Configurar item** na listagem depende apenas de `commercial.configurations.view` + item **ativo** (`catalogo/page.tsx:338-346`), e o `GRAF-COM-B1-ARQ-02` **não** condiciona o configurador à modalidade | se o aceite precisar cobrir `customizable`, é necessário um item novo — dado a criar pelo Gerente |
| **O-03** | `commercial.pricing` e `commercial.pricing_policies` têm `can_delete = 0` no grupo Administrador. | a tela de precificação **não oferece exclusão** (só “Nova política” e “Atualizar”); políticas são versionadas | confirmar em contrato se a ausência de `delete` é intencional |
| **O-04** | Grupos resíduos `QA-R11 Perfil …` (ids 3253, 3254) com permissões comerciais **revogadas** (`deleted_at`). | são sobras de testes anteriores, sem usuários vinculados; não afetam o ator do aceite | limpeza é ato de administração, fora desta fase |
| **O-05** | A regra existente é `TESTE-CUSTO-01` (id 11, **“Sempre”**, precedência 1), logo aplica a **qualquer** configuração da versão 35 — não só ao item 3. | é dado de homologação coerente; a prévia evidencia a aplicação | nenhum |
| **O-06** | Os rascunhos do item 3 têm **medidas não informadas** (largura/altura nulas). | a prévia calcula por quantidade e a área nula está explícita na tela (“— × — m · área — m²”); o motor responde `ready` | quando o Gerente quiser exercitar medidas/área, salvar largura e altura em um rascunho |
| **O-07** | A árvore de trabalho contém a **própria implementação B1** ainda não commitada (backend `M`, `docs/` não versionado). | nada foi alterado nesta fase: `find … -newermt '2026-11-23 00:00'` → **0** arquivos em `backend/app`, `backend/database`, `frontend/app`, `frontend/services`, `frontend/lib` | separar o commit da entrega B1 antes do aceite formal, se o Gerente exigir árvore limpa |

## 8. Contenção e conformidade

- **Escritas de negócio: 0.** Os únicos métodos não seguros observados foram `POST /api/v1/auth/login` e
  `POST /api/v1/commercial/configurations/12/preview` (prévia é cálculo, não persistência).
- **Console: 0 erros.** Nenhuma promessa de cálculo/preço indevida foi aceita como evidência.
- **Código de produto, migrations, seeders, dependências e `frontend/` intocados** — a única alteração desta fase
  é a pasta de evidência (`docs/reports/evidence/GRAF-COM-B1-ACEITE-01/`) e este relatório.
- **Sem commit, push, deploy ou build.** Nenhuma suíte foi executada (nada executável mudou).
- Banco **DEV** consultado apenas por `SELECT` (somente leitura) para confirmar permissões, itens, atributos,
  rascunhos, regras e políticas.

## 9. Pendências

| ID | Pendência | Depende de |
| --- | --- | --- |
| **AC-P01** | **Aceite humano** do Comercial B1 pelo Gerente, seguindo o §4 | decisão do Gerente |
| **AC-P02** | Definir se o aceite exige um **perfil Gestor** próprio (hoje só `Administrador`) — O-01 | Gerente / administração do DEV |
| **AC-P03** | Cobrir o caminho de **escrita** (salvar configuração, criar regra, criar política) se fizer parte do aceite | ato do Gerente no DEV |
| **AC-P04** | Confirmar em contrato o `can_delete = 0` de `commercial.pricing`/`commercial.pricing_policies` — O-03 | contrato / Gerente |
| **AC-P05** | Pedido de um item `customizable` para cobrir a modalidade personalizável — O-02 | decisão de produto |
| **AC-P06** | Separar o commit da entrega B1 (árvore já vinha suja de fases anteriores) — O-07 | próximo commit |

## 10. Declaração

Não há blocker aberto de operação do Comercial B1 no DEV: as funcionalidades previstas respondem pela tela, com
login real, prévia de custo do motor e regra de custo aplicada comprovados, e com **zero** escrita de negócio.
Os pontos do §7 são observações de ambiente/dados, não impedimentos.

**Não declaro aceite.** Este documento entrega o cenário verificado, a evidência e o roteiro; a aceitação do
Comercial B1 é ato do Gerente. **STOP.**

