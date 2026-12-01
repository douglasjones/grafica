/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B3b: **confirmação somente leitura** da R1.
 *
 * O `r13f42b-b3-recurso.mjs` já aplicou a escrita autorizada (recurso 1 →
 * `fixed_setup_cost` = 22,7500). Este roteiro **não escreve nada**: ele relê o
 * estado final pela tela/API e refaz as 10 medições das fichas 04.B com a
 * expectativa corrigida (`resources.per_batch` é o valor **por lote**;
 * `resources.amount` é o acumulado de lotes, igual a `not_charged_total`).
 *
 * Execução: node r13f42b-b3b-confirmacao.mjs > r13f42b-b3b.log 2>&1
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { startDriver, dec, decEqual, sleep, OUT_DIR, BASE_URL } from './r13f42b-lib.mjs'

const TODAY = new Date().toISOString().slice(0, 10)

/** Dinheiro de 4 casas da Etapa A → texto pt-BR da tela (mín. 2 casas). */
const formatPtBR = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
}).format(Number(value))

const RESOURCE = {
  id: 1,
  code: 'HML-BASE02',
  hourly: '192.4000',
  perLot: '22.7500',
  historyCosts: '2.3470',
}

/** Etapa A §6.2 (estado B: `fixed_setup_cost` = 22,7500). */
const SHEETS = [
  {
    key: 'S1',
    sheet: 31,
    version: 36,
    title: 'f31/v36 · placa ACM 3 mm',
    cases: [
      { q: '1', total: '302.7803', setup: '40.0000', notCharged: '22.7500', batches: '1' },
      { q: '2', total: '605.5606', setup: '80.0000', notCharged: '45.5000', batches: '2' },
    ],
  },
  {
    key: 'S2',
    sheet: 32,
    version: 37,
    title: 'f32/v37 · letreiro em LED',
    cases: [
      { q: '1', total: '456.5600', setup: '60.0000', notCharged: '22.7500', batches: '1' },
      { q: '2', total: '913.1200', setup: '120.0000', notCharged: '45.5000', batches: '2' },
    ],
  },
  {
    key: 'S3',
    sheet: 33,
    version: 38,
    title: 'f33/v38 · adesivação veicular',
    cases: [
      { q: '1', total: '580.6447', setup: '35.0000', notCharged: '22.7500', batches: '1' },
      { q: '2', total: '1161.2893', setup: '70.0000', notCharged: '45.5000', batches: '2' },
    ],
  },
  {
    key: 'S4',
    sheet: 30,
    version: 35,
    title: 'f30/v35 · cartão de visita',
    cases: [
      { q: '1', total: '123.4678', setup: '35.0000', notCharged: '22.7500', batches: '1' },
      { q: '2', total: '246.9355', setup: '70.0000', notCharged: '45.5000', batches: '2' },
    ],
  },
  {
    key: 'S5',
    sheet: 28,
    version: 32,
    title: 'f28/v32 · ficha 04.B (base 1.000 un)',
    cases: [
      { q: '1000', total: '73596.3833', setup: '25.5000', notCharged: '22.7500', batches: '1' },
      { q: '2000', total: '147192.7667', setup: '51.0000', notCharged: '45.5000', batches: '2' },
    ],
  },
]


const driver = await startDriver({ port: 9406, tag: 'r13f42b-b3b' })
const results = { resource: {}, sheets: {} }
let aborted = null

