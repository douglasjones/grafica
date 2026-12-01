/**
 * SPEC GRAF-COM-B2-DEV-03 — núcleo puro da **criação de política de
 * precificação** (`CB1-E15`), a primeira superfície de escrita da Precificação.
 *
 * Este arquivo é o **contrato da tela**: vocabulário fechado, leitura do
 * formulário para o payload de `POST /api/v1/commercial/pricing-policies`,
 * validação de campo **espelhando** a camada 2 do servidor, mapa de âncoras de
 * erro (`errors.<campo>` → campo da tela) e leitura do `201`. Nada aqui importa
 * React nem o serviço de API, para que as decisões de contrato sejam testáveis
 * em `node:test` (`tests/pricingPolicyCreate.test.mjs`).
 *
 * ## A criação é **um ato**, não dois
 *
 * `StorePricingPolicyRequest` herda todo o `StorePricingPolicyVersionRequest`:
 * criar a política **é** criar a versão 1, na mesma transação (§6.3.1). Por isso
 * o corpo tem exatamente **três** chaves — `name`, `default_markup_percent` e
 * `item_markups` — e não existe "salvar rascunho" (`L-UX-03`): ou nascem as
 * duas, ou nada é gravado.
 *
 * ## O que esta tela **não** faz (e é deliberado)
 *
 * - **não** calcula preço nem exibe prévia monetária (`I-1`, `P-B1-18`): o
 *   formulário mostra markup e a fórmula do contrato;
 * - **não** envia `company_id`, `pricing_policy_id`, `version`, `policy_hash` ou
 *   `created_by` — empresa vem do `company.context`, política vem da rota e
 *   número/hash são do servidor (§11.2). A whitelist do `Request` recusa cada
 *   um deles com mensagem própria, então mandá-los seria erro de cliente;
 * - **não** arredonda nada: a 5ª casa decimal é recusada **no campo**
 *   ("o valor recebido nunca é arredondado para caber");
 * - **não** trata `0` como ausência: `0` é a decisão de vender pelo custo
 *   (`P-UX-5`); vazio é `null`, que significa "esta versão não define padrão".
 */

import {
  PRICING_POLICY_FORMULA_NOTE,
  PRICING_POLICY_NOT_MARGIN_NOTE,
  describePricingPolicyError,
  type PricingPolicyErrorInfo,
} from './pricingPolicy.ts'

// ---------------------------------------------------------------------------
// Rotas (§5.3 — a Precificação não tem item de menu, então as rotas são fixas)
// ---------------------------------------------------------------------------

/** Caminho da listagem (`CB1-E13`), destino do "Cancelar" e do "Voltar". */
export const PRICING_POLICY_CREATE_LIST_PATH = '/configuracoes-comerciais/precificacao'

/** Caminho desta tela (`CB1-E15`). */
export const PRICING_POLICY_CREATE_PATH = `${PRICING_POLICY_CREATE_LIST_PATH}/nova`

/**
 * Destino do sucesso: `E14` com `?version=` — o **número** da versão, nunca o
 * `id` interno (é o identificador que `versions[]` expõe e o único estável).
 */
export const pricingPolicyDetailHref = (
  policyId: number,
  version: number | null = null,
): string => {
  const base = `${PRICING_POLICY_CREATE_LIST_PATH}/${policyId}`

  return version === null ? base : `${base}?version=${version}`
}

// ---------------------------------------------------------------------------
// Vocabulário da tela (§8.5, §8.5.1, §8.5.2)
// ---------------------------------------------------------------------------

export const PRICING_POLICY_CREATE_BREADCRUMB = 'Comercial / Precificação / Nova política'

export const PRICING_POLICY_CREATE_TITLE = 'Nova política de precificação'

export const PRICING_POLICY_CREATE_SUBTITLE =
  'A política guarda regras de markup. Preço só existe quando há custo.'

