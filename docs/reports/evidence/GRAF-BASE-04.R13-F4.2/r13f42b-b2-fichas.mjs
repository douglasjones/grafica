/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B2: o D-2 saiu do caminho?
 *
 * Depois de M1..M4 (custos de material > 0), as 5 fichas 04.B precisam **sair do
 * 422 `cost.blocked`** e devolver, pela tela da Visão geral e pela API, os
 * valores da seção 6.1 da Etapa A (`r13f42-expected.json`, estado **sem** R1:
 * parcela de recurso = 0,00). Nenhuma escrita: só GET + clique em “Calcular”.
 *
 * Execução: node r13f42b-b2-fichas.mjs > r13f42b-b2.log 2>&1
 */
import { startDriver, dec, decEqual, sleep, BASE_URL } from './r13f42b-lib.mjs'

/** Valores esperados (Etapa A §6.1, estado A: `fixed_setup_cost` = 0,0000). */
const SHEETS = [
  {
    key: 'S1',
    sheet: 31,
    version: 36,
    title: 'f31/v36 · placa ACM 3 mm · base 1 m²',
    cases: [
      { q: '1', batches: '1', total: '302.7803', unit: '302.780292', materials: '206.6636', time: '56.1167', setup: '40.0000', stage: '40.0000', resource: '0.0000' },
      { q: '2', batches: '2', total: '605.5606', unit: '302.780292', materials: '413.3273', time: '112.2333', setup: '80.0000', stage: '80.0000', resource: '0.0000' },
    ],
  },
  {
    key: 'S2',
    sheet: 32,
    version: 37,
    title: 'f32/v37 · letreiro em LED · base 1 un',
    cases: [
      { q: '1', batches: '1', total: '456.5600', unit: '456.560000', materials: '156.0600', time: '240.5000', setup: '60.0000', stage: '60.0000', resource: '0.0000' },
      { q: '2', batches: '2', total: '913.1200', unit: '456.560000', materials: '312.1200', time: '481.0000', setup: '120.0000', stage: '120.0000', resource: '0.0000' },
    ],
  },
  {
    key: 'S3',
    sheet: 33,
    version: 38,
    title: 'f33/v38 · adesivação veicular · base 1 un',
    cases: [
      { q: '1', batches: '1', total: '580.6447', unit: '580.644667', materials: '273.0780', time: '272.5667', setup: '35.0000', stage: '35.0000', resource: '0.0000' },
      { q: '2', batches: '2', total: '1161.2893', unit: '580.644667', materials: '546.1560', time: '545.1333', setup: '70.0000', stage: '70.0000', resource: '0.0000' },
    ],
  },
  {
    key: 'S4',
    sheet: 30,
    version: 35,
    title: 'f30/v35 · cartão de visita · base 1 milheiro',
    cases: [
      { q: '1', batches: '1', total: '123.4678', unit: '123.467767', materials: '24.1741', time: '64.2937', setup: '35.0000', stage: '35.0000', resource: '0.0000' },
      { q: '2', batches: '2', total: '246.9355', unit: '123.467767', materials: '48.3482', time: '128.5873', setup: '70.0000', stage: '70.0000', resource: '0.0000' },
    ],
  },
  {
    key: 'S5',
    sheet: 28,
    version: 32,
    title: 'f28/v32 · ficha 04.B · base 1.000 un',
    cases: [
      { q: '1000', batches: '1', total: '73596.3833', unit: '73.596383', materials: '67061.3500', time: '6509.5333', setup: '25.5000', stage: '25.5000', resource: '0.0000' },
      { q: '2000', batches: '2', total: '147192.7667', unit: '73.596383', materials: '134122.7000', time: '13019.0667', setup: '51.0000', stage: '51.0000', resource: '0.0000' },
    ],
  },
]

const driver = await startDriver({ port: 9403, tag: 'r13f42b-b2' })
const results = {}
let aborted = null

