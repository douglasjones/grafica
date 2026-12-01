// GRAF-BASE-04.R13-F4.2 — Etapa A (somente leitura).
// Calculadora independente do motor de custo: replica BcMath (escala 12,
// truncamento) e as fórmulas de TechnicalSheetCostService::computeStage /
// computeMaterial (linhas 262-481) com os dados REAIS do banco de
// desenvolvimento (snapshot em r13f42-db-snapshot.txt). Não é código de
// produto: serve para pré-computar os valores esperados da Etapa B.
//
//   batches       = ceil(Q / BQ)                       (D-3)
//   runMinutes    = run_time_minutes * Q               (C2)
//   setupMinutes  = setup_time_minutes * batches       (C3)
//   hours         = (run + setup) / 60                 (escala 12, truncado)
//   rowCost       = hours * hourly_cost * multiplicidade
//   prepRecurso/L = Σ(fixed_setup_cost * multiplicidade)
//   consumido     = (declarado * Q) / f_m              (per_batch divide por BQ)
//   comPerda      = consumido * (1 + waste_percent/100)
//   custoMaterial = comPerda * reference_cost
//   prepEtapa     = setup_cost * batches               (se a modalidade cobra etapa)
//   prepRecursos  = prepRecurso/L * batches            (se cobra recurso)
// `base_unit_factor` do vínculo NÃO entra na conta (só `material_unit_factor`).

import { writeFileSync } from 'node:fs'

const S = 12n
const P = 10n ** S
const parse = (v) => {
  const s = String(v)
  const neg = s.startsWith('-')
  const [i, f = ''] = (neg ? s.slice(1) : s).split('.')
  const frac = (f + '0'.repeat(Number(S))).slice(0, Number(S))
  const raw = BigInt(i || '0') * P + BigInt(frac || '0')
  return neg ? -raw : raw
}
const fmt = (raw) => {
  const neg = raw < 0n
  const abs = neg ? -raw : raw
  const f = (abs % P).toString().padStart(Number(S), '0')
  return (neg ? '-' : '') + (abs / P).toString() + '.' + f
}
const truncDiv = (n, d) => n / d
const add = (a, b) => fmt(parse(a) + parse(b))
const mul = (a, b) => fmt(truncDiv(parse(a) * parse(b), P))
const div = (a, b) => fmt(truncDiv(parse(a) * P, parse(b)))
const round = (a, scale) => {
  const raw = parse(a)
  const neg = raw < 0n
  const abs = neg ? -raw : raw
  const drop = S - BigInt(scale)
  const q = truncDiv(abs + 5n * 10n ** (drop - 1n), 10n ** drop)
  const scaled = q * 10n ** drop
  return fmt(neg ? -scaled : scaled)
}
const money = (v) => round(v, 4)
const ceilDiv = (a, b) => {
  const q = truncDiv(parse(a), parse(b))
  return parse(a) - q * parse(b) > 0n ? q + 1n : q
}

// Recurso único vinculado às 5 etapas (technical_sheet_stage_resources).
const R = { code: 'HML-BASE02', hourly: '192.4', fixedNow: '0', fixedR1: '22.75', mult: '1' }

const SCN = [
  { key: 'S1', sheet: 31, version: 36, stage: 29, bq: '1', bu: 'square_meter', mode: 'stage',
    sc: '40', sm: '15', rt: '2.5',
    mats: [{ code: 'HML04B-ACM', qty: '1.05', fm: null, waste: '5', cost: '187.45' }] },
  { key: 'S2', sheet: 32, version: 37, stage: 30, bq: '1', bu: 'unit', mode: 'stage',
    sc: '60', sm: '30', rt: '45',
    mats: [{ code: 'HML04B-LED', qty: '12', fm: null, waste: '2', cost: '12.75' }] },
  { key: 'S3', sheet: 33, version: 38, stage: 31, bq: '1', bu: 'unit', mode: 'stage',
    sc: '35', sm: '25', rt: '60',
    mats: [{ code: 'HML04B-ADESIVO', qty: '6.5', fm: null, waste: '8', cost: '38.9' }] },
  { key: 'S4', sheet: 30, version: 35, stage: 28, bq: '1', bu: 'thousand', mode: 'stage',
    sc: '35', sm: '20', rt: '0.05',
    mats: [{ code: 'HML04B-PAPEL', qty: '10', fm: null, waste: '3', cost: '2.347' }] },
  { key: 'S5', sheet: 28, version: 32, stage: 26, bq: '1000', bu: 'unit', mode: 'stage',
    sc: '25.5', sm: '30', rt: '2',
    mats: [
      { code: 'HML04B-ADESIVO', qty: '1.05', fm: null, waste: '5', cost: '38.9' },
      { code: 'HML04B-PAPEL', qty: '10', fm: null, waste: '3', cost: '2.347' },
    ] },
]

