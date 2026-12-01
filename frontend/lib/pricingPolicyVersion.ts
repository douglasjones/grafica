/**
 * SPEC GRAF-COM-B2-DEV-04 — núcleo puro da **nova versão da política de
 * precificação** (`CB1-E16`), o **único** caminho de alteração da Precificação.
 *
 * Este arquivo é o contrato da tela: vocabulário fechado, leitura do detalhe
 * (`CB1-E14`) para o **ponto de partida**, montagem do payload de
 * `POST /api/v1/commercial/pricing-policies/{id}/versions`, validação de campo
 * espelhando a camada 2 do servidor e classificação da falha. Nada aqui importa
 * React nem o serviço de API, para que as decisões de contrato sejam testáveis
 * em `node:test` (`tests/pricingPolicyVersion.test.mjs`).
 *
 * ## A versão publicada não muda
 *
 * Não existe `PUT`/`PATCH`/`DELETE` de versão (§5.7, §6.5) e o histórico é
 * *append-only*: alterar é **criar a próxima**. O corpo tem exatamente **duas**
 * chaves — `default_markup_percent` e `item_markups`. `name` é da **política**
 * (renomear não cria versão), e `version`/`policy_hash`/`pricing_policy_id`/
 * `company_id`/`created_by` são do servidor: a whitelist do `Request` recusa
 * cada um com mensagem própria, então enviá-los seria erro de cliente.
 *
 * ## Copiar é só preencher o formulário
 *
 * O "ponto de partida" copia os valores da versão exibida para os campos —
 * nenhuma chamada de escrita, nenhum `prefill` do servidor (a rota não tem
 * `GET` de modelo). Copiar a v3 e publicar **sem alterar nada** é permitido: o
 * contrato não deduplica `policy_hash`, então a tela avisa e **não** bloqueia
 * (bloquear seria inventar regra).
 *
 * ## O que esta tela **não** faz (e é deliberado)
 *
 * - **não** calcula preço nem mostra prévia monetária (`I-1`, `P-B1-18`);
 * - **não** arredonda markup: a 5ª casa decimal é recusada no campo;
 * - **não** trata `0` como ausência: vazio é `null` (versão sem padrão), `0` é
 *   vender pelo custo (`P-UX-5`);
 * - **não** renumera nem envia `version`: a numeração é do servidor, que já
 *   repete a transação até `MAX_VERSION_ATTEMPTS` antes de responder `422`.
 */

import {
  formatPricingPolicyDate,
  formatPricingPolicyMarkup,
  describePricingPolicyError,
  type PricingPolicyErrorInfo,
} from './pricingPolicy.ts'
import {
  PRICING_POLICY_CREATE_ITEM_DUPLICATE,
  PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
  PRICING_POLICY_CREATE_ITEM_REQUIRED,
  PRICING_POLICY_CREATE_LIST_PATH,
  catalogItemToOption,
  isPricingPolicyItemRowEmpty,
  mapServerFieldErrorsToRows,
  parseMarkupInput,
  pricingPolicyDetailHref,
  readPricingPolicyCreateAnchors,
  readPricingPolicyCreated,
  type PricingPolicyCreateAnchors,
  type PricingPolicyCreateFieldErrors,
  type PricingPolicyCreateItemRow,
  type PricingPolicyCreated,
} from './pricingPolicyCreate.ts'

import {
  PRICING_POLICY_DETAIL_NOT_FOUND_TEXT,
  PRICING_POLICY_DETAIL_NOT_FOUND_TITLE,
  PRICING_POLICY_DETAIL_REMOVED_ITEM,
  formatPricingPolicyRemovedItem,
  type PricingPolicyDetail,
} from './pricingPolicyDetail.ts'

// ---------------------------------------------------------------------------
// Rotas (§5.3, §6.5)
// ---------------------------------------------------------------------------

/** Listagem (`CB1-E13`) — destino do "Voltar" quando não há política em foco. */
export const PRICING_POLICY_VERSION_LIST_PATH = PRICING_POLICY_CREATE_LIST_PATH

/**
 * Caminho desta tela (`CB1-E16`): subrota do **detalhe** (`CB1-E14`), para o
 * gestor nunca perder de vista de qual política está criando a próxima versão.
 * O `id` é o da **política**, nunca o da versão — versão não é editável, então
 * não existe rota `/versions/{id}` na interface.
 */
