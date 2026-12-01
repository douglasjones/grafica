import api from './api'
import {
  emptyConfigurationMeta,
  readCopiedConfiguration,
  type ConfigurableItem,
  type ConfigurationListFilters,
  type ConfigurationListMeta,
  type ConfigurationListResult,
  type ConfigurationPermissions,
  type ItemConfiguration,
  type ItemConfigurationPayload,
} from '@/lib/itemConfiguration'
import {
  emptyCostRuleListMeta,
  type CostRule,
  type CostRuleListFilters,
  type CostRuleListMeta,
  type CostRuleListResult,
  type CostRulePayload,
} from '@/lib/itemCostRule'
import { readCostPreview, type ItemCostPreview } from '@/lib/itemConfigurationPreview'

/**
 * SPEC GRAF-COM-B1-FE-01 — cliente HTTP da configuração de item comercial
 * (`CB1-E01`…`CB1-E06`), espelhando
 * `GET/POST/PUT /api/v1/commercial/configurations[/{id}]`.
 *
 * Convenções herdadas do catálogo (`services/catalogService.ts`):
 * - `company_id` nunca é enviado: o `CompanyContext` resolve o tenant do token;
 * - nenhum campo monetário é aceito nem derivado aqui (o custo é do motor, L3);
 * - o `PUT` é **substitutivo** (§5.5): o corpo é sempre o payload completo.
 *
 * **Escopo do arquivo depois do `GRAF-COM-B1-F7-H3`**: `previewItemCost`
 * (`CB1-E07`, §5.4) entrou como leitura pura — a rota devolve o envelope do
 * motor e a tela só o exibe. `POST /{id}/copy` (`CB1-E08`) entrou depois, com a
 * UX de não escrita decidida (`C-UI-01-P02`): a tela confirma em diálogo próprio
 * antes de gravar, e a cópia em si continua sendo do servidor.
 *
 * A partir do `GRAF-COM-B1-FE-02` o arquivo também cobre as **regras de custo**
 * (`CB1-E09`…`CB1-E11`, prefixo próprio `/commercial/cost-rules` e escopo
 * `commercial.cost_rules`): quatro funções no fim do objeto, com as mesmas
 * convenções acima. Duas diferenças que vêm do contrato e não do cliente:
 * - o corpo da regra é sempre o **completo** (29 chaves montadas por
 *   `buildCostRulePayload`), e o `PUT` limpa o que vier ausente (`D-3`);
 * - `is_active` não entra no `POST`/`PUT`: só muda em `PATCH /{id}/status`
 *   (`D-8`), com `is_active` booleano obrigatório.
 */