/** Rótulo do retorno — mesma ação do "Cancelar", sem prometer gravação. */
export const PRICING_POLICY_CREATE_BACK_LABEL = 'Voltar para a precificação'

/** Seção 1 — a identidade da política (não versionada). */
export const PRICING_POLICY_CREATE_POLICY_SECTION = 'Política'

export const PRICING_POLICY_CREATE_NAME_LABEL = 'Nome da política'

export const PRICING_POLICY_CREATE_NAME_HINT =
  'Como você vai reconhecer esta política depois. Não é código único.'

/**
 * Aviso **não bloqueante** de nome repetido (§8.5.1): `name` não tem `unique`
 * no schema, e bloquear aqui exigiria errata de contrato.
 */
export const PRICING_POLICY_CREATE_NAME_DUPLICATE = 'Já existe uma política com este nome.'

export const PRICING_POLICY_CREATE_NAME_DUPLICATE_HINT =
  'Nome repetido é permitido: a lista diferencia as políticas por versão e data.'

/** Seção 2 — a versão 1, criada no mesmo ato. */
export const PRICING_POLICY_CREATE_VERSION_SECTION = 'Versão 1'

export const PRICING_POLICY_CREATE_VERSION_NOTE =
  'Esta é a primeira versão. Ela não poderá ser editada depois de salva.'

export const PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL = 'Markup padrão'

export const PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT =
  'Aplicado a todo item que não tenha markup próprio. Deixe vazio para criar uma versão que só precifica itens com markup definido.'

/** Mesma frase do detalhe: `0` **não** é ausência (`P-UX-5`). */
export const PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE = '0 significa vender pelo custo.'

/** Bloco opcional de overrides (§8.5). */
export const PRICING_POLICY_CREATE_ITEMS_TITLE = 'Markups por item'

export const PRICING_POLICY_CREATE_ITEMS_OPTIONAL = 'opcional'

export const PRICING_POLICY_CREATE_ADD_ITEM = 'Adicionar item'

export const PRICING_POLICY_CREATE_REMOVE_ITEM = 'Remover item'

export const PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE =
  'Nenhum markup por item: todos os itens usam o markup padrão.'

/** Nota de cobertura — a mesma derivação do detalhe (`CB1-E14`). */
export const PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE =
  'Itens sem linha aqui usam o markup padrão.'

/**
 * Nota de **consequência** quando não há markup padrão nem linha alguma: a
 * versão nasce válida, mas não precifica nada. Dizer isso evita "salvei e não
 * funciona" — é o `422 pricing.policy_incomplete` do motor explicado antes.
 */
export const PRICING_POLICY_CREATE_NO_MARKUP_NOTE =
  'Sem markup padrão e sem markup por item, esta versão não precifica nenhum item: a precificação do item responde que falta markup.'

export const PRICING_POLICY_CREATE_ITEM_LABEL = 'Item'

export const PRICING_POLICY_CREATE_ITEM_PLACEHOLDER = 'Selecione o item do catálogo'

export const PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER = 'Buscar item por código ou nome'

export const PRICING_POLICY_CREATE_ITEM_EMPTY = 'Nenhum item encontrado para esta busca.'

export const PRICING_POLICY_CREATE_ITEM_LOADING = 'Buscando itens…'

export const PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL = 'Markup do item'

/** `status` do catálogo no resumo da opção — informa sem oferecer ativação. */
export const PRICING_POLICY_CREATE_ITEM_INACTIVE = 'Item inativo'

/**
 * Seletor de item **consome o catálogo** (`L-UX-07`): não existe rota de
 * *options* de itens (`/catalog/items/options` devolve categorias). Sem
 * `commercial.catalog,view` o bloco de overrides não funciona — e a tela diz
 * isso em vez de mostrar um seletor que responde `403`.
 */
export const PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE = 'Catálogo não disponível'

export const PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT =
  'Sem acesso ao Catálogo (commercial.catalog,view), o markup por item não pode ser escolhido. A política ainda pode ser criada com markup padrão.'