export const pricingPolicyVersionHref = (policyId: number): string =>
  `${PRICING_POLICY_CREATE_LIST_PATH}/${policyId}/nova-versao`

/**
 * Destino depois de publicar: o detalhe (`CB1-E14`) **já aberto na versão
 * criada**, para o gestor ver a linha nova no histórico *append-only* em vez de
 * voltar a uma tela que não mostra o que foi feito.
 */
export const pricingPolicyVersionPublishedHref = (
  policyId: number,
  versionNumber: number,
): string => pricingPolicyDetailHref(policyId, versionNumber)

// ---------------------------------------------------------------------------
// Vocabulário da tela (§8.5, §8.6, `L-UX-08`)
// ---------------------------------------------------------------------------

export const PRICING_POLICY_VERSION_BREADCRUMB = 'Comercial / Precificação / Nova versão'

export const PRICING_POLICY_VERSION_TITLE = 'Nova versão da política'

export const PRICING_POLICY_VERSION_SUBTITLE =
  'Alterar as regras é criar a próxima versão: a publicada continua intacta.'

export const PRICING_POLICY_VERSION_BACK_LABEL = 'Voltar para a política'

/** Rótulo da ação no detalhe (`CB1-E14`). */
export const PRICING_POLICY_VERSION_NEW_LABEL = 'Nova versão'

/** Nota do painel de ações do detalhe — a imutabilidade explicada onde se age. */
export const PRICING_POLICY_VERSION_PANEL_NOTE =
  'A versão publicada não é editada nem excluída: alterar as regras é criar a próxima versão.'

/** Só leitura no detalhe: o perfil vê o histórico, mas não publica versão. */
export const PRICING_POLICY_VERSION_READONLY_NOTE =
  'Seu perfil pode consultar esta política, mas não pode criar novas versões.'

// Ponto de partida -----------------------------------------------------------

export const PRICING_POLICY_VERSION_START_SECTION = 'Ponto de partida'

export const PRICING_POLICY_VERSION_START_NOTE =
  'Escolha de onde os campos começam. Publicar cria a versão de qualquer jeito.'

export const PRICING_POLICY_VERSION_START_BLANK_LABEL = 'Em branco'

export const PRICING_POLICY_VERSION_START_BLANK_DESC =
  'Começa sem markup padrão e sem markup por item.'

export const PRICING_POLICY_VERSION_START_COPY_LABEL = (version: number): string =>
  `Copiar da v${version}`

export const PRICING_POLICY_VERSION_START_COPY_DESC = (version: number): string =>
  `Começa com os valores da v${version}, que você pode alterar antes de publicar.`

/** Copiar é ato **local**: nenhuma escrita, nenhum efeito na versão de origem. */
export const PRICING_POLICY_VERSION_START_COPY_NOTE = (version: number): string =>
  `Copiar só preenche o formulário. A v${version} não é alterada.`

export const PRICING_POLICY_VERSION_START_NO_SOURCE =
  'Esta política ainda não tem versão publicada; a nova versão começa em branco.'

/**
 * Trocar o ponto de partida **recarrega** os campos em vez de mesclar origens:
 * mesclar produziria uma versão que não é nem a cópia nem o branco, e o gestor
 * não teria como saber de onde veio cada linha.
 */
export const PRICING_POLICY_VERSION_START_SWITCH_NOTE =
  'Trocar o ponto de partida recarrega os campos: o que já foi digitado é substituído.'

// A próxima versão -----------------------------------------------------------

export const PRICING_POLICY_VERSION_NEXT_SECTION = 'A próxima versão'

/** O número é do servidor: a tela nunca escolhe nem sugere `version`. */
export const PRICING_POLICY_VERSION_NEXT_NOTE =
  'O número da versão é atribuído ao publicar — a tela não escolhe número.'

export const PRICING_POLICY_VERSION_ITEMS_TITLE = 'Markups por item'

/** Contagem de linhas **preenchidas**, não do total (linha vazia é descartada). */
export const formatPricingPolicyVersionItemsTitle = (count: number): string =>
  `${PRICING_POLICY_VERSION_ITEMS_TITLE} (${count})`

/** Versão sem regra nenhuma: válida de gravar, e a tela avisa antes do envio. */
export const PRICING_POLICY_VERSION_NO_MARKUP_NOTE =
  'Esta versão não define markup padrão nem markup por item. Publicar assim deixa a política sem regra de formação de preço.'

