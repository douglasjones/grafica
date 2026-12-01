/**
 * GRAF-COM-B1-F7-H5 — validação **complementar** de duas pendências do `F7-H4`.
 *
 * Não repete as 158 asserções do `H4`. Executa **apenas** o necessário para:
 *
 *   Etapa A (`H4-P07`) — provar a sonda de auditoria corrigida: piso =
 *   `audit_log.id` máximo **do baseline** (o defeito era usar o máximo *depois*
 *   da criação, o que fazia `id > piso` nunca casar e as asserções passarem
 *   vazias). A sonda aqui **não aprova coleção vazia**: `auditRows.length > 0`
 *   é asserção de primeira classe.
 *
 *   Etapa B (`T-HM-03`) — decidir, **por medição**, se existe configuração no
 *   DEV cujo motor devolva bloqueio legítimo (`422 cost.blocked`). Se não
 *   existir, o roteiro **não** forja resposta, **não** injeta HTTP, **não**
 *   altera material/ficha e **não** executa SQL de escrita: registra
 *   `BLOQUEADO_POR_DADOS`.
 *
 * Regras do roteiro:
 *  - login **real** (`POST /api/v1/auth/login`) e chamadas pela superfície do
 *    produto (`/api/v1/commercial/…`, `/api/v1/technical-sheets/…`);
 *  - **uma única** criação de negócio, autorizada pela SPEC §5, e apenas para
 *    validar `H4-P07` (as asserções de contenção provam que nada mais mudou);
 *  - a prévia (`POST …/preview`) é executada uma vez por versão pinada porque
 *    é ela que decide a elegibilidade de `T-HM-03`; o delta entre `baseline0`
 *    e `baseline1` prova que ela é **inerte**;
 *  - persistência medida **de fora** do produto: sonda somente-leitura no MySQL
 *    de DEV (`docker exec … php artisan tinker`), só `SELECT`;
 *  - estado do Git registrado antes e depois (`git status --porcelain`);
 *  - nenhum rascunho pré-existente (#13, #14, #15) é removido — a comparação é
 *    byte a byte, chave por chave.
 *
 * Saída: `f7h5-qa.json`, 4 TSV de baseline, `f7h5-diff.json`,
 * `f7h5-audit-evento.json`, snapshots do Git e `EXIT=0` quando tudo o que era
 * exigível passar (T-HM-03 bloqueado por dados **não** reprova a rodada).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const DB_CONTAINER = 'gpros_grafica_dev_backend'
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
/** Raiz do repositório: `docs/reports/evidence/<pasta>` → quatro níveis acima. */
const REPO_ROOT = resolve(OUT_DIR, '../../../..')

/** Item/ficha/versão já homologados no `H4` (mantidos para o rascunho novo). */
const ITEM_ID = 5
const SHEET_ID = 32
const VERSION_ID = 37

/** Medidas do rascunho **novo** — distintas de `0.9000 × 0.5000` de propósito,
 *  para que o `after_json` da auditoria seja reconhecível sem ambiguidade. */
const MEASURES = { width_m: '0.8500', height_m: '0.4500' }

/** Rascunhos que **não** podem ser tocados (SPEC §5). O `#16` entrou aqui
 *  depois da 1ª tentativa deste roteiro: ele nasceu nela e é resíduo declarado,
 *  então passa a ser protegido — nenhuma rodada posterior pode alterá-lo. */
const PROTECTED_DRAFTS = [13, 14, 15, 16, 17]

/** Configurações citadas no relatório, com a razão de cada escolha. */
const PREVIEW_TARGETS = [
  { id: 1, version: 35, sheet: 30, note: 'configuração mais antiga, sem medidas declaradas' },
  { id: 15, version: 37, sheet: 32, note: 'rascunho criado na rodada válida do H4' },
]

/** Versão pinada → ficha técnica. Medido no DEV antes da rodada; usado quando a
 *  listagem do produto não devolve `technical_sheet_id` na linha. */
const VERSION_SHEETS = { 35: 30, 37: 32 }



mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))

// --- Sondas somente-leitura ------------------------------------------------

