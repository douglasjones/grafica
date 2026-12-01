/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B4: cria a ficha **MO** (uma versão ativa
 * com as três modalidades de preparação), ativa pelo fluxo normal e homologa os
 * números de 1 m² e 3 m² contra a expectativa **externa** da Etapa A (§6.3).
 *
 * O que se prova aqui:
 *  1. a ficha nasce em rascunho e o motor responde **409** `version.not_active`
 *     (D-5) antes da ativação — asserção negativa;
 *  2. as três modalidades ficam gravadas como declaradas (`stage`, `resource`,
 *     `stage_plus_resource`), com `setup_cost` 40/60/35;
 *  3. depois de ativar, 1 m² → **1.458,6970** e 3 m² → **4.376,0909**, com
 *     preparação cobrada 120,50/361,50 (= 75,00+45,50 · 225,00+136,50) e
 *     **82,75/248,25 fora do total**;
 *  4. cada etapa cobra/informa exatamente a parcela da sua modalidade, com a
 *     parcela de recurso em R$ 22,75 por lote (R1 aplicada em B3);
 *  5. o banco confirma o que a API devolveu (3 etapas, 3 modalidades, 3 vínculos
 *     de material e 3 de recurso) — verificação independente da API.
 *
 * Escritas: `POST /technical-sheets`, `PUT /{id}/versions/{vid}` e
 * `PATCH /{id}/versions/{vid}/status` — as três do plano §4.3, nenhuma além.
 *
 * Execução: node r13f42b-b4-mo.mjs > r13f42b-b4.log 2>&1
 */
import { execFileSync } from 'node:child_process'
import { startDriver, dec, decEqual, BASE_URL } from './r13f42b-lib.mjs'

const TODAY = new Date().toISOString().slice(0, 10)

/** Ficha MO — Etapa A §4.3 (item de catálogo 4, base 1 m², operação 5). */
const MO = {
  code: 'HML-R13F42-MOD',
  name: 'HML R13-F4.2 — tres modalidades de preparacao',
  notes: 'Dado de homologacao da SPEC GRAF-BASE-04.R13-F4.2 (etapa B): uma versao ativa com as tres modalidades de custo de preparacao.',
  catalogItemId: 4,
  catalogItemCode: 'HML04B-ACM',
  operationId: 5,
  materialId: 3,
  materialCode: 'HML04B-ACM',
  materialCost: '187.4500',
  resourceId: 1,
  resourceCode: 'HML-BASE02',
  resourceSetup: '22.7500',
  resourceHourly: '192.4000',
  baseQuantity: '1.0000',
  baseUnit: 'square_meter',
  baseUnitLabel: 'Metro quadrado (m²)',
}

/** Etapa A §4.3 — uma etapa por modalidade, mesma operação/material/recurso. */
const STAGES = [
  {
    sequence: 1,
    label: 'Etapa 1 — custo da etapa',
    mode: 'stage',
    modeLabel: 'Somente custo da etapa',
    setupCost: '40',
    setupMinutes: '15',
    runMinutes: '2.5',
    materialQuantity: '1.05',
    materialWaste: '5',
  },
  {
    sequence: 2,
    label: 'Etapa 2 — custo dos recursos',
    mode: 'resource',
    modeLabel: 'Somente custo dos recursos',
    setupCost: '60',
    setupMinutes: '30',
    runMinutes: '45',
    materialQuantity: '1',
    materialWaste: '0',
  },
  {
    sequence: 3,
    label: 'Etapa 3 — etapa + recursos',
    mode: 'stage_plus_resource',
    modeLabel: 'Etapa + recursos',
    setupCost: '35',
    setupMinutes: '25',
    runMinutes: '60',
    materialQuantity: '2',
    materialWaste: '0',
  },
]

/**
 * Etapa A §6.3 — expectativa **externa** (calculada no relatório da Etapa A,
 * antes desta rodada), com R1 vigente e tolerância de R$ 0,0001.
 *
 * `notCharged` é a parcela que a modalidade da etapa **não** cobra; `batches`
 * são os lotes que pagam preparação (`ceil(Q / BQ)`).
 */
const CASES = [
  {
    key: 'Q1',
    quantity: '1',
    batches: 1,
    total: '1458.6970',
    materials: '769.0136',
    time: '569.1833',
    setup: '120.5000',
    setupStage: '75.0000',
    setupResource: '45.5000',
    notCharged: '82.7500',
    stages: [
      {
        total: '302.7803', materials: '206.6636', time: '56.1167',
        setup: '40.0000', declared: '40.0000', setupStage: '40.0000', setupResource: '0.0000',
        stageAmount: '40.0000', resourceAmount: '22.7500',
        stageCharged: true, resourceCharged: false, notCharged: '22.7500',
      },
      {
        total: '450.7000', materials: '187.4500', time: '240.5000',
        setup: '22.7500', declared: '60.0000', setupStage: '0.0000', setupResource: '22.7500',
        stageAmount: '60.0000', resourceAmount: '22.7500',
        stageCharged: false, resourceCharged: true, notCharged: '60.0000',
      },
      {
        total: '705.2167', materials: '374.9000', time: '272.5667',
        setup: '57.7500', declared: '35.0000', setupStage: '35.0000', setupResource: '22.7500',
        stageAmount: '35.0000', resourceAmount: '22.7500',
        stageCharged: true, resourceCharged: true, notCharged: '0.0000',
      },
    ],
  },
  {
    key: 'Q3',
    quantity: '3',
    batches: 3,
    total: '4376.0909',
    materials: '2307.0409',
    time: '1707.5500',
    setup: '361.5000',
    setupStage: '225.0000',
    setupResource: '136.5000',
    notCharged: '248.2500',
    stages: [
      {
        total: '908.3409', materials: '619.9909', time: '168.3500',
        setup: '120.0000', declared: '40.0000', setupStage: '120.0000', setupResource: '0.0000',
        stageAmount: '120.0000', resourceAmount: '68.2500',
        stageCharged: true, resourceCharged: false, notCharged: '68.2500',
      },
      {
        total: '1352.1000', materials: '562.3500', time: '721.5000',
        setup: '68.2500', declared: '60.0000', setupStage: '0.0000', setupResource: '68.2500',
        stageAmount: '180.0000', resourceAmount: '68.2500',
        stageCharged: false, resourceCharged: true, notCharged: '180.0000',
      },
      {
        total: '2115.6500', materials: '1124.7000', time: '817.7000',
        setup: '173.2500', declared: '35.0000', setupStage: '105.0000', setupResource: '68.2500',
        stageAmount: '105.0000', resourceAmount: '68.2500',
        stageCharged: true, resourceCharged: true, notCharged: '0.0000',
      },
    ],
  },
]