/** Publicar o mesmo `policy_hash` é permitido pelo contrato: avisa, não bloqueia. */
export const PRICING_POLICY_VERSION_IDENTICAL_NOTE = (version: number): string =>
  `Esta versão tem as mesmas regras da v${version}.`

/** Item da versão que saiu do catálogo (ou nunca esteve nesta empresa). */
export const PRICING_POLICY_VERSION_REMOVED_ITEM_NOTE = `${PRICING_POLICY_DETAIL_REMOVED_ITEM}: escolha outro item ou remova a linha.`

export const PRICING_POLICY_VERSION_REMOVED_ITEM_BLOCK =
  'Substitua ou remova o item que saiu do catálogo antes de publicar.'

// Ações, diálogos e resultado ------------------------------------------------

export const PRICING_POLICY_VERSION_SUBMIT = 'Publicar nova versão'

export const PRICING_POLICY_VERSION_SUBMIT_BUSY = 'Publicando…'

export const PRICING_POLICY_VERSION_CANCEL = 'Cancelar'

export const PRICING_POLICY_VERSION_PERMANENCE_NOTE =
  'Ao publicar, a versão se torna permanente. Correções exigem outra versão.'

export const PRICING_POLICY_VERSION_SUCCESS =
  'Nova versão da política de precificação criada com sucesso.'

export const PRICING_POLICY_VERSION_ERROR = 'Não foi possível criar a nova versão.'

export const PRICING_POLICY_VERSION_CONFIRM_TITLE = 'Publicar nova versão?'

/**
 * A permanência é dita **no** diálogo: o gestor confirma sabendo que não há
 * edição depois (§5.7), e que a versão anterior continua servindo os documentos
 * que já a usaram — nada é reescrito para trás.
 */
export const PRICING_POLICY_VERSION_CONFIRM_TEXT =
  'A versão atual não é alterada: publicar cria a próxima. A versão publicada também não poderá ser editada depois.'

export const PRICING_POLICY_VERSION_CONFIRM = 'Publicar'

export const PRICING_POLICY_VERSION_CONFIRM_CANCEL = 'Cancelar'

export const PRICING_POLICY_VERSION_DISCARD_TITLE = 'Descartar esta versão?'

export const PRICING_POLICY_VERSION_DISCARD_TEXT =
  'As regras preenchidas serão perdidas e nenhuma versão será criada.'

export const PRICING_POLICY_VERSION_DISCARD_CONFIRM = 'Descartar'

export const PRICING_POLICY_VERSION_DISCARD_CANCEL = 'Continuar editando'

/** `422 pricing.policy_version_invalid` na chave `version`: número já ocupado. */
export const PRICING_POLICY_VERSION_NUMBERING_RACE =
  'Não foi possível numerar a nova versão. Nada foi gravado: publique novamente.'

export const PRICING_POLICY_VERSION_NETWORK_NOTE =
  'A conexão falhou antes de o servidor responder. A versão não foi publicada e o formulário foi preservado.'

export const PRICING_POLICY_VERSION_UNCONFIRMED_NOTE =
  'O servidor respondeu sem identificar a versão criada. Verifique o histórico da política antes de publicar novamente.'

export const PRICING_POLICY_VERSION_RESTRICTED_TITLE = 'Acesso restrito'

export const PRICING_POLICY_VERSION_RESTRICTED_TEXT =
  'Seu perfil pode consultar a precificação, mas não pode criar novas versões.'

export const PRICING_POLICY_VERSION_RESTRICTED_HELP =
  'Criar versão exige a permissão de alteração em Comercial / Precificação (commercial.pricing_policies, update).'

export const PRICING_POLICY_VERSION_GATE_ERROR_TITLE = 'Permissões não verificadas'

export const PRICING_POLICY_VERSION_GATE_ERROR_TEXT =
  'A tela não assume acesso liberado: enquanto as permissões não puderem ser lidas, o formulário não é exibido e nada é gravado.'

/**
 * Leitura da **origem** falhou (rede/`5xx`/envelope sem política).
 *
 * Não é "não encontrada" — dizer isso esconderia uma falha de leitura atrás de um
 * `404` que o servidor não deu. O formulário não aparece porque a cópia não tem
 * de onde sair, e nada é gravado.
 */