export const PRICING_POLICY_CREATE_CATALOG_ERROR =
  'Não foi possível buscar os itens do catálogo.'

/**
 * Teto de leitura do catálogo (`per_page` × páginas). Acima disso a lista de
 * opções fica incompleta e a tela diz isso, em vez de fingir cobertura total.
 */
export const PRICING_POLICY_CREATE_ITEMS_TRUNCATED =
  'O catálogo tem mais itens do que esta lista carrega: use a busca do próprio catálogo para conferir a cobertura completa.'

export const PRICING_POLICY_CREATE_SUBMIT = 'Criar política'

export const PRICING_POLICY_CREATE_SUBMIT_BUSY = 'Criando…'

/** Ação da listagem (`CB1-E13` → `CB1-E15`). */
export const PRICING_POLICY_CREATE_NEW_LABEL = 'Nova política'

/** CTA do vazio da listagem — só aparece para quem tem `create`. */
export const PRICING_POLICY_CREATE_FIRST_LABEL = 'Criar a primeira política'

export const PRICING_POLICY_CREATE_CANCEL = 'Cancelar'

/** `message` do `201` (`PricingPolicyController::store`). */
export const PRICING_POLICY_CREATE_SUCCESS = 'Política de precificação criada com sucesso.'

/** Saída com dados preenchidos (§8.5.1) — o diálogo do produto (`AlertDialog`). */
export const PRICING_POLICY_CREATE_DISCARD_TITLE = 'Descartar esta política?'

export const PRICING_POLICY_CREATE_DISCARD_TEXT = 'As regras preenchidas serão perdidas.'

export const PRICING_POLICY_CREATE_DISCARD_CONFIRM = 'Descartar'

export const PRICING_POLICY_CREATE_DISCARD_CANCEL = 'Continuar editando'

/** Portão de capacidade: `create` falso **não** é erro, é o estado (§8.2). */
export const PRICING_POLICY_CREATE_RESTRICTED_TITLE = 'Acesso restrito'

export const PRICING_POLICY_CREATE_RESTRICTED_TEXT =
  'Seu perfil não pode criar política de precificação.'

export const PRICING_POLICY_CREATE_RESTRICTED_HELP =
  'Para criar políticas, o perfil precisa da permissão de criação no escopo "Precificação" (commercial.pricing_policies, create).'

/** Falha de rede/genérica do `POST` (a mensagem do servidor tem precedência). */
export const PRICING_POLICY_CREATE_ERROR = 'Não foi possível criar a política.'

/**
 * Falha **sem `status`**: a requisição não chegou a ser respondida. A tela não
 * pode afirmar que nada foi gravado — o servidor pode ter concluído a transação
 * e a resposta é que se perdeu.
 */
export const PRICING_POLICY_CREATE_NETWORK_NOTE =
  'A resposta não chegou: confira a lista antes de enviar de novo.'

/**
 * `201` sem `policy.id`/`version.version` legível (`PricingPolicyPresenter::written`
 * mudou de forma). Sem identificação não há destino para onde navegar, e a tela
 * **não** inventa um id: trata como falha e manda conferir a lista.
 */
export const PRICING_POLICY_CREATE_UNCONFIRMED_NOTE =
  'A resposta não identificou a política criada. Confira a lista antes de tentar novamente.'

/** Faixa do topo quando a âncora do `422` não tem campo na tela (§11.4). */
export const PRICING_POLICY_CREATE_REVIEW_NOTE = 'Revise os campos indicados e tente novamente.'

/** Aviso de permanência no rodapé — o mesmo do `E16` (`L-UX-03`). */
export const PRICING_POLICY_CREATE_PERMANENCE_NOTE =
  'Ao salvar, a versão se torna permanente. Correções exigem outra versão.'

// --- mensagens de validação de campo (espelho da camada 2) -----------------

export const PRICING_POLICY_CREATE_NAME_REQUIRED =
  'Informe o nome da política de precificação.'

