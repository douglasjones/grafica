/**
 * GRAF-BASE-04.R13-F4.2-B2 — T3: validação numérica real das cinco fichas ativas.
 *
 * Regras:
 *  - login real pela tela `/login`, sessão de verdade;
 *  - nenhuma interceptação (`Fetch`) e nenhum mock: o `/cost` é o do backend;
 *  - o corpo real da resposta é lido de forma passiva por
 *    `Network.getResponseBody` (a resposta entregue ao navegador não muda);
 *  - toda escrita (`POST`/`PUT`/`PATCH`/`DELETE`) é registrada; o único
 *    `POST` esperado é o `/auth/login`, cujo payload é anulado no artefato;
 *  - comparação decimal normalizada em 4 casas (o ponto da API nunca vira
 *    separador de milhar).
 *
 * Uso: `node r13f42b-b2b-validacao.mjs`
 */
import { BASE_URL, dec, startDriver, sleep } from './r13f42b-lib.mjs'

/** Alvos de T3: versão ativa de cada uma das cinco fichas 04.B. */
const TARGETS = [
  {
    key: 'f31-v36',
    sheetId: 31,
    versionId: 36,
    label: 'f31/v36 — 1 m²',
    quantity: '1',
    expectedTotal: '302.7803',
    expectedSetupStage: '40.0000',
  },
  {
    key: 'f32-v37',
    sheetId: 32,
    versionId: 37,
    label: 'f32/v37 — 1 unidade',
    quantity: '1',
    expectedTotal: '456.5600',
    expectedSetupStage: '60.0000',
  },
  {
    key: 'f33-v38',
    sheetId: 33,
    versionId: 38,
    label: 'f33/v38 — 1 unidade',
    quantity: '1',
    expectedTotal: '580.6447',
    expectedSetupStage: '35.0000',
  },
  {
    key: 'f30-v35',
    sheetId: 30,
    versionId: 35,
    label: 'f30/v35 — 1 mil',
    quantity: '1',
    expectedTotal: '123.4678',
    expectedSetupStage: '35.0000',
  },
  {
    key: 'f28-v32',
    sheetId: 28,
    versionId: 32,
    label: 'f28/v32 — 1.000 unidades',
    quantity: '1000',
    expectedTotal: '73596.3833',
    expectedSetupStage: '25.5000',
  },
]

/** Parcela informativa esperada em `stage` com R1 aplicado (recurso 1 = 22,7500/lote). */
const EXPECTED_RESOURCE_INFORMATIVE = '22.7500'

const driver = await startDriver({ port: 9337, tag: 'r13f42b-b2b', captureBodies: ['/cost'] })

const {
  state,
  setStep,
  navigate,
  waitForSelector,
  evaluate,
  click,
  waitUntil,
  shot,
  record,
  finish,
  login,
  close,
} = driver