export const PRICING_POLICY_VERSION_SOURCE_ERROR_TITLE = 'Não foi possível carregar a política'

export const PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT =
  'A nova versão parte da política e da versão atual, e essa leitura falhou. Nada foi gravado: tente de novo.'

export const PRICING_POLICY_VERSION_NOT_FOUND_TITLE = PRICING_POLICY_DETAIL_NOT_FOUND_TITLE

export const PRICING_POLICY_VERSION_NOT_FOUND_TEXT = PRICING_POLICY_DETAIL_NOT_FOUND_TEXT

// ---------------------------------------------------------------------------
// Contrato do formulário
// ---------------------------------------------------------------------------

/** De onde os campos começam. Não vai ao payload: é escolha de tela. */
export type PricingPolicyVersionStart = 'blank' | 'copy'

/**
 * Linha de `item_markups` — a mesma linha de `CB1-E15` mais o estado de catálogo.
 *
 * `removedFromCatalog` só existe porque a versão de origem pode citar item que
 * saiu do catálogo (`catalog_item: null` no presenter): a tela mantém a linha
 * visível e bloqueia a publicação até que ela seja trocada ou removida, em vez
 * de sumir com o dado do gestor.
 */
export type PricingPolicyVersionItemRow = PricingPolicyCreateItemRow & {
  removedFromCatalog: boolean
}

export type PricingPolicyVersionForm = {
  start: PricingPolicyVersionStart
  defaultMarkup: string
  items: PricingPolicyVersionItemRow[]
}

/** Item da versão de origem, já no vocabulário da tela. */
export type PricingPolicyVersionSourceItem = {
  catalogItemId: number
  markupPercent: string | null
  label: string
  description: string
  removedFromCatalog: boolean
}

/**
 * Versão exibida no detalhe (`CB1-E14`), lida como **ponto de partida**.
 *
 * `null` quando o detalhe não trouxe versão (`version: null`): não há o que
 * copiar, e a tela diz isso em vez de oferecer um "copiar" vazio.
 */
export type PricingPolicyVersionSource = {
  policyId: number
  policyName: string
  versionId: number
  versionNumber: number
  publishedAt: string | null
  defaultMarkupPercent: string | null
  items: PricingPolicyVersionSourceItem[]
}

/**
 * Lê o detalhe como ponto de partida. **Não** consulta nada: copiar é ler o que
 * a tela já tem — a rota de versão não tem `GET` de modelo, e um `prefill` do
 * servidor seria outra chamada para o mesmo dado.
 *
 * Item sem `catalog_item` é o caso do soft delete do catálogo: continua na
 * versão (o histórico não é reescrito) e entra na cópia marcado como removido.
 */
export const readPricingPolicyVersionSource = (
  detail: PricingPolicyDetail | null | undefined,
): PricingPolicyVersionSource | null => {
  if (detail === null || detail === undefined) return null

  const version = detail.version

  if (version === null) return null
  if (!Number.isInteger(version.version) || version.version <= 0) return null

  return {
    policyId: detail.policy.id,
    policyName: detail.policy.name,
    versionId: version.id,
    versionNumber: version.version,
    publishedAt: version.created_at,
    defaultMarkupPercent: version.default_markup_percent,
    items: version.item_markups.map((item) => {
      const option = item.catalog_item === null ? null : catalogItemToOption(item.catalog_item)

      return {
        catalogItemId: item.catalog_item_id,
        markupPercent: item.markup_percent,
        label: option?.label ?? formatPricingPolicyRemovedItem(item.catalog_item_id),
        description: option?.description ?? '',
        removedFromCatalog: item.catalog_item === null,
      }
    }),
  }
}

/** Resumo da origem para o rótulo do "copiar": o que exatamente vem junto. */
export const describePricingPolicyVersionSource = (
  source: PricingPolicyVersionSource,
): string => {
  const count = source.items.length
  const parts = [
    count === 1 ? '1 item com markup' : `${count} itens com markup`,
    source.defaultMarkupPercent === null
      ? 'sem markup padrão'
      : `markup padrão ${formatPricingPolicyMarkup(source.defaultMarkupPercent)}`,
  ]

  if (source.publishedAt !== null) {
    parts.push(`publicada em ${formatPricingPolicyDate(source.publishedAt)}`)
  }

  return parts.join(' · ')
}