const MODES = ['stage', 'resource', 'stage_plus_resource']


const compute = (s, quantity, fixedSetupCost, mode) => {
  const batches = ceilDiv(quantity, s.bq).toString()
  const runMinutes = mul(s.rt, quantity)
  const setupMinutes = mul(s.sm, batches)
  const hours = div(add(runMinutes, setupMinutes), '60')

  const timeCost = mul(mul(hours, R.hourly), R.mult)
  const resourcePerBatch = mul(fixedSetupCost, R.mult)

  let materialsCost = '0'
  const materialRows = s.mats.map((m) => {
    const consumed = div(mul(m.qty, quantity), m.fm ?? '1')
    const withWaste = mul(consumed, add('1', div(m.waste, '100')))
    const cost = mul(withWaste, m.cost)
    materialsCost = add(materialsCost, cost)
    return { code: m.code, consumed: money(consumed), withWaste: money(withWaste), cost: money(cost) }
  })

  const chargesStage = mode === 'stage' || mode === 'stage_plus_resource'
  const chargesResource = mode === 'resource' || mode === 'stage_plus_resource'
  const stageParcel = mul(s.sc, batches)
  const resourceParcel = mul(resourcePerBatch, batches)
  const setupStage = chargesStage ? stageParcel : '0'
  const setupResource = chargesResource ? resourceParcel : '0'
  const setup = add(setupStage, setupResource)
  const informative = add(
    chargesStage ? '0' : stageParcel,
    chargesResource ? '0' : resourceParcel,
  )
  const total = add(add(materialsCost, timeCost), setup)

  return {
    batches: Number(batches),
    materials: money(materialsCost),
    materialRows,
    time: money(timeCost),
    setupStage: money(setupStage),
    setupResource: money(setupResource),
    setup: money(setup),
    informative: money(informative),
    total: money(total),
    unit: round(div(total, quantity), 6),
    raw: {
      materials: materialsCost,
      time: timeCost,
      setupStage,
      setupResource,
      setup,
      total,
    },
    perBatch: {
      stage: s.sc,
      resource: resourcePerBatch,
      batches: Number(batches),
    },
  }
}

const sub = (a, b) => fmt(parse(a) - parse(b))

// Rota alternativa em ponto flutuante, só para pegar erro grosseiro de álgebra.
const computeFloat = (s, quantity, fixedSetupCost, mode) => {
  const Q = Number(quantity)
  const batches = Math.ceil(Q / Number(s.bq))
  const hours = (Number(s.rt) * Q + Number(s.sm) * batches) / 60
  const time = hours * Number(R.hourly) * Number(R.mult)
  const resourcePerBatch = Number(fixedSetupCost) * Number(R.mult)
  const materials = s.mats.reduce(
    (acc, m) => acc + ((Number(m.qty) * Q) / Number(m.fm ?? 1)) * (1 + Number(m.waste) / 100) * Number(m.cost),
    0,
  )
  const chargesStage = mode === 'stage' || mode === 'stage_plus_resource'
  const chargesResource = mode === 'resource' || mode === 'stage_plus_resource'
  const setup = (chargesStage ? Number(s.sc) * batches : 0)
    + (chargesResource ? resourcePerBatch * batches : 0)
  return { materials, time, setup, total: materials + time + setup }
}

const quantitiesOf = (s) => [
  { label: '1 lote', value: s.bq },
  { label: '2 lotes', value: mul(s.bq, '2') },
]

const brl = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

const rows = []
const gaps = []
for (const s of SCN) {
  for (const q of quantitiesOf(s)) {
    for (const fixed of [R.fixedNow, R.fixedR1]) {
      for (const mode of MODES) {
        const r = compute(s, q.value, fixed, mode)
        const f = computeFloat(s, q.value, fixed, mode)
        rows.push({ s, q, fixed, mode, r })
        const gap = Math.max(
          Math.abs(Number(r.materials) - f.materials),
          Math.abs(Number(r.time) - f.time),
          Math.abs(Number(r.setup) - f.setup),
          Math.abs(Number(r.total) - f.total),
        )
        if (gap >= 0.0001) gaps.push({ id: `${s.key}/${q.label}/${fixed}/${mode}`, gap })
      }
    }
  }
}

const pick = (s, q, fixed, mode) => rows.find((x) =>
  x.s.key === s.key && x.q.value === q.value && x.fixed === fixed && x.mode === mode).r

