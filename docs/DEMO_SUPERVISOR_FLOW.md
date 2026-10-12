# DEMO_SUPERVISOR_FLOW

## Objetivo
Demonstrar o Pacote 2 (Supervisor Minimo) com foco em:
- posto;
- equipe prevista x registrada;
- pendencias operacionais;
- acao de cobertura provisoria com observacao/evidencia simples.

## 1) Preparar dados demo
No backend:

```bash
cd backend
php database/seeds/seed_operational_demo.php --reset-only
php database/seeds/seed_operational_demo.php
```

O seed gera os cenarios:
- falta (`MISSING_IN`);
- esquecimento de saida (`MISSING_OUT`);
- posto descoberto (`SITE_UNCOVERED`);
- cobertura registrada (`COVERAGE` em `occurrence_actions`).

## 2) Abrir tela do Supervisor Minimo
No frontend, acessar:

`/operacional/supervisores/minimo`

## 3) Fluxo da demonstracao
1. Escolher a data operacional.
2. Ver a visao por posto:
   `normal / atencao / critico` e total de pendencias por posto.
3. Selecionar um posto para abrir a equipe:
   previstos, presentes, faltas, saidas pendentes e indicacao de posto descoberto.
4. Na secao **Acao minima de cobertura**:
   selecionar uma ocorrencia;
   preencher observacao/evidencia simples;
   marcar se deseja resolver a ocorrencia no mesmo passo;
   registrar cobertura.

## 4) Validar rastreabilidade
- Confirmar atualizacao da ocorrencia na tela.
- Confirmar auditoria em `/main` (bloco de auditoria recente), com eventos:
  - `OCCURRENCE_ACTION` (acao de cobertura);
  - `RESOLVE` (quando aplicavel).

## 5) Endpoints envolvidos
- `GET /api/v1/supervisor/posts/overview`
- `GET /api/v1/supervisor/posts/{id}/team`
- `POST /api/v1/supervisor/posts/{id}/coverage`