/**
 * Linha de contexto do cabeçalho: **qual** política e **qual** versão é o ponto
 * de partida. O número da versão nova não aparece — ele é do servidor.
 */
export const describePricingPolicyVersionHeader = (
  policyName: string,
  sourceVersion: number | null,
): string =>
  sourceVersion === null
    ? `${policyName} · sem versão publicada`
    : `${policyName} · versão atual v${sourceVersion}`

// ---------------------------------------------------------------------------
// Formulário: linhas, ponto de partida e payload
// ---------------------------------------------------------------------------

let versionRowSequence = 0

/** Chave de render exclusiva desta tela (`version-row-1`, …). */
const nextVersionRowKey = (): string => {
  versionRowSequence += 1

  return `version-row-${versionRowSequence}`
}

/**
 * Valor publicado → texto do `<input>`: **preserva a escala** (`10.0000`
 * continua `10,0000`, que é o que o contrato gravou) e só traduz o separador
 * para a vírgula da tela. Arredondar ou cortar zeros aqui seria reescrever o
 * dado publicado já na cópia.
 */
export const markupInputFromDecimal = (value: string | null | undefined): string => {
  if (typeof value !== 'string') return ''

  const trimmed = value.trim()

  return trimmed === '' ? '' : trimmed.replace('.', ',')
}

/** Linha nova, vazia — a mesma semântica de `newPricingPolicyItemRow` no `E15`. */
export const newPricingPolicyVersionItemRow = (): PricingPolicyVersionItemRow => ({
  key: nextVersionRowKey(),
  catalogItemId: null,
  markup: '',
  label: null,
  description: null,
  removedFromCatalog: false,
})

/** Linha a partir de um item da versão de origem (cópia **local**). */
export const pricingPolicyVersionItemRowFromSource = (
  item: PricingPolicyVersionSourceItem,
): PricingPolicyVersionItemRow => ({
  key: nextVersionRowKey(),
  catalogItemId: item.catalogItemId,
  markup: markupInputFromDecimal(item.markupPercent),
  label: item.label,
  description: item.description,
  removedFromCatalog: item.removedFromCatalog,
})

/** Começar em branco: nenhum valor herdado, nenhuma linha. */
export const pricingPolicyVersionBlankForm = (): PricingPolicyVersionForm => ({
  start: 'blank',
  defaultMarkup: '',
  items: [],
})

/** Começar pela cópia da versão de origem. */
export const pricingPolicyVersionCopyForm = (
  source: PricingPolicyVersionSource,
): PricingPolicyVersionForm => ({
  start: 'copy',
  defaultMarkup: markupInputFromDecimal(source.defaultMarkupPercent),
  items: source.items.map((item) => pricingPolicyVersionItemRowFromSource(item)),
})

/** Estado inicial: copiar quando há versão, em branco quando não há. */
export const pricingPolicyVersionInitialForm = (
  source: PricingPolicyVersionSource | null,
): PricingPolicyVersionForm =>
  source === null ? pricingPolicyVersionBlankForm() : pricingPolicyVersionCopyForm(source)

/**
 * Payload de `POST /commercial/pricing-policies/{id}/versions` — **duas** chaves.
 *
 * `markup_percent` viaja como **texto** (o mesmo de `CB1-E15`): o servidor
 * completa a escala em `decimal(9,4)` e é o texto dele que entra no
 * `policy_hash`. `name` é da política, e `version`, `policy_hash`,
 * `pricing_policy_id`, `company_id` e `created_by` são do servidor (§11.2).
 */
export type PricingPolicyVersionPayload = {
  default_markup_percent: string | null
  item_markups: Array<{ catalog_item_id: number; markup_percent: string }>
}

export type PricingPolicyVersionBuild =
  | {
      ok: true
      payload: PricingPolicyVersionPayload
      /** Índice do payload → índice da linha na tela (ver `CB1-E15`). */
      rowIndexes: number[]
    }
  | { ok: false; errors: PricingPolicyCreateFieldErrors }

/**
 * Valida **no cliente** o que dá para validar sem o servidor e monta o payload.
 *
 * É o mesmo núcleo do `CB1-E15` sem a chave `name`, mais uma regra que só existe
 * na cópia: item que **saiu do catálogo** não pode ser republicado (o servidor
 * recusaria em `assertItemsBelongToCompany`), então a linha precisa ser trocada
 * ou removida — e o erro aparece nela, não numa faixa genérica.
 */
