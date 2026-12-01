/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B: sonda de LEITURA para montar a ficha MO.
 *
 * Copia do ambiente real (nada é escrito): catálogo, operações disponíveis e o
 * detalhe da ficha 31 (f31/v36), usada como molde dos payloads de etapa,
 * material e recurso que a tela envia.
 *
 * Execução: node r13f42b-probe-mo.mjs
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startDriver, OUT_DIR, BASE_URL } from './r13f42b-lib.mjs'

const driver = await startDriver({ port: 9404, tag: 'r13f42b-probe-mo' })

try {
  await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  const get = async (path) => {
    const response = await fetch(`${BASE_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })

    return { status: response.status, body: await response.json().catch(() => null) }
  }

  const sheet = await get('/technical-sheets/31')
  const version = await get('/technical-sheets/31/versions/36')
  const options = await get('/technical-sheets/options')
  const catalog = await get('/catalog/items?per_page=5')
  const materials = await get('/materials?per_page=3')

  const payload = {
    sheetStatus: sheet.status,
    sheet: sheet.body?.data ?? null,
    versionStatus: version.status,
    version: version.body?.data ?? null,
    optionsStatus: options.status,
    options: options.body?.data ?? null,
    catalogStatus: catalog.status,
    catalog: catalog.body?.data ?? null,
    materialsStatus: materials.status,
    materials: materials.body?.data ?? null,
  }

  writeFileSync(join(OUT_DIR, 'r13f42b-probe-mo.json'), `${JSON.stringify(payload, null, 2)}\n`)

  const detail = payload.sheet ?? {}
  const full = payload.version ?? {}
  const activeVersion = (detail.versions ?? []).find((item) => item.status === 'active')

  console.log(JSON.stringify({
    sheetStatus: payload.sheetStatus,
    versionStatus: payload.versionStatus,
    catalogItem: detail.catalog_item_id ?? null,
    versions: (detail.versions ?? []).map((item) => `${item.version}:${item.status}`),
    activeVersion: activeVersion?.version ?? null,
    versionStatusField: full.status ?? null,
    stages: (full.stages ?? []).map((stage) => ({
      id: stage.id,
      sequence: stage.sequence,
      operation: stage.productive_operation_id ?? stage.operation_id ?? null,
      setupCost: stage.setup_cost,
      mode: stage.setup_cost_mode,
      setupTime: stage.setup_time_minutes,
      runTime: stage.run_time_minutes,
      resources: (stage.resources ?? []).map((r) => ({ id: r.productive_resource_id, qty: r.quantity })),
      materials: (stage.materials ?? []).map((m) => ({ id: m.material_id, qty: m.quantity, unit: m.unit, mode: m.consumption_mode })),
    })),
    optionsKeys: Object.keys(payload.options ?? {}),
  }, null, 2))
} finally {
  await driver.close()
}
