/**
 * GRAF-BASE-04.R13-F4.2-B3 — sonda SOMENTE LEITURA do estado das fichas HML-R13F42-*.
 *
 * Objetivo: documentar, pela API real, o que existe hoje após a execução anterior
 * (ficha 180 `HML-R13F42-MOD` + versões 210–213 + etapas 205–207), sem escrever nada.
 *
 * Garantias:
 *  - único método não-GET é o `POST /auth/login` (autenticação, não é escrita de negócio);
 *  - nenhuma interceptação: nada é reescrito;
 *  - saída em `r13f42b-b3-probe.json` + resumo em stdout.
 */
import { writeFileSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const BASE = 'http://localhost:8090/api/v1'
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`

const REQUESTS = []
const WARNINGS = []

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))

async function call(method, path, { token, body } = {}) {
  const url = `${BASE}${path}`
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const raw = await response.text()

  let payload = null
  try {
    payload = raw ? JSON.parse(raw) : null
  } catch {
    WARNINGS.push(`resposta nao-JSON em ${method} ${path}`)
  }

  // O corpo do login nunca é registrado.
  REQUESTS.push({ method, path, status: response.status, ok: response.ok })

  return { status: response.status, ok: response.ok, payload }
}

const login = await call('POST', '/auth/login', {
  body: { email: credentials.user.email, password: credentials.password },
})

const token = login.payload?.data?.token ?? login.payload?.token
if (!token) {
  console.log(`login FALHOU: status ${login.status}`)
  process.exit(1)
}

const SHEETS = [
  { id: 180, code: 'HML-R13F42-MOD', versionId: 210, role: 'MO autorizada (secao 4.3 da Etapa A)' },
  { id: 181, code: 'HML-R13F42-MOA', versionId: 211, role: 'ficha extra criada pela execucao anterior' },
  { id: 182, code: 'HML-R13F42-MOB', versionId: 212, role: 'ficha extra criada pela execucao anterior' },
  { id: 183, code: 'HML-R13F42-MOC', versionId: 213, role: 'ficha extra criada pela execucao anterior' },
]

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE,
  readOnly: true,
  search: null,
  sheets: [],
  cost: [],
  requests: REQUESTS,
  warnings: WARNINGS,
}


const search = await call('GET', '/technical-sheets?search=HML-R13F42&per_page=50', { token })
result.search = {
  status: search.status,
  ids: (search.payload?.data ?? []).map((item) => `${item.id}:${item.code}`),
}

for (const sheet of SHEETS) {
  const show = await call('GET', `/technical-sheets/${sheet.id}`, { token })
  const detail = show.payload?.data ?? null
  const versions = (detail?.versions ?? []).map((version) => ({
    id: version.id,
    version: version.version,
    status: version.status,
    base_quantity: version.base_quantity,
    base_unit: version.base_unit,
    activated_at: version.activated_at ?? null,
    stages: (version.stages ?? []).length,
    calculation_ready: version.calculation_ready ?? null,
  }))

  const entry = {
    id: sheet.id,
    code: sheet.code,
    role: sheet.role,
    versionId: sheet.versionId,
    httpStatus: show.status,
    dbCode: detail?.code ?? null,
    catalog_item_id: detail?.catalog_item_id ?? null,
    deleted_at: detail?.deleted_at ?? null,
    versions,
    versionStructure: null,
  }
  result.sheets.push(entry)

  const version = await call('GET', `/technical-sheets/${sheet.id}/versions/${sheet.versionId}`, { token })
  const data = version.payload?.data ?? null
  const stages = (data?.stages ?? []).map((stage) => ({
    id: stage.id,
    sequence: stage.sequence,
    label: stage.label,
    productive_operation_id: stage.productive_operation_id,
    setup_cost: stage.setup_cost,
    setup_cost_mode: stage.setup_cost_mode,
    setup_cost_mode_label: stage.setup_cost_mode_label ?? null,
    setup_time_minutes: stage.setup_time_minutes,
    run_time_minutes: stage.run_time_minutes,
    resources: (stage.resources ?? []).map((resource) => ({
      productive_resource_id: resource.productive_resource_id,
      quantity: resource.quantity,
      is_primary: resource.is_primary,
      fixed_setup_cost: resource.fixed_setup_cost ?? null,
    })),
    materials: (stage.materials ?? []).map((material) => ({
      material_id: material.material_id,
      quantity: material.quantity,
      unit: material.unit,
      waste_percent: material.waste_percent,
      material_unit_factor: material.material_unit_factor ?? null,
    })),
  }))

  entry.versionStructure = {
    httpStatus: version.status,
    id: data?.id ?? null,
    status: data?.status ?? null,
    base_quantity: data?.base_quantity ?? null,
    base_unit: data?.base_unit ?? null,
    stageCount: stages.length,
    stages,
  }

  for (const quantity of ['1', '3']) {
    const cost = await call('GET', `/technical-sheets/${sheet.id}/versions/${sheet.versionId}/cost?quantity=${quantity}`, { token })
    const costData = cost.payload?.data ?? null

    result.cost.push({
      sheetId: sheet.id,
      code: sheet.code,
      versionId: sheet.versionId,
      quantity,
      httpStatus: cost.status,
      errorCode: cost.payload?.errors?.code ?? cost.payload?.code ?? null,
      message: cost.payload?.message ?? null,
      blockers: cost.payload?.errors?.calculation_blockers ?? null,
      totals: costData?.totals ?? null,
      stages: (costData?.stages ?? []).map((stage) => ({
        id: stage.id,
        sequence: stage.sequence,
        setup_cost_mode: stage.setup_cost_mode,
        setup_cost_declared: stage.setup_cost_declared ?? null,
        setup_cost_stage: stage.setup_cost_stage ?? null,
        setup_cost_resource: stage.setup_cost_resource ?? null,
        setup_cost_charged: stage.setup_cost_charged ?? null,
        subtotal: stage.subtotal ?? null,
      })),
    })
  }
}

/** Único método não-GET admitido: o login. */
const unsafe = REQUESTS.filter(
  (item) => item.method !== 'GET' && !(item.method === 'POST' && item.path === '/auth/login'),
)
result.unsafeRequests = unsafe
result.summary = {
  sheetsFound: result.search.ids,
  requests: REQUESTS.length,
  nonGet: REQUESTS.filter((item) => item.method !== 'GET').length,
  unsafeRequests: unsafe.length,
  costStatuses: result.cost.map((item) => `${item.code}@Q${item.quantity}=${item.httpStatus}`),
}

writeFileSync(`${OUT_DIR}/r13f42b-b3-probe.json`, `${JSON.stringify(result, null, 2)}\n`)

console.log('== busca HML-R13F42 ==')
console.log(JSON.stringify(result.search))
for (const sheet of result.sheets) {
  console.log(`== ficha ${sheet.id} ${sheet.code} (http ${sheet.httpStatus}) ==`)
  console.log(`  catalog_item_id=${sheet.catalog_item_id} deleted_at=${sheet.deleted_at}`)
  console.log(`  versoes: ${JSON.stringify(sheet.versions)}`)
  console.log(`  versao ${sheet.versionId}: status=${sheet.versionStructure?.status} etapas=${sheet.versionStructure?.stageCount}`)
  for (const stage of sheet.versionStructure?.stages ?? []) {
    console.log(
      `    e${stage.id} seq=${stage.sequence} op=${stage.productive_operation_id} mode=${stage.setup_cost_mode} setup=${stage.setup_cost} prep=${stage.setup_time_minutes} exec=${stage.run_time_minutes}`,
    )
    console.log(`      rec=${JSON.stringify(stage.resources)}`)
    console.log(`      mat=${JSON.stringify(stage.materials)}`)
  }
}
console.log('== custo ==')
for (const item of result.cost) {
  console.log(
    `${item.code} Q=${item.quantity} http=${item.httpStatus} total=${item.totals?.total ?? '-'} setup_stage=${item.totals?.setup_stage ?? '-'} setup_resource=${item.totals?.setup_resource ?? '-'} erro=${item.errorCode ?? '-'} blockers=${JSON.stringify(item.blockers ?? null)}`,
  )
}
console.log('== higiene ==')
console.log(
  JSON.stringify({ requests: result.summary.requests, nonGet: result.summary.nonGet, unsafe: unsafe.length, warnings: WARNINGS }),
)