export const buildPricingPolicyVersionPayload = (
  form: PricingPolicyVersionForm,
): PricingPolicyVersionBuild => {
  const errors: PricingPolicyCreateFieldErrors = {}

  const defaultMarkup = parseMarkupInput(form.defaultMarkup)

  if (defaultMarkup.ok === false) errors.default_markup_percent = defaultMarkup.message

  const rows: PricingPolicyVersionPayload['item_markups'] = []
  const rowIndexes: number[] = []
  const seen = new Set<number>()

  form.items.forEach((row, index) => {
    if (isPricingPolicyItemRowEmpty(row)) return

    const itemId = row.catalogItemId
    const markup = parseMarkupInput(row.markup)
    let itemError: string | null = null
    let markupError: string | null = null

    if (itemId === null || !Number.isInteger(itemId) || itemId < 1) {
      itemError = PRICING_POLICY_CREATE_ITEM_REQUIRED
    } else if (row.removedFromCatalog) {
      itemError = PRICING_POLICY_VERSION_REMOVED_ITEM_BLOCK
    } else if (seen.has(itemId)) {
      itemError = PRICING_POLICY_CREATE_ITEM_DUPLICATE
    }

    if (markup.ok === false) {
      markupError = markup.message
    } else if (markup.decimal === null) {
      // Override sem valor não existe — inclusive `0`, que é decisão (§9.7).
      markupError = PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED
    }

    if (itemId !== null) seen.add(itemId)

    if (itemError !== null) errors[`item_markups.${index}.catalog_item_id`] = itemError
    if (markupError !== null) errors[`item_markups.${index}.markup_percent`] = markupError

    if (itemError !== null || markupError !== null) return
    if (itemId === null || markup.ok === false || markup.decimal === null) return

    rows.push({ catalog_item_id: itemId, markup_percent: markup.decimal })
    rowIndexes.push(index)
  })

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    payload: {
      default_markup_percent: defaultMarkup.ok ? defaultMarkup.decimal : null,
      item_markups: rows,
    },
    rowIndexes,
  }
}

// ---------------------------------------------------------------------------
// Comparações: "há algo a perder?" (descarte) e "é igual à origem?" (aviso)
// ---------------------------------------------------------------------------

/**
 * `10.0000` e `10` são o **mesmo** markup: o servidor reescala para 4 casas e é
 * a escala que entra no `policy_hash`. A comparação usa essa forma canônica.
 *
 * Texto que não é número devolve `null` — quem chama decide (o descarte o trata
 * como edição, a comparação com a origem como "não igual").
 */
const normalizeDecimalText = (raw: string): string | null => {
  const trimmed = raw.trim()

  if (trimmed === '') return null

  const decimal = trimmed.replace(',', '.')

  if (!/^-?\d+(?:\.\d+)?$/.test(decimal)) return null

  const negative = decimal.startsWith('-')
  const unsigned = negative ? decimal.slice(1) : decimal
  const [integerPart, fractionPart = ''] = unsigned.split('.')
  const integer = integerPart.replace(/^0+(?=\d)/, '') || '0'
  const fraction = fractionPart.replace(/0+$/, '')
  const body = fraction === '' ? integer : `${integer}.${fraction}`

  return negative && body !== '0' ? `-${body}` : body
}

/** Canônico quando é número; `raw:<texto>` quando não é (detecta edição inválida). */
const canonicalMarkupText = (raw: string): string =>
  normalizeDecimalText(raw) ?? `raw:${raw.trim()}`

type RawFormRule = { id: number; markup: string; removed: boolean }

const rawRulesFromForm = (form: PricingPolicyVersionForm): RawFormRule[] =>
  form.items
    .filter((row) => !isPricingPolicyItemRowEmpty(row))
    .map((row) => ({
      id: row.catalogItemId ?? 0,
      markup: canonicalMarkupText(row.markup),
      removed: row.removedFromCatalog,
    }))

const rawRulesFromSource = (source: PricingPolicyVersionSource): RawFormRule[] =>
  source.items.map((item) => ({
    id: item.catalogItemId,
    markup: canonicalMarkupText(markupInputFromDecimal(item.markupPercent)),
    removed: item.removedFromCatalog,
  }))