try {
  const login = await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  driver.record('B2-LOGIN', 'Login real na aplicação', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token da própria sessão disponível para GET', ok: typeof token === 'string' && token.length > 20 },
  ])

  const apiCost = async (sheet, version, quantity) => {
    const response = await fetch(
      `${BASE_URL}/api/v1/technical-sheets/${sheet}/versions/${version}/cost?quantity=${encodeURIComponent(quantity)}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    )

    return { status: response.status, body: await response.json().catch(() => null) }
  }

  for (const sheet of SHEETS) {
    driver.setStep(`B2-${sheet.key}`)

    await driver.navigate(
      `/fichas-tecnicas/${sheet.sheet}?tab=visao-geral`,
      "!!document.querySelector('#cost-quantity')",
      { settle: 1200 },
    )

    results[sheet.key] = { title: sheet.title, cases: [], apiErrorsSeen: [] }

    for (const item of sheet.cases) {
      await driver.setInput('#cost-quantity', item.q)
      await driver.click('#cost-calculate')

      const synced = await driver.waitUntil(`(() => {
        const el = document.querySelector('#cost-quantity-result');
        if (!el) return false;
        // A tela mostra "1.000 Unidade (un)": ponto é milhar, então normaliza
        // antes de comparar com a quantidade pedida.
        const head = String(el.textContent || '').trim().split(/\\s+/)[0] || '';
        const value = Number(head.replace(/\\./g, '').replace(',', '.'));
        return value === ${Number(item.q)};
      })()`, { timeout: 30000 })

      await sleep(400)

      const ui = {
        total: await driver.textOf('#cost-total'),
        unit: await driver.textOf('#cost-unit'),
        setup: await driver.textOf('#cost-setup-total'),
        setupStage: await driver.textOf('#cost-setup-stage'),
        setupResource: await driver.textOf('#cost-setup-resource'),
        batches: await driver.textOf('#cost-setup-batches'),
        quantity: await driver.textOf('#cost-quantity-result'),
        errorCount: await driver.countOf('#cost-error'),
        errorText: await driver.textOf('#cost-error'),
        blockers: await driver.countOf('#cost-blockers'),
      }

      const api = await apiCost(sheet.sheet, sheet.version, item.q)
      const data = api.body?.data ?? {}
      const totals = data.totals ?? {}

      await driver.shot(`b2-${sheet.key.toLowerCase()}-q${item.q}`)

      results[sheet.key].cases.push({
        quantity: item.q,
        ui,
        api: {
          status: api.status,
          total: totals.total ?? null,
          unit: totals.unit_cost ?? null,
          materials: totals.materials ?? null,
          time: totals.time ?? null,
          setup: totals.setup ?? null,
          setupStage: totals.setup_stage ?? null,
          setupResource: totals.setup_resource ?? null,
          batches: data.setup_batches ?? null,
        },
        synced,
      })

      driver.record(`${sheet.key}-q${item.q}`, `${sheet.title} · ${item.q} — esperado ${item.total}`, [
        { label: 'painel sincronizou na quantidade pedida', ok: synced === true, actual: ui.quantity },
        { label: 'painel sem erro 422 de D-2', ok: ui.errorCount === 0, actual: ui.errorText, expected: null },
        { label: 'painel sem lista de pendências', ok: ui.blockers === 0, actual: ui.blockers, expected: 0 },
        { label: 'UI · custo total', ok: decEqual(ui.total, item.total), actual: dec(ui.total), expected: item.total },
        { label: 'UI · custo unitário', ok: decEqual(ui.unit, item.unit), actual: dec(ui.unit), expected: item.unit },
        { label: 'UI · preparação cobrada (etapa)', ok: decEqual(ui.setupStage, item.stage), actual: dec(ui.setupStage), expected: item.stage },
        { label: 'UI · preparação dos recursos (0,00 sem R1)', ok: decEqual(ui.setupResource, item.resource), actual: dec(ui.setupResource), expected: item.resource },
        { label: 'UI · preparação total', ok: decEqual(ui.setup, item.setup), actual: dec(ui.setup), expected: item.setup },
        { label: 'UI · lotes de preparação', ok: String(ui.batches).trim() === item.batches, actual: ui.batches, expected: item.batches },
        { label: 'API · 200', ok: api.status === 200, actual: api.status, expected: 200 },
        { label: 'API · total', ok: decEqual(totals.total, item.total), actual: totals.total, expected: item.total },
        { label: 'API · materiais', ok: decEqual(totals.materials, item.materials), actual: totals.materials, expected: item.materials },
        { label: 'API · tempo de máquina', ok: decEqual(totals.time, item.time), actual: totals.time, expected: item.time },
        { label: 'API · preparação da etapa', ok: decEqual(totals.setup_stage, item.stage), actual: totals.setup_stage, expected: item.stage },
        { label: 'API · preparação dos recursos', ok: decEqual(totals.setup_resource, item.resource), actual: totals.setup_resource, expected: item.resource },
        { label: 'API · lotes', ok: String(data.setup_batches) === item.batches, actual: data.setup_batches, expected: item.batches },
        { label: 'UI e API concordam no total', ok: decEqual(ui.total, totals.total), actual: dec(ui.total), expected: totals.total },
      ])
    }
  }

  // --- Síntese da seção B2 ---------------------------------------------------
  const flat = Object.values(results).flatMap((entry) => entry.cases)

  driver.record('B2-SINTESE', 'As 5 fichas 04.B saíram do 422 do D-2', [
    {
      label: 'cinco fichas medidas (10 cálculos: 1× e 2× o lote base)',
      ok: flat.length === 10,
      actual: flat.length,
      expected: 10,
    },
    {
      label: 'nenhum cálculo bloqueado por D-2',
      ok: flat.every((item) => item.ui.errorCount === 0 && item.ui.blockers === 0),
      actual: flat.filter((item) => item.ui.errorCount > 0 || item.ui.blockers > 0).length,
      expected: 0,
    },
    {
      label: 'todos os GET /cost responderam 200',
      ok: flat.every((item) => item.api.status === 200),
      actual: flat.map((item) => item.api.status).join(','),
      expected: '200 x10',
    },
    {
      label: 'preparação dos recursos ainda não cobra nada (R1 pendente)',
      ok: flat.every((item) => Number(dec(item.api.setupResource)) === 0),
      actual: flat.map((item) => item.api.setupResource).join(' | '),
      expected: '0,0000 em todos',
    },
    {
      label: 'preparação dobra ao dobrar os lotes em todas as fichas',
      ok: Object.values(results).every((entry) => {
        const [first, second] = entry.cases

        return Number(dec(second.api.setup)) === Number(dec(first.api.setup)) * 2
      }),
      actual: Object.values(results)
        .map((entry) => `${dec(entry.cases[0].api.setup)}→${dec(entry.cases[1].api.setup)}`)
        .join(' '),
      expected: 'cada ficha com o dobro',
    },
  ])

  const unsafe = driver.state.writes.filter(
    (item) => !item.url.includes('/auth/login'),
  )

  driver.record('B2-NAO-ESCRITA', 'B2 é somente leitura', [
    {
      label: 'nenhum método não seguro fora do login',
      ok: unsafe.length === 0,
      actual: unsafe.map((item) => `${item.method} ${item.url} -> ${item.status}`).join(' | '),
      expected: null,
    },
    {
      label: 'erros de API inesperados',
      ok: driver.state.apiErrors.length === 0,
      actual: driver.state.apiErrors.map((item) => `${item.status} ${item.url}`).join(' | '),
      expected: 0,
    },
  ])

  driver.finish('r13f42b-b2.json', {
    sheets: results,
    overview: flat.map((item) => ({
      quantity: item.quantity,
      uiTotal: item.ui.total,
      apiTotal: item.api.total,
      uiSetup: item.ui.setup,
      batches: item.ui.batches,
    })),
  })

  console.log('\n=== B2 · painel × API ===')
  for (const [key, entry] of Object.entries(results)) {
    for (const item of entry.cases) {
      console.log(
        `${key} q=${item.quantity} · UI ${item.ui.total} · API ${item.api.total}` +
          ` · lotes ${item.ui.batches} · preparação ${item.ui.setup}` +
          ` (etapa ${item.ui.setupStage} / recursos ${item.ui.setupResource})`,
      )
    }
  }
} catch (error) {
  aborted = error

  console.error('B2 abortado:', error)
  driver.record('B2-ABORTO', 'Roteiro interrompido', [
    { label: 'erro durante a execução', ok: false, actual: String(error && error.message) },
  ])
  driver.finish('r13f42b-b2.json', { sheets: results, aborted: String(error && error.message) })
} finally {
  await driver.close()
}

if (aborted) process.exitCode = 1