const domSnapshot = () => evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el ? (el.innerText || '').trim() : null;
  };
  const input = document.querySelector('#cost-quantity');

  return {
    badge: text('#cost-estimated .form-card-header .badge'),
    quantityInput: input ? input.value : null,
    total: text('#cost-total'),
    unit: text('#cost-unit'),
    setupTotal: text('#cost-setup-total'),
    setupStage: text('#cost-setup-stage'),
    setupResource: text('#cost-setup-resource'),
    setupBatches: text('#cost-setup-batches'),
    breakdown: text('#cost-setup-breakdown'),
    informativeNote: text('#cost-setup-informative-note'),
    stageCosts: text('#cost-stages'),
    error: text('#cost-error'),
    calculatedAt: text('#cost-calculated-at'),
  };
})()`)

const sameDecimal = (left, right) => {
  const a = dec(left)
  const b = dec(right)
  return a !== null && b !== null && a === b
}

const results = []

try {
  setStep('login')
  const session = await login()
  console.log(`login: ${session.loggedIn ? 'ok' : 'FALHOU'} pathname=${session.pathname}`)

  for (const target of TARGETS) {
    setStep(target.key)

    await navigate(
      `/fichas-tecnicas/${target.sheetId}?tab=visao-geral&version=${target.versionId}`,
      '!!document.querySelector("#cost-estimated")',
      { settle: 1400 },
    )

    await waitForSelector('#cost-quantity')

    const quantityBefore = await evaluate('document.querySelector("#cost-quantity").value')

    await click('#cost-calculate')

    const calculated = await waitUntil(
      '!!document.querySelector("#cost-totals") || !!document.querySelector("#cost-error")',
      { timeout: 25000 },
    )

    // O corpo chega por `Network.getResponseBody` logo após `responseReceived`.
    await sleep(700)

    const dom = await domSnapshot()
    const api = [...state.apiBodies].reverse().find((item) => item.url.includes('/cost')) ?? null
    const data = api?.body?.data ?? null
    const stage = Array.isArray(data?.stages) ? data.stages[0] : null
    const breakdown = stage?.setup_breakdown ?? null

    await shot(`b2b-${target.key}`)

    record(target.key, `${target.label} — custo real da versão ativa`, [
      {
        label: 'painel calculou e não exibiu erro',
        ok: Boolean(calculated) && dom.error === null,
        actual: calculated ? 'calculado' : 'sem resposta',
      },
      {
        label: 'quantidade inicial = lote base',
        ok: sameDecimal(quantityBefore, target.quantity),
        actual: quantityBefore,
        expected: target.quantity,
      },
      {
        label: 'selo "versão em foco" (sem fallback de D-5)',
        ok: (dom.badge || '').includes('versão em foco'),
        actual: dom.badge,
      },
      { label: 'POST /cost respondeu 200', ok: api?.status === 200, actual: api?.status ?? null },
      {
        label: 'resposta pertence à versão solicitada',
        ok: data?.technical_sheet_version_id === target.versionId,
        actual: data?.technical_sheet_version_id ?? null,
        expected: target.versionId,
      },
      {
        label: 'quantidade calculada = lote base',
        ok: sameDecimal(data?.quantity, target.quantity),
        actual: data?.quantity ?? null,
        expected: target.quantity,
      },
      {
        label: 'total real (API) = valor esperado',
        ok: sameDecimal(data?.totals?.total, target.expectedTotal),
        actual: data?.totals?.total ?? null,
        expected: target.expectedTotal,
      },
      {
        label: 'preparação da etapa (API) = esperada',
        ok: sameDecimal(data?.totals?.setup_stage, target.expectedSetupStage),
        actual: data?.totals?.setup_stage ?? null,
        expected: target.expectedSetupStage,
      },
      {
        label: 'preparação dos recursos (API) = 0 (informativa, não somada)',
        ok: sameDecimal(data?.totals?.setup_resource, '0'),
        actual: data?.totals?.setup_resource ?? null,
        expected: '0.0000',
      },
      {
        label: 'preparação total (API) = só a parcela da etapa',
        ok: sameDecimal(data?.totals?.setup, target.expectedSetupStage),
        actual: data?.totals?.setup ?? null,
        expected: target.expectedSetupStage,
      },
      {
        label: 'preparação em 1 lote',
        ok: Number(data?.setup_batches) === 1,
        actual: data?.setup_batches ?? null,
        expected: 1,
      },
      {
        label: 'modalidade da etapa = stage',
        ok: breakdown?.mode === 'stage',
        actual: breakdown?.mode ?? null,
        expected: 'stage',
      },
      {
        label: 'parcela da etapa marcada como cobrada',
        ok: breakdown?.stage?.charged === true,
        actual: breakdown?.stage?.charged ?? null,
        expected: true,
      },
      {
        label: 'parcela dos recursos marcada como informativa',
        ok: breakdown?.resources?.charged === false,
        actual: breakdown?.resources?.charged ?? null,
        expected: false,
      },
      {
        label: 'valor informativo dos recursos = R$ 22,7500',
        ok: sameDecimal(breakdown?.resources?.amount, EXPECTED_RESOURCE_INFORMATIVE),
        actual: breakdown?.resources?.amount ?? null,
        expected: EXPECTED_RESOURCE_INFORMATIVE,
      },
      {
        label: 'fora do total = R$ 22,7500',
        ok: sameDecimal(breakdown?.not_charged_total, EXPECTED_RESOURCE_INFORMATIVE),
        actual: breakdown?.not_charged_total ?? null,
        expected: EXPECTED_RESOURCE_INFORMATIVE,
      },
      {
        label: 'total na tela = total real da API',
        ok: sameDecimal(dom.total, data?.totals?.total),
        actual: dom.total,
        expected: data?.totals?.total ?? null,
      },
      {
        label: 'preparação da etapa na tela = API',
        ok: sameDecimal(dom.setupStage, data?.totals?.setup_stage),
        actual: dom.setupStage,
        expected: data?.totals?.setup_stage ?? null,
      },
      {
        label: 'preparação dos recursos na tela = R$ 0,00',
        ok: sameDecimal(dom.setupResource, '0'),
        actual: dom.setupResource,
        expected: 'R$ 0,00',
      },
      {
        label: 'detalhamento com selo Informativo e o valor',
        ok: (dom.breakdown || '').includes('Informativo') && (dom.breakdown || '').includes('22,75'),
        actual: (dom.breakdown || '').includes('Informativo') ? 'contém Informativo' : 'ausente',
      },
      {
        label: 'aviso da parcela informativa visível',
        ok: (dom.informativeNote || '').includes('Informativo'),
        actual: dom.informativeNote ? 'presente' : null,
      },
    ])

    results.push({
      key: target.key,
      label: target.label,
      sheetId: target.sheetId,
      versionId: target.versionId,
      quantity: target.quantity,
      expectedTotal: target.expectedTotal,
      expectedSetupStage: target.expectedSetupStage,
      apiTotal: data?.totals?.total ?? null,
      apiSetupStage: data?.totals?.setup_stage ?? null,
      apiSetupResource: data?.totals?.setup_resource ?? null,
      apiSetupTotal: data?.totals?.setup ?? null,
      apiSetupBatches: data?.setup_batches ?? null,
      apiMode: breakdown?.mode ?? null,
      apiInformativeAmount: breakdown?.resources?.amount ?? null,
      apiNotChargedTotal: breakdown?.not_charged_total ?? null,
      domTotal: dom.total,
      domSetupStage: dom.setupStage,
      domSetupResource: dom.setupResource,
      domBreakdown: dom.breakdown,
      screenshot: state.screenshots[state.screenshots.length - 1] ?? null,
    })

    console.log(
      `${target.key}: api=${data?.totals?.total ?? 'n/a'} esperado=${target.expectedTotal} tela=${dom.total}`,
    )
  }

  // --- Multiplicidade por lote (leitura pura) -------------------------------
  // Prova que a preparação é por lote **iniciado** (C3/D-3) e que a parcela dos
  // recursos, mesmo crescendo, continua informativa em `stage`.
  const MULTIPLICIDADE = [
    {
      key: 'M1-f31-v36-q3',
      sheetId: 31,
      versionId: 36,
      quantity: '3',
      batches: 3,
      expectedSetupStage: '120.0000',
      expectedInformative: '68.2500',
    },
    {
      key: 'M2-f28-v32-q2000',
      sheetId: 28,
      versionId: 32,
      quantity: '2000',
      batches: 2,
      expectedSetupStage: '51.0000',
      expectedInformative: '45.5000',
    },
  ]

  for (const probe of MULTIPLICIDADE) {
    setStep(probe.key)

    await navigate(
      `/fichas-tecnicas/${probe.sheetId}?tab=visao-geral&version=${probe.versionId}`,
      '!!document.querySelector("#cost-quantity")',
      { settle: 1200 },
    )

    await evaluate(`(() => {
      const el = document.querySelector('#cost-quantity');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(probe.quantity)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return el.value;
    })()`)

    const before = state.apiBodies.length

    await click('#cost-calculate')

    const deadline = Date.now() + 25000
    while (state.apiBodies.length <= before && Date.now() < deadline) {
      await sleep(180)
    }

    await sleep(400)

    const api = [...state.apiBodies].reverse().find((item) => item.url.includes('/cost')) ?? null
    const data = api?.body?.data ?? null
    const stage = Array.isArray(data?.stages) ? data.stages[0] : null
    const breakdown = stage?.setup_breakdown ?? null
    const totals = data?.totals ?? {}

    // Soma conferida em inteiros de 4 casas (o motor nunca usa `float`).
    const units = (value) => {
      const normalized = dec(value)
      return normalized === null ? null : Math.round(Number(normalized) * 10000)
    }
    const parcels = ['materials', 'time', 'setup', 'outsourced'].map((key) => units(totals[key]))
    const closed = parcels.every((item) => item !== null)
      && parcels.reduce((sum, item) => sum + item, 0) === units(totals.total)

    await shot(`b2b-${probe.key}`)

    record(probe.key, `${probe.key} — preparação por lote iniciado e soma fechada`, [
      { label: 'POST /cost respondeu 200', ok: api?.status === 200, actual: api?.status ?? null },
      {
        label: `quantidade ${probe.quantity} em ${probe.batches} lote(s)`,
        ok: Number(data?.setup_batches) === probe.batches,
        actual: data?.setup_batches ?? null,
        expected: probe.batches,
      },
      {
        label: 'preparação da etapa = valor declarado × lotes',
        ok: sameDecimal(totals.setup_stage, probe.expectedSetupStage),
        actual: totals.setup_stage ?? null,
        expected: probe.expectedSetupStage,
      },
      {
        label: 'preparação dos recursos continua 0 no total',
        ok: sameDecimal(totals.setup_resource, '0'),
        actual: totals.setup_resource ?? null,
        expected: '0.0000',
      },
      {
        label: 'parcela informativa dos recursos multiplicada por lote',
        ok: sameDecimal(breakdown?.resources?.amount, probe.expectedInformative),
        actual: breakdown?.resources?.amount ?? null,
        expected: probe.expectedInformative,
      },
      {
        label: 'fora do total acompanha a parcela informativa',
        ok: sameDecimal(breakdown?.not_charged_total, probe.expectedInformative),
        actual: breakdown?.not_charged_total ?? null,
        expected: probe.expectedInformative,
      },
      {
        label: 'preparação total = parcela da etapa (sem cobrança dupla)',
        ok: sameDecimal(totals.setup, probe.expectedSetupStage),
        actual: totals.setup ?? null,
        expected: probe.expectedSetupStage,
      },
      {
        label: 'materiais + tempo + preparação + terceiros = total',
        ok: closed,
        actual: closed ? 'fecha' : String(totals.total ?? ''),
      },
    ])
  }

  // --- Higiene da rodada ----------------------------------------------------
  setStep('higiene')

  const loginWrites = state.writes.filter((item) => /\/auth\/login$/.test(item.url))
  const otherWrites = state.writes.filter((item) => !/\/auth\/login$/.test(item.url))
  const costCalls = state.requests.filter((item) => item.url.includes('/cost'))

  record('R1-HIGIENE', 'Nenhuma escrita de negócio, nenhum mock e nenhuma interceptação', [
    {
      label: 'nenhuma escrita além do login',
      ok: otherWrites.length === 0,
      actual: otherWrites.length,
      expected: 0,
    },
    { label: 'um único POST de login', ok: loginWrites.length === 1, actual: loginWrites.length, expected: 1 },
    {
      label: `${TARGETS.length + MULTIPLICIDADE.length} chamadas reais a /cost (5 fichas + 2 sondas)`,
      ok: costCalls.length === TARGETS.length + MULTIPLICIDADE.length,
      actual: costCalls.length,
      expected: TARGETS.length + MULTIPLICIDADE.length,
    },
    { label: 'nenhum erro de API', ok: state.apiErrors.length === 0, actual: state.apiErrors.length, expected: 0 },
    {
      label: 'nenhum erro de console',
      ok: state.consoleErrors.length === 0,
      actual: state.consoleErrors.length,
      expected: 0,
    },
  ])

  // O corpo do login carrega a senha: nunca vai para o artefato.
  state.writes.forEach((item) => {
    if (/\/auth\/login$/.test(item.url)) item.payload = null
  })

  finish('r13f42b-b2b.json', {
    baseUrl: BASE_URL,
    targets: TARGETS,
    results,
    apiBodies: state.apiBodies,
  })
} finally {
  await close()
}