console.log('')
for (const fixed of [R.fixedNow, R.fixedR1]) {
  console.log(fixed === R.fixedNow
    ? '## A) Estado atual — fixed_setup_cost do recurso = 0,0000'
    : '## B) Com a opção R1 — fixed_setup_cost do recurso = 22,7500')
  console.log('')
  console.log('| Cenário | Base | Q | Lotes | Modalidade | Materiais | Tempo | Prep. etapa | Prep. recursos | Total | Unitário |')
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const row of rows.filter((x) => x.fixed === fixed)) {
    const { s, q, mode, r } = row
    console.log(`| ${s.key} f${s.sheet}/v${s.version}/e${s.stage} | ${s.bu} | ${q.value} (${q.label}) | ${r.batches} | ${mode} | ${brl(r.materials)} | ${brl(r.time)} | ${brl(r.setupStage)} | ${brl(r.setupResource)} | ${brl(r.total)} | ${brl(r.unit)} |`)
  }
  console.log('')
}

// Opção M — ficha técnica NOVA dedicada à prova das 3 modalidades numa única
// versão ativa: 3 etapas, mesma base (1 m²), mesmo material e mesmo recurso,
// variando só a modalidade da preparação. Evita tocar as 5 fichas de
// homologação existentes (nenhuma versão ativa é substituída).
const MSHEET = {
  base: '1',
  baseUnit: 'square_meter',
  stages: [
    { seq: 1, mode: 'stage', sc: '40', sm: '15', rt: '2.5', qty: '1.05', waste: '5' },
    { seq: 2, mode: 'resource', sc: '60', sm: '30', rt: '45', qty: '1', waste: '0' },
    { seq: 3, mode: 'stage_plus_resource', sc: '35', sm: '25', rt: '60', qty: '2', waste: '0' },
  ],
}

const computeSheetM = (quantity, fixedSetupCost) => {
  const rows = MSHEET.stages.map((st) => {
    const fake = {
      key: `M${st.seq}`, sheet: 0, version: 0, stage: 0, bq: MSHEET.base, bu: MSHEET.baseUnit,
      mode: st.mode, sc: st.sc, sm: st.sm, rt: st.rt,
      mats: [{ code: 'HML04B-ACM', qty: st.qty, fm: null, waste: st.waste, cost: '187.45' }],
    }
    return { seq: st.seq, mode: st.mode, ...compute(fake, quantity, fixedSetupCost, st.mode) }
  })

  const rawSum = (field) => rows.reduce((acc, r) => add(acc, r.raw[field]), '0')
  const charged = add(rawSum('setupStage'), rawSum('setupResource'))
  const informative = add(
    rows.filter((r) => r.mode === 'resource')
      .reduce((a, r) => add(a, mul(r.perBatch.stage, String(r.batches))), '0'),
    rows.filter((r) => r.mode === 'stage')
      .reduce((a, r) => add(a, mul(r.perBatch.resource, String(r.batches))), '0'),
  )

  return {
    rows,
    batches: rows[0].batches,
    materials: money(rawSum('materials')),
    time: money(rawSum('time')),
    setupStage: money(rawSum('setupStage')),
    setupResource: money(rawSum('setupResource')),
    setup: money(charged),
    informative: money(informative),
    total: money(add(add(rawSum('materials'), rawSum('time')), charged)),
  }
}

console.log('## E) Opção M — ficha nova com 3 etapas, uma por modalidade (com R1 aplicado)')
console.log('')
console.log('| Q | Lotes | Etapa | Modalidade | Materiais | Tempo | Prep. cobrada da etapa | Prep. cobrada dos recursos | Total da versão |')
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const q of ['1', '3']) {
  const m = computeSheetM(q, R.fixedR1)
  m.rows.forEach((r, i) => {
    console.log(`| ${q} | ${m.batches} | #${r.seq} | ${r.mode} | ${brl(r.materials)} | ${brl(r.time)} | ${brl(r.setupStage)} | ${brl(r.setupResource)} | ${i === m.rows.length - 1 ? brl(m.total) : ''} |`)
  })
  console.log(`| | | | **soma da versão** | ${brl(m.materials)} | ${brl(m.time)} | ${brl(m.setupStage)} | ${brl(m.setupResource)} | ${brl(m.total)} |`)
  console.log(`| | | | *preparação fora do total* | | | | ${brl(m.informative)} | |`)
}
console.log('')