export const PRICING_POLICY_CREATE_NAME_MAX =
  'O nome da política de precificação deve ter no máximo 120 caracteres.'

/** `numeric` do Laravel recusa vírgula: a tela converte o **formato**. */
export const PRICING_POLICY_CREATE_MARKUP_INVALID = 'Informe um número, como 12,5.'

export const PRICING_POLICY_CREATE_MARKUP_NEGATIVE = 'O markup não pode ser negativo.'

export const PRICING_POLICY_CREATE_MARKUP_SCALE = 'Use no máximo 4 casas decimais.'

export const PRICING_POLICY_CREATE_MARKUP_INTEGER = 'Use no máximo 5 dígitos inteiros.'

export const PRICING_POLICY_CREATE_ITEM_REQUIRED = 'Informe o item de catálogo do markup.'

export const PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED =
  'Informe o percentual de markup do item.'

export const PRICING_POLICY_CREATE_ITEM_DUPLICATE =
  'Este item já tem markup nesta versão.'

/** Notas de vocabulário reexportadas: a tela mostra as duas, sem reescrever. */
export const PRICING_POLICY_CREATE_PRICING_NOTE = PRICING_POLICY_NOT_MARGIN_NOTE

export const PRICING_POLICY_CREATE_FORMULA_NOTE = PRICING_POLICY_FORMULA_NOTE

// ---------------------------------------------------------------------------
// Tipos do formulário
// ---------------------------------------------------------------------------

/** Uma linha de "Markups por item" — **estado de tela**, não de contrato. */
export type PricingPolicyCreateItemRow = {
  /**
   * Chave estável de renderização. Não vai ao payload e não é o índice: remover
   * a linha 1 não pode fazer a linha 2 perder identidade (e o foco) por causa
   * do deslocamento.
   */
  key: string
  /** `catalog_item_id` — `null` enquanto o gestor não escolheu. */
  catalogItemId: number | null
  /** Percentual **como digitado** (vírgula aceita); convertido no envio. */
  markup: string
  /** Rótulo do item escolhido: mantém a opção visível quando ela sai da busca. */
  label: string | null
  /** Resumo do item escolhido (`código · unidade`), só apresentação. */
  description: string | null
}

export type PricingPolicyCreateForm = {
  name: string
  defaultMarkup: string
  items: PricingPolicyCreateItemRow[]
}

/** Estado inicial: tudo vazio, nenhuma linha — a tela não pré-preenche nada. */
export const emptyPricingPolicyCreateForm = (): PricingPolicyCreateForm => ({
  name: '',
  defaultMarkup: '',
  items: [],
})

let createRowSequence = 0

/** Linha nova com chave estável (`row-1`, `row-2`, …). */
export const newPricingPolicyItemRow = (): PricingPolicyCreateItemRow => {
  createRowSequence += 1

  return {
    key: `row-${createRowSequence}`,
    catalogItemId: null,
    markup: '',
    label: null,
    description: null,
  }
}

/** Payload de `POST /commercial/pricing-policies` — **exatamente** três chaves. */
export type PricingPolicyCreatePayload = {
  name: string
  default_markup_percent: string | null
  item_markups: Array<{ catalog_item_id: number; markup_percent: string }>
}

/** Chaves de `errors.<campo>` com campo na tela (mesmo nome do payload). */
export type PricingPolicyCreateFieldErrors = Record<string, string>

// ---------------------------------------------------------------------------
// Normalização de markup (§8.5.1)
// ---------------------------------------------------------------------------

export type MarkupParse =
  | { ok: true; decimal: string | null }
  | { ok: false; message: string }