/** Payload de etapa no contrato `TechnicalSheetStagePayload` (R13-F2: modo sempre explícito). */
const stagePayload = (stage) => ({
  sequence: stage.sequence,
  productive_operation_id: MO.operationId,
  label: stage.label,
  setup_time_minutes: Number(stage.setupMinutes),
  setup_cost: Number(stage.setupCost),
  setup_cost_mode: stage.mode,
  run_time_minutes: Number(stage.runMinutes),
  is_parallelizable: false,
  is_outsourced: false,
  outsourced_cost: null,
  outsourced_cost_basis: null,
  outsourced_supplier_name: null,
  notes: null,
  resources: [
    { productive_resource_id: MO.resourceId, quantity: 1, is_primary: true, notes: null },
  ],
  materials: [
    {
      material_id: MO.materialId,
      consumption_mode: 'per_unit',
      quantity: Number(stage.materialQuantity),
      unit: MO.baseUnit,
      material_unit_factor: null,
      base_unit_factor: null,
      waste_percent: Number(stage.materialWaste),
      notes: null,
    },
  ],
})

/** Consulta de leitura no MySQL do container de dev (verificação independente da API). */
const sql = (query) => execFileSync(
  'docker',
  ['exec', '-i', 'gpros_grafica_dev_mysql', 'sh', '-lc',
    'mysql -N -B -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" 2>/dev/null'],
  { input: query, encoding: 'utf8' },
).trim()


const driver = await startDriver({ port: 9407, tag: 'r13f42b-b4' })
const results = { prereq: {}, creation: {}, draft: {}, draftCost: {}, persisted: {}, cases: {}, database: {} }
const calls = []
let aborted = null