// Variante R2: em vez de dar preparação fixa ao recurso 1, vincular o recurso 9
// (HML-021A, R$ 45,90 de preparação fixa, hoje sem nenhum vínculo). O tempo
// passa a somar 190,50/h e a parcela de recursos passa a 45,90/lote.
const R9 = { code: 'HML-021A', hourly: '190.5', fixed: '45.9', mult: '1' }
const computeMulti = (s, quantity, resources, mode) => {
  const batches = ceilDiv(quantity, s.bq).toString()
  const runMinutes = mul(s.rt, quantity)
  const setupMinutes = mul(s.sm, batches)
  const hours = div(add(runMinutes, setupMinutes), '60')

  let timeCost = '0'
  let resourcePerBatch = '0'
  for (const r of resources) {
    timeCost = add(timeCost, mul(mul(hours, r.hourly), r.mult))
    resourcePerBatch = add(resourcePerBatch, mul(r.fixed, r.mult))
  }

  let materialsCost = '0'
  for (const m of s.mats) {
    const consumed = div(mul(m.qty, quantity), m.fm ?? '1')
    materialsCost = add(materialsCost, mul(mul(consumed, add('1', div(m.waste, '100'))), m.cost))
  }

  const chargesStage = mode === 'stage' || mode === 'stage_plus_resource'
  const chargesResource = mode === 'resource' || mode === 'stage_plus_resource'
  const stageParcel = mul(s.sc, batches)
  const resourceParcel = mul(resourcePerBatch, batches)
  const setup = add(chargesStage ? stageParcel : '0', chargesResource ? resourceParcel : '0')
  const total = add(add(materialsCost, timeCost), setup)

  return {
    batches: Number(batches),
    materials: money(materialsCost),
    time: money(timeCost),
    setupStage: money(chargesStage ? stageParcel : '0'),
    setupResource: money(chargesResource ? resourceParcel : '0'),
    setup: money(setup),
    total: money(total),
    unit: round(div(total, quantity), 6),
  }
}

console.log('## C) Opção R2 — ficha 32 / v37 / etapa 30 com o recurso 9 vinculado (preparação fixa R$ 45,90)')
console.log('')
console.log('| Q | Lotes | Modalidade | Materiais | Tempo (2 recursos) | Prep. etapa | Prep. recursos | Total | Unitário |')
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
const S2 = SCN[1]
for (const q of quantitiesOf(S2)) {
  for (const mode of MODES) {
    const r = computeMulti(S2, q.value, [{ hourly: R.hourly, fixed: R.fixedNow, mult: R.mult }, R9], mode)
    console.log(`| ${q.value} (${q.label}) | ${r.batches} | ${mode} | ${brl(r.materials)} | ${brl(r.time)} | ${brl(r.setupStage)} | ${brl(r.setupResource)} | ${brl(r.total)} | ${brl(r.unit)} |`)
  }
}
console.log('')


console.log('## C) Invariantes da modalidade (com R1 aplicado)')
console.log('')
for (const s of SCN) {
  for (const q of quantitiesOf(s)) {
    const byMode = Object.fromEntries(MODES.map((m) => [m, pick(s, q, R.fixedR1, m)]))
    const batches = byMode.stage.batches
    const expectedResource = money(mul(R.fixedR1, String(batches)))
    const expectedStage = money(mul(s.sc, String(batches)))
    const dStage = money(sub(byMode.stage_plus_resource.total, byMode.stage.total))
    const dResource = money(sub(byMode.stage_plus_resource.total, byMode.resource.total))
    const okMaterials = new Set(MODES.map((m) => byMode[m].materials)).size === 1
    const okTime = new Set(MODES.map((m) => byMode[m].time)).size === 1
    const okStage = dStage === expectedResource
    const okResource = dResource === expectedStage
    console.log(`- ${s.key} / ${q.label} / ${batches} lote(s): materiais iguais=${okMaterials}, tempo igual=${okTime}, Δ(etapa+recursos − etapa)=${dStage} (esperado ${expectedResource}) OK=${okStage}, Δ(etapa+recursos − recursos)=${dResource} (esperado ${expectedStage}) OK=${okResource}`)
    console.log(`  totais: stage=${byMode.stage.total} | resource=${byMode.resource.total} | stage_plus_resource=${byMode.stage_plus_resource.total}`)
  }
}

console.log('')
console.log('## D) Conferência BigInt × ponto flutuante')
console.log(`- ${rows.length} combinações calculadas, ${gaps.length} divergência(s) acima de R$ 0,0001`)
gaps.forEach((g) => console.log(`  - ${g.id}: gap=${g.gap}`))