/**
 * Espelho de `PricingPolicyService::markup()` + `MARKUP_PATTERN`, sem PHP:
 *
 * - vazio ⇒ `null` (ausência de padrão; diferente de `0`);
 * - `,` vira `.` — normalização de **formato**, não de valor;
 * - negativo recusado (inclusive `-0`), com mensagem própria;
 * - `^\d{1,5}(\.\d{1,4})?$`: até 5 dígitos inteiros e até 4 casas;
 * - nada é arredondado nem truncado.
 *
 * O `decimal` devolvido é o texto **como digitado** (separador já trocado): quem
 * completa a escala é o servidor (`PricingMechanism::scale(…, 4)`), a mesma
 * função coberta pelo `policy_hash` — por isso a tela não completa zeros.
 */
export const parseMarkupInput = (raw: string): MarkupParse => {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''

  if (trimmed === '') return { ok: true, decimal: null }

  const decimal = trimmed.replace(',', '.')

  if (decimal.includes(',')) return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_INVALID }
  if (/[^\d.-]/.test(decimal)) return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_INVALID }
  if (decimal.startsWith('-')) return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_NEGATIVE }

  if (/^\d{1,5}(\.\d{1,4})?$/.test(decimal)) return { ok: true, decimal }

  if (/^\d{6,}(\.\d+)?$/.test(decimal)) {
    return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_INTEGER }
  }

  if (/^\d{1,5}\.\d{5,}$/.test(decimal)) {
    return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_SCALE }
  }

  return { ok: false, message: PRICING_POLICY_CREATE_MARKUP_INVALID }
}

// ---------------------------------------------------------------------------
// Leitura do formulário para o payload
// ---------------------------------------------------------------------------

export type PricingPolicyCreateBuild =
  | {
      ok: true
      payload: PricingPolicyCreatePayload
      /**
       * Índice do payload → índice da linha na tela. Linhas **totalmente**
       * vazias são ignoradas no envio, então a âncora que o servidor devolve
       * (`item_markups.{n}`) aponta o array enviado, não a tela: este mapa
       * reconduz o erro ao campo certo (§11.4).
       */
      rowIndexes: number[]
    }
  | { ok: false; errors: PricingPolicyCreateFieldErrors }

/** Linha sem item e sem markup: ignorada no envio (não é erro do gestor). */
export const isPricingPolicyItemRowEmpty = (row: PricingPolicyCreateItemRow): boolean =>
  row.catalogItemId === null && row.markup.trim() === ''

/**
 * Valida **no cliente** o que dá para validar sem o servidor e monta o payload.
 *
 * A validação não substitui a do servidor: ela existe para o erro aparecer no
 * campo, antes do `422`. As mensagens são as do contrato (tabela de campos de
 * §8.5) e a de item repetido é a mesma que a camada 2 devolve (§8.5.1).
 */
export const buildPricingPolicyPayload = (
  form: PricingPolicyCreateForm,
): PricingPolicyCreateBuild => {
  const errors: PricingPolicyCreateFieldErrors = {}

  const name = form.name.trim()

  if (name === '') {
    errors.name = PRICING_POLICY_CREATE_NAME_REQUIRED
  } else if (name.length > 120) {
    errors.name = PRICING_POLICY_CREATE_NAME_MAX
  }

  const defaultMarkup = parseMarkupInput(form.defaultMarkup)

  // `=== false` (e não `!ok`): com `strict: false` o TypeScript não estreita
  // união discriminada por veracidade — só por comparação de literal.
  if (defaultMarkup.ok === false) errors.default_markup_percent = defaultMarkup.message

  const rows: PricingPolicyCreatePayload['item_markups'] = []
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
    } else if (seen.has(itemId)) {
      itemError = PRICING_POLICY_CREATE_ITEM_DUPLICATE
    }

    if (markup.ok === false) {
      markupError = markup.message
    } else if (markup.decimal === null) {
      // Linha sem markup não existe: o override só existe quando o gestor
      // decidiu um valor — inclusive `0` (§9.7, M8).
      markupError = PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED
    }

    if (itemId !== null) seen.add(itemId)

    if (itemError !== null) errors[`item_markups.${index}.catalog_item_id`] = itemError
    if (markupError !== null) errors[`item_markups.${index}.markup_percent`] = markupError

    // Duas guardas: as variáveis acima descrevem o erro, estas estreitam o tipo.
    if (itemError !== null || markupError !== null) return
    if (itemId === null || markup.ok === false || markup.decimal === null) return

    rows.push({ catalog_item_id: itemId, markup_percent: markup.decimal })
    rowIndexes.push(index)
  })

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    payload: {
      name,
      default_markup_percent: defaultMarkup.ok ? defaultMarkup.decimal : null,
      item_markups: rows,
    },
    rowIndexes,
  }
}