try {
  const login = await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  /** Chamada direta na API real (Node) — registrada para a contagem de escritas. */
  const api = async (method, path, body) => {
    const response = await fetch(`${BASE_URL}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    const payload = await response.json().catch(() => null)
    calls.push({ method, path, status: response.status })
    return { status: response.status, body: payload }
  }

  const getJson = (path) => api('GET', path)

  driver.record('B4-LOGIN', 'Login real na aplicação', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token da sessão para as chamadas diretas', ok: typeof token === 'string' && token.length > 20 },
  ])


  // --- Pré-requisitos: tudo o que a MO usa existe e está ativo -----------------
  driver.setStep('B4-PREREQ')

  const options = await getJson('/technical-sheets/options')
  const optionsData = options.body?.data ?? {}
  const catalogItem = (optionsData.items ?? []).find((item) => Number(item.id) === MO.catalogItemId) ?? null
  const materialOption = (optionsData.materials ?? []).find((item) => Number(item.id) === MO.materialId) ?? null
  const resourceOption = (optionsData.resources ?? []).find((item) => Number(item.id) === MO.resourceId) ?? null
  const operationOption = (optionsData.operations ?? []).find((item) => Number(item.id) === MO.operationId) ?? null
  const modes = optionsData.setup_cost_modes ?? []
  const modeCodes = modes.map((item) => item.value ?? item.code ?? item)
  const modeLabelOf = (code) => {
    const found = modes.find((item) => (item.value ?? item.code ?? item) === code)
    return found ? (found.label ?? null) : null
  }

  const existing = await getJson(`/technical-sheets?search=${encodeURIComponent(MO.code)}&per_page=5`)
  const sameCode = (existing.body?.data ?? []).filter((item) => item.code === MO.code)
  const resourceDetail = await getJson(`/productive-resources/${MO.resourceId}`)
  const r1 = resourceDetail.body?.data ?? {}

  results.prereq = {
    optionsStatus: options.status,
    catalogItem: catalogItem ? { code: catalogItem.code, unit: catalogItem.unit } : null,
    material: materialOption ? { code: materialOption.code, unit: materialOption.unit } : null,
    resource: resourceOption ? {
      code: resourceOption.code,
      type: resourceOption.type ?? null,
      fixedSetupCost: resourceOption.fixed_setup_cost ?? null,
    } : null,
    resourceDetailStatus: resourceDetail.status,
    resourceDetail: {
      status: r1.status ?? null,
      hourlyCost: r1.hourly_cost ?? null,
      fixedSetupCost: r1.fixed_setup_cost ?? null,
    },
    operation: operationOption ? { id: operationOption.id } : null,
    modeCodes,
    existingSameCode: sameCode.length,
  }

  driver.record('B4-PREREQ', 'Referências da MO existem e o código está livre', [
    { label: 'GET /technical-sheets/options respondeu 200', ok: options.status === 200, actual: options.status, expected: 200 },
    { label: 'item de catálogo 4 (HML04B-ACM) listado em m²', ok: Boolean(catalogItem) && catalogItem.code === MO.catalogItemCode && catalogItem.unit === MO.baseUnit, actual: `${results.prereq.catalogItem?.code ?? null}/${results.prereq.catalogItem?.unit ?? null}`, expected: `${MO.catalogItemCode}/${MO.baseUnit}` },
    { label: 'material 3 (HML04B-ACM) listado em m²', ok: Boolean(materialOption) && materialOption.code === 'HML04B-ACM' && materialOption.unit === MO.baseUnit, actual: `${results.prereq.material?.code ?? null}/${results.prereq.material?.unit ?? null}`, expected: `HML04B-ACM/${MO.baseUnit}` },
    { label: 'recurso 1 (HML-BASE02) listado para a ficha', ok: Boolean(resourceOption) && resourceOption.code === MO.resourceCode, actual: results.prereq.resource?.code ?? null, expected: MO.resourceCode },
    { label: 'R1 visível em /options: fixed_setup_cost = 22,7500', ok: decEqual(resourceOption?.fixed_setup_cost, MO.resourceSetup), actual: resourceOption?.fixed_setup_cost ?? null, expected: MO.resourceSetup },
    { label: 'GET /productive-resources/1 respondeu 200', ok: resourceDetail.status === 200, actual: resourceDetail.status, expected: 200 },
    { label: 'R1 ativo com custo/hora 192,4000 e preparação 22,7500', ok: r1.status === 'active' && decEqual(r1.hourly_cost, MO.resourceHourly) && decEqual(r1.fixed_setup_cost, MO.resourceSetup), actual: `${r1.status ?? null}/${r1.hourly_cost ?? null}/${r1.fixed_setup_cost ?? null}`, expected: `active/${MO.resourceHourly}/${MO.resourceSetup}` },
    { label: 'operação 5 (da MO) listada', ok: Boolean(operationOption) && Number(operationOption.id) === MO.operationId, actual: results.prereq.operation?.id ?? null, expected: MO.operationId },
    { label: 'as 3 modalidades são oferecidas pelo servidor', ok: STAGES.every((stage) => modeCodes.includes(stage.mode)), actual: modeCodes.join(','), expected: STAGES.map((stage) => stage.mode).join(',') },
    { label: 'rótulos das modalidades vêm do servidor', ok: STAGES.every((stage) => modeLabelOf(stage.mode) === stage.modeLabel), actual: STAGES.map((stage) => modeLabelOf(stage.mode)).join(' | '), expected: STAGES.map((stage) => stage.modeLabel).join(' | ') },
    { label: `código ${MO.code} ainda não existe`, ok: sameCode.length === 0, actual: sameCode.length, expected: 0 },
  ])



  // --- Criação: ficha + versão 1 em rascunho ----------------------------------
  driver.setStep('B4-CRIACAO')

  const createBody = {
    catalog_item_id: MO.catalogItemId,
    code: MO.code,
    name: MO.name,
    notes: MO.notes,
    version: {
      base_quantity: Number(MO.baseQuantity),
      base_unit: MO.baseUnit,
      commercial_unit_factor: null,
      effective_from: TODAY,
      notes: 'Versao da homologacao: etapas 1..3 cobrem stage, resource e stage_plus_resource.',
      stages: [],
      variables: [],
    },
  }

  const created = await api('POST', '/technical-sheets', createBody)
  const sheetId = Number(created.body?.data?.id ?? 0)

  results.creation = {
    status: created.status,
    message: created.body?.message ?? null,
    sheetId: sheetId || null,
    code: created.body?.data?.code ?? null,
  }

  driver.record('B4-CRIACAO', 'Ficha MO criada em rascunho (POST /technical-sheets)', [
    { label: 'POST respondeu 201', ok: created.status === 201, actual: created.status, expected: 201 },
    { label: 'ficha criada com id', ok: sheetId > 0, actual: sheetId || null },
    { label: 'código devolvido = código enviado', ok: created.body?.data?.code === MO.code, actual: created.body?.data?.code ?? null, expected: MO.code },
    { label: 'mensagem de criação do servidor', ok: typeof created.body?.message === 'string' && created.body.message.length > 0, actual: created.body?.message ?? null },
  ])

  const detail = await getJson(`/technical-sheets/${sheetId}`)
  const sheet = detail.body?.data ?? {}
  const draft = sheet.current_version ?? {}
  const draftStages = draft.stages ?? []

  results.draft = {
    status: detail.status,
    baseQuantity: draft.base_quantity ?? null,
    baseUnit: draft.base_unit ?? null,
    versionStatus: draft.status ?? null,
    versionNumber: draft.version ?? null,
    versionId: draft.id ?? null,
    stages: draftStages.length,
  }

  driver.record('B4-RASCUNHO', 'Versão 1 nasce em rascunho, com o lote base declarado', [
    { label: 'GET da ficha respondeu 200', ok: detail.status === 200, actual: detail.status, expected: 200 },
    { label: 'versão corrente é a 1', ok: Number(draft.version) === 1, actual: draft.version ?? null, expected: 1 },
    { label: 'versão em rascunho (não ativa)', ok: draft.status === 'draft', actual: draft.status ?? null, expected: 'draft' },
    { label: 'lote base = 1 m²', ok: decEqual(draft.base_quantity, MO.baseQuantity), actual: draft.base_quantity ?? null, expected: MO.baseQuantity },
    { label: 'unidade base = square_meter', ok: draft.base_unit === MO.baseUnit, actual: draft.base_unit ?? null, expected: MO.baseUnit },
    { label: 'ficha nasce sem etapas', ok: draftStages.length === 0, actual: draftStages.length, expected: 0 },
  ])


  // --- D-5: rascunho não pode ser calculado (409) -----------------------------
  driver.setStep('B4-D5')

  const draftVersionId = Number(draft.id ?? 0)
  const draftCost = await getJson(`/technical-sheets/${sheetId}/versions/${draftVersionId}/cost?quantity=1`)
  const draftError = draftCost.body ?? {}

  results.draftCost = {
    status: draftCost.status,
    code: draftError.code ?? null,
    message: draftError.message ?? null,
    hasData: (draftCost.body?.data ?? null) !== null,
  }

  driver.record('B4-D5', 'Rascunho não é calculável: 409 version.not_active (D-5)', [
    { label: '/cost do rascunho respondeu 409', ok: draftCost.status === 409, actual: draftCost.status, expected: 409 },
    { label: 'código do erro = version.not_active', ok: draftError.code === 'version.not_active', actual: draftError.code ?? null, expected: 'version.not_active' },
    { label: 'nenhum total é devolvido no bloqueio', ok: results.draftCost.hasData === false, actual: results.draftCost.hasData, expected: false },
  ])

  // --- PUT: as três etapas, uma por modalidade --------------------------------
  driver.setStep('B4-ETAPAS')

  const versionBody = {
    base_quantity: Number(MO.baseQuantity),
    base_unit: MO.baseUnit,
    commercial_unit_factor: null,
    effective_from: TODAY,
    notes: 'Versao da homologacao: etapas 1..3 cobrem stage, resource e stage_plus_resource.',
    stages: STAGES.map(stagePayload),
    variables: [],
  }

  const saved = await api('PUT', `/technical-sheets/${sheetId}/versions/${draftVersionId}`, versionBody)
  const savedVersion = saved.body?.data ?? {}
  const savedStages = savedVersion.stages ?? []

  results.persisted = {
    status: saved.status,
    message: saved.body?.message ?? null,
    stages: savedStages.map((stage) => ({
      sequence: stage.sequence,
      mode: stage.setup_cost_mode ?? null,
      modeLabel: stage.setup_cost_mode_label ?? null,
      setupCost: stage.setup_cost ?? null,
      setupMinutes: stage.setup_time_minutes ?? null,
      runMinutes: stage.run_time_minutes ?? null,
      resources: (stage.resources ?? []).length,
      materials: (stage.materials ?? []).length,
      materialQuantity: (stage.materials ?? [])[0]?.quantity ?? null,
      materialWaste: (stage.materials ?? [])[0]?.waste_percent ?? null,
      resourceQuantity: (stage.resources ?? [])[0]?.quantity ?? null,
    })),
    calculationReady: savedVersion.calculation_ready ?? null,
    blockers: (savedVersion.calculation_blockers ?? []).map((item) => item.code ?? item),
  }

  const persistedAssertions = [
    { label: 'PUT da versão respondeu 200', ok: saved.status === 200, actual: saved.status, expected: 200 },
    { label: 'versão ficou com 3 etapas', ok: savedStages.length === 3, actual: savedStages.length, expected: 3 },
  ]

  STAGES.forEach((stage, index) => {
    const row = results.persisted.stages[index] ?? {}
    persistedAssertions.push(
      { label: `etapa ${stage.sequence} · modalidade gravada = ${stage.mode}`, ok: row.mode === stage.mode, actual: row.mode ?? null, expected: stage.mode },
      { label: `etapa ${stage.sequence} · rótulo do servidor = ${stage.modeLabel}`, ok: row.modeLabel === stage.modeLabel, actual: row.modeLabel ?? null, expected: stage.modeLabel },
      { label: `etapa ${stage.sequence} · setup_cost = ${stage.setupCost}`, ok: decEqual(row.setupCost, stage.setupCost), actual: row.setupCost ?? null, expected: stage.setupCost },
      { label: `etapa ${stage.sequence} · preparação ${stage.setupMinutes} min · execução ${stage.runMinutes} min`, ok: decEqual(row.setupMinutes, stage.setupMinutes) && decEqual(row.runMinutes, stage.runMinutes), actual: `${row.setupMinutes}/${row.runMinutes}`, expected: `${stage.setupMinutes}/${stage.runMinutes}` },
      { label: `etapa ${stage.sequence} · 1 recurso e 1 material vinculados`, ok: Number(row.resources) === 1 && Number(row.materials) === 1, actual: `${row.resources}/${row.materials}`, expected: '1/1' },
      { label: `etapa ${stage.sequence} · material ${stage.materialQuantity} m² · perda ${stage.materialWaste}%`, ok: decEqual(row.materialQuantity, stage.materialQuantity) && decEqual(row.materialWaste, stage.materialWaste), actual: `${row.materialQuantity}/${row.materialWaste}`, expected: `${stage.materialQuantity}/${stage.materialWaste}` },
      { label: `etapa ${stage.sequence} · recurso 1 com quantidade 1,0000`, ok: decEqual(row.resourceQuantity, '1'), actual: row.resourceQuantity ?? null, expected: '1.0000' },
    )
  })

  persistedAssertions.push(
    { label: 'versão fica apta ao cálculo (sem pendências)', ok: results.persisted.calculationReady === true && results.persisted.blockers.length === 0, actual: `${results.persisted.calculationReady} · ${results.persisted.blockers.join(',') || 'sem pendências'}`, expected: 'true · sem pendências' },
  )

  driver.record('B4-ETAPAS', 'As três modalidades ficam gravadas na versão', persistedAssertions)


  // --- Ativação pelo fluxo normal (PATCH status) ------------------------------
  driver.setStep('B4-ATIVACAO')

  const activated = await api('PATCH', `/technical-sheets/${sheetId}/versions/${draftVersionId}/status`, { status: 'active' })
  const activatedData = activated.body?.data ?? {}
  const afterActivation = await getJson(`/technical-sheets/${sheetId}`)
  const activeSheet = afterActivation.body?.data ?? {}
  const activeVersion = activeSheet.current_version ?? {}

  results.activation = {
    status: activated.status,
    message: activated.body?.message ?? null,
    versionStatus: activatedData.status ?? null,
    versionStatusLabel: activatedData.status_label ?? null,
    activeVersionId: activeVersion.id ?? null,
    activeVersionStatus: activeVersion.status ?? null,
    isEditable: activeVersion.is_editable ?? null,
    calculationReady: activeVersion.calculation_ready ?? null,
    blockers: (activeVersion.calculation_blockers ?? []).map((item) => item.code ?? item),
    activatedAt: activeVersion.activated_at ?? null,
  }

  driver.record('B4-ATIVACAO', 'Versão ativada pelo fluxo normal e pronta para calcular', [
    { label: 'PATCH de status respondeu 200', ok: activated.status === 200, actual: activated.status, expected: 200 },
    { label: 'resposta do PATCH traz a versão ativa', ok: activatedData.status === 'active', actual: activatedData.status ?? null, expected: 'active' },
    { label: 'mensagem de ativação do servidor', ok: typeof activated.body?.message === 'string' && activated.body.message.length > 0, actual: activated.body?.message ?? null },
    { label: 'GET da ficha confirma a mesma versão ativa', ok: Number(activeVersion.id) === draftVersionId, actual: activeVersion.id ?? null, expected: draftVersionId },
    { label: 'versão ativa não é editável (somente leitura)', ok: activeVersion.is_editable === false, actual: activeVersion.is_editable ?? null, expected: false },
    { label: 'versão ativa apta ao cálculo', ok: activeVersion.calculation_ready === true, actual: activeVersion.calculation_ready ?? null, expected: true },
    { label: 'sem pendências de cadastro', ok: (activeVersion.calculation_blockers ?? []).length === 0, actual: (activeVersion.calculation_blockers ?? []).length, expected: 0 },
    { label: 'data de ativação registrada', ok: String(activeVersion.activated_at ?? '').slice(0, 10) === TODAY, actual: activeVersion.activated_at ?? null, expected: TODAY },
  ])


  // --- Homologação numérica: 1 m² e 3 m² -------------------------------------
  driver.setStep('B4-NUMERICO')

  const readCost = async (quantity) => {
    const response = await getJson(
      `/technical-sheets/${sheetId}/versions/${draftVersionId}/cost?quantity=${encodeURIComponent(quantity)}`,
    )
    const data = response.body?.data ?? {}

    const stages = (data.stages ?? []).map((stage) => {
      const breakdown = stage.setup_breakdown ?? {}
      const stageParcel = breakdown.stage ?? {}
      const resourceParcel = breakdown.resources ?? {}
      const row = (stage.resources ?? [])[0] ?? {}

      return {
        sequence: stage.sequence,
        mode: stage.setup_cost_mode ?? null,
        modeLabel: stage.setup_cost_mode_label ?? null,
        total: stage.total ?? null,
        materials: stage.materials_cost ?? null,
        time: stage.time_cost ?? null,
        setup: stage.setup_cost ?? null,
        declared: stage.setup_cost_declared ?? null,
        setupStage: stage.setup_cost_stage ?? null,
        setupResource: stage.setup_cost_resource ?? null,
        batches: breakdown.batches ?? null,
        chargedTotal: breakdown.charged_total ?? null,
        notChargedTotal: breakdown.not_charged_total ?? null,
        stagePerBatch: stageParcel.per_batch ?? null,
        stageAmount: stageParcel.amount ?? null,
        stageCharged: stageParcel.charged ?? null,
        resourcePerBatch: resourceParcel.per_batch ?? null,
        resourceAmount: resourceParcel.amount ?? null,
        resourceCharged: resourceParcel.charged ?? null,
        resourceCount: resourceParcel.count ?? null,
        rowFixedSetupCost: row.fixed_setup_cost ?? null,
        rowSetupPerBatch: row.setup_per_batch ?? null,
        rowSetupCost: row.setup_cost ?? null,
        rowSetupCharged: row.setup_cost_charged ?? null,
      }
    })

    return {
      status: response.status,
      quantity: data.quantity ?? null,
      baseQuantity: data.base_quantity ?? null,
      setupBatches: data.setup_batches ?? null,
      totals: {
        materials: data.totals?.materials ?? null,
        time: data.totals?.time ?? null,
        setup: data.totals?.setup ?? null,
        setupStage: data.totals?.setup_stage ?? null,
        setupResource: data.totals?.setup_resource ?? null,
        total: data.totals?.total ?? null,
        unitCost: data.totals?.unit_cost ?? null,
      },
      stages,
    }
  }


  for (const item of CASES) {
    const cost = await readCost(item.quantity)
    const notChargedSum = cost.stages.reduce((sum, stage) => sum + Number(stage.notChargedTotal ?? 0), 0)
    results.cases[item.key] = { quantity: item.quantity, notChargedSum: notChargedSum.toFixed(4), ...cost }

    const assertions = [
      { label: 'GET /cost respondeu 200', ok: cost.status === 200, actual: cost.status, expected: 200 },
      { label: `quantidade devolvida = ${item.quantity}`, ok: decEqual(cost.quantity, item.quantity), actual: cost.quantity, expected: item.quantity },
      { label: `lotes que pagam preparação = ${item.batches}`, ok: Number(cost.setupBatches) === item.batches, actual: cost.setupBatches, expected: item.batches },
      { label: `total da versão = ${item.total} (Etapa A §6.3)`, ok: decEqual(cost.totals.total, item.total), actual: cost.totals.total, expected: item.total },
      { label: `preparação cobrada = ${item.setup}`, ok: decEqual(cost.totals.setup, item.setup), actual: cost.totals.setup, expected: item.setup },
      { label: `preparação da etapa = ${item.setupStage}`, ok: decEqual(cost.totals.setupStage, item.setupStage), actual: cost.totals.setupStage, expected: item.setupStage },
      { label: `preparação dos recursos = ${item.setupResource}`, ok: decEqual(cost.totals.setupResource, item.setupResource), actual: cost.totals.setupResource, expected: item.setupResource },
      { label: 'sem dupla cobrança · setup = etapa + recursos', ok: decEqual(Number(cost.totals.setupStage ?? 0) + Number(cost.totals.setupResource ?? 0), cost.totals.setup), actual: `${cost.totals.setupStage} + ${cost.totals.setupResource}`, expected: cost.totals.setup },
      { label: `materiais = ${item.materials}`, ok: decEqual(cost.totals.materials, item.materials), actual: cost.totals.materials, expected: item.materials },
      { label: `tempo = ${item.time}`, ok: decEqual(cost.totals.time, item.time), actual: cost.totals.time, expected: item.time },
      { label: `fora do total = ${item.notCharged} (soma das parcelas informativas)`, ok: decEqual(notChargedSum.toFixed(4), item.notCharged), actual: notChargedSum.toFixed(4), expected: item.notCharged },
      { label: 'versão calculada tem as 3 etapas', ok: cost.stages.length === 3, actual: cost.stages.length, expected: 3 },
    ]


    item.stages.forEach((expected, index) => {
      const stage = cost.stages[index] ?? {}
      const spec = STAGES[index]
      const tag = `etapa ${spec.sequence} (${spec.mode})`

      assertions.push(
        { label: `${tag} · modalidade e rótulo`, ok: stage.mode === spec.mode && stage.modeLabel === spec.modeLabel, actual: `${stage.mode} · ${stage.modeLabel}`, expected: `${spec.mode} · ${spec.modeLabel}` },
        { label: `${tag} · total = ${expected.total}`, ok: decEqual(stage.total, expected.total), actual: stage.total, expected: expected.total },
        { label: `${tag} · materiais = ${expected.materials}`, ok: decEqual(stage.materials, expected.materials), actual: stage.materials, expected: expected.materials },
        { label: `${tag} · tempo = ${expected.time}`, ok: decEqual(stage.time, expected.time), actual: stage.time, expected: expected.time },
        { label: `${tag} · preparação cobrada = ${expected.setup}`, ok: decEqual(stage.setup, expected.setup), actual: stage.setup, expected: expected.setup },
        { label: `${tag} · setup declarado = ${expected.declared}`, ok: decEqual(stage.declared, expected.declared), actual: stage.declared, expected: expected.declared },
        { label: `${tag} · parcela da etapa = ${expected.setupStage}`, ok: decEqual(stage.setupStage, expected.setupStage), actual: stage.setupStage, expected: expected.setupStage },
        { label: `${tag} · parcela dos recursos = ${expected.setupResource}`, ok: decEqual(stage.setupResource, expected.setupResource), actual: stage.setupResource, expected: expected.setupResource },
        { label: `${tag} · lotes da decomposição = ${item.batches}`, ok: Number(stage.batches) === item.batches, actual: stage.batches, expected: item.batches },
        { label: `${tag} · cobrado na etapa = ${expected.setup}`, ok: decEqual(stage.chargedTotal, expected.setup), actual: stage.chargedTotal, expected: expected.setup },
        { label: `${tag} · etapa: ${expected.stageAmount} (${expected.stageCharged ? 'cobrado' : 'informativo'})`, ok: decEqual(stage.stageAmount, expected.stageAmount) && stage.stageCharged === expected.stageCharged, actual: `${stage.stageAmount} · ${stage.stageCharged}`, expected: `${expected.stageAmount} · ${expected.stageCharged}` },
        { label: `${tag} · etapa por lote = ${expected.declared}`, ok: decEqual(stage.stagePerBatch, expected.declared), actual: stage.stagePerBatch, expected: expected.declared },
        { label: `${tag} · recursos: ${expected.resourceAmount} (${expected.resourceCharged ? 'cobrado' : 'informativo'})`, ok: decEqual(stage.resourceAmount, expected.resourceAmount) && stage.resourceCharged === expected.resourceCharged, actual: `${stage.resourceAmount} · ${stage.resourceCharged}`, expected: `${expected.resourceAmount} · ${expected.resourceCharged}` },
        { label: `${tag} · recurso por lote = R$ 22,75 (R1) · 1 recurso`, ok: decEqual(stage.resourcePerBatch, MO.resourceSetup) && Number(stage.resourceCount) === 1, actual: `${stage.resourcePerBatch} · ${stage.resourceCount}`, expected: `${MO.resourceSetup} · 1` },
        { label: `${tag} · fora do total = ${expected.notCharged}`, ok: decEqual(stage.notChargedTotal, expected.notCharged), actual: stage.notChargedTotal, expected: expected.notCharged },
        { label: `${tag} · grade do recurso: fixo/período/lote coerentes`, ok: decEqual(stage.rowFixedSetupCost, MO.resourceSetup) && decEqual(stage.rowSetupPerBatch, MO.resourceSetup) && decEqual(stage.rowSetupCost, expected.resourceAmount), actual: `${stage.rowFixedSetupCost} · ${stage.rowSetupPerBatch} · ${stage.rowSetupCost}`, expected: `${MO.resourceSetup} · ${MO.resourceSetup} · ${expected.resourceAmount}` },
        { label: `${tag} · grade do recurso marca ${expected.resourceCharged ? 'cobrado' : 'informativo'}`, ok: stage.rowSetupCharged === expected.resourceCharged, actual: stage.rowSetupCharged, expected: expected.resourceCharged },
      )
    })

    // §6.4: o motor arredonda no fim; as colunas podem diferir R$ 0,0001.
    const columnSum = cost.stages.reduce((sum, stage) => sum + Number(stage.total ?? 0), 0)
    assertions.push({
      label: 'soma das colunas ≈ total do motor (±0,0002)',
      ok: decEqual(columnSum.toFixed(4), cost.totals.total, 0.0002),
      actual: columnSum.toFixed(4),
      expected: cost.totals.total,
    })

    driver.record(`B4-${item.key}`, `MO · ${item.quantity} m² — Etapa A §6.3 (${item.total})`, assertions)
  }


  // --- B5: a mesma ficha na interface (Visão geral → Custo estimado) ---------
  driver.setStep('B5-UI')

  const panelPath = `/fichas-tecnicas/${sheetId}?tab=visao-geral&version=${draftVersionId}`
  await driver.navigate(panelPath, '!!document.querySelector("#cost-calculate")', { settle: 1800 })

  const READ_PANEL = `(() => {
    const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : null);
    const rowsOf = (root) => Array.from((root && root.querySelectorAll('table tbody tr')) || []);
    const cellOf = (row, index) => {
      const cell = row.children[index] || null;

      return {
        text: textOf(cell) || '',
        badge: textOf(cell && cell.querySelector('.badge')),
        strong: textOf(cell && cell.querySelector('strong')),
      };
    };
    const breakdown = document.querySelector('#cost-setup-breakdown');
    const resources = document.querySelector('#cost-resources');

    return {
      breakdownRows: rowsOf(breakdown).map((row) => ({
        cells: Array.from(row.children).map((cell, index) => cellOf(row, index)),
      })),
      resourceRows: rowsOf(resources).map((row) => ({
        cells: Array.from(row.children).map((cell, index) => cellOf(row, index)),
      })),
      total: textOf(document.querySelector('#cost-total')),
      unit: textOf(document.querySelector('#cost-unit')),
      setupTotal: textOf(document.querySelector('#cost-setup-total')),
      setupStage: textOf(document.querySelector('#cost-setup-stage')),
      setupResource: textOf(document.querySelector('#cost-setup-resource')),
      batches: textOf(document.querySelector('#cost-setup-batches')),
      quantityResult: textOf(document.querySelector('#cost-quantity-result')),
      informativeNote: textOf(document.querySelector('#cost-setup-informative-note')),
      error: textOf(document.querySelector('#cost-error')),
      blockers: document.querySelectorAll('#cost-blockers li').length,
      fallback: textOf(document.querySelector('#cost-fallback-note')),
    };
  })()`

  /** Índices das colunas oficiais das duas tabelas (ver `setupColumns`/`resourceColumns`). */
  const BREAKDOWN = { stageAmount: 2, resourceAmount: 3, chargedTotal: 4, notCharged: 5 }
  const RESOURCE = { perBatch: 6, setup: 7 }


  for (const item of CASES) {
    await driver.setInput('#cost-quantity', item.quantity)
    await driver.click('#cost-calculate')

    const rowsReady = await driver.waitUntil(
      `(() => {
        const rows = document.querySelectorAll('#cost-setup-breakdown table tbody tr').length;
        const quantity = (document.querySelector('#cost-quantity-result')?.innerText || '').trim();
        return rows === 3 && quantity.startsWith(${JSON.stringify(String(item.quantity))});
      })()`,
      { timeout: 20000 },
    )

    const ui = await driver.read(READ_PANEL)
    results.cases[item.key].ui = ui

    await driver.shot(`b5-mo-q${item.quantity}`)

    const uiAssertions = [
      { label: 'a decomposição renderizou as 3 etapas', ok: rowsReady && ui.breakdownRows.length === 3, actual: ui.breakdownRows.length, expected: 3 },
      { label: 'a tela não mostra erro de cálculo', ok: ui.error === null && ui.blockers === 0, actual: `${ui.error ?? 'sem erro'} · ${ui.blockers} pendência(s)`, expected: 'sem erro · 0 pendência(s)' },
      { label: `total na tela = ${item.total}`, ok: decEqual(ui.total, item.total), actual: dec(ui.total), expected: item.total },
      { label: `preparação cobrada na tela = ${item.setup}`, ok: decEqual(ui.setupTotal, item.setup), actual: dec(ui.setupTotal), expected: item.setup },
      { label: `preparação da etapa na tela = ${item.setupStage}`, ok: decEqual(ui.setupStage, item.setupStage), actual: dec(ui.setupStage), expected: item.setupStage },
      { label: `preparação dos recursos na tela = ${item.setupResource}`, ok: decEqual(ui.setupResource, item.setupResource), actual: dec(ui.setupResource), expected: item.setupResource },
      { label: `lotes de preparação na tela = ${item.batches}`, ok: String(ui.batches ?? '').trim() === String(item.batches), actual: ui.batches, expected: item.batches },
      { label: `quantidade calculada na tela = ${item.quantity} m²`, ok: decEqual(ui.quantityResult, item.quantity) && (ui.quantityResult ?? '').includes('Metro quadrado'), actual: ui.quantityResult, expected: item.quantity },
      { label: 'aviso de parcela informativa visível', ok: Boolean(ui.informativeNote) && ui.informativeNote.includes('Informativo') && ui.informativeNote.includes('não a cobra'), actual: (ui.informativeNote ?? '').slice(0, 140) },
      { label: 'ficha ativa, sem nota de fallback (D-5)', ok: ui.fallback === null, actual: ui.fallback ?? null, expected: null },
    ]

    item.stages.forEach((expected, index) => {
      const row = ui.breakdownRows[index] ?? { cells: [] }
      const spec = STAGES[index]
      const tag = `UI · etapa ${spec.sequence} (${spec.mode})`
      const stageCell = row.cells[BREAKDOWN.stageAmount] ?? {}
      const resourceCell = row.cells[BREAKDOWN.resourceAmount] ?? {}

      uiAssertions.push(
        { label: `${tag} · modalidade exibida`, ok: (row.cells[1]?.text ?? '').includes(spec.modeLabel), actual: (row.cells[1]?.text ?? '').slice(0, 80), expected: spec.modeLabel },
        { label: `${tag} · custo da etapa ${expected.stageAmount} + selo ${expected.stageCharged ? 'Cobrado' : 'Informativo'}`, ok: decEqual(stageCell.strong, expected.stageAmount) && stageCell.badge === (expected.stageCharged ? 'Cobrado' : 'Informativo'), actual: `${dec(stageCell.strong)} · ${stageCell.badge}`, expected: `${expected.stageAmount} · ${expected.stageCharged ? 'Cobrado' : 'Informativo'}` },
        { label: `${tag} · custo dos recursos ${expected.resourceAmount} + selo ${expected.resourceCharged ? 'Cobrado' : 'Informativo'}`, ok: decEqual(resourceCell.strong, expected.resourceAmount) && resourceCell.badge === (expected.resourceCharged ? 'Cobrado' : 'Informativo'), actual: `${dec(resourceCell.strong)} · ${resourceCell.badge}`, expected: `${expected.resourceAmount} · ${expected.resourceCharged ? 'Cobrado' : 'Informativo'}` },
        { label: `${tag} · cobrado na etapa = ${expected.setup}`, ok: decEqual(row.cells[BREAKDOWN.chargedTotal]?.strong, expected.setup), actual: dec(row.cells[BREAKDOWN.chargedTotal]?.strong), expected: expected.setup },
        { label: `${tag} · fora do total = ${expected.notCharged}`, ok: decEqual(row.cells[BREAKDOWN.notCharged]?.text, expected.notCharged), actual: dec(row.cells[BREAKDOWN.notCharged]?.text), expected: expected.notCharged },
        { label: `${tag} · nota “R$ 22,75 por lote × ${item.batches}”`, ok: (resourceCell.text ?? '').includes(`R$ 22,75 por lote × ${item.batches} lote(s)`), actual: (resourceCell.text ?? '').slice(0, 160) },
      )
    })
    uiAssertions.push({
      label: 'grade de recursos com uma linha por etapa',
      ok: ui.resourceRows.length === 3,
      actual: ui.resourceRows.length,
      expected: 3,
    })

    item.stages.forEach((expected, index) => {
      const resourceRow = ui.resourceRows[index] ?? { cells: [] }
      const perBatchCell = resourceRow.cells[RESOURCE.perBatch] ?? {}
      const setupCell = resourceRow.cells[RESOURCE.setup] ?? {}
      const spec = STAGES[index]
      const tag = `UI · grade de recursos · etapa ${spec.sequence}`
      const badge = expected.resourceCharged ? 'Cobrado' : 'Informativo'

      uiAssertions.push(
        { label: `${tag} · recurso principal da etapa listado`, ok: (resourceRow.cells[1]?.text ?? '').includes('principal'), actual: (resourceRow.cells[1]?.text ?? '').slice(0, 80) },
        { label: `${tag} · preparação/lote = R$ 22,75`, ok: decEqual(perBatchCell.text, MO.resourceSetup), actual: dec(perBatchCell.text), expected: MO.resourceSetup },
        { label: `${tag} · preparação do período = ${expected.resourceAmount} + selo ${badge}`, ok: decEqual(setupCell.strong, expected.resourceAmount) && setupCell.badge === badge, actual: `${dec(setupCell.strong)} · ${setupCell.badge}`, expected: `${expected.resourceAmount} · ${badge}` },
      )
    })

    driver.record(`B5-Q${item.quantity}`, `UI · MO ${item.quantity} m² — painel Custo estimado (${item.total})`, uiAssertions)
  }


  // --- Banco: o que a API devolveu está gravado (verificação independente) ----
  driver.setStep('B4-BANCO')

  const splitRows = (text) => text.split('\n').filter((line) => line.trim() !== '').map((line) => line.split('\t'))

  const dbSheet = splitRows(sql(`SELECT id, code, last_version_number FROM technical_sheets WHERE code = '${MO.code}' AND deleted_at IS NULL`))[0] ?? []
  const dbVersions = splitRows(sql(`SELECT id, version, status, base_quantity, base_unit, DATE_FORMAT(activated_at, '%Y-%m-%d') FROM technical_sheet_versions WHERE technical_sheet_id = ${sheetId} ORDER BY version`))
  const dbStages = splitRows(sql(`SELECT sequence, setup_cost_mode, setup_cost, setup_time_minutes, run_time_minutes FROM technical_sheet_stages WHERE technical_sheet_version_id = ${draftVersionId} ORDER BY sequence`))
  const dbMaterials = splitRows(sql(`SELECT s.sequence, m.material_id, m.quantity, m.unit, m.waste_percent FROM technical_sheet_stage_materials m INNER JOIN technical_sheet_stages s ON s.id = m.technical_sheet_stage_id WHERE s.technical_sheet_version_id = ${draftVersionId} ORDER BY s.sequence`))
  const dbResources = splitRows(sql(`SELECT s.sequence, r.productive_resource_id, r.quantity, r.is_primary FROM technical_sheet_stage_resources r INNER JOIN technical_sheet_stages s ON s.id = r.technical_sheet_stage_id WHERE s.technical_sheet_version_id = ${draftVersionId} ORDER BY s.sequence`))

  results.database = { sheet: dbSheet, versions: dbVersions, stages: dbStages, materials: dbMaterials, resources: dbResources }

  const dbAssertions = [
    { label: 'ficha gravada com o id devolvido pela API', ok: Number(dbSheet[0]) === sheetId, actual: dbSheet[0] ?? null, expected: sheetId },
    { label: 'código gravado = HML-R13F42-MOD', ok: dbSheet[1] === MO.code, actual: dbSheet[1] ?? null, expected: MO.code },
    { label: 'last_version_number = 1 (uma versão)', ok: Number(dbSheet[2]) === 1, actual: dbSheet[2] ?? null, expected: 1 },
    { label: 'banco registra 1 versão, ativa, ativada hoje', ok: dbVersions.length === 1 && dbVersions[0][2] === 'active' && dbVersions[0][5] === TODAY, actual: dbVersions.map((row) => row.join('/')).join(' | '), expected: `1 · active · ${TODAY}` },
    { label: 'banco registra 3 etapas', ok: dbStages.length === 3, actual: dbStages.length, expected: 3 },
    { label: 'banco registra 3 vínculos de material', ok: dbMaterials.length === 3, actual: dbMaterials.length, expected: 3 },
    { label: 'banco registra 3 vínculos de recurso', ok: dbResources.length === 3, actual: dbResources.length, expected: 3 },
  ]

  STAGES.forEach((stage, index) => {
    const row = dbStages[index] ?? []
    const materialRow = dbMaterials[index] ?? []
    const resourceRow = dbResources[index] ?? []

    dbAssertions.push(
      { label: `banco · etapa ${stage.sequence} com modalidade ${stage.mode}`, ok: row[1] === stage.mode, actual: row[1] ?? null, expected: stage.mode },
      { label: `banco · etapa ${stage.sequence} com setup_cost ${stage.setupCost}`, ok: decEqual(row[2], stage.setupCost), actual: row[2] ?? null, expected: stage.setupCost },
      { label: `banco · etapa ${stage.sequence} com preparação ${stage.setupMinutes} min e execução ${stage.runMinutes} min`, ok: decEqual(row[3], stage.setupMinutes) && decEqual(row[4], stage.runMinutes), actual: `${row[3]}/${row[4]}`, expected: `${stage.setupMinutes}/${stage.runMinutes}` },
      { label: `banco · etapa ${stage.sequence} com material 3 em m² (${stage.materialQuantity} · perda ${stage.materialWaste}%)`, ok: Number(materialRow[1]) === MO.materialId && materialRow[3] === MO.baseUnit && decEqual(materialRow[2], stage.materialQuantity) && decEqual(materialRow[4], stage.materialWaste), actual: `${materialRow[1]}/${materialRow[3]}/${materialRow[2]}/${materialRow[4]}`, expected: `${MO.materialId}/${MO.baseUnit}/${stage.materialQuantity}/${stage.materialWaste}` },
      { label: `banco · etapa ${stage.sequence} com recurso 1 principal`, ok: Number(resourceRow[1]) === MO.resourceId && Number(resourceRow[3]) === 1 && decEqual(resourceRow[2], '1'), actual: `${resourceRow[1]}/${resourceRow[2]}/${resourceRow[3]}`, expected: `${MO.resourceId}/1.0000/1` },
    )
  })

  driver.record('B4-BANCO', 'Banco de dev confirma a versão ativa e as três modalidades', dbAssertions)


  // --- Fechamento: escritas exatamente as do plano, sem ruído -----------------
  const unsafe = calls.filter((call) => !['GET', 'HEAD', 'OPTIONS'].includes(call.method))
  const expectedWrites = ['POST /technical-sheets', `PUT /technical-sheets/${sheetId}/versions/${draftVersionId}`, `PATCH /technical-sheets/${sheetId}/versions/${draftVersionId}/status`]
  const actualWrites = unsafe.map((call) => `${call.method} ${call.path}`)
  const browserWrites = driver.state.writes.filter((item) => !item.url.includes('/auth/login'))

  driver.record('B4-ESCRITAS', 'Exatamente as três escritas do plano, nenhuma além', [
    { label: '3 chamadas não seguras (ficha, versão, status)', ok: unsafe.length === 3, actual: unsafe.length, expected: 3 },
    { label: 'escritas = POST ficha · PUT versão · PATCH status', ok: JSON.stringify(actualWrites) === JSON.stringify(expectedWrites), actual: actualWrites.join(' | '), expected: expectedWrites.join(' | ') },
    { label: 'as três responderam 201/200', ok: unsafe.every((call) => [200, 201].includes(call.status)), actual: unsafe.map((call) => call.status).join(','), expected: '201,200,200' },
    { label: 'nenhuma escrita pelo navegador (só GET após o login)', ok: browserWrites.length === 0, actual: browserWrites.map((item) => `${item.method} ${item.url}`).join(' | '), expected: 0 },
    { label: 'nenhum erro de console', ok: driver.state.consoleErrors.length === 0, actual: driver.state.consoleErrors.map((item) => item.text).join(' | ').slice(0, 300), expected: 0 },
    { label: 'nenhum erro de API no navegador', ok: driver.state.apiErrors.length === 0, actual: driver.state.apiErrors.map((item) => `${item.status} ${item.url}`).join(' | '), expected: 0 },
  ])

  driver.finish('r13f42b-b4.json', {
    date: TODAY,
    sheetId,
    versionId: draftVersionId,
    resource: MO.resourceCode,
    apiCalls: calls,
    prereq: results.prereq,
    creation: results.creation,
    draft: results.draft,
    draftCost: results.draftCost,
    persisted: results.persisted,
    activation: results.activation,
    cases: results.cases,
    database: results.database,
  })

  console.log(`\n=== B4/B5 · MO ${MO.code} (ficha ${sheetId} · versão ${draftVersionId}) ===`)
  console.log(`rascunho: /cost = ${results.draftCost.status} ${results.draftCost.code}`)
  console.log(`ativação: ${results.activation.versionStatus} em ${results.activation.activatedAt}`)

  for (const item of CASES) {
    const entry = results.cases[item.key]
    console.log(
      `${item.key} q=${item.quantity} · total ${entry.totals.total} (esperado ${item.total}) · ` +
        `preparação ${entry.totals.setup} · etapa ${entry.totals.setupStage} · recursos ${entry.totals.setupResource} · ` +
        `fora do total ${entry.notChargedSum} · lotes ${entry.setupBatches} · UI ${entry.ui?.total ?? '-'}`,
    )
  }
} catch (error) {
  aborted = error

  console.error('B4 abortado:', error)
  driver.record('B4-ABORTO', 'Roteiro interrompido', [
    { label: 'erro durante a execução', ok: false, actual: String(error && error.message) },
  ])
  driver.finish('r13f42b-b4.json', {
    date: TODAY,
    prereq: results.prereq,
    creation: results.creation,
    draft: results.draft,
    draftCost: results.draftCost,
    persisted: results.persisted,
    activation: results.activation,
    cases: results.cases,
    database: results.database,
    apiCalls: calls,
    aborted: String(error && error.message),
  })
} finally {
  await driver.close()
}

if (aborted) process.exitCode = 1