try {
  const login = await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  const getJson = async (path) => {
    const response = await fetch(`${BASE_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })

    return { status: response.status, body: await response.json().catch(() => null) }
  }

  const apiCost = (sheet, version, quantity) => getJson(
    `/technical-sheets/${sheet}/versions/${version}/cost?quantity=${encodeURIComponent(quantity)}`,
  )

  driver.record('B3b-LOGIN', 'Login real e sessão de leitura', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token disponível para leitura direta da API', ok: typeof token === 'string' && token.length > 20 },
  ])

  // --- Recurso 1: estado final da R1 ---------------------------------------
  driver.setStep('B3b-RECURSO')

  const resourceApi = await getJson(`/productive-resources/${RESOURCE.id}`)
  const resourceData = resourceApi.body?.data ?? {}

  await driver.navigate('/recursos-produtivos/1', "!!document.querySelector('#fixed_setup_cost')", { settle: 1200 })

  const resourceUi = {
    code: String(await driver.valueOf('#code')).trim(),
    hourly: await driver.valueOf('#hourly_cost'),
    setup: await driver.valueOf('#fixed_setup_cost'),
    date: await driver.valueOf('#cost_updated_at'),
  }

  await driver.shot('b3b-recurso-estado-final')

  await driver.navigate(
    '/recursos-produtivos/1/custos',
    "!document.body.innerText.includes('Carregando histórico de custo')",
    { settle: 1500 },
  )

  const history = {
    rows: await driver.countOf('.table-card tbody tr'),
    first: await driver.textOf('.table-card tbody tr'),
  }

  await driver.shot('b3b-recurso-historico')

  // O aviso da lista vive no `?status=updated`; visitar a rota é leitura pura.
  await driver.navigate('/recursos-produtivos?status=updated', "!!document.querySelector('.table-card')", { settle: 1500 })

  const banner = await driver.textOf('.alert-success')
  const bannerPath = await driver.evaluate('location.pathname')

  await driver.shot('b3b-lista-aviso')

  results.resource = {
    api: {
      status: resourceApi.status,
      hourly: resourceData.hourly_cost ?? null,
      setup: resourceData.fixed_setup_cost ?? null,
      updatedAt: resourceData.cost_updated_at ?? null,
    },
    ui: resourceUi,
    history,
    banner,
    bannerPath,
  }

  driver.record('B3b-RECURSO', 'Recurso 1 mantém preparação de R$ 22,75 por lote', [
    { label: 'GET do recurso respondeu 200', ok: resourceApi.status === 200, actual: resourceApi.status, expected: 200 },
    { label: 'API · fixed_setup_cost = 22,7500', ok: decEqual(resourceData.fixed_setup_cost, RESOURCE.perLot), actual: resourceData.fixed_setup_cost, expected: RESOURCE.perLot },
    { label: 'API · hourly_cost preservado em 192,4000', ok: decEqual(resourceData.hourly_cost, RESOURCE.hourly), actual: resourceData.hourly_cost, expected: RESOURCE.hourly },
    { label: 'API · vigência do custo é a data da R1', ok: String(resourceData.cost_updated_at ?? '').slice(0, 10) === TODAY, actual: resourceData.cost_updated_at, expected: TODAY },
    { label: 'tela · código do recurso', ok: resourceUi.code === RESOURCE.code, actual: resourceUi.code, expected: RESOURCE.code },
    { label: 'tela · preparação 22,75', ok: decEqual(resourceUi.setup, RESOURCE.perLot), actual: resourceUi.setup, expected: RESOURCE.perLot },
    { label: 'tela · custo/hora 192,4000', ok: decEqual(resourceUi.hourly, RESOURCE.hourly), actual: resourceUi.hourly, expected: RESOURCE.hourly },
    { label: 'tela · data exibida é hoje', ok: String(resourceUi.date).slice(0, 10) === TODAY, actual: resourceUi.date, expected: TODAY },
    { label: 'histórico tem ao menos 1 linha', ok: Number(history.rows) >= 1, actual: history.rows },
    { label: 'histórico registra a preparação fixa', ok: String(history.first ?? '').includes('22,75'), actual: history.first },
    {
      label: 'aviso da lista é o texto do produto',
      ok: String(banner ?? '').includes('Recurso produtivo atualizado com sucesso.'),
      actual: banner,
      expected: 'Recurso produtivo atualizado com sucesso.',
    },
    { label: 'a lista limpou o parâmetro da URL', ok: bannerPath === '/recursos-produtivos', actual: bannerPath, expected: '/recursos-produtivos' },
  ])

  // --- Fichas 04.B: a R1 não muda total e preparação cobrada -----------------
  const baseline = JSON.parse(readFileSync(join(OUT_DIR, 'r13f42b-b2.json'), 'utf8'))
  const previousTotals = new Map()

  for (const [key, entry] of Object.entries(baseline.sheets ?? {})) {
    for (const item of entry.cases ?? []) {
      previousTotals.set(`${key}:${item.quantity}`, { total: item.api.total, setup: item.api.setup })
    }
  }

  for (const sheet of SHEETS) {
    driver.setStep(`B3b-${sheet.key}`)

    await driver.navigate(
      `/fichas-tecnicas/${sheet.sheet}?tab=visao-geral`,
      "!!document.querySelector('#cost-quantity')",
      { settle: 1500 },
    )

    results.sheets[sheet.key] = { title: sheet.title, cases: [] }

    for (const item of sheet.cases) {
      await driver.setInput('#cost-quantity', item.q)
      await driver.click('#cost-calculate')

      const synced = await driver.waitUntil(`(() => {
        const el = document.querySelector('#cost-quantity-result');
        if (!el) return false;
        // \"1.000 Unidade (un)\": ponto é milhar, normaliza antes de comparar.
        const head = String(el.textContent || '').trim().split(/\\s+/)[0] || '';
        return Number(head.replace(/\\./g, '').replace(',', '.')) === ${Number(item.q)};
      })()`, { timeout: 30000 })

      await sleep(400)

      const ui = {
        total: await driver.textOf('#cost-total'),
        setup: await driver.textOf('#cost-setup-total'),
        setupStage: await driver.textOf('#cost-setup-stage'),
        setupResource: await driver.textOf('#cost-setup-resource'),
        batches: await driver.textOf('#cost-setup-batches'),
        breakdownRows: await driver.countOf('#cost-setup-breakdown tbody tr'),
        breakdownText: await driver.textOf('#cost-setup-breakdown table tbody'),
        informativeNote: await driver.countOf('#cost-setup-informative-note'),
        errorCount: await driver.countOf('#cost-error'),
        blockers: await driver.countOf('#cost-blockers'),
      }

      const api = await apiCost(sheet.sheet, sheet.version, item.q)
      const data = api.body?.data ?? {}
      const totals = data.totals ?? {}
      const stage = (data.stages ?? [])[0] ?? {}
      const breakdown = stage.setup_breakdown ?? {}
      const parcel = breakdown.resources ?? {}
      const before = previousTotals.get(`${sheet.key}:${item.q}`) ?? { total: null, setup: null }
      const breakdownText = String(ui.breakdownText ?? '')

      await driver.shot(`b3b-${sheet.key.toLowerCase()}-q${item.q}`)

      results.sheets[sheet.key].cases.push({
        quantity: item.q,
        ui,
        api: {
          status: api.status,
          total: totals.total ?? null,
          setup: totals.setup ?? null,
          setupStage: totals.setup_stage ?? null,
          setupResource: totals.setup_resource ?? null,
          batches: data.setup_batches ?? null,
          perBatch: parcel.per_batch ?? null,
          amount: parcel.amount ?? null,
          charged: parcel.charged ?? null,
          count: parcel.count ?? null,
          notChargedTotal: breakdown.not_charged_total ?? null,
        },
        before,
        synced,
      })

      driver.record(`${sheet.key}-q${item.q}`, `${sheet.title} · ${item.q} — número da Etapa A mantido com R1 vigente`, [
        { label: 'painel sincronizou na quantidade pedida', ok: synced === true },
        { label: 'painel sem erro de cálculo', ok: ui.errorCount === 0, actual: ui.errorCount, expected: 0 },
        { label: 'painel sem pendências de cadastro', ok: ui.blockers === 0, actual: ui.blockers, expected: 0 },
        { label: 'API respondeu 200', ok: api.status === 200, actual: api.status, expected: 200 },
        { label: 'UI · total = Etapa A', ok: decEqual(ui.total, item.total), actual: dec(ui.total), expected: item.total },
        { label: 'API · total = Etapa A', ok: decEqual(totals.total, item.total), actual: totals.total, expected: item.total },
        { label: 'API · total idêntico ao de antes da R1', ok: decEqual(totals.total, before.total), actual: totals.total, expected: before.total },
        { label: 'UI · preparação cobrada = Etapa A', ok: decEqual(ui.setup, item.setup), actual: dec(ui.setup), expected: item.setup },
        { label: 'API · preparação cobrada = Etapa A', ok: decEqual(totals.setup, item.setup), actual: totals.setup, expected: item.setup },
        { label: 'API · preparação igual à de antes da R1', ok: decEqual(totals.setup, before.setup), actual: totals.setup, expected: before.setup },
        { label: 'UI · preparação dos recursos não cobrada', ok: decEqual(ui.setupResource, '0'), actual: dec(ui.setupResource), expected: '0.0000' },
        { label: 'API · totals.setup_resource = 0', ok: decEqual(totals.setup_resource, '0'), actual: totals.setup_resource, expected: '0.0000' },
        { label: 'API · sem dupla cobrança (setup = etapa)', ok: decEqual(totals.setup, totals.setup_stage), actual: totals.setup, expected: totals.setup_stage },
        { label: 'API · parcela de recurso por lote = 22,7500', ok: decEqual(parcel.per_batch, RESOURCE.perLot), actual: parcel.per_batch, expected: RESOURCE.perLot },
        { label: 'API · parcela de recurso acumulada = fora do total', ok: decEqual(parcel.amount, item.notCharged), actual: parcel.amount, expected: item.notCharged },
        { label: 'API · parcela de recurso marcada como não cobrada', ok: parcel.charged === false, actual: parcel.charged, expected: false },
        { label: 'API · recursos contados na etapa', ok: Number(parcel.count) >= 1, actual: parcel.count },
        { label: 'UI · lotes de preparação', ok: String(ui.batches).trim() === item.batches, actual: ui.batches, expected: item.batches },
        { label: 'UI · decomposição com 1 etapa', ok: Number(ui.breakdownRows) === 1, actual: ui.breakdownRows, expected: 1 },
        { label: 'UI · selo Informativo na tabela', ok: breakdownText.includes('Informativo'), actual: breakdownText.slice(0, 120) },
        { label: 'UI · R$ 22,75 por lote na tabela', ok: breakdownText.includes('R$ 22,75'), actual: breakdownText.slice(0, 120) },
        { label: 'UI · valor fora do total na tabela', ok: breakdownText.includes(`R$ ${formatPtBR(item.notCharged)}`), actual: formatPtBR(item.notCharged) },
        { label: 'UI · aviso de parcela informativa visível', ok: Number(ui.informativeNote) === 1, actual: ui.informativeNote, expected: 1 },
        { label: 'UI e API concordam no total', ok: decEqual(ui.total, totals.total), actual: dec(ui.total), expected: totals.total },
      ])
    }
  }

  // --- Fechamento: roteiro de leitura ---------------------------------------
  const writes = driver.state.writes.filter((item) => !item.url.includes('/auth/login'))

  driver.record('B3b-LEITURA', 'Confirmação sem nenhuma escrita de negócio', [
    { label: 'nenhuma escrita fora do login', ok: writes.length === 0, actual: writes.map((item) => `${item.method} ${item.url}`).join(' | '), expected: 0 },
    { label: 'nenhum erro de API', ok: driver.state.apiErrors.length === 0, actual: driver.state.apiErrors.map((item) => `${item.status} ${item.url}`).join(' | '), expected: 0 },
    { label: 'nenhum erro de console', ok: driver.state.consoleErrors.length === 0, actual: driver.state.consoleErrors.map((item) => item.text).join(' | ').slice(0, 300), expected: 0 },
  ])

  driver.finish('r13f42b-b3b.json', { date: TODAY, resource: results.resource, sheets: results.sheets })

  console.log('\n=== B3b · confirmação somente leitura da R1 ===')
  console.log(`recurso 1: preparação ${results.resource.api.setup} · custo/hora ${results.resource.api.hourly}`)
  console.log(`aviso da lista: ${results.resource.banner}`)

  for (const [key, entry] of Object.entries(results.sheets)) {
    for (const item of entry.cases) {
      console.log(
        `${key} q=${item.quantity} · total ${item.api.total} (antes ${item.before.total}) · ` +
          `preparação ${item.api.setup} · fora do total ${item.api.notChargedTotal}`,
      )
    }
  }
} catch (error) {
  aborted = error

  console.error('B3b abortado:', error)
  driver.record('B3b-ABORTO', 'Roteiro interrompido', [
    { label: 'erro durante a execução', ok: false, actual: String(error && error.message) },
  ])
  driver.finish('r13f42b-b3b.json', {
    date: TODAY,
    resource: results.resource,
    sheets: results.sheets,
    aborted: String(error && error.message),
  })
} finally {
  await driver.close()
}

if (aborted) process.exitCode = 1