const expected = {
  generatedAt: new Date().toISOString(),
  source: 'technical_sheet_stage_materials / technical_sheet_stage_resources / materials / productive_resources (gpros_grafica_dev)',
  resource: { code: R.code, hourlyCost: R.hourly, multiplicity: R.mult, fixedSetupCostNow: R.fixedNow, fixedSetupCostR1: R.fixedR1 },
  scenarios: SCN.map((s) => ({
    key: s.key,
    sheet: s.sheet,
    version: s.version,
    stage: s.stage,
    baseQuantity: s.bq,
    baseUnit: s.bu,
    currentMode: s.mode,
    cases: quantitiesOf(s).flatMap((q) => MODES.map((mode) => {
      const r = pick(s, q, R.fixedR1, mode)
      const now = pick(s, q, R.fixedNow, mode)
      return {
        quantity: q.value,
        lotLabel: q.label,
        mode,
        materials: r.materials,
        materialRows: r.materialRows,
        time: r.time,
        setupStage: r.setupStage,
        setupResource: r.setupResource,
        setup: r.setup,
        informative: r.informative,
        total: r.total,
        unit: r.unit,
        totalWithCurrentResourceCost: now.total,
        setupPerBatch: {
          stage: money(r.perBatch.stage),
          resource: money(r.perBatch.resource),
          batches: r.perBatch.batches,
        },
      }
    })),
  })),
  modalitiesSheet: {
    note: 'Ficha nova "HML-R13F42-MOD" (proposta; não existe no banco). 3 etapas, mesma base 1 m², material 3 e recurso 1.',
    baseQuantity: MSHEET.base,
    baseUnit: MSHEET.baseUnit,
    stages: MSHEET.stages,
    cases: ['1', '3'].flatMap((q) => [R.fixedNow, R.fixedR1].map((fixed) => {
      const m = computeSheetM(q, fixed)
      return {
        quantity: q,
        batches: m.batches,
        resourceFixedSetupCost: fixed,
        stages: m.rows.map((r) => ({
          sequence: r.seq, mode: r.mode, materials: r.materials, time: r.time,
          setupStage: r.setupStage, setupResource: r.setupResource,
        })),
        materials: m.materials,
        time: m.time,
        setupStage: m.setupStage,
        setupResource: m.setupResource,
        setup: m.setup,
        informative: m.informative,
        total: m.total,
      }
    })),
  },
}

// Normaliza para a precisão exibida na tela: dinheiro em 4 casas, custo
// unitário em 6. Assim a Etapa B compara strings exatamente com o que o
// painel mostra, sem depender de tolerância de ponto flutuante.
// `fmt` sempre devolve 12 casas; `dec` corta para a precisão pedida depois
// do arredondamento half-up.
const dec = (v, n) => {
  const [i, f = ''] = round(v, n).split('.')
  return n === 0 ? i : i + '.' + f.slice(0, n)
}
const dm = (v) => dec(v, 4)
const du = (v) => dec(v, 6)

const normMoney = (c) => ({
  ...c,
  materials: dm(c.materials),
  materialRows: c.materialRows.map((r) => ({
    ...r,
    consumed: dm(r.consumed),
    withWaste: dm(r.withWaste),
    cost: dm(r.cost),
  })),
  time: dm(c.time),
  setupStage: dm(c.setupStage),
  setupResource: dm(c.setupResource),
  setup: dm(c.setup),
  informative: dm(c.informative),
  total: dm(c.total),
  unit: du(c.unit),
  totalWithCurrentResourceCost: dm(c.totalWithCurrentResourceCost),
  setupPerBatch: {
    stage: dm(c.setupPerBatch.stage),
    resource: dm(c.setupPerBatch.resource),
    batches: c.setupPerBatch.batches,
  },
})

const normal = {
  ...expected,
  scenarios: expected.scenarios.map((s) => ({ ...s, cases: s.cases.map(normMoney) })),
  modalitiesSheet: {
    ...expected.modalitiesSheet,
    cases: expected.modalitiesSheet.cases.map((c) => ({
      ...c,
      stages: c.stages.map((r) => ({
        ...r,
        materials: dm(r.materials),
        time: dm(r.time),
        setupStage: dm(r.setupStage),
        setupResource: dm(r.setupResource),
      })),
      materials: dm(c.materials),
      time: dm(c.time),
      setupStage: dm(c.setupStage),
      setupResource: dm(c.setupResource),
      setup: dm(c.setup),
      informative: dm(c.informative),
      total: dm(c.total),
    })),
  },
}

if (process.argv.includes('--json')) {
  console.log('')
  console.log(JSON.stringify(normal, null, 2))
} else {
  writeFileSync(new URL('./r13f42-expected.json', import.meta.url), JSON.stringify(normal, null, 2) + '\n')
  console.log('')
  console.log('r13f42-expected.json gravado ao lado deste script.')
}