/** Há algo digitado que seria perdido ao sair? (§8.5.1 — diálogo de descarte) */
export const hasPricingPolicyCreateContent = (form: PricingPolicyCreateForm): boolean =>
  form.name.trim() !== '' ||
  form.defaultMarkup.trim() !== '' ||
  form.items.some((row) => row.catalogItemId !== null || row.markup.trim() !== '')

/**
 * Versão sem padrão e sem nenhum override: válida de gravar, incapaz de
 * precificar. A tela avisa **antes** do envio, em vez de deixar o gestor
 * descobrir isso no primeiro orçamento.
 */
export const pricingPolicyCreateHasNoMarkup = (form: PricingPolicyCreateForm): boolean =>
  form.defaultMarkup.trim() === '' &&
  !form.items.some((row) => row.catalogItemId !== null || row.markup.trim() !== '')

/**
 * Chave de comparação de nome: sem acento, minúscula, espaços colapsados.
 * O `name` **não** tem unicidade (§8.3.1) — a comparação serve só ao aviso.
 */
export const normalizePricingPolicyName = (value: string): string => {
  const source = typeof value === 'string' ? value : ''

  return source
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Nome já usado por outra política da empresa (aviso não bloqueante).
 * A lista de origem **não pagina** (`GET /pricing-policies`), então a
 * comparação local é completa.
 */
export const pricingPolicyNameAlreadyUsed = (
  name: string,
  existingNames: ReadonlyArray<string>,
): boolean => {
  const target = normalizePricingPolicyName(name)

  if (target === '') return false

  return existingNames.some((existing) => normalizePricingPolicyName(existing) === target)
}

// ---------------------------------------------------------------------------
// Catálogo: itens do seletor (`L-UX-07`)
// ---------------------------------------------------------------------------

/** Forma mínima que o seletor usa de `GET /catalog/items` (§11.1). */
export type PricingPolicyCatalogItemLike = {
  id: number
  code?: string | null
  name?: string | null
  unit_label?: string | null
  status?: string | null
}

/** Opção do `SearchableSelect` — o mesmo formato que o componente consome. */
export type PricingPolicyItemOption = {
  value: number
  label: string
  description: string
}

/**
 * Item do catálogo → opção do seletor: nome como rótulo, `código · unidade`
 * como resumo. `status` é **informativo** — item inativo é aceito pela política
 * (`PricingPolicyService::assertItemsBelongToCompany` só exige pertença à
 * empresa) e escondê-lo faria a tela inventar uma restrição que o contrato não
 * tem.
 */
export const catalogItemToOption = (
  item: PricingPolicyCatalogItemLike,
): PricingPolicyItemOption => {
  const code = typeof item.code === 'string' && item.code.trim() !== '' ? item.code.trim() : null
  const unit =
    typeof item.unit_label === 'string' && item.unit_label.trim() !== ''
      ? item.unit_label.trim()
      : null
  const parts = [code, unit].filter((part): part is string => part !== null)

  if (item.status === 'inactive') parts.push(PRICING_POLICY_CREATE_ITEM_INACTIVE)

  const name = typeof item.name === 'string' && item.name.trim() !== '' ? item.name.trim() : null

  return {
    value: item.id,
    label: name ?? `Item ${item.id}`,
    description: parts.join(' · '),
  }
}

/** Converte a lista que o serviço de catálogo devolve em opções do seletor. */
export const catalogItemsToOptions = (
  items: ReadonlyArray<PricingPolicyCatalogItemLike>,
): PricingPolicyItemOption[] =>
  items
    .filter((item) => Number.isInteger(item.id) && item.id > 0)
    .map((item) => catalogItemToOption(item))

/**
 * Opções de **uma** linha: resultado da busca + o item já escolhido nela (pode
 * ter saído da busca atual) − itens já usados em **outras** linhas.
 *
 * O servidor recusa item repetido com `422`; retirar da lista evita o erro
 * antes de acontecer, e o filtro é por id, nunca por rótulo.
 */
export const itemOptionsForRow = (
  results: ReadonlyArray<PricingPolicyItemOption>,
  row: PricingPolicyCreateItemRow,
  rows: ReadonlyArray<PricingPolicyCreateItemRow>,
): PricingPolicyItemOption[] => {
  const taken = new Set(
    rows
      .filter((other) => other.key !== row.key && other.catalogItemId !== null)
      .map((other) => other.catalogItemId as number),
  )

  const options = results.filter((option) => !taken.has(option.value))

  if (row.catalogItemId === null) return options
  if (options.some((option) => option.value === row.catalogItemId)) return options

  return [
    {
      value: row.catalogItemId,
      label: row.label ?? `Item ${row.catalogItemId}`,
      description: row.description ?? '',
    },
    ...options,
  ]
}

// ---------------------------------------------------------------------------
// Leitura da resposta de escrita (`201`) e do erro (`422`/`403`)
// ---------------------------------------------------------------------------

export type PricingPolicyCreated = {
  policyId: number
  policyName: string
  versionId: number
  versionNumber: number
  /** `message` do envelope; `null` quando o servidor não mandou texto. */
  message: string | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toPositiveInt = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value

  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim())

    return parsed > 0 ? parsed : null
  }

  return null
}