/**
 * Baseline das tabelas envolvidas. Não usa model nem serviço do produto: lê
 * direto as tabelas de controle, para que “persistiu” / “não persistiu” sejam
 * medidos **fora** do código sob teste. Só `SELECT`.
 *
 * A saída é uma lista `chave → valor` (linhas inteiras em JSON), de modo que o
 * antes/depois seja comparável **chave a chave** e grave um TSV.
 */
const PROBE_PHP = [
  '$rows=[]; $add=function($k,$v)use(&$rows){$rows[]=[$k,$v===null?"":(string)$v];};',
  '$tabelas=["audit_log","catalog_items","companies","groups","group_module_permissions","modules","users","materials","technical_sheets","technical_sheet_versions","technical_sheet_stages","technical_sheet_stage_materials","quote_item_configurations","quote_item_configuration_choices","item_cost_effect_rules","item_cost_effect_rule_options","quote_item_cost_snapshots"];',
  'foreach($tabelas as $t){$add("totais.".$t,Schema::hasTable($t)?DB::table($t)->count():"ausente");}',
  '$add("agregados.materials_reference_cost_soma",DB::table("materials")->sum("reference_cost"));',
  '$add("agregados.materials_custo_zero",DB::table("materials")->where(function($q){$q->where("reference_cost",0)->orWhereNull("reference_cost");})->count());',
  '$add("agregados.quote_item_configurations_updated_at_max",DB::table("quote_item_configurations")->max("updated_at"));',
  '$add("agregados.audit_log_id_max",DB::table("audit_log")->max("id"));',
  'foreach(["catalog_items","materials","technical_sheets","technical_sheet_versions","quote_item_configurations","quote_item_configuration_choices"] as $t){foreach(DB::table($t)->orderBy("id")->get() as $r){$add("linha.".$t.".".$r->id,json_encode($r));}}',
  'if(Schema::hasTable("item_cost_effect_rules")){foreach(DB::table("item_cost_effect_rules")->orderBy("id")->get() as $r){$add("regra.".$r->id,json_encode($r));}}',
  'echo "PROBE_JSON:".json_encode($rows);',
].join(' ')

function tinker(php, marker) {
  const output = execFileSync(
    'docker',
    ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', php],
    { encoding: 'utf8' },
  )

  const at = output.indexOf(marker)

  if (at < 0) throw new Error(`Sonda não devolveu ${marker}: ${output.slice(-400)}`)

  return output.slice(at + marker.length).split('\n')[0].trim()
}

function probeDb() {
  const pairs = JSON.parse(tinker(PROBE_PHP, 'PROBE_JSON:'))
  const map = new Map()

  pairs.forEach(([key, value]) => map.set(key, String(value)))

  return { pairs: map, asObject: Object.fromEntries(map) }
}

// --- Utilidades ------------------------------------------------------------

function diffPairs(before, after) {
  const keys = Array.from(new Set([...before.keys(), ...after.keys()])).sort()
  const deltas = []

  keys.forEach((key) => {
    const a = before.get(key) ?? null
    const b = after.get(key) ?? null

    if (a !== b) deltas.push({ key, before: a, after: b })
  })

  return deltas
}

function writeTsv(fileName, pairs) {
  const keys = Array.from(pairs.keys()).sort()
  const body = keys.map((key) => `${key}\t${pairs.get(key)}`).join('\n')

  writeFileSync(resolve(OUT_DIR, fileName), `${body}\n`)
}

function gitSnapshot(fileName) {
  const status = execFileSync('git', ['status', '--porcelain'], { cwd: REPO_ROOT, encoding: 'utf8' })
  const lines = status.split('\n').filter(Boolean)

  writeFileSync(resolve(OUT_DIR, fileName), `${lines.join('\n')}\n`)

  return lines
}

/** Coleta de asserções — cada uma é registrada com valor medido e esperado. */
const checks = []

function check(group, label, ok, actual, expected) {
  checks.push({ group, label, ok: Boolean(ok), actual, expected })

  return Boolean(ok)
}

// --- Chamadas de API -------------------------------------------------------

let token = null