export const itemConfigurationService = {
  /** `CB1-E01` — habilidades do usuário nesta funcionalidade. */
  async permissions(): Promise<ConfigurationPermissions> {
    const response = await api.get<{ data: ConfigurationPermissions }>(
      '/commercial/configurations/permissions',
    )

    const data = response.data?.data ?? ({} as Partial<ConfigurationPermissions>)

    return {
      view: data.view === true,
      create: data.create === true,
      update: data.update === true,
    }
  },

  /**
   * `CB1-E02` — itens configuráveis (ativos, da empresa, com ficha técnica de
   * versão ativa) já com atributos e opções.
   */
  async options(): Promise<ConfigurableItem[]> {
    const response = await api.get<{ data: { items: ConfigurableItem[] } }>(
      '/commercial/configurations/options',
    )

    const items = response.data?.data?.items

    return Array.isArray(items) ? items : []
  },

  /** `CB1-E03` — configurações da empresa, com os filtros aceitos pela camada 1. */
  async list(filters: ConfigurationListFilters = {}): Promise<ConfigurationListResult> {
    const params: Record<string, string | number> = {}

    if (typeof filters.catalog_item_id === 'number') {
      params.catalog_item_id = filters.catalog_item_id
    }

    if (typeof filters.status === 'string') {
      params.status = filters.status
    }

    // `D-AUD-01`: o seletor do orçamento pede a exclusão explicitamente; a
    // listagem padrão (tela de configurações) continua com o conjunto completo.
    if (filters.exclude_archived === true) {
      params.exclude_archived = 1
    }

    if (typeof filters.page === 'number') {
      params.page = filters.page
    }

    if (typeof filters.per_page === 'number') {
      params.per_page = filters.per_page
    }

    const response = await api.get<{ data: ItemConfiguration[]; meta?: ConfigurationListMeta }>(
      '/commercial/configurations',
      { params },
    )

    const data = response.data?.data
    const meta = response.data?.meta

    return {
      data: Array.isArray(data) ? data : [],
      meta: typeof meta === 'object' && meta !== null ? meta : emptyConfigurationMeta(),
    }
  },

  /** `CB1-E05` — detalhe com escolhas, medidas e a versão pinada. */
  async get(id: number): Promise<ItemConfiguration> {
    const response = await api.get<{ data: ItemConfiguration }>(
      `/commercial/configurations/${id}`,
    )

    return response.data.data
  },

  /** `CB1-E04` — cria o rascunho e pina a única versão ativa da ficha. */
  async create(payload: ItemConfigurationPayload): Promise<ItemConfiguration> {
    const response = await api.post<{ data: ItemConfiguration }>(
      '/commercial/configurations',
      payload,
    )

    return response.data.data
  },

  /** `CB1-E06` — atualiza o rascunho com o payload **completo**. */
  async update(id: number, payload: ItemConfigurationPayload): Promise<ItemConfiguration> {
    const response = await api.put<{ data: ItemConfiguration }>(
      `/commercial/configurations/${id}`,
      payload,
    )

    return response.data.data
  },

  /**
   * `CB1-E07` — prévia de custo da configuração (`POST /{id}/preview`).
   *
   * Leitura pura (§5.4): manda-se **só** a quantidade na unidade-base da versão
   * pinada e o servidor devolve o envelope do motor
   * (`ready`/`status`/`blockers`/`result`/`composition`). Nada é calculado no
   * cliente — `readCostPreview` publica apenas as chaves do contrato, então
   * `price`, `margin` e `discount` nunca chegam à tela mesmo que apareçam no
   * corpo (§7.3).
   *
   * `422 cost.blocked` e `409 version.not_active` **sobem** como erro, de
   * propósito: quem os interpreta é a tela, com o `code` e o caminho que o
   * motor mandou (`describePreviewError`). Converter bloqueio em sucesso
   * esconderia a causa.
   */
  async previewItemCost(id: number, quantity: string): Promise<ItemCostPreview> {
    const response = await api.post<{ data: unknown }>(
      `/commercial/configurations/${id}/preview`,
      { quantity },
    )

    const preview = readCostPreview(response.data?.data)

    if (preview === null) {
      throw new Error('Resposta inesperada da prévia de custo.')
    }

    return preview
  },

  /**
   * `CB1-E08` — copia a configuração para um **rascunho novo**
   * (`POST /{id}/copy`, `201`).
   *
   * Nenhum corpo é enviado: a rota não recebe parâmetro (§5.2). Quem decide o
   * conteúdo da cópia é o servidor — item ativo, versão ativa **vigente**,
   * escolhas revalidadas contra as opções de hoje e a origem **intacta**
   * (`D-B1-09`, `P-B1-19`). As regras de custo não entram: elas pertencem ao
   * item e à versão da ficha, não à configuração.
   *
   * `403`/`404`/`409`/`422` sobem como erro, como no `previewItemCost`: a
   * mensagem depende do `code` do envelope (`configuration.*`, `cost.blocked`,
   * `version.not_active`), e traduzir aqui esconderia a causa de quem chama.
   */
  async copyConfiguration(id: number): Promise<ItemConfiguration> {
    const response = await api.post<{ data: unknown }>(
      `/commercial/configurations/${id}/copy`,
    )

    const copied = readCopiedConfiguration(response.data?.data)

    if (copied === null) {
      throw new Error('Resposta inesperada da cópia da configuração.')
    }

    return copied
  },

  // -------------------------------------------------------------------------
  // Regras de custo (`CB1-E09`…`CB1-E11`) — recurso próprio, escopo próprio
  // -------------------------------------------------------------------------

  /**
   * `CB1-E09` — regras da empresa, opcionalmente por item e por versão.
   *
   * Só os quatro parâmetros que `ItemCostRuleIndexRequest` aceita: a query é
   * uma lista fechada e mandar chave extra só produz `422`. `company_id` não
   * entra — o `CompanyContext` resolve o tenant (§8.6).
   */
  async listCostRules(filters: CostRuleListFilters = {}): Promise<CostRuleListResult> {
    const params: Record<string, string | number> = {}

    if (typeof filters.catalog_item_id === 'number') {
      params.catalog_item_id = filters.catalog_item_id
    }

    if (typeof filters.technical_sheet_version_id === 'number') {
      params.technical_sheet_version_id = filters.technical_sheet_version_id
    }

    if (typeof filters.page === 'number') {
      params.page = filters.page
    }

    if (typeof filters.per_page === 'number') {
      params.per_page = filters.per_page
    }

    const response = await api.get<{ data: CostRule[]; meta?: CostRuleListMeta }>(
      '/commercial/cost-rules',
      { params },
    )

    const data = response.data?.data
    const meta = response.data?.meta

    return {
      data: Array.isArray(data) ? data : [],
      meta: typeof meta === 'object' && meta !== null ? meta : emptyCostRuleListMeta(),
    }
  },

  /** `CB1-E10` — cria a regra; `201` com o corpo completo (§5.6.2). */
  async createCostRule(payload: CostRulePayload): Promise<CostRule> {
    const response = await api.post<{ data: CostRule }>(
      '/commercial/cost-rules',
      payload,
    )

    return response.data.data
  },

  /**
   * `CB1-E10` — substitui o corpo da regra (`PUT`).
   *
   * O `PUT` é **substitutivo** como o da configuração: `null` é informação e
   * ausente é limpeza (`D-3`). Por isso o corpo é sempre o payload completo
   * saído de `buildCostRulePayload`, nunca um diff.
   */
  async updateCostRule(id: number, payload: CostRulePayload): Promise<CostRule> {
    const response = await api.put<{ data: CostRule }>(
      `/commercial/cost-rules/${id}`,
      payload,
    )

    return response.data.data
  },

  /**
   * `CB1-E11` — liga/desliga a regra. `200` com o corpo completo nos dois
   * sentidos; repetir o estado não grava auditoria (idempotente no serviço).
   */
  async toggleCostRuleStatus(id: number, isActive: boolean): Promise<CostRule> {
    const response = await api.patch<{ data: CostRule }>(
      `/commercial/cost-rules/${id}/status`,
      { is_active: isActive },
    )

    return response.data.data
  },
}

export default itemConfigurationService