const serializeRawRules = (defaultMarkup: string, rules: RawFormRule[]): string =>
  JSON.stringify({
    defaultMarkup: canonicalMarkupText(defaultMarkup),
    items: [...rules]
      .sort(
        (left, right) =>
          left.id - right.id ||
          (left.markup < right.markup ? -1 : left.markup > right.markup ? 1 : 0),
      )
      .map((rule) => [rule.id, rule.markup, rule.removed ? 1 : 0]),
  })

/**
 * Há algo que seria perdido ao sair? Compara o formulário com o **ponto de
 * partida** — e não com "tudo vazio".
 *
 * Copiar a v3 e sair sem tocar em nada **não** pede confirmação (nada foi
 * digitado), enquanto trocar o ponto de partida para "em branco" e digitar um
 * markup pede. Linha totalmente vazia é ignorada, como no envio. A assinatura é
 * sobre o **texto digitado** (`raw:` quando inválido): um valor inválido também
 * é trabalho do gestor e não pode desaparecer em silêncio.
 */
export const pricingPolicyVersionHasContent = (
  form: PricingPolicyVersionForm,
  source: PricingPolicyVersionSource | null,
): boolean => {
  const current = serializeRawRules(form.defaultMarkup, rawRulesFromForm(form))

  const initial =
    source === null
      ? serializeRawRules('', [])
      : serializeRawRules(
          markupInputFromDecimal(source.defaultMarkupPercent),
          rawRulesFromSource(source),
        )

  return current !== initial
}

type SemanticRules = { defaultMarkup: string; items: Array<[number, string]> }

/** Regras **válidas** do formulário; `null` quando alguma linha impede o envio. */
const semanticRulesFromForm = (form: PricingPolicyVersionForm): SemanticRules | null => {
  const parsedDefault = parseMarkupInput(form.defaultMarkup)

  if (parsedDefault.ok === false) return null

  const items: Array<[number, string]> = []
  const seen = new Set<number>()

  for (const row of form.items) {
    if (isPricingPolicyItemRowEmpty(row)) continue
    if (row.catalogItemId === null || row.removedFromCatalog) return null
    if (seen.has(row.catalogItemId)) return null

    const markup = parseMarkupInput(row.markup)

    if (markup.ok === false || markup.decimal === null) return null

    seen.add(row.catalogItemId)
    items.push([row.catalogItemId, canonicalMarkupText(markup.decimal)])
  }

  return {
    defaultMarkup:
      parsedDefault.decimal === null ? '' : canonicalMarkupText(parsedDefault.decimal),
    items,
  }
}

const semanticRulesFromSource = (source: PricingPolicyVersionSource): SemanticRules | null => {
  const items: Array<[number, string]> = []

  for (const item of source.items) {
    const canonical = normalizeDecimalText(markupInputFromDecimal(item.markupPercent))

    if (canonical === null) return null

    items.push([item.catalogItemId, canonical])
  }

  return {
    defaultMarkup:
      normalizeDecimalText(markupInputFromDecimal(source.defaultMarkupPercent)) ?? '',
    items,
  }
}

const serializeSemanticRules = (rules: SemanticRules): string =>
  JSON.stringify({
    defaultMarkup: rules.defaultMarkup,
    items: [...rules.items].sort((left, right) =>
      left[0] === right[0]
        ? left[1] < right[1]
          ? -1
          : left[1] > right[1]
            ? 1
            : 0
        : left[0] - right[0],
    ),
  })

/**
 * O formulário publica as **mesmas regras** da versão de origem?
 *
 * Serve ao aviso `Esta versão tem as mesmas regras da v{n}.` — e só a um aviso:
 * o contrato não deduplica `policy_hash`, então bloquear seria inventar regra.
 * Formulário inválido nunca "é igual" (não há regra para comparar).
 */
export const pricingPolicyVersionMatchesSource = (
  form: PricingPolicyVersionForm,
  source: PricingPolicyVersionSource | null,
): boolean => {
  if (source === null) return false

  const formRules = semanticRulesFromForm(form)
  const sourceRules = semanticRulesFromSource(source)

  if (formRules === null || sourceRules === null) return false

  return serializeSemanticRules(formRules) === serializeSemanticRules(sourceRules)
}