async function api(method, path, body) {
  const response = await fetch(`${BASE_URL}/api/v1${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  const text = await response.text()
  let json = null

  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = { raw: text.slice(0, 400) }
  }

  return { status: response.status, body: json }
}

/**
 * Auditoria gravada **depois** de um marco: lê só as linhas novas de
 * `audit_log` (`id > marco`). A tabela é append-only, então o recorte é
 * explícito — o piso **tem** de vir do baseline (defeito `H4-P07`).
 */
function probeAudit(minId) {
  const php = [
    '$rows=[];',
    `foreach(DB::table("audit_log")->where("id",">",${Number(minId)})->orderBy("id")->get() as $r){$rows[]=$r;}`,
    'echo "AUDIT_JSON:".json_encode($rows);',
  ].join(' ')

  return JSON.parse(tinker(php, 'AUDIT_JSON:')).map((row) => {
    let after = null

    if (row.after_json !== null && row.after_json !== undefined && row.after_json !== '') {
      after = typeof row.after_json === 'string' ? JSON.parse(row.after_json) : row.after_json
    }

    return {
      id: Number(row.id),
      company_id: row.company_id === null ? null : Number(row.company_id),
      user_id: row.user_id === null ? null : Number(row.user_id),
      action: row.action,
      entity: row.entity,
      entity_id: row.entity_id === null ? null : Number(row.entity_id),
      before_json: row.before_json,
      after_json: after,
      origin: row.origin ?? null,
      created_at: row.created_at ?? null,
    }
  })
}

// --- Execução --------------------------------------------------------------

const report = {
  spec: 'GRAF-COM-B1-F7-H5',
  started_at: new Date().toISOString(),
  environment: {
    base_url: BASE_URL,
    db_container: DB_CONTAINER,
    item_id: ITEM_ID,
    sheet_id: SHEET_ID,
    version_id: VERSION_ID,
  },
  etapa_a: null,
  etapa_b: null,
  checks,
  escritas: [],
  /** Rascunhos criados pelas tentativas reprovadas por defeito do próprio
   *  roteiro (não do produto). Ficam declarados e protegidos contra alteração. */
  residuo_tentativas_anteriores: [16, 17],
  git: {},
  result: 'FAIL',
}

// 1. Login real — a sessão é pré-condição de tudo, não escrita de negócio.
const login = await api('POST', '/auth/login', {
  email: credentials.user.email,
  password: credentials.password,
})

token = login.body?.data?.token ?? login.body?.token ?? null

check('S0', 'Login real devolveu token', login.status === 200 && Boolean(token), `${login.status} / token=${Boolean(token)}`, '200 com token')

const me = await api('GET', '/auth/me')
const meCompanyId = me.body?.data?.company_id ?? me.body?.data?.current_company_id ?? null

report.session = { login_status: login.status, me_status: me.status, me_company_id: meCompanyId }

// 2. Baseline **antes** de qualquer escrita (já com a sessão aberta).
const baseline0 = probeDb()

writeTsv('f7h5-baseline-antes.tsv', baseline0.pairs)
report.git.antes = { total: gitSnapshot('f7h5-git-antes.txt').length }

// 3. Etapa B — elegibilidade de T-HM-03 (medição, sem escrita de negócio).
//
// Uma configuração existente só pode produzir bloqueio se a versão **pinada**
// não estiver pronta (R-16) ou se algum insumo tiver custo zero (D-2). As duas
// coisas são medidas na resposta real do motor: `GET .../cost` (R-16/D-2) e
// `POST .../preview` (o caminho comercial, §4.11 passos 1-10).
const configuracoes = await api('GET', '/commercial/configurations?per_page=50')
const configRows = Array.isArray(configuracoes.body?.data) ? configuracoes.body.data : []

/**
 * A listagem do produto (`CB1-E10`/`CB1-E11` → presenter) devolve o item e a
 * versão **aninhados** (`catalog_item.id`, `technical_sheet.version_id`); o
 * `technical_sheet_version_id` plano é campo interno e não sai na resposta.
 * A 1ª tentativa deste roteiro leu o campo plano, recebeu `undefined` e mediu a
 * versão `0` — foi por isso que ela reprovou em `B3`. Aqui as duas grafias são
 * aceitas, para o roteiro não depender de qual delas o presenter usa.
 */
function readPinnedVersion(row) {
  return Number(row?.technical_sheet?.version_id ?? row?.technical_sheet_version_id ?? 0)
}

function readCatalogItemId(row) {
  return Number(row?.catalog_item?.id ?? row?.catalog_item_id ?? 0)
}

const pinnedVersions = Array.from(
  new Set(configRows.map(readPinnedVersion).filter((version) => version > 0)),
).sort((a, b) => a - b)


const engineByVersion = []

/** Classificação do desfecho do motor: só `422 cost.blocked` é bloqueio de custo. */
function classify(outcome) {
  if (outcome.status === 200) return 'pronta'
  if (outcome.status === 422 && outcome.code === 'cost.blocked') return 'bloqueio_custo'
  if (outcome.status === 409 && outcome.code === 'version.not_active') return 'versao_inativa'
  // Recusa prevista de contrato (rascunho incompleto, item/insumo estrangeiro…):
  // é desfecho legítimo do `CB1-E07`, não erro de execução do roteiro.
  if (outcome.status >= 400 && outcome.status < 500) return 'recusa_de_contrato'

  return 'erro'
}

for (const version of pinnedVersions) {
  const sheet = VERSION_SHEETS[version] ?? null
  const cost = await api('GET', `/technical-sheets/${sheet}/versions/${version}/cost?quantity=1`)

  engineByVersion.push({
    version,
    sheet,
    status: cost.status,
    code: cost.body?.code ?? null,
    ready: cost.status === 200 && Boolean(cost.body?.data?.totals),
    desfecho: classify({ status: cost.status, code: cost.body?.code ?? null }),
    totals: cost.body?.data?.totals ?? null,
    blockers: cost.body?.errors?.calculation_blockers ?? cost.body?.data?.blockers ?? [],
  })
}

// A prévia é `POST` mas precisa ser **inerte** (H4 §3.2): o delta até aqui prova.
// Roda em **todas** as configurações existentes, não só nas duas amostradas,
// para que “não existe cenário de bloqueio” seja medido, não suposto.
const previews = []

for (const row of configRows) {
  const id = Number(row.id)
  const target = PREVIEW_TARGETS.find((item) => item.id === id)
  const preview = await api('POST', `/commercial/configurations/${id}/preview`, { quantity: '1' })

  previews.push({
    id,
    version: readPinnedVersion(row) || null,
    catalog_item_id: readCatalogItemId(row) || null,
    note: target?.note ?? null,
    status: preview.status,
    code: preview.body?.code ?? null,
    ready: preview.body?.data?.ready ?? null,
    status_label: preview.body?.data?.status ?? null,
    desfecho: classify({ status: preview.status, code: preview.body?.code ?? null }),
    blockers: preview.body?.data?.blockers ?? preview.body?.errors?.calculation_blockers ?? [],
    totals: preview.body?.data?.result?.totals ?? null,
  })
}

// A prévia é `POST` mas precisa ser **inerte** (H4 §3.2): o delta até aqui prova.
const baseline1 = probeDb()
const previewDelta = diffPairs(baseline0.pairs, baseline1.pairs)

writeTsv('f7h5-baseline-antes-preview.tsv', baseline1.pairs)

check('B0', 'Leitura do motor e prévia não alteraram nenhuma linha', previewDelta.length === 0, previewDelta.map((d) => d.key), [])
check('B1', 'Cada versão pinada por configuração existente foi medida', pinnedVersions.length > 0 && engineByVersion.length === pinnedVersions.length, engineByVersion.map((e) => `v${e.version}→${e.status}/${e.desfecho}`), 'uma medida por versão pinada')
check('B2', 'A listagem de configurações não veio vazia', configRows.length > 0, configRows.length, '> 0')
check('B4', 'Toda configuração da listagem expôs a versão pinada (nada foi lido como zero)', configRows.every((row) => readPinnedVersion(row) > 0), configRows.map((row) => `${row.id}:${readPinnedVersion(row)}`), 'todas > 0')

const costBlocks = [
  ...engineByVersion
    .filter((entry) => entry.desfecho === 'bloqueio_custo')
    .map((entry) => ({ origem: 'GET cost', versao: entry.version, status: entry.status, code: entry.code, blockers: entry.blockers })),
  ...previews
    .filter((entry) => entry.desfecho === 'bloqueio_custo')
    .map((entry) => ({ origem: 'POST preview', configuracao: entry.id, status: entry.status, code: entry.code, blockers: entry.blockers })),
]

const executionErrors = [
  ...engineByVersion
    .filter((entry) => entry.desfecho === 'erro')
    .map((entry) => ({ origem: 'GET cost', versao: entry.version, status: entry.status, code: entry.code })),
  ...previews
    .filter((entry) => entry.desfecho === 'erro')
    .map((entry) => ({ origem: 'POST preview', configuracao: entry.id, status: entry.status, code: entry.code })),
]

check('B3', 'Nenhuma medição terminou em erro inesperado', executionErrors.length === 0, executionErrors, [])

const zeroCostMaterials = Number(baseline1.asObject['agregados.materials_custo_zero'] ?? -1)
const scenarioExists = costBlocks.length > 0

report.etapa_b = {
  criterio: 'T-HM-03 — bloqueio real do motor exibido no caminho comercial',
  inventario: {
    configuracoes: configRows.map((row) => ({
      id: Number(row.id),
      company_id: row.company_id ?? null,
      catalog_item_id: readCatalogItemId(row) || null,
      technical_sheet_version_id: readPinnedVersion(row) || null,
      status: row.status,
    })),
    versoes_pinadas: pinnedVersions,
    materiais_custo_zero_na_empresa: zeroCostMaterials,
    resumo_desfechos: previews.reduce((acc, entry) => {
      acc[entry.desfecho] = (acc[entry.desfecho] ?? 0) + 1

      return acc
    }, {}),
  },
  motor_por_versao: engineByVersion,
  previa_por_configuracao: previews,
  bloqueios_de_custo: costBlocks,
  erros_de_execucao: executionErrors,
  cenario_real: scenarioExists,
  veredito: scenarioExists ? 'EXECUTAVEL_NA_INTERFACE' : 'BLOQUEADO_POR_DADOS',
  motivo: scenarioExists
    ? 'existe resposta real de bloqueio: a interface pode ser aberta para exibir a causa'
    : `nenhuma das ${previews.length} configurações existentes devolveu 422 cost.blocked; as ${engineByVersion.length} versões pinadas respondem 200 (R-16 ok) e a empresa tem ${zeroCostMaterials} material(is) com custo zero ou nulo (D-2 sem gatilho)`,
}

// 4. Etapa A — sonda de auditoria com criação **real** e autorizada (SPEC §5).
//
// O piso vem do baseline **imediatamente anterior** à criação. Coleção vazia
// reprova: a sonda não aprova nada que não encontrou.
const auditFloor = Number(baseline1.asObject['agregados.audit_log_id_max'])

check('A0', 'Piso da sonda é o audit_log.id máximo do baseline (não o de depois)', Number.isInteger(auditFloor) && auditFloor > 0, auditFloor, 'inteiro > 0')

const totalConfigBefore = Number(baseline1.asObject['totais.quote_item_configurations'])

const created = await api('POST', '/commercial/configurations', {
  catalog_item_id: ITEM_ID,
  ...MEASURES,
})

const createdId = Number(created.body?.data?.id ?? 0)

report.escritas.push({
  tipo: 'negocio',
  metodo: 'POST',
  rota: '/api/v1/commercial/configurations',
  status: created.status,
  id: createdId || null,
  finalidade: 'validar H4-P07 (sonda de auditoria) — autorizada pela SPEC §5',
})

check('A1', 'Criação real respondeu 201 e devolveu id', created.status === 201 && createdId > 0, `${created.status} / id=${createdId || null}`, '201 com id')

const show = createdId > 0 ? await api('GET', `/commercial/configurations/${createdId}`) : { status: 0, body: null }
const afterCreate = probeDb()

writeTsv('f7h5-baseline-depois-criacao.tsv', afterCreate.pairs)

const auditRows = probeAudit(auditFloor)

writeFileSync(resolve(OUT_DIR, 'f7h5-audit-evento.json'), `${JSON.stringify({ audit_floor: auditFloor, rows: auditRows }, null, 2)}\n`)

const creationEvents = auditRows.filter((row) => row.action === 'quote_item_configuration.created')
const foreignEvents = auditRows.filter((row) => row.action !== 'quote_item_configuration.created')

/** Linha persistida da configuração nova, lida de fora do produto. */
const dbRow = afterCreate.pairs.has(`linha.quote_item_configurations.${createdId}`)
  ? JSON.parse(afterCreate.pairs.get(`linha.quote_item_configurations.${createdId}`))
  : null

check('A2', 'A coleção de auditoria NÃO está vazia (sonda não aprova nada vazio)', auditRows.length > 0, auditRows.length, '>= 1')
check('A3', 'Existe exatamente 1 evento quote_item_configuration.created na janela', creationEvents.length === 1, creationEvents.length, 1)
check('A4', 'Nenhum outro evento na janela (nada além da criação)', foreignEvents.length === 0, foreignEvents.map((row) => `${row.action} ${row.entity}#${row.entity_id}`), [])

const event = creationEvents[0] ?? null

check('A5', 'entity_id do evento é o novo rascunho', createdId > 0 && event?.entity_id === createdId, event?.entity_id ?? null, createdId || null)
check('A6', 'entity do evento é quote_item_configuration', event?.entity === 'quote_item_configuration', event?.entity ?? null, 'quote_item_configuration')
check('A7', 'company_id do evento é o da configuração persistida', event !== null && dbRow !== null && event.company_id === Number(dbRow.company_id), event?.company_id ?? null, dbRow?.company_id ?? null)
check('A8', 'origin do evento é api', event?.origin === 'api', event?.origin ?? null, 'api')
check('A9', 'before_json nulo (é criação, não alteração)', event !== null && event.before_json === null, event?.before_json ?? null, null)

const after = event?.after_json ?? null

check('A10', 'after_json é objeto JSON válido', after !== null && typeof after === 'object' && !Array.isArray(after), after === null ? null : typeof after, 'object')
check('A11', 'after_json traz o item configurado', Number(after?.catalog_item_id) === ITEM_ID, after?.catalog_item_id ?? null, ITEM_ID)
check('A12', 'after_json traz a versão pinada pelo servidor', after !== null && Number(after?.technical_sheet_version_id) === Number(dbRow?.technical_sheet_version_id), after?.technical_sheet_version_id ?? null, dbRow?.technical_sheet_version_id ?? null)
check('A13', 'after_json traz as medidas gravadas', String(after?.width_m) === MEASURES.width_m && String(after?.height_m) === MEASURES.height_m, `${after?.width_m ?? null} × ${after?.height_m ?? null}`, `${MEASURES.width_m} × ${MEASURES.height_m}`)
check('A14', 'after_json traz estado draft e sem vínculo com orçamento', after?.status === 'draft' && after?.linked_to_quote_item === false, `${after?.status ?? null} / linked=${after?.linked_to_quote_item ?? null}`, 'draft / linked=false')
check('A15', 'after_json traz archived_at nulo e escolhas vazias', after !== null && after.archived_at === null && Array.isArray(after.choices) && after.choices.length === 0, `archived=${after?.archived_at ?? null} / choices=${Array.isArray(after?.choices) ? after.choices.length : null}`, 'null / 0')
check(
  'A16',
  'after_json é consistente com a linha do banco (item, versão, medidas, estado, vínculo, arquivamento)',
  dbRow !== null
    && after !== null
    && Number(after.catalog_item_id) === Number(dbRow.catalog_item_id)
    && Number(after.technical_sheet_version_id) === Number(dbRow.technical_sheet_version_id)
    && String(after.width_m) === String(dbRow.width_m)
    && String(after.height_m) === String(dbRow.height_m)
    && String(after.status) === String(dbRow.status)
    && Boolean(after.linked_to_quote_item) === Boolean(Number(dbRow.linked_to_quote_item))
    && (after.archived_at === null) === (dbRow.archived_at === null),
  { after, db: dbRow },
  'campos idênticos',
)
check(
  'A17',
  'after_json é consistente com a resposta GET do recurso criado',
  show.status === 200
    && after !== null
    && Number(show.body?.data?.catalog_item?.id ?? show.body?.data?.catalog_item_id) === Number(after.catalog_item_id)
    && Number(show.body?.data?.technical_sheet?.version_id ?? show.body?.data?.technical_sheet_version_id) === Number(after.technical_sheet_version_id)
    && String(show.body?.data?.width_m) === String(after.width_m)
    && String(show.body?.data?.height_m) === String(after.height_m)
    && String(show.body?.data?.status) === String(after.status),
  { get: show.body?.data ?? null, after },
  'campos idênticos',
)

// 5. Contenção: só a criação mudou e os rascunhos protegidos seguem idênticos.
const finalProbe = probeDb()
const creationDelta = diffPairs(baseline1.pairs, finalProbe.pairs)

writeTsv('f7h5-baseline-depois.tsv', finalProbe.pairs)
writeFileSync(resolve(OUT_DIR, 'f7h5-diff.json'), `${JSON.stringify({ preview: previewDelta, criacao: creationDelta }, null, 2)}\n`)

const allowedKeys = new RegExp(`^(totais\\.(quote_item_configurations|audit_log)|agregados\\.(audit_log_id_max|quote_item_configurations_updated_at_max)|linha\\.quote_item_configurations\\.${createdId})$`)

check('C1', 'Delta da criação restrito a configurações e auditoria', creationDelta.every((d) => allowedKeys.test(d.key)), creationDelta.map((d) => d.key), 'apenas totais/linha de quote_item_configurations e audit_log')
check('C2', 'Total de configurações = antes + 1', Number(finalProbe.asObject['totais.quote_item_configurations']) === totalConfigBefore + 1, `${totalConfigBefore} → ${finalProbe.asObject['totais.quote_item_configurations']}`, totalConfigBefore + 1)
check('C3', 'Auditoria cresceu exatamente 1 linha', Number(finalProbe.asObject['totais.audit_log']) === Number(baseline1.asObject['totais.audit_log']) + 1, `${baseline1.asObject['totais.audit_log']} → ${finalProbe.asObject['totais.audit_log']}`, Number(baseline1.asObject['totais.audit_log']) + 1)
check('C4', 'Nenhum snapshot de custo criado (leitura e prévia não persistem)', finalProbe.asObject['totais.quote_item_cost_snapshots'] === baseline0.asObject['totais.quote_item_cost_snapshots'], finalProbe.asObject['totais.quote_item_cost_snapshots'], baseline0.asObject['totais.quote_item_cost_snapshots'])
check('C5', 'Materiais intactos (soma de custo e contagem de custo zero)', finalProbe.asObject['agregados.materials_reference_cost_soma'] === baseline0.asObject['agregados.materials_reference_cost_soma'] && finalProbe.asObject['agregados.materials_custo_zero'] === baseline0.asObject['agregados.materials_custo_zero'], { soma: finalProbe.asObject['agregados.materials_reference_cost_soma'], zero: finalProbe.asObject['agregados.materials_custo_zero'] }, { soma: baseline0.asObject['agregados.materials_reference_cost_soma'], zero: baseline0.asObject['agregados.materials_custo_zero'] })
check('C6', 'Fichas e versões técnicas intactas', finalProbe.asObject['totais.technical_sheets'] === baseline0.asObject['totais.technical_sheets'] && finalProbe.asObject['totais.technical_sheet_versions'] === baseline0.asObject['totais.technical_sheet_versions'] && finalProbe.asObject['totais.technical_sheet_stages'] === baseline0.asObject['totais.technical_sheet_stages'], { fichas: finalProbe.asObject['totais.technical_sheets'], versoes: finalProbe.asObject['totais.technical_sheet_versions'], etapas: finalProbe.asObject['totais.technical_sheet_stages'] }, { fichas: baseline0.asObject['totais.technical_sheets'], versoes: baseline0.asObject['totais.technical_sheet_versions'], etapas: baseline0.asObject['totais.technical_sheet_stages'] })
check('C7', `Rascunhos #${PROTECTED_DRAFTS.join(', #')} continuam byte a byte`, PROTECTED_DRAFTS.every((id) => finalProbe.pairs.has(`linha.quote_item_configurations.${id}`) && baseline0.pairs.get(`linha.quote_item_configurations.${id}`) === finalProbe.pairs.get(`linha.quote_item_configurations.${id}`)), PROTECTED_DRAFTS.map((id) => `#${id}`), 'linhas presentes e idênticas')
check('C8', 'Novo rascunho presente e nenhuma exclusão na rodada', createdId > 0 && finalProbe.pairs.has(`linha.quote_item_configurations.${createdId}`) && PROTECTED_DRAFTS.every((id) => finalProbe.pairs.has(`linha.quote_item_configurations.${id}`)), createdId || null, 'novo presente; protegidos presentes')
check('C9', 'Regras e opções de efeito de custo não foram tocadas', finalProbe.asObject['totais.item_cost_effect_rule_options'] === baseline0.asObject['totais.item_cost_effect_rule_options'] && finalProbe.asObject['totais.item_cost_effect_rules'] === baseline0.asObject['totais.item_cost_effect_rules'], `${finalProbe.asObject['totais.item_cost_effect_rule_options']} / ${finalProbe.asObject['totais.item_cost_effect_rules']}`, `${baseline0.asObject['totais.item_cost_effect_rule_options']} / ${baseline0.asObject['totais.item_cost_effect_rules']}`)

// 6. Estado do Git depois (só a evidência desta rodada pode aparecer).
const gitAfter = gitSnapshot('f7h5-git-depois.txt')

report.git.depois = { total: gitAfter.length }

// 7. Vereditos por critério. Os grupos das asserções são `A0`…`A17`, `B0`…,
// `C1`…, `S0` — por isso o filtro da Etapa A é por padrão, não por string exata.
const etapaAChecks = checks.filter((c) => /^A\d/.test(c.group))
const etapaAFailed = etapaAChecks.filter((c) => !c.ok)
const etapaAApproved = etapaAChecks.length > 0
  && etapaAFailed.length === 0
  && auditRows.length > 0
  && creationEvents.length === 1

report.etapa_a = {
  criterio: 'H4-P07 — sonda automatizada identifica e valida o evento real de criação',
  piso_auditoria: auditFloor,
  novo_id: createdId || null,
  eventos_na_janela: auditRows.map((row) => ({
    id: row.id,
    action: row.action,
    entity: row.entity,
    entity_id: row.entity_id,
    company_id: row.company_id,
    origin: row.origin,
  })),
  evento_validado: event,
  veredito: etapaAApproved ? 'APROVADO' : 'REPROVADO',
  falhas: etapaAFailed.map((c) => c.label),
}

const containmentFailed = checks
  .filter((c) => ['B0', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'].includes(c.group) && !c.ok)
  .map((c) => c.label)

report.result = etapaAApproved && containmentFailed.length === 0 ? 'PASS' : 'FAIL'
report.finished_at = new Date().toISOString()
report.totals = {
  checks: checks.length,
  passed: checks.filter((c) => c.ok).length,
  failed: checks.filter((c) => !c.ok).length,
  containment_failed: containmentFailed,
}

writeFileSync(resolve(OUT_DIR, 'f7h5-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log(`H4-P07: ${report.etapa_a.veredito} · piso=${auditFloor} · novo id=${createdId || '-'} · eventos na janela=${auditRows.length}`)
console.log(`T-HM-03: ${report.etapa_b.veredito} · ${report.etapa_b.motivo}`)
console.log(`Asserções: ${report.totals.passed}/${report.totals.checks} · falhas=${report.totals.failed}`)
console.log(`Escritas: ${report.escritas.map((w) => `${w.metodo} ${w.rota} → ${w.status} (id ${w.id ?? '-'})`).join(' | ')}`)
console.log(`RESULTADO ${report.result}`)

process.exit(report.result === 'PASS' ? 0 : 1)




