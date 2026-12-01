import api from './api'
import {
  emptyPricingPolicyPermissions,
  readPricingPolicyList,
  readPricingPolicyPermissions,
  type PricingPolicyPermissions,
  type PricingPolicySummary,
} from '@/lib/pricingPolicy'
import {
  readPricingPolicyDetail,
  readPricingPolicyVersionParam,
  type PricingPolicyDetail,
} from '@/lib/pricingPolicyDetail'
import {
  readPricingPolicyCreated,
  type PricingPolicyCreated,
  type PricingPolicyCreatePayload,
} from '@/lib/pricingPolicyCreate'
import type { PricingPolicyVersionPayload } from '@/lib/pricingPolicyVersion'

/**
 * SPEC GRAF-COM-B2-DEV-01 — cliente HTTP da **Precificação**
 * (`CB1-E12` porta de entrada, `CB1-E13` listagem), espelhando
 * `GET /api/v1/commercial/pricing-policies[/permissions]`.
 * SPEC GRAF-COM-B2-DEV-02 — acrescenta `CB1-E14` (detalhe + histórico).
 *
 * Convenções herdadas de `itemConfigurationService`:
 * - `company_id` **nunca** é enviado: o `CompanyContext` resolve o tenant do
 *   token (`company.context`, §8.4/§8.6);
 * - a listagem não envia parâmetro de consulta: §5.7 não declara `?q=`/
 *   paginação para este recurso, e a busca da tela é **local** (§8.3.1);
 * - nada de preço é pedido nem calculado aqui (`I-1`): a política não contém
 *   preço e a rota de precificação de item não existe nesta fase
 *   (`P-B1-18`).
 *
 * **Somente leitura** até `GRAF-COM-B2-DEV-02`. A partir de `GRAF-COM-B2-DEV-03`
 * existe **uma** escrita: `create` (`CB1-E15`). `GRAF-COM-B2-DEV-04` acrescenta a
 * segunda e última: `createVersion` (`CB1-E16`) — a alteração das regras é sempre
 * uma versão nova. Nenhuma chamada de gravação existe sem tela que a ofereça. O
 * histórico é *append-only* (§6.5): não existe `PUT`, `PATCH`, `DELETE` nem rota
 * de ativação de versão (§5.7).
 *
 * Erros (`403` sem `view`, `404`, `422`, falha de rede) **não** são traduzidos
 * neste arquivo: sobem como vieram e a tela lê `status`/`code`/`message` com
 * `describePricingPolicyError`, preservando a mensagem do servidor
 * (`CA-UX-13`).
 */
export const pricingPolicyService = {
  /**
   * `CB1-E12` — capacidades do usuário no escopo `commercial.pricing_policies`.
   *
   * A rota está sob o mesmo `module.permission:commercial.pricing_policies,view`
   * das demais, então quem **não** tem `view` recebe `403` já aqui: o estado
   * restrito é detectado pelo `403`, não por um `view: false` no corpo (§8.2).
   */
  async permissions(): Promise<PricingPolicyPermissions> {
    const response = await api.get<{ data: unknown }>(
      '/commercial/pricing-policies/permissions',
    )

    return readPricingPolicyPermissions(response.data?.data)
  },

  /**
   * `CB1-E13` — políticas da empresa com o resumo da **última** versão.
   *
   * Sem paginação (§5.7) e ordenadas por `name` no servidor; a tela reordena
   * no cliente apenas para ignorar acento/caixa (`sortPricingPolicies`).
   */
  async list(): Promise<PricingPolicySummary[]> {
    const response = await api.get<{ data: unknown }>('/commercial/pricing-policies')

    return readPricingPolicyList(response.data?.data)
  },

  /**
   * `CB1-E14` — a política, o histórico **inteiro** e a versão **exibida**.
   *
   * `version` é o **número sequencial** (`?version=3`), nunca o id interno: é
   * o identificador que o contrato expõe em `versions[]` e o único estável
   * entre empresas. Ausente ⇒ a API devolve a última versão (§5.7).
   *
   * O parâmetro só é enviado quando o valor é um inteiro positivo; qualquer
   * outro valor vai **cru** para que a camada 1 do backend responda `422`
   * (mensagem de campo preservada, §8.4) em vez de a tela escolher sozinha
   * "a versão mais próxima".
   *
   * Devolve `null` quando o envelope veio `200` mas sem política identificável
   * — a tela trata como falha de leitura, nunca como política vazia.
   */
  async detail(
    id: number,
    version?: number | string | null,
  ): Promise<PricingPolicyDetail | null> {
    const normalized = readPricingPolicyVersionParam(
      version === null || version === undefined ? null : String(version),
    )

    const response = normalized === null
      ? await api.get<{ data: unknown }>(`/commercial/pricing-policies/${id}`)
      : await api.get<{ data: unknown }>(`/commercial/pricing-policies/${id}`, {
          params: { version: normalized },
        })

    return readPricingPolicyDetail(response.data?.data)
  },

  /**
   * `CB1-E15` — criação da política **com a versão 1** no mesmo ato (§6.3.1).
   *
   * O corpo tem exatamente as três chaves que o `Request` aceita
   * (`name`, `default_markup_percent`, `item_markups`): `company_id` vem do
   * `company.context`, e `pricing_policy_id`, `version`, `policy_hash` e
   * `created_by` são do servidor — a whitelist recusa cada um deles (§11.2),
   * então mandá-los seria erro de cliente.
   *
   * Devolve `null` quando o `201` veio sem `policy.id`/`version.version`
   * identificáveis: a tela trata como falha, **nunca** como sucesso otimista
   * (redirecionar sem id inventaria um destino e esconderia que a política
   * talvez exista).
   */
  async create(payload: PricingPolicyCreatePayload): Promise<PricingPolicyCreated | null> {
    const response = await api.post<{ data: unknown; message?: unknown }>(
      '/commercial/pricing-policies',
      payload,
    )

    return readPricingPolicyCreated(response.data?.data, response.data?.message)
  },

  /**
   * `CB1-E16` — **a próxima versão** da política, o único caminho de alteração
   * (§5.7): `POST /commercial/pricing-policies/{id}/versions`.
   *
   * O corpo tem exatamente as duas chaves da versão — `default_markup_percent` e
   * `item_markups`. `name` é da política e não entra (renomear não cria versão);
   * `pricing_policy_id`, `version`, `policy_hash`, `company_id` e `created_by`
   * são do servidor, e a whitelist do `Request` recusa cada um (§11.2).
   *
   * A resposta é a **mesma** forma do `create` (`policy` + `version`, via
   * `PricingPolicyPresenter::written`), por isso o mesmo leitor: `null` quando o
   * `201` não identifica o que foi criado, e a tela trata como falha — nunca como
   * sucesso otimista.
   */
  async createVersion(
    id: number,
    payload: PricingPolicyVersionPayload,
  ): Promise<PricingPolicyCreated | null> {
    const response = await api.post<{ data: unknown; message?: unknown }>(
      `/commercial/pricing-policies/${id}/versions`,
      payload,
    )

    return readPricingPolicyCreated(response.data?.data, response.data?.message)
  },
}

/** Capacidades neutras, exportadas para estados iniciais de teste/tela. */
export const emptyPricingPolicyAbilities = emptyPricingPolicyPermissions

export default pricingPolicyService