/** Versão sem padrão e sem override: válida de gravar, incapaz de precificar. */
export const pricingPolicyVersionHasNoMarkup = (form: PricingPolicyVersionForm): boolean =>
  form.defaultMarkup.trim() === '' &&
  !form.items.some((row) => row.catalogItemId !== null || row.markup.trim() !== '')

/** Linhas que de fato serão enviadas (linha vazia é descartada no `build`). */
export const countPricingPolicyVersionItems = (form: PricingPolicyVersionForm): number =>
  form.items.filter((row) => !isPricingPolicyItemRowEmpty(row)).length

// ---------------------------------------------------------------------------
// Resultado: `201`, `422` e falha sem resposta
// ---------------------------------------------------------------------------

/**
 * `201` do `POST …/versions`: mesmo `data` de `PricingPolicyPresenter::written`
 * (`policy` + `version`), lido pelo **mesmo** leitor do `CB1-E15`.
 *
 * A tela só navega quando este leitor devolve ids: redirecionar sem id inventaria
 * um destino — e esconderia que a versão **pode** existir (§11.3).
 */
export const readPricingPolicyVersionCreated = (
  payload: unknown,
  message?: unknown,
): PricingPolicyCreated | null => readPricingPolicyCreated(payload, message)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Chaves de `errors` sem interpretar mensagem — usada só para detectar a corrida
 * de numeração (que chega como `errors.version`, não como `code`).
 */
const readPricingPolicyVersionErrorKeys = (errors: unknown): string[] =>
  isRecord(errors) ? Object.keys(errors) : []

/** Erro do `POST …/versions` classificado para a tela. */
export type PricingPolicyVersionFailure = PricingPolicyErrorInfo & {
  /** Falha sem `status` (rede/offline): nada foi gravado, nada a reenviar. */
  isNetworkError: boolean
  /**
   * `422` com `errors.version` — a transação do servidor esgotou
   * `MAX_VERSION_ATTEMPTS` numerando a versão. É a **única** mensagem de campo
   * que a tela reescreve, porque o texto do servidor fala de coluna, não de ação.
   */
  isNumberingRace: boolean
  anchors: PricingPolicyCreateAnchors
}

/**
 * Classifica o erro reusando `describePricingPolicyError` (uma leitura do
 * envelope) e acrescentando as âncoras de campo.
 *
 * Não reusa `describePricingPolicyCreateFailure` porque o fallback de lá é o
 * texto do `CB1-E15` (`PRICING_POLICY_CREATE_ERROR`): sem mensagem do servidor, a
 * tela diria "não foi possível criar a política" numa tela que **cria versão**.
 */
export const describePricingPolicyVersionFailure = (
  error: unknown,
): PricingPolicyVersionFailure => {
  const info = describePricingPolicyError(error, PRICING_POLICY_VERSION_ERROR)
  const envelope = isRecord(error) ? error : {}
  const response = isRecord(envelope.response) ? envelope.response : {}
  const data = isRecord(response.data) ? response.data : {}

  return {
    ...info,
    isNetworkError: info.status === null,
    isNumberingRace:
      info.status === 422 &&
      readPricingPolicyVersionErrorKeys(data.errors).includes('version'),
    anchors: readPricingPolicyCreateAnchors(data.errors),
  }
}

/**
 * Erros por campo já reancorados na **linha** da tela: o `422` do servidor
 * referencia `item_markups.{n}` do **payload**, e `rowIndexes` (devolvido pelo
 * `build`) reconduz ao índice certo quando havia linhas vazias no meio.
 */
export const versionFieldErrorsFromFailure = (
  failure: PricingPolicyVersionFailure,
  rowIndexes: ReadonlyArray<number>,
): PricingPolicyCreateFieldErrors =>
  mapServerFieldErrorsToRows(failure.anchors.fields, rowIndexes)

/**
 * Texto da faixa de erro: a corrida de numeração e a falha de rede têm frase
 * própria (dizem o que fazer); o resto exibe a mensagem do servidor como veio.
 */
export const pricingPolicyVersionFailureText = (
  failure: PricingPolicyVersionFailure,
): string => {
  if (failure.isNumberingRace) return PRICING_POLICY_VERSION_NUMBERING_RACE
  if (failure.isNetworkError) return PRICING_POLICY_VERSION_NETWORK_NOTE

  return failure.message
}



