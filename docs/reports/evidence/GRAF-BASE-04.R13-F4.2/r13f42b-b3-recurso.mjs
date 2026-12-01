/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B3: aplica **R1** (custo fixo de preparação
 * do recurso 1 = 22,7500) pela tela do recurso e reconfere as 5 fichas 04.B.
 *
 * O que se prova aqui:
 *  1. a escrita autorizada é uma só, `PUT /productive-resources/1`, com
 *     `hourly_cost` intacto em 192,4000;
 *  2. as fichas (modalidade `stage`) **não** passam a cobrar a preparação do
 *     recurso: `totals.setup_resource` continua 0,0000 e o total não muda;
 *  3. a preparação do recurso aparece como parcela **Informativo** (R$ 22,75 por
 *     lote; R$ 45,50 em 2 lotes), sem dupla cobrança.
 *
 * Execução: node r13f42b-b3-recurso.mjs > r13f42b-b3.log 2>&1
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { startDriver, dec, decEqual, sleep, OUT_DIR } from './r13f42b-lib.mjs'

const TODAY = new Date().toISOString().slice(0, 10)

/** Dinheiro de 4 casas da Etapa A → texto pt-BR da tela (mín. 2 casas). */
const formatPtBR = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
}).format(Number(value))

const RESOURCE = {
  id: 1,
  code: 'HML-BASE02',
  hourlyInput: '192,4000',
  setupBefore: '0,0000',
  setupInput: '22,7500',
  perLot: '22.7500',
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

const driver = await startDriver({ port: 9405, tag: 'r13f42b-b3' })
const results = {}
let aborted = null

try {
  const login = await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  driver.record('B3-LOGIN', 'Login real na aplicação', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token da sessão para GET direto', ok: typeof token === 'string' && token.length > 20 },
  ])

  const apiCost = async (sheet, version, quantity) => {
    const response = await fetch(
      `http://localhost:8090/api/v1/technical-sheets/${sheet}/versions/${version}/cost?quantity=${encodeURIComponent(quantity)}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    )

    return { status: response.status, body: await response.json().catch(() => null) }
  }

  // --- R1: escrita pela tela do recurso --------------------------------------
  driver.setStep('B3-R1')

  await driver.navigate('/recursos-produtivos/1', "!!document.querySelector('#fixed_setup_cost')")
  await sleep(600)

  const before = {
    code: String(await driver.valueOf('#code')).trim(),
    hourly: await driver.valueOf('#hourly_cost'),
    setup: await driver.valueOf('#fixed_setup_cost'),
    date: await driver.valueOf('#cost_updated_at'),
  }

  await driver.shot('b3-recurso-antes')

  if (!decEqual(before.setup, '0.0000')) {
    throw new Error(`recurso 1: mesmo com o snapshot apontando 0,0000, a tela mostra ${before.setup}`)
  }

  if (!decEqual(before.hourly, '192.4000')) {
    throw new Error(`recurso 1: custo/hora fora do esperado (${before.hourly} != 192,4000)`)
  }

  await driver.setInput('#hourly_cost', RESOURCE.hourlyInput)
  await driver.setInput('#fixed_setup_cost', RESOURCE.setupInput)
  await driver.setInput('#cost_updated_at', TODAY)

  const typed = {
    hourly: await driver.valueOf('#hourly_cost'),
    setup: await driver.valueOf('#fixed_setup_cost'),
  }

  await driver.shot('b3-recurso-preenchido')

  await driver.clickByText('button[type="submit"]', 'Salvar alterações')

  const leftForm = await driver.waitUntil("location.pathname === '/recursos-produtivos'", { timeout: 30000 })
  const sawSuccess = await driver.waitUntil(
    "document.body.innerText.includes('Recurso produtivo atualizado com sucesso.')",
    { timeout: 20000 },
  )

  await driver.shot('b3-recurso-salvo')

  const write = driver.state.writes.find((item) => (
    item.step === 'B3-R1' && item.method === 'PUT' && item.url.includes('/productive-resources/1')
  ))

  await driver.navigate('/recursos-produtivos/1', "!!document.querySelector('#fixed_setup_cost')")
  await sleep(600)

  const after = {
    code: String(await driver.valueOf('#code')).trim(),
    hourly: await driver.valueOf('#hourly_cost'),
    setup: await driver.valueOf('#fixed_setup_cost'),
    date: await driver.valueOf('#cost_updated_at'),
  }

  await driver.shot('b3-recurso-depois')

  await driver.navigate(
    '/recursos-produtivos/1/custos',
    "!document.body.innerText.includes('Carregando histórico de custo')",
    { settle: 1200 },
  )

  const history = {
    header: await driver.textOf('.page-header p'),
    rows: await driver.countOf('.table-card tbody tr'),
    first: await driver.textOf('.table-card tbody tr'),
  }

  await driver.shot('b3-recurso-historico')

  // --- Fichas 04.B: R1 não pode mudar o total da modalidade `stage` ----------
  const beforeRun = JSON.parse(readFileSync(join(OUT_DIR, 'r13f42b-b2.json'), 'utf8'))
  const previousTotals = new Map()

  for (const [key, entry] of Object.entries(beforeRun.sheets ?? {})) {
    for (const item of entry.cases ?? []) {
      previousTotals.set(`${key}:${item.quantity}`, item.api.total)
    }
  }

  for (const sheet of SHEETS) {
    driver.setStep(`B3-${sheet.key}`)

    await driver.navigate(
      `/fichas-tecnicas/${sheet.sheet}?tab=visao-geral`,
      "!!document.querySelector('#cost-quantity')",
      { settle: 1200 },
    )

    results[sheet.key] = { title: sheet.title, cases: [] }

    for (const item of sheet.cases) {
      await driver.setInput('#cost-quantity', item.q)
      await driver.click('#cost-calculate')

      const synced = await driver.waitUntil(`(() => {
        const el = document.querySelector('#cost-quantity-result');
        if (!el) return false;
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
        breakdownLegend: await driver.textOf('#cost-setup-breakdown-legend'),
        errorCount: await driver.countOf('#cost-error'),
        blockers: await driver.countOf('#cost-blockers'),
        informativeNote: await driver.countOf('#cost-setup-informative-note'),
      }

      const api = await apiCost(sheet.sheet, sheet.version, item.q)
      const data = api.body?.data ?? {}
      const totals = data.totals ?? {}
      const stage = (data.stages ?? [])[0] ?? {}
      const breakdown = stage.setup_breakdown ?? {}
      const resourceParcel = breakdown.resources ?? {}

      await driver.shot(`b3-${sheet.key.toLowerCase()}-q${item.q}`)

      const breakdownText = String(ui.breakdownText ?? '')
      const previous = previousTotals.get(`${sheet.key}:${item.q}`) ?? null

      results[sheet.key].cases.push({
        quantity: item.q,
        ui: {
          total: ui.total,
          setup: ui.setup,
          setupStage: ui.setupStage,
          setupResource: ui.setupResource,
          batches: ui.batches,
          breakdownRows: ui.breakdownRows,
          breakdownText,
        },
        api: {
          status: api.status,
          total: totals.total ?? null,
          setup: totals.setup ?? null,
          setupStage: totals.setup_stage ?? null,
          setupResource: totals.setup_resource ?? null,
          resourceAmount: resourceParcel.amount ?? null,
          resourceCharged: resourceParcel.charged ?? null,
          resourcePerBatch: resourceParcel.per_batch ?? null,
          notChargedTotal: breakdown.not_charged_total ?? null,
          batches: data.setup_batches ?? null,
        },
        synced,
      })

      driver.record(`${sheet.key}-q${item.q}`, `${sheet.title} · ${item.q} — com R1, total continua ${item.total}`, [
        { label: 'painel sincronizou na quantidade pedida', ok: synced === true, actual: ui.batches },
        { label: 'painel sem erro', ok: ui.errorCount === 0, actual: ui.errorCount, expected: 0 },
        { label: 'painel sem pendências', ok: ui.blockers === 0, actual: ui.blockers, expected: 0 },
        { label: 'UI · total inalterado pela R1', ok: decEqual(ui.total, item.total), actual: dec(ui.total), expected: item.total },
        { label: 'API · total igual ao de antes da R1', ok: decEqual(totals.total, previous), actual: totals.total, expected: previous },
        { label: 'UI · preparação cobrada (só etapa)', ok: decEqual(ui.setup, item.setup), actual: dec(ui.setup), expected: item.setup },
        { label: 'UI · preparação dos recursos não é cobrada', ok: decEqual(ui.setupResource, '0'), actual: dec(ui.setupResource), expected: '0.0000' },
        { label: 'API · totals.setup_resource = 0', ok: decEqual(totals.setup_resource, '0'), actual: totals.setup_resource, expected: '0.0000' },
        { label: 'API · totals.setup = parcela da etapa', ok: decEqual(totals.setup, totals.setup_stage), actual: totals.setup, expected: totals.setup_stage },
        { label: 'API · parcela de recurso por lote = 22,7500', ok: decEqual(resourceParcel.per_batch, RESOURCE.perLot), actual: resourceParcel.per_batch, expected: RESOURCE.perLot },
        { label: 'API · parcela de recurso acumulada = fora do total', ok: decEqual(resourceParcel.amount, item.notCharged), actual: resourceParcel.amount, expected: item.notCharged },
        { label: 'API · parcela de recurso marcada como não cobrada', ok: resourceParcel.charged === false, actual: resourceParcel.charged, expected: false },
        { label: 'API · fora do total = 22,75 × lotes', ok: decEqual(breakdown.not_charged_total, item.notCharged), actual: breakdown.not_charged_total, expected: item.notCharged },
        { label: 'UI · tabela de decomposição mostra 1 etapa', ok: Number(ui.breakdownRows) === 1, actual: ui.breakdownRows, expected: 1 },
        { label: 'UI · tabela marca a parcela como Informativo', ok: breakdownText.includes('Informativo'), actual: breakdownText.slice(0, 120) },
        { label: 'UI · aviso de parcela fora do total', ok: Number(ui.informativeNote) === 1, actual: ui.informativeNote, expected: 1 },
        { label: 'UI · tabela mostra R$ 22,75 por lote', ok: breakdownText.includes('R$ 22,75'), actual: breakdownText.slice(0, 120) },
        { label: 'UI · tabela mostra o valor fora do total', ok: breakdownText.includes(`R$ ${formatPtBR(item.notCharged)}`), actual: formatPtBR(item.notCharged) },
        { label: 'UI · lotes de preparação', ok: String(ui.batches).trim() === item.batches, actual: ui.batches, expected: item.batches },
        { label: 'UI e API concordam no total', ok: decEqual(ui.total, totals.total), actual: dec(ui.total), expected: totals.total },
      ])
    }
  }


  const perLotText = '22,75'

  driver.record('B3-R1', 'R1 — recurso 1 passa a ter preparação fixa de R$ 22,75 por lote', [
    { label: 'custo/hora inicial preservado em 192,4000', ok: decEqual(before.hourly, '192.4000'), actual: before.hourly },
    { label: 'custo fixo inicial era 0,0000', ok: decEqual(before.setup, '0.0000'), actual: before.setup },
    { label: 'campo recebeu 22,7500', ok: String(typed.setup).trim() === RESOURCE.setupInput, actual: typed.setup, expected: RESOURCE.setupInput },
    { label: 'custo/hora reenviado igual (192,4000)', ok: String(typed.hourly).trim() === RESOURCE.hourlyInput, actual: typed.hourly },
    { label: 'salvamento voltou para a lista', ok: leftForm === true },
    { label: 'lista confirmou “Recurso atualizado com sucesso”', ok: sawSuccess === true },
    { label: 'PUT /productive-resources/1 respondeu 200', ok: write?.status === 200, actual: write?.status ?? null, expected: 200 },
    { label: 'tela relida mostra 22,75 de preparação', ok: decEqual(after.setup, RESOURCE.perLot), actual: after.setup, expected: RESOURCE.perLot },
    { label: 'custo/hora continua 192,4000', ok: decEqual(after.hourly, '192.4000'), actual: after.hourly },
    { label: 'vigência gravada é a data informada', ok: String(after.date).slice(0, 10) === TODAY, actual: after.date, expected: TODAY },
    { label: 'código do recurso não mudou', ok: after.code === RESOURCE.code, actual: after.code, expected: RESOURCE.code },
    { label: 'histórico de custo ganhou linha', ok: Number(history.rows) >= 1, actual: history.rows },
    { label: 'histórico exibe a preparação fixa', ok: String(history.first ?? '').includes(perLotText), actual: history.first },
  ])

  results.resource = { before, typed, after, history, writeStatus: write?.status ?? null }

  // --- Fechamento -----------------------------------------------------------
  const unsafe = driver.state.writes.filter((item) => !item.url.includes('/auth/login'))
  const putWrites = unsafe.filter((item) => item.method === 'PUT')

  driver.record('B3-ESCRITAS', 'Uma única escrita autorizada nesta seção', [
    {
      label: 'exatamente 1 PUT, no recurso 1',
      ok: putWrites.length === 1 && putWrites[0].url.includes('/productive-resources/1'),
      actual: putWrites.map((item) => `${item.method} ${item.url} -> ${item.status}`).join(' | '),
      expected: 'PUT /productive-resources/1 -> 200',
    },
    {
      label: 'nenhuma escrita em fichas, etapas, materiais ou versões',
      ok: unsafe.every((item) => item.url.includes('/productive-resources/1')),
      actual: unsafe.map((item) => `${item.method} ${item.url}`).join(' | '),
      expected: null,
    },
    {
      label: 'nenhum erro de API inesperado',
      ok: driver.state.apiErrors.length === 0,
      actual: driver.state.apiErrors.map((item) => `${item.status} ${item.url}`).join(' | '),
      expected: 0,
    },
  ])

  driver.finish('r13f42b-b3.json', { date: TODAY, resource: results.resource, sheets: results })

  console.log('\n=== B3 · R1 aplicada e fichas reconferidas ===')
  console.log(`recurso 1: ${results.resource.before.setup} → ${results.resource.after.setup} (custo/hora ${results.resource.after.hourly})`)

  for (const [key, entry] of Object.entries(results)) {
    if (key === 'resource') continue
    for (const item of entry.cases) {
      console.log(
        `${key} q=${item.quantity} · total ${item.api.total} · preparação ${item.api.setup}` +
          ` (recursos ${item.api.setupResource}, fora do total ${item.api.notChargedTotal})`,
      )
    }
  }
} catch (error) {
  aborted = error

  console.error('B3 abortado:', error)
  driver.record('B3-ABORTO', 'Roteiro interrompido', [
    { label: 'erro durante a execução', ok: false, actual: String(error && error.message) },
  ])
  driver.finish('r13f42b-b3.json', { date: TODAY, resource: results.resource ?? null, sheets: results, aborted: String(error && error.message) })
} finally {
  await driver.close()
}

if (aborted) process.exitCode = 1
