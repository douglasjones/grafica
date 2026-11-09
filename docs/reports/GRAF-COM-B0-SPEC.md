# SPEC GRAF-COM-B0 — Fundação transversal (arquivo)

> **Nota de arquivamento (não faz parte da SPEC original).**
> Cópia fiel da SPEC recebida do Gerente do Projeto, gravada em 3 de novembro de 2026
> para encerrar o STOP **B0-S02** do relatório `GRAF-COM-B0-relatorio.md`.
> O texto abaixo, entre esta nota e o fim do arquivo, é reprodução **integral e literal**
> do original — nenhuma seção foi acrescentada, removida ou reescrita.
> Destinatário original: Agente Desenvolvedor — Cline. Autoridade de aprovação: Gerente do Projeto.

---

# SPEC GRAF-COM-B0 — Fundação transversal

**Projeto:** GPROS Gráfica / Agiliza
**Destinatário:** Agente Desenvolvedor — Cline
**Skill obrigatória:** `senior-fullstack-developer`
**Ambiente:** Mac — projeto local Docker
**Idioma:** Português do Brasil (pt-BR)

## 1. Objetivo

Implementar exclusivamente os requisitos de fundação transversal previstos na fase B0 do relatório `GRAF-COM-01-B-ARQUITETURA.md`, revisão R1.

Não iniciar B1 nem implementar funcionalidades comerciais.

## 2. Escopo autorizado

### B0.1 — Origem da auditoria

Ajustar `AuditLogService::log` para aceitar o parâmetro opcional `origin`, preservando `api` como valor padrão.

Requisitos:

- Manter compatibilidade com todos os chamadores existentes.
- Preservar os registros e campos atuais.
- Não modificar a estrutura do banco.
- Não introduzir novas origens obrigatórias.
- Testar chamada com origem explícita e chamada sem origem.

**STOP:** se a persistência atual não comportar a origem solicitada sem migration ou alteração incompatível, interromper e informar.

### B0.2 — Helpers de módulo

Antes de implementar, consultar exclusivamente o §2.7 do documento de arquitetura e identificar os helpers efetivamente especificados.

Regras:

- Implementar somente helpers cuja responsabilidade, entrada, saída e localização estejam suficientemente definidas no documento.
- Não criar framework genérico de módulos.
- Não criar registro dinâmico, descoberta automática ou abstrações antecipadas.
- Não modificar a resolução atual de módulos e permissões.
- Não alterar os contratos públicos existentes.

**STOP obrigatório:** se o §2.7 não definir os helpers com precisão suficiente, não implementar B0.2. Relatar a lacuna e solicitar decisão do Gerente.

Não preencher especificações ausentes por iniciativa própria.

### B0.3 — Teste-base de isolamento multiempresa

Criar mecanismo de teste reutilizável para verificar o isolamento por `company_id`, respeitando a implementação atual.

Validar:

- Empresa A acessa seus próprios registros.
- Empresa A não acessa registros da empresa B.
- Registro de outra empresa retorna HTTP 404 quando aplicável ao contrato existente.
- `company_id` não é aceito como fonte de autoridade a partir do payload do cliente.

Não alterar o mecanismo atual de `CompanyContext` nem introduzir uso de `BelongsToCompany`.

## 3. Restrições

Proibido:

- Criar migrations ou tabelas.
- Implementar precificação, propostas, oportunidades ou agentes.
- Criar endpoints comerciais.
- Alterar o motor `TechnicalSheetCostService`.
- Reativar módulos legados descartados.
- Refatorar componentes não relacionados.
- Instalar dependências.
- Executar commit, push ou deploy.
- Modificar infraestrutura ou configurações Docker.

Preservar integralmente as alterações preexistentes no repositório.

## 4. Execução

1. Consultar `AGENTS.md` e o §2.7 e §9.2 do relatório de arquitetura.
2. Utilizar CodeGraph conforme as regras do projeto, com consultas direcionadas.
3. Registrar os arquivos que precisarão de alteração.
4. Verificar as condições de STOP antes de escrever código.
5. Implementar somente os itens autorizados.
6. Executar testes direcionados e regressão compatível com o ambiente disponível.

Evitar leituras repetitivas, auditorias amplas e comandos com saída excessiva.

## 5. Critérios de aceite

- `origin` opcional funcionando, com padrão `api`.
- Compatibilidade das chamadas anteriores preservada.
- Helpers estritamente limitados ao documento aprovado.
- Teste-base multiempresa funcionando.
- Nenhuma alteração de schema.
- Nenhuma regressão identificada nos testes executados.
- Nenhuma alteração fora do escopo.

## 6. Relatório final obrigatório

Entregar em pt-BR:

1. Arquivos criados e modificados.
2. Alterações realizadas por B0.1, B0.2 e B0.3.
3. Evidências dos testes e respectivos resultados.
4. Eventuais impedimentos e condições de STOP.
5. Estado final do repositório, distinguindo alterações preexistentes das produzidas pela SPEC.
6. Confirmação de ausência de commit, push e deploy.

**Encerramento obrigatório:** STOP após B0. Não iniciar B1.

**Autoridade para aprovação:** Gerente do Projeto.