/**
 * Lê `data` do `201` (`PricingPolicyPresenter::written`): `policy.id` e
 * `version.version`.
 *
 * Devolve `null` quando o envelope não identifica o que foi criado — e a tela
 * trata como falha, **nunca** como sucesso otimista: redirecionar sem id
 * inventaria um destino (e, pior, esconderia que a política talvez exista).
 */
export const readPricingPolicyCreated = (
  payload: unknown,
  message?: unknown,
): PricingPolicyCreated | null => {
  if (!isRecord(payload)) return null

  const policy = isRecord(payload.policy) ? payload.policy : null
  const version = isRecord(payload.version) ? payload.version : null

  if (policy === null || version === null) return null

  const policyId = toPositiveInt(policy.id)
  const versionId = toPositiveInt(version.id)
  const versionNumber = toPositiveInt(version.version)

  if (policyId === null || versionId === null || versionNumber === null) return null

  return {
    policyId,
    policyName: typeof policy.name === 'string' ? policy.name : '',
    versionId,
    versionNumber,
    message: typeof message === 'string' && message.trim() !== '' ? message.trim() : null,
  }
}

/** Mapa de `errors.<chave>` → mensagem, aceitando `string` e `string[]`. */
export const readPricingPolicyErrorMessages = (
  errors: unknown,
): Array<{ key: string; message: string }> => {
  if (!isRecord(errors)) return []

  const entries: Array<{ key: string; message: string }> = []

  for (const [key, value] of Object.entries(errors)) {
    let message: string | null = null

    if (Array.isArray(value)) {
      const found = value.find((item): item is string => typeof item === 'string' && item.trim() !== '')
      message = found ?? null
    } else if (typeof value === 'string' && value.trim() !== '') {
      message = value
    }

    if (message !== null) entries.push({ key, message: message.trim() })
  }

  return entries
}

/**
 * Âncoras de erro do `422` reconhecidas pela tela (§11.4).
 *
 * Só `name`, `default_markup_percent` e `item_markups.{n}.{catalog_item_id|
 * markup_percent}` têm campo. `item_markups` e `item_markups.{n}` apontam o
 * **bloco** de overrides; qualquer outra chave (`version`, `id`, chave fora da
 * whitelist) vira faixa no topo — nunca "erro desconhecido" sem contexto.
 */
