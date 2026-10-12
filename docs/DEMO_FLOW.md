# DEMO_FLOW

## Objetivo
Executar uma demonstracao curta da Mesa Operacional do Ponto com fluxo completo:
1. abrir o Command Center;
2. visualizar pendencias reais do dia;
3. justificar ou resolver;
4. conferir registro em `audit_log`.

## 1) Preparar ambiente demo
No backend, aplique migrations e gere o seed demo:

```bash
cd backend
php database/seeds/seed_operational_demo.php
```

Para reset rapido do ambiente demo:

```bash
cd backend
php database/seeds/seed_operational_demo.php --reset-only
php database/seeds/seed_operational_demo.php
```

## 2) Cenarios gerados no seed
- 1 falta (`MISSING_IN`);
- 1 esquecimento de saida (`MISSING_OUT`);
- 1 posto descoberto (`SITE_UNCOVERED`, severidade `CRITICAL`).

## 3) Abrir a Mesa Operacional
No frontend, acesse:

`/main`

O topo da tela exibe:
- total de pendencias;
- criticas;
- altas;
- medias;
- baixas.

## 4) Executar tratativa na demo
Na fila de pendencias:
- use **Justificar** para registrar acao sem fechar a ocorrencia;
- use **Executar acao principal** para aplicar a tratativa recomendada (resolver ou justificar conforme severidade/tipo).

## 5) Validar trilha de auditoria
Na propria tela, confira o bloco **Auditoria operacional recente**.

Eventos esperados:
- `GENERATE_OCCURRENCES` (auto-geracao no carregamento);
- `OCCURRENCE_ACTION` (justificativa);
- `RESOLVE` (resolucao de ocorrencia).

## 6) Smoke de hardening (opcional)
Para validar deduplicacao, auto-resolve e integridade:

```bash
cd backend
php tests/operational_occurrence_hardening_smoke.php <company_id>
```

O script faz rollback ao final.
