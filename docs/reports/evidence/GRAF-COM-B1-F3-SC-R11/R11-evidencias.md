# GRAF-COM-B1-F3-SC-R11 — evidências da validação funcional em navegador real

**Fase:** GRAF-COM-B1-F3-SC-R11 · **Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026
**Ambiente:** `http://localhost:8090` (dev) · **Navegador:** `Chrome/157.0.8103.38` (headless, CDP)
**Viewport:** 1600 × 1000 · **Sessão:** login real pela tela (`POST /api/v1/auth/login`)
**HEAD no momento da rodada:** `f8072f7` · **Commit/push/deploy nesta rodada:** não

## 1. Conteúdo desta pasta

| Arquivo | O que é |
| --- | --- |
| `gpros-r11-qa.mjs` | Roteiro CDP completo e reproduzível (fora do código de produto: fica em `docs/reports/evidence/`) |
| `r11-qa.json` | Evidência consolidada da rodada: 27 verificações, 604 chamadas de API observadas, 10 escritas, 9 erros HTTP esperados, 0 erros de console, 1 observação |
| `r11-run.log` | Saída literal da execução (`PASS`/`FAIL` por verificação) — **não versionado** (`*.log` está no `.gitignore`) |
| `snapshot.sql` | Consultas **somente leitura** usadas nos instantâneos de banco |
| `snapshot-pre.txt` / `snapshot-post.txt` | Contagens antes e depois da rodada |
| `01..08-*.png` | 8 capturas de tela do navegador real |

## 2. Como reproduzir

```bash
# pré-requisitos: stack de dev no ar em :8090, Chrome disponível via CDP
# credenciais do gestor: ~/.config/gpros-grafica-core/core-credentials.json (fora do repositório)
node docs/reports/evidence/GRAF-COM-B1-F3-SC-R11/gpros-r11-qa.mjs
# saída: r11-qa.json + 01..08-*.png no diretório de trabalho do script
```

O roteiro **não** altera código: ele abre o Chrome por CDP, faz login real, cria a massa de teste
pela própria API da aplicação, opera a tela de Perfis por eventos reais de ponteiro/teclado,
confere o estado persistido pela API e remove a massa no final.

## 3. Massa de teste (criada e removida na mesma rodada)

| Item | Valor |
| --- | --- |
| Perfil (grupo) | `3254` — `QA-R11 Perfil 1793964954283` (status Ativo, descrição “Grupo de teste automatizado SPEC R11 … — removido ao final do roteiro.”) |
| Usuário | `3554` — `qa.r11.1793964954283@example.test` (sem troca de senha obrigatória) |
| Escopos usados | `commercial` (módulo-pai, linha da matriz com cascata), `commercial.customers` (alvo da revogação), `commercial.catalog` (irmã de controle) |
| Catálogo de escopos | `modules` = 22 (todas ativas); **20 permissionáveis** (linhas da matriz); `adm` (id 6) e `cpanel` (id 9) são contêineres não permissionáveis e entram no payload do `PUT` porque a tela envia o catálogo completo — no banco, as duas ficaram com as 4 flags em 0 |
| Empresa | empresa de teste do ambiente dev (`companies` = 1 antes e depois) |

## 4. Cenários × capturas

| Verificação | Captura |
| --- | --- |
| `T-R11-01a..d` — listagem e matriz inicial (22 escopos no payload, 20 linhas permissionáveis) | `01-T-R11-01-listagem-perfis.png`, `02-T-R11-01-matriz-inicial.png` |
| `T-R11-02a..d` — cascata do pai, revogação da filha, `PUT` → 200, persistência | `03-T-R11-02-filha-revogada-antes-de-salvar.png`, `04-T-R11-02-lista-apos-salvar.png` |
| `T-R11-08a..b` — payload completo e revogação como linha zerada | (payload em `r11-qa.json` → `capturedPermissionPayloads`) |
| `T-R11-05a..e` — negação efetiva para o usuário do perfil | `05-T-R11-05-clientes-negado.png` |
| `T-R11-03` — revogação sobrevive a reload completo + nova sessão | `06-T-R11-03-matriz-apos-reload.png` |
| `T-R11-04a..c` — reconcessão devolve o acesso | `07-T-R11-04-clientes-liberado.png` |
| `T-R11-07b` — falha de gravação comunicada, sem escrita no servidor | `08-T-R11-07-erro-ao-salvar.png` |
| `T-R11-06a` / `CLEANUP-01` | (valores em `r11-qa.json`) |

## 5. Instantâneos de banco (somente leitura)

| Métrica | Antes | Depois | Leitura |
| --- | --- | --- | --- |
| `companies` | 1 | 1 | intocado |
| `groups` (todas / vivas) | 3 / 1 | 4 / 1 | +1 linha **soft-deleted** (o perfil de teste); nada novo aparece na tela |
| `users` | 1 | 1 | o usuário de teste foi **removido de fato** (0 resíduo) |
| `group_module_permissions` (todas / vivas) | 40 / 18 | 62 / 18 | +22 linhas do perfil de teste, **todas soft-deleted**; o conjunto vivo não mudou |
| `customers` | 1 | 1 | dado de negócio intocado |
| `audit_log` | 158 | 158 | **nenhum registro novo** (ver `F-R11-02`) |

Resíduo medido após a rodada: `groups` com `name LIKE 'QA-R11%'` → **2 linhas** (`3253`, `3254`), ambas
com `deleted_at` preenchido (a `3253` veio de uma execução anterior do mesmo roteiro); 44 linhas de
`group_module_permissions` desses grupos, todas soft-deleted; **0** usuários `qa.r11%`.

## 6. Tráfego observado

- **604** chamadas de API vistas pelo CDP; **10** escritas (`POST`/`PUT`/`DELETE`), todas atribuíveis à massa de teste ou às gravações reais da tela.
- **9** respostas ≥ 400, todas esperadas: 7 × **403** (cenário de negação), 1 × **500** (falha injetada por `Fetch.fulfillRequest` no `T-R11-07b`) e 1 × **404** (`T-R11-06a`, id de perfil fora do escopo da empresa).
- **0** erros de console do navegador.

## 7. Limites desta evidência

1. A captura `08-…` mostra o rodapé da matriz com os checkboxes preservados; a mensagem de erro é
   renderizada **no topo** da página e ficou fora do *viewport* capturado. A prova textual está em
   `r11-qa.json` → `checks[T-R11-07b].observed.alerts`.
2. O isolamento multiempresa foi medido **na fronteira** (404 para id não pertencente ao escopo), não
   com uma segunda empresa real — o ambiente dev tem `companies` = 1 (pendência `P-R11-01`).
3. Nenhum controle negativo de mutação foi executado: a rodada **não altera código**, por definição
   (pendência `P-R11-05`).