export type PricingPolicyCreateAnchors = {
  fields: PricingPolicyCreateFieldErrors
  /** Mensagem para o bloco "Markups por item"; `null` quando não houve. */
  itemsBlock: string | null
  /** Chaves sem campo na tela, na ordem em que o servidor devolveu. */
  unmapped: Array<{ key: string; message: string }>
}

const ITEM_ANCHOR = /^item_markups\.(\d+)\.(catalog_item_id|markup_percent)$/
const ITEMS_BLOCK_ANCHOR = /^item_markups(\.\d+)?$/

export const readPricingPolicyCreateAnchors = (errors: unknown): PricingPolicyCreateAnchors => {
  const anchors: PricingPolicyCreateAnchors = { fields: {}, itemsBlock: null, unmapped: [] }

  for (const { key, message } of readPricingPolicyErrorMessages(errors)) {
    if (key === 'name' || key === 'default_markup_percent' || ITEM_ANCHOR.test(key)) {
      anchors.fields[key] = message
      continue
    }

    if (ITEMS_BLOCK_ANCHOR.test(key)) {
      anchors.itemsBlock = anchors.itemsBlock ?? message
      continue
    }

    anchors.unmapped.push({ key, message })
  }

  return anchors
}

/**
 * Reancora as chaves `item_markups.{n}` do **payload** para o índice da **linha**
 * na tela (`rowIndexes` de `buildPricingPolicyPayload`). Âncoras fora do mapa
 * mantêm o índice recebido — melhor um erro no bloco certo com o texto certo do
 * que nenhum erro na tela.
 */
export const mapServerFieldErrorsToRows = (
  fields: PricingPolicyCreateFieldErrors,
  rowIndexes: ReadonlyArray<number>,
): PricingPolicyCreateFieldErrors => {
  const mapped: PricingPolicyCreateFieldErrors = {}

  for (const [key, message] of Object.entries(fields)) {
    const match = ITEM_ANCHOR.exec(key)

    if (!match) {
      mapped[key] = message
      continue
    }

    const payloadIndex = Number(match[1])
    const rowIndex = rowIndexes[payloadIndex] ?? payloadIndex

    mapped[`item_markups.${rowIndex}.${match[2]}`] = message
  }

  return mapped
}

/** Erro de escrita classificado para a tela (§8.5.2, §11.3). */
export type PricingPolicyCreateFailure = PricingPolicyErrorInfo & {
  /** `422` de domínio (`pricing.policy_version_invalid`). */
  isDomainValidation: boolean
  /** Falha sem `status` (rede/offline): nada foi gravado, nada a reenviar. */
  isNetworkError: boolean
  anchors: PricingPolicyCreateAnchors
}

/**
 * Classifica o erro do `POST` reusando `describePricingPolicyError` (uma única
 * leitura do envelope) e acrescentando o mapa de âncoras de campo.
 */
export const describePricingPolicyCreateFailure = (
  error: unknown,
): PricingPolicyCreateFailure => {
  const info = describePricingPolicyError(error, PRICING_POLICY_CREATE_ERROR)
  const envelope = isRecord(error) ? error : {}
  const response = isRecord(envelope.response) ? envelope.response : {}
  const data = isRecord(response.data) ? response.data : {}

  return {
    ...info,
    isDomainValidation: info.code === 'pricing.policy_version_invalid',
    isNetworkError: info.status === null,
    anchors: readPricingPolicyCreateAnchors(data.errors),
  }
}

/** Remove a mensagem de **um** campo, preservando as demais (edição do gestor). */
export const withoutPricingPolicyFieldError = (
  errors: PricingPolicyCreateFieldErrors,
  key: string,
): PricingPolicyCreateFieldErrors => {
  if (!(key in errors)) return errors

  const next = { ...errors }
  delete next[key]

  return next
}
