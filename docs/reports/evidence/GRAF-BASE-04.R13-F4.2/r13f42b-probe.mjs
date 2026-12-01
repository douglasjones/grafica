/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B: sonda SOMENTE LEITURA da API real.
 *
 * Não escreve nada: `POST` apenas em `/auth/login` (autenticação) e `GET` no
 * resto. Serve para confirmar, antes da primeira escrita autorizada:
 *  - que a sessão e o contexto de empresa respondem;
 *  - a identidade e os valores atuais dos 5 registros que serão alterados;
 *  - que as 5 versões ativas continuam bloqueadas por D-2 (422);
 *  - que a ficha MO ainda não existe;
 *  - as opções do formulário (item de catálogo 4, operação 5, material 3,
 *    recurso 1) usadas pela ficha de homologação.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const BASE = 'http://localhost:8090/api/v1'
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const creds = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))

const SAFE_METHODS = new Set(['GET'])
const WRITES = []

async function request(method, path, { token, body } = {}) {
  if (!SAFE_METHODS.has(method) && path !== '/auth/login') {
    WRITES.push(`${method} ${path}`)
  }

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  const text = await response.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { json = { raw: text.slice(0, 400) } }

  return { status: response.status, body: json }
}

const login = await request('POST', '/auth/login', {
  body: { email: creds.user.email, password: creds.password },
})
if (login.status !== 200 || !login.body?.data?.token) {
  console.error('FALHA no login:', login.status, JSON.stringify(login.body).slice(0, 400))
  process.exit(10)
}
const token = login.body.data.token
const company = login.body.data.company ?? creds.company

const report = { generatedAt: new Date().toISOString(), company: { id: company?.id, name: company?.name }, materials: [], resources: [], sheets: [], costBefore: [], options: null, moSearch: null }

for (const id of [2, 3, 4, 5]) {
  const res = await request('GET', `/materials/${id}`, { token })
  const d = res.body?.data ?? {}
  report.materials.push({
    id,
    status: res.status,
    code: d.code,
    name: d.name,
    unit: d.unit,
    type: d.type,
    material_category_id: d.material_category_id,
    reference_cost: d.reference_cost,
    cost_updated_at: d.cost_updated_at,
  })
}

for (const id of [1, 9]) {
  const res = await request('GET', `/productive-resources/${id}`, { token })
  const d = res.body?.data ?? {}
  report.resources.push({
    id,
    status: res.status,
    code: d.code,
    name: d.name,
    hourly_cost: d.hourly_cost,
    fixed_setup_cost: d.fixed_setup_cost,
    setup_time_minutes: d.setup_time_minutes,
    capacity_review_required: d.capacity_review_required,
    status_label: d.status_label ?? d.status,
  })
}

for (const [sheet, version] of [[31, 36], [32, 37], [33, 38], [30, 35], [28, 32]]) {
  const res = await request('GET', `/technical-sheets/${sheet}`, { token })
  const d = res.body?.data ?? {}
  const v = (d.versions ?? []).find((item) => Number(item.id) === version) ?? null
  report.sheets.push({
    sheet,
    version,
    status: res.status,
    code: d.code,
    name: d.name,
    base_quantity: v?.base_quantity,
    base_unit: v?.base_unit,
    version_status: v?.status,
    stages: (v?.stages ?? []).map((s) => ({ id: s.id, setup_cost: s.setup_cost, setup_cost_mode: s.setup_cost_mode })),
  })

  const cost = await request(
    'GET',
    `/technical-sheets/${sheet}/versions/${version}/cost?quantity=${encodeURIComponent(v?.base_quantity ?? '1')}`,
    { token },
  )
  report.costBefore.push({
    sheet,
    version,
    status: cost.status,
    message: cost.body?.message ?? null,
    blockers: (cost.body?.calculation_blockers ?? []).map((b) => b.code),
    total: cost.body?.data?.totals?.total ?? null,
  })
}

const options = await request('GET', '/technical-sheets/options', { token })
const o = options.body?.data ?? options.body ?? {}
report.options = {
  status: options.status,
  catalog_items: (o.items ?? []).map((i) => ({ id: i.id, code: i.code, name: i.name, base_unit: i.base_unit ?? i.default_base_unit })),
  operations: (o.operations ?? []).map((i) => ({ id: i.id, code: i.code, name: i.name, is_active: i.is_active })),
  materials: (o.materials ?? []).map((i) => ({ id: i.id, code: i.code, unit: i.unit, reference_cost: i.reference_cost })),
  resources: (o.resources ?? []).map((i) => ({ id: i.id, code: i.code, hourly_cost: i.hourly_cost, fixed_setup_cost: i.fixed_setup_cost })),
  setup_cost_modes: (o.setup_cost_modes ?? []).map((i) => ({ value: i.value ?? i.code, label: i.label })),
}

const list = await request('GET', '/technical-sheets?per_page=100', { token })
report.moSearch = {
  status: list.status,
  total: list.body?.meta?.total ?? (list.body?.data ?? []).length,
  codes: (list.body?.data ?? []).map((s) => `${s.id}:${s.code}`),
  moExists: (list.body?.data ?? []).some((s) => String(s.code).includes('R13F42') || String(s.name ?? '').includes('R13F42')),
}

report.unsafeMethodsOutsideLogin = WRITES
writeFileSync(join(OUT_DIR, 'r13f42b-probe.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))
