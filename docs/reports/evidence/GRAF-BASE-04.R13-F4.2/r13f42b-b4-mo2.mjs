/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B4+B5 (desenho final): homologa o motor de
 * custo do R13 em **três fichas de homologação (MO-A, MO-B, MO-C)**, cada uma
 * com **uma etapa** na sua modalidade de preparação (`stage`, `resource`,
 * `stage_plus_resource`).
 *
 * Por que três fichas e não uma ficha com três etapas: o contrato do editor
 * (`ValidatesVersionPayload`) aplica `distinct` a
 * `stages.*.resources.*.productive_resource_id` e
 * `stages.*.materials.*.material_id` de forma **global na versão** — a mesma
 * máquina/papel não pode aparecer em duas etapas. O primeiro ensaio (ficha
 * 180, três etapas) foi recusado com 422 e as mensagens do servidor (“O recurso
 * está repetido na etapa.”) provam a divergência entre a regra e o texto.
 * Achado **F4.2-D1** (fora do escopo de correção desta fase), reproduzido em
 * `r13f42b-b4-diagnostico.mjs` e registrado no relatório da Etapa B.
 *
 * O que se prova aqui, com dados reais:
 *  1. a limpeza do ensaio descartado (ficha 180, rascunho nunca ativado);
 *  2. cada ficha nasce em rascunho e o motor responde **409** `version.not_active`
 *     (D-5) antes da ativação — asserção negativa por ficha;
 *  3. a modalidade fica gravada como declarada, com `setup_cost` 40/60/35;
 *  4. depois de ativar, os números batem com a expectativa **externa** da Etapa A
 *     (§6.3): 1 m² → 302,7803 / 450,7000 / 705,2167 e 3 m² → 908,3409 /
 *     1.352,1000 / 2.115,6500, com a parcela de recurso em R$ 22,75 por lote
 *     (R1 aplicada em B3) e 22,75 · 60,00 · 0,00 fora do total;
 *  5. o painel “Custo estimado” mostra os mesmos números, com selo
 *     Cobrado/Informativo por parcela;
 *  6. o banco de dev confirma o que a API devolveu (verificação independente).
 *
 * Escritas (§4.3): `DELETE /technical-sheets/180` (limpeza do ensaio descartado),
 * 3 × `POST /technical-sheets`, 3 × `PUT /{id}/versions/{vid}` e
 * 3 × `PATCH /{id}/versions/{vid}/status` — dez, nenhuma além.
 *
 * Execução: node r13f42b-b4-mo2.mjs > r13f42b-b4.log 2>&1
 */
import { execFileSync } from 'node:child_process'
import { startDriver, dec, decEqual, BASE_URL } from './r13f42b-lib.mjs'

const TODAY = new Date().toISOString().slice(0, 10)

/** Ficha descartada do primeiro ensaio (três etapas na mesma versão). */
const ABORTED_SHEET = 180

/** Referências comuns (Etapa A §4.3): item 4, operação 5, material 3, recurso 1 (R1). */
const REF = {
  catalogItemId: 4,
  catalogItemCode: 'HML04B-ACM',
  operationId: 5,
  materialId: 3,
  materialCode: 'HML04B-ACM',
  resourceId: 1,
  resourceCode: 'HML-BASE02',
  resourceSetup: '22.7500',
  resourceHourly: '192.4000',
  baseQuantity: '1.0000',
  baseUnit: 'square_meter',
  baseUnitLabel: 'Metro quadrado (m²)',
}

/**
 * Etapa A §4.3 — a mesma etapa em cada modalidade, agora uma por ficha.
 * `setupCost` é o custo fixo **declarado** por lote; `materialQuantity` +
 * `materialWaste` reproduzem o consumo da Etapa A em cada etapa.
 */
const SHEETS = [
  {
    key: 'A',
    code: 'HML-R13F42-MOA',
    name: 'HML R13-F4.2 — MO-A custo da etapa',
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
    key: 'B',
    code: 'HML-R13F42-MOB',
    name: 'HML R13-F4.2 — MO-B custo dos recursos',
    label: 'Etapa 1 — custo dos recursos',
    mode: 'resource',
    modeLabel: 'Somente custo dos recursos',
    setupCost: '60',
    setupMinutes: '30',
    runMinutes: '45',
    materialQuantity: '1',
    materialWaste: '0',
  },
  {
    key: 'C',
    code: 'HML-R13F42-MOC',
    name: 'HML R13-F4.2 — MO-C etapa + recursos',
    label: 'Etapa 1 — etapa + recursos',
    mode: 'stage_plus_resource',
    modeLabel: 'Etapa + recursos',
    setupCost: '35',
    setupMinutes: '25',
    runMinutes: '60',
    materialQuantity: '2',
    materialWaste: '0',
  },
]

const NOTES = 'Dado de homologacao da SPEC GRAF-BASE-04.R13-F4.2 (etapa B): uma etapa ativa por modalidade de custo de preparacao.'

/**
 * Etapa A §6.3 — expectativa **externa** (calculada no relatório da Etapa A,
 * antes desta rodada), com R1 vigente e tolerância de R$ 0,0001.
 *
 * `declared` é o custo fixo por lote; `stageAmount`/`resourceAmount` são as
 * parcelas do período (`por lote × lotes`); `*Charged` diz se a parcela entra no
 * total (modalidade) e `notCharged` é o que fica fora.
 */
const CASES = [
  {
    key: 'Q1',
    quantity: '1',
    batches: 1,
    expected: {
      A: {
        total: '302.7803', materials: '206.6636', time: '56.1167', setup: '40.0000',
        declared: '40.0000', stageAmount: '40.0000', resourceAmount: '22.7500',
        stageCharged: true, resourceCharged: false, notCharged: '22.7500',
      },
      B: {
        total: '450.7000', materials: '187.4500', time: '240.5000', setup: '22.7500',
        declared: '60.0000', stageAmount: '60.0000', resourceAmount: '22.7500',
        stageCharged: false, resourceCharged: true, notCharged: '60.0000',
      },
      C: {
        total: '705.2167', materials: '374.9000', time: '272.5667', setup: '57.7500',
        declared: '35.0000', stageAmount: '35.0000', resourceAmount: '22.7500',
        stageCharged: true, resourceCharged: true, notCharged: '0.0000',
      },
    },
  },
  {
    key: 'Q3',
    quantity: '3',
    batches: 3,
    expected: {
      A: {
        total: '908.3409', materials: '619.9909', time: '168.3500', setup: '120.0000',
        declared: '40.0000', stageAmount: '120.0000', resourceAmount: '68.2500',
        stageCharged: true, resourceCharged: false, notCharged: '68.2500',
      },
      B: {
        total: '1352.1000', materials: '562.3500', time: '721.5000', setup: '68.2500',
        declared: '60.0000', stageAmount: '180.0000', resourceAmount: '68.2500',
        stageCharged: false, resourceCharged: true, notCharged: '180.0000',
      },
      C: {
        total: '2115.6500', materials: '1124.7000', time: '817.7000', setup: '173.2500',
        declared: '35.0000', stageAmount: '105.0000', resourceAmount: '68.2500',
        stageCharged: true, resourceCharged: true, notCharged: '0.0000',
      },
    },
  },
]

/** Parcela cobrada no total da ficha (`0,0000` quando a modalidade não cobra). */
const chargedValue = (amount, charged) => (charged ? amount : '0.0000')

/** Payload de etapa no contrato `TechnicalSheetStagePayload` (R13-F2: modo sempre explícito). */
const stagePayload = (sheet) => ({
  sequence: 1,
  productive_operation_id: REF.operationId,
  label: sheet.label,
  setup_time_minutes: Number(sheet.setupMinutes),
  setup_cost: Number(sheet.setupCost),
  setup_cost_mode: sheet.mode,
  run_time_minutes: Number(sheet.runMinutes),
  is_parallelizable: false,
  is_outsourced: false,
  outsourced_cost: null,
  outsourced_cost_basis: null,
  outsourced_supplier_name: null,
  notes: null,
  resources: [
    { productive_resource_id: REF.resourceId, quantity: 1, is_primary: true, notes: null },
  ],
  materials: [
    {
      material_id: REF.materialId,
      consumption_mode: 'per_unit',
      quantity: Number(sheet.materialQuantity),
      unit: REF.baseUnit,
      material_unit_factor: null,
      base_unit_factor: null,
      waste_percent: Number(sheet.materialWaste),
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

/** Linhas do `mysql -N -B` como matriz de colunas. */
const splitRows = (text) => text.split('\n')
  .filter((line) => line.trim() !== '')
  .map((line) => line.split('\t'))


const driver = await startDriver({ port: 9408, tag: 'r13f42b-b4b' })
const results = { prereq: {}, cleanup: {}, sheets: {}, numeric: {}, ui: {}, database: {} }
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


  // --- Limpeza: o ensaio anterior (ficha 180) é descartado ---------------------
  driver.setStep('B4-LIMPEZA')

  const abortedBefore = await getJson(`/technical-sheets/${ABORTED_SHEET}`)
  const abortedDelete = abortedBefore.status === 200
    ? await api('DELETE', `/technical-sheets/${ABORTED_SHEET}`)
    : null
  const abortedAfter = await getJson(`/technical-sheets/${ABORTED_SHEET}`)

  results.cleanup = {
    existed: abortedBefore.status === 200,
    status: abortedDelete?.status ?? null,
    message: abortedDelete?.body?.message ?? null,
    afterStatus: abortedAfter.status,
  }

  driver.record('B4-LIMPEZA', 'Ficha 180 (ensaio de três etapas na mesma versão) descartada', [
    { label: 'DELETE da ficha do ensaio respondeu 200', ok: abortedDelete === null || abortedDelete.status === 200, actual: results.cleanup.status ?? 'não havia ficha', expected: 200 },
    { label: 'mensagem de exclusão devolvida pelo servidor', ok: abortedDelete === null || (typeof abortedDelete.body?.message === 'string' && abortedDelete.body.message.length > 0), actual: results.cleanup.message ?? 'não havia ficha' },
    { label: 'GET da ficha 180 responde 404 depois da limpeza', ok: abortedAfter.status === 404, actual: abortedAfter.status, expected: 404 },
  ])


  // --- Pré-requisitos: tudo o que as três MOs usam existe e está ativo --------
  driver.setStep('B4-PREREQ')

  const options = await getJson('/technical-sheets/options')
  const optionsData = options.body?.data ?? {}
  const catalogItem = (optionsData.items ?? []).find((item) => Number(item.id) === REF.catalogItemId) ?? null
  const materialOption = (optionsData.materials ?? []).find((item) => Number(item.id) === REF.materialId) ?? null
  const resourceOption = (optionsData.resources ?? []).find((item) => Number(item.id) === REF.resourceId) ?? null
  const operationOption = (optionsData.operations ?? []).find((item) => Number(item.id) === REF.operationId) ?? null
  const modes = optionsData.setup_cost_modes ?? []
  const modeCodes = modes.map((item) => item.value ?? item.code ?? item)
  const modeLabelOf = (code) => {
    const found = modes.find((item) => (item.value ?? item.code ?? item) === code)
    return found ? (found.label ?? null) : null
  }

  const existing = await getJson(`/technical-sheets?search=${encodeURIComponent('HML-R13F42')}&per_page=20`)
  const survivors = (existing.body?.data ?? []).filter(
    (item) => SHEETS.some((sheet) => sheet.code === item.code),
  )
  const resourceDetail = await getJson(`/productive-resources/${REF.resourceId}`)
  const r1 = resourceDetail.body?.data ?? {}

  results.prereq = {
    optionsStatus: options.status,
    catalogItem: catalogItem ? { code: catalogItem.code, unit: catalogItem.unit } : null,
    material: materialOption ? { code: materialOption.code, unit: materialOption.unit } : null,
    resource: resourceOption ? {
      code: resourceOption.code,
      fixedSetupCost: resourceOption.fixed_setup_cost ?? null,
    } : null,
    resourceDetail: {
      status: r1.status ?? null,
      hourlyCost: r1.hourly_cost ?? null,
      fixedSetupCost: r1.fixed_setup_cost ?? null,
    },
    operation: operationOption ? { id: operationOption.id } : null,
    modeCodes,
    existingSameCode: survivors.length,
  }

  driver.record('B4-PREREQ', 'Referências das três MOs existem e os códigos estão livres', [
    { label: 'GET /technical-sheets/options respondeu 200', ok: options.status === 200, actual: options.status, expected: 200 },
    { label: 'item de catálogo 4 (HML04B-ACM) listado em m²', ok: Boolean(catalogItem) && catalogItem.code === REF.catalogItemCode && catalogItem.unit === REF.baseUnit, actual: `${results.prereq.catalogItem?.code ?? null}/${results.prereq.catalogItem?.unit ?? null}`, expected: `${REF.catalogItemCode}/${REF.baseUnit}` },
    { label: 'material 3 (HML04B-ACM) listado em m²', ok: Boolean(materialOption) && materialOption.code === REF.materialCode && materialOption.unit === REF.baseUnit, actual: `${results.prereq.material?.code ?? null}/${results.prereq.material?.unit ?? null}`, expected: `${REF.materialCode}/${REF.baseUnit}` },
    { label: 'recurso 1 (HML-BASE02) listado para a ficha', ok: Boolean(resourceOption) && resourceOption.code === REF.resourceCode, actual: results.prereq.resource?.code ?? null, expected: REF.resourceCode },
    { label: 'R1 visível em /options: fixed_setup_cost = 22,7500', ok: decEqual(resourceOption?.fixed_setup_cost, REF.resourceSetup), actual: resourceOption?.fixed_setup_cost ?? null, expected: REF.resourceSetup },
    { label: 'GET /productive-resources/1 respondeu 200', ok: resourceDetail.status === 200, actual: resourceDetail.status, expected: 200 },
    { label: 'R1 ativo com custo/hora 192,4000 e preparação 22,7500 (R1 vigente)', ok: r1.status === 'active' && decEqual(r1.hourly_cost, REF.resourceHourly) && decEqual(r1.fixed_setup_cost, REF.resourceSetup), actual: `${r1.status ?? null}/${r1.hourly_cost ?? null}/${r1.fixed_setup_cost ?? null}`, expected: `active/${REF.resourceHourly}/${REF.resourceSetup}` },
    { label: 'operação 5 listada', ok: Boolean(operationOption) && Number(operationOption.id) === REF.operationId, actual: results.prereq.operation?.id ?? null, expected: REF.operationId },
    { label: 'as 3 modalidades são oferecidas pelo servidor', ok: SHEETS.every((sheet) => modeCodes.includes(sheet.mode)), actual: modeCodes.join(','), expected: SHEETS.map((sheet) => sheet.mode).join(',') },
    { label: 'rótulos das modalidades vêm do servidor', ok: SHEETS.every((sheet) => modeLabelOf(sheet.mode) === sheet.modeLabel), actual: SHEETS.map((sheet) => modeLabelOf(sheet.mode)).join(' | '), expected: SHEETS.map((sheet) => sheet.modeLabel).join(' | ') },
    { label: 'nenhuma das três fichas de homologação existe ainda', ok: survivors.length === 0, actual: survivors.map((item) => `${item.id}:${item.code}`).join(' | ') || 0, expected: 0 },
  ])


  // --- Por ficha: criação, rascunho, D-5, PUT da etapa e ativação -------------
  for (const sheet of SHEETS) {
    const tag = `MO-${sheet.key} (${sheet.mode})`

    // Criação
    driver.setStep(`B4-CRIACAO-${sheet.key}`)

    const createBody = {
      catalog_item_id: REF.catalogItemId,
      code: sheet.code,
      name: sheet.name,
      notes: NOTES,
      version: {
        base_quantity: Number(REF.baseQuantity),
        base_unit: REF.baseUnit,
        commercial_unit_factor: null,
        effective_from: TODAY,
        notes: NOTES,
        stages: [],
        variables: [],
      },
    }

    const created = await api('POST', '/technical-sheets', createBody)
    const sheetId = Number(created.body?.data?.id ?? 0)

    results.sheets[sheet.key] = { code: sheet.code, sheetId: sheetId || null, versionId: null }

    driver.record(`B4-CRIACAO-${sheet.key}`, `${tag} · criada em rascunho (POST /technical-sheets)`, [
      { label: 'POST respondeu 201', ok: created.status === 201, actual: created.status, expected: 201 },
      { label: 'ficha criada com id', ok: sheetId > 0, actual: sheetId || null },
      { label: 'código devolvido = código enviado', ok: created.body?.data?.code === sheet.code, actual: created.body?.data?.code ?? null, expected: sheet.code },
      { label: 'mensagem de criação do servidor', ok: typeof created.body?.message === 'string' && created.body.message.length > 0, actual: created.body?.message ?? null },
    ])

    if (!sheetId) throw new Error(`ficha MO-${sheet.key} não foi criada [passo: B4-CRIACAO-${sheet.key}]`)

    // Rascunho
    const detail = await getJson(`/technical-sheets/${sheetId}`)
    const sheetDetail = detail.body?.data ?? {}
    const draft = sheetDetail.current_version ?? {}
    const draftVersionId = Number(draft.id ?? 0)

    results.sheets[sheet.key].versionId = draftVersionId || null
    results.sheets[sheet.key].draft = {
      status: detail.status,
      version: draft.version ?? null,
      versionStatus: draft.status ?? null,
      baseQuantity: draft.base_quantity ?? null,
      baseUnit: draft.base_unit ?? null,
      stages: (draft.stages ?? []).length,
    }

    driver.record(`B4-RASCUNHO-${sheet.key}`, `${tag} · versão 1 nasce em rascunho com o lote base`, [
      { label: 'GET da ficha respondeu 200', ok: detail.status === 200, actual: detail.status, expected: 200 },
      { label: 'versão corrente é a 1', ok: Number(draft.version) === 1, actual: draft.version ?? null, expected: 1 },
      { label: 'versão em rascunho (não ativa)', ok: draft.status === 'draft', actual: draft.status ?? null, expected: 'draft' },
      { label: 'lote base = 1 m²', ok: decEqual(draft.base_quantity, REF.baseQuantity), actual: draft.base_quantity ?? null, expected: REF.baseQuantity },
      { label: 'unidade base = square_meter', ok: draft.base_unit === REF.baseUnit, actual: draft.base_unit ?? null, expected: REF.baseUnit },
      { label: 'ficha nasce sem etapas', ok: (draft.stages ?? []).length === 0, actual: (draft.stages ?? []).length, expected: 0 },
    ])

    if (!draftVersionId) throw new Error(`versão de MO-${sheet.key} não existe [passo: B4-RASCUNHO-${sheet.key}]`)


    // D-5: rascunho não é calculável
    driver.setStep(`B4-D5-${sheet.key}`)

    const draftCost = await getJson(`/technical-sheets/${sheetId}/versions/${draftVersionId}/cost?quantity=1`)
    const draftError = draftCost.body ?? {}

    results.sheets[sheet.key].draftCost = {
      status: draftCost.status,
      code: draftError.code ?? null,
      message: draftError.message ?? null,
      hasData: (draftCost.body?.data ?? null) !== null,
    }

    driver.record(`B4-D5-${sheet.key}`, `${tag} · rascunho não é calculável: 409 version.not_active (D-5)`, [
      { label: '/cost do rascunho respondeu 409', ok: draftCost.status === 409, actual: draftCost.status, expected: 409 },
      { label: 'código do erro = version.not_active', ok: draftError.code === 'version.not_active', actual: draftError.code ?? null, expected: 'version.not_active' },
      { label: 'nenhum total é devolvido no bloqueio', ok: results.sheets[sheet.key].draftCost.hasData === false, actual: results.sheets[sheet.key].draftCost.hasData, expected: false },
    ])

    // PUT: a etapa na modalidade da ficha
    driver.setStep(`B4-ETAPA-${sheet.key}`)

    const versionBody = {
      base_quantity: Number(REF.baseQuantity),
      base_unit: REF.baseUnit,
      commercial_unit_factor: null,
      effective_from: TODAY,
      notes: NOTES,
      stages: [stagePayload(sheet)],
      variables: [],
    }

    const saved = await api('PUT', `/technical-sheets/${sheetId}/versions/${draftVersionId}`, versionBody)
    const savedVersion = saved.body?.data ?? {}
    const savedStage = (savedVersion.stages ?? [])[0] ?? {}
    const savedResource = (savedStage.resources ?? [])[0] ?? {}
    const savedMaterial = (savedStage.materials ?? [])[0] ?? {}

    results.sheets[sheet.key].persisted = {
      status: saved.status,
      errors: saved.body?.errors ?? null,
      stages: (savedVersion.stages ?? []).length,
      mode: savedStage.setup_cost_mode ?? null,
      modeLabel: savedStage.setup_cost_mode_label ?? null,
      setupCost: savedStage.setup_cost ?? null,
      setupMinutes: savedStage.setup_time_minutes ?? null,
      runMinutes: savedStage.run_time_minutes ?? null,
      resourceQuantity: savedResource.quantity ?? null,
      materialQuantity: savedMaterial.quantity ?? null,
      materialWaste: savedMaterial.waste_percent ?? null,
      calculationReady: savedVersion.calculation_ready ?? null,
      blockers: (savedVersion.calculation_blockers ?? []).map((item) => item.code ?? item),
    }

    const persisted = results.sheets[sheet.key].persisted


    driver.record(`B4-ETAPA-${sheet.key}`, `${tag} · etapa gravada na modalidade declarada`, [
      { label: 'PUT da versão respondeu 200', ok: saved.status === 200, actual: saved.status, expected: 200 },
      { label: 'versão ficou com 1 etapa', ok: persisted.stages === 1, actual: persisted.stages, expected: 1 },
      { label: `modalidade gravada = ${sheet.mode}`, ok: persisted.mode === sheet.mode, actual: persisted.mode ?? null, expected: sheet.mode },
      { label: `rótulo do servidor = ${sheet.modeLabel}`, ok: persisted.modeLabel === sheet.modeLabel, actual: persisted.modeLabel ?? null, expected: sheet.modeLabel },
      { label: `setup_cost = ${sheet.setupCost}`, ok: decEqual(persisted.setupCost, sheet.setupCost), actual: persisted.setupCost ?? null, expected: sheet.setupCost },
      { label: `preparação ${sheet.setupMinutes} min · execução ${sheet.runMinutes} min`, ok: decEqual(persisted.setupMinutes, sheet.setupMinutes) && decEqual(persisted.runMinutes, sheet.runMinutes), actual: `${persisted.setupMinutes}/${persisted.runMinutes}`, expected: `${sheet.setupMinutes}/${sheet.runMinutes}` },
      { label: `material ${sheet.materialQuantity} m² · perda ${sheet.materialWaste}%`, ok: decEqual(persisted.materialQuantity, sheet.materialQuantity) && decEqual(persisted.materialWaste, sheet.materialWaste), actual: `${persisted.materialQuantity}/${persisted.materialWaste}`, expected: `${sheet.materialQuantity}/${sheet.materialWaste}` },
      { label: 'recurso 1 com quantidade 1,0000', ok: decEqual(persisted.resourceQuantity, '1'), actual: persisted.resourceQuantity ?? null, expected: '1.0000' },
      { label: 'versão fica apta ao cálculo (sem pendências)', ok: persisted.calculationReady === true && persisted.blockers.length === 0, actual: `${persisted.calculationReady} · ${persisted.blockers.join(',') || 'sem pendências'}`, expected: 'true · sem pendências' },
    ])

    // Ativação pelo fluxo normal
    driver.setStep(`B4-ATIVACAO-${sheet.key}`)

    const activated = await api('PATCH', `/technical-sheets/${sheetId}/versions/${draftVersionId}/status`, { status: 'active' })
    const activatedData = activated.body?.data ?? {}
    const afterActivation = await getJson(`/technical-sheets/${sheetId}`)
    const activeVersion = (afterActivation.body?.data ?? {}).current_version ?? {}

    results.sheets[sheet.key].activation = {
      status: activated.status,
      message: activated.body?.message ?? null,
      versionStatus: activatedData.status ?? null,
      activeVersionId: activeVersion.id ?? null,
      isEditable: activeVersion.is_editable ?? null,
      calculationReady: activeVersion.calculation_ready ?? null,
      blockers: (activeVersion.calculation_blockers ?? []).map((item) => item.code ?? item),
      activatedAt: activeVersion.activated_at ?? null,
    }

    const activation = results.sheets[sheet.key].activation

    driver.record(`B4-ATIVACAO-${sheet.key}`, `${tag} · versão ativada pelo fluxo normal`, [
      { label: 'PATCH de status respondeu 200', ok: activated.status === 200, actual: activated.status, expected: 200 },
      { label: 'resposta do PATCH traz a versão ativa', ok: activatedData.status === 'active', actual: activatedData.status ?? null, expected: 'active' },
      { label: 'mensagem de ativação do servidor', ok: typeof activated.body?.message === 'string' && activated.body.message.length > 0, actual: activated.body?.message ?? null },
      { label: 'GET da ficha confirma a mesma versão ativa', ok: Number(activation.activeVersionId) === draftVersionId, actual: activation.activeVersionId ?? null, expected: draftVersionId },
      { label: 'versão ativa em somente leitura', ok: activation.isEditable === false, actual: activation.isEditable ?? null, expected: false },
      { label: 'versão ativa apta ao cálculo, sem pendências', ok: activation.calculationReady === true && activation.blockers.length === 0, actual: `${activation.calculationReady} · ${activation.blockers.join(',') || 'sem pendências'}`, expected: 'true · sem pendências' },
      { label: 'data de ativação registrada', ok: String(activation.activatedAt ?? '').slice(0, 10) === TODAY, actual: activation.activatedAt ?? null, expected: TODAY },
    ])
  }


  // --- Homologação numérica: 1 m² e 3 m² em cada modalidade -------------------
  driver.setStep('B4-NUMERICO')

  /** Lê `/cost` e achata o que a expectativa da Etapa A cobre. */
  const readCost = async (sheetId, versionId, quantity) => {
    const response = await getJson(
      `/technical-sheets/${sheetId}/versions/${versionId}/cost?quantity=${encodeURIComponent(quantity)}`,
    )
    const data = response.body?.data ?? {}
    const stage = (data.stages ?? [])[0] ?? {}
    const breakdown = stage.setup_breakdown ?? {}
    const stageParcel = breakdown.stage ?? {}
    const resourceParcel = breakdown.resources ?? {}
    const row = (stage.resources ?? [])[0] ?? {}

    return {
      status: response.status,
      errorCode: response.body?.code ?? null,
      quantity: data.quantity ?? null,
      baseQuantity: data.base_quantity ?? null,
      setupBatches: data.setup_batches ?? null,
      stageCount: (data.stages ?? []).length,
      totals: {
        materials: data.totals?.materials ?? null,
        time: data.totals?.time ?? null,
        setup: data.totals?.setup ?? null,
        setupStage: data.totals?.setup_stage ?? null,
        setupResource: data.totals?.setup_resource ?? null,
        total: data.totals?.total ?? null,
        unitCost: data.totals?.unit_cost ?? null,
      },
      stage: {
        sequence: stage.sequence ?? null,
        label: stage.label ?? null,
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
      },
      row: {
        resourceId: row.productive_resource_id ?? null,
        hourlyCost: row.hourly_cost ?? null,
        quantity: row.quantity ?? null,
        isPrimary: row.is_primary ?? null,
        fixedSetupCost: row.fixed_setup_cost ?? null,
        setupPerBatch: row.setup_per_batch ?? null,
        setupCost: row.setup_cost ?? null,
        setupCharged: row.setup_cost_charged ?? null,
      },
    }
  }


  for (const sheet of SHEETS) {
    const { sheetId, versionId } = results.sheets[sheet.key]
    const tag = `MO-${sheet.key} (${sheet.mode})`
    /** `unit_cost` é `total ÷ Q`: nas duas quantidades tem de voltar ao custo de 1 m². */
    const unitCost = CASES[0].expected[sheet.key].total
    const assertions = []
    const perCase = {}

    for (const item of CASES) {
      const exp = item.expected[sheet.key]
      const expectedSetupStage = chargedValue(exp.stageAmount, exp.stageCharged)
      const expectedSetupResource = chargedValue(exp.resourceAmount, exp.resourceCharged)
      const cost = await readCost(sheetId, versionId, item.quantity)
      const label = `${tag} · ${item.quantity} m²`

      perCase[item.key] = cost

      assertions.push(
        { label: `${label} · GET /cost respondeu 200 (D-5 cumprido)`, ok: cost.status === 200, actual: cost.status, expected: 200 },
        { label: `${label} · quantidade calculada = ${item.quantity}`, ok: decEqual(cost.quantity, item.quantity), actual: cost.quantity ?? null, expected: item.quantity },
        { label: `${label} · lote base = 1 m²`, ok: decEqual(cost.baseQuantity, REF.baseQuantity), actual: cost.baseQuantity ?? null, expected: REF.baseQuantity },
        { label: `${label} · lotes de preparação = ${item.batches}`, ok: Number(cost.setupBatches) === item.batches, actual: cost.setupBatches, expected: item.batches },
        { label: `${label} · total = ${exp.total}`, ok: decEqual(cost.totals.total, exp.total), actual: cost.totals.total, expected: exp.total },
        { label: `${label} · materiais = ${exp.materials}`, ok: decEqual(cost.totals.materials, exp.materials), actual: cost.totals.materials, expected: exp.materials },
        { label: `${label} · tempo = ${exp.time}`, ok: decEqual(cost.totals.time, exp.time), actual: cost.totals.time, expected: exp.time },
        { label: `${label} · preparação cobrada = ${exp.setup}`, ok: decEqual(cost.totals.setup, exp.setup), actual: cost.totals.setup, expected: exp.setup },
        { label: `${label} · parcela da etapa no total = ${expectedSetupStage}`, ok: decEqual(cost.totals.setupStage, expectedSetupStage), actual: cost.totals.setupStage, expected: expectedSetupStage },
        { label: `${label} · parcela dos recursos no total = ${expectedSetupResource}`, ok: decEqual(cost.totals.setupResource, expectedSetupResource), actual: cost.totals.setupResource, expected: expectedSetupResource },
        { label: `${label} · custo unitário volta a ${unitCost} (independe de Q)`, ok: decEqual(cost.totals.unitCost, unitCost), actual: cost.totals.unitCost, expected: unitCost },
      )
    }

    // Camada da etapa: mesma etapa, duas quantidades
    for (const item of CASES) {
      const exp = item.expected[sheet.key]
      const cost = perCase[item.key]
      const expectedSetupStage = chargedValue(exp.stageAmount, exp.stageCharged)
      const expectedSetupResource = chargedValue(exp.resourceAmount, exp.resourceCharged)
      const label = `${tag} · ${item.quantity} m²`

      assertions.push(
        { label: `${label} · etapa 1 na modalidade ${sheet.mode} (${sheet.modeLabel})`, ok: cost.stage.mode === sheet.mode && cost.stage.modeLabel === sheet.modeLabel, actual: `${cost.stage.mode ?? null} · ${cost.stage.modeLabel ?? null}`, expected: `${sheet.mode} · ${sheet.modeLabel}` },
        { label: `${label} · total da etapa = ${exp.total}`, ok: decEqual(cost.stage.total, exp.total), actual: cost.stage.total, expected: exp.total },
        { label: `${label} · materiais ${exp.materials} · tempo ${exp.time} · preparação ${exp.setup}`, ok: decEqual(cost.stage.materials, exp.materials) && decEqual(cost.stage.time, exp.time) && decEqual(cost.stage.setup, exp.setup), actual: `${cost.stage.materials} · ${cost.stage.time} · ${cost.stage.setup}`, expected: `${exp.materials} · ${exp.time} · ${exp.setup}` },
        { label: `${label} · setup declarado por lote = ${exp.declared}`, ok: decEqual(cost.stage.declared, exp.declared), actual: cost.stage.declared, expected: exp.declared },
        { label: `${label} · setup_cost_stage devolve ${expectedSetupStage}`, ok: decEqual(cost.stage.setupStage, expectedSetupStage), actual: cost.stage.setupStage, expected: expectedSetupStage },
        { label: `${label} · setup_cost_resource devolve ${expectedSetupResource}`, ok: decEqual(cost.stage.setupResource, expectedSetupResource), actual: cost.stage.setupResource, expected: expectedSetupResource },
        { label: `${label} · decomposição com ${item.batches} lote(s)`, ok: Number(cost.stage.batches) === item.batches, actual: cost.stage.batches, expected: item.batches },
        { label: `${label} · cobrado na etapa = ${exp.setup}`, ok: decEqual(cost.stage.chargedTotal, exp.setup), actual: cost.stage.chargedTotal, expected: exp.setup },
        { label: `${label} · fora do total = ${exp.notCharged}`, ok: decEqual(cost.stage.notChargedTotal, exp.notCharged), actual: cost.stage.notChargedTotal, expected: exp.notCharged },
        { label: `${label} · parcela da etapa ${exp.stageAmount} (${exp.stageCharged ? 'cobrado' : 'informativo'})`, ok: decEqual(cost.stage.stageAmount, exp.stageAmount) && cost.stage.stageCharged === exp.stageCharged, actual: `${cost.stage.stageAmount} · ${cost.stage.stageCharged}`, expected: `${exp.stageAmount} · ${exp.stageCharged}` },
        { label: `${label} · etapa por lote = ${exp.declared}`, ok: decEqual(cost.stage.stagePerBatch, exp.declared), actual: cost.stage.stagePerBatch, expected: exp.declared },
        { label: `${label} · parcela dos recursos ${exp.resourceAmount} (${exp.resourceCharged ? 'cobrado' : 'informativo'})`, ok: decEqual(cost.stage.resourceAmount, exp.resourceAmount) && cost.stage.resourceCharged === exp.resourceCharged, actual: `${cost.stage.resourceAmount} · ${cost.stage.resourceCharged}`, expected: `${exp.resourceAmount} · ${exp.resourceCharged}` },
        { label: `${label} · recurso por lote = R$ 22,75 · 1 recurso vinculado`, ok: decEqual(cost.stage.resourcePerBatch, REF.resourceSetup) && Number(cost.stage.resourceCount) === 1, actual: `${cost.stage.resourcePerBatch} · ${cost.stage.resourceCount}`, expected: `${REF.resourceSetup} · 1` },
        { label: `${label} · grade: fixo 22,75 · por lote 22,75 · período ${exp.resourceAmount}`, ok: decEqual(cost.row.fixedSetupCost, REF.resourceSetup) && decEqual(cost.row.setupPerBatch, REF.resourceSetup) && decEqual(cost.row.setupCost, exp.resourceAmount), actual: `${cost.row.fixedSetupCost} · ${cost.row.setupPerBatch} · ${cost.row.setupCost}`, expected: `${REF.resourceSetup} · ${REF.resourceSetup} · ${exp.resourceAmount}` },
        { label: `${label} · grade do recurso marca ${exp.resourceCharged ? 'cobrado' : 'informativo'}`, ok: cost.row.setupCharged === exp.resourceCharged, actual: cost.row.setupCharged, expected: exp.resourceCharged },
        { label: `${label} · R1 (192,4000/h · multiplicidade 1 · principal) na linha`, ok: Number(cost.row.resourceId) === REF.resourceId && decEqual(cost.row.hourlyCost, REF.resourceHourly) && decEqual(cost.row.quantity, '1') && cost.row.isPrimary === true, actual: `${cost.row.resourceId} · ${cost.row.hourlyCost} · ${cost.row.quantity} · ${cost.row.isPrimary}`, expected: `${REF.resourceId} · ${REF.resourceHourly} · 1.0000 · true` },
        { label: `${label} · etapa única: total da ficha = total da etapa`, ok: decEqual(cost.totals.total, cost.stage.total) && cost.stageCount === 1, actual: `${cost.totals.total} · ${cost.stageCount} etapa(s)`, expected: `${cost.stage.total} · 1 etapa(s)` },
      )
    }



    results.numeric[sheet.key] = perCase
    driver.record(
      `B4-NUM-${sheet.key}`,
      `MO-${sheet.key} · 1 m² e 3 m² conferem com a Etapa A §6.3 (${CASES[0].expected[sheet.key].total} / ${CASES[1].expected[sheet.key].total})`,
      assertions,
    )
  }


  // --- B5: o mesmo resultado no painel “Custo estimado” -----------------------
  driver.setStep('B5-UI')

  /** Leitura da Visão geral: tabelas do painel, cards de total e notas. */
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

  /** Dinheiro em pt-BR com duas casas, como o painel formata (`formatTechnicalSheetMoney`). */
  const brl = (value) => Number(value).toFixed(2).replace('.', ',')

  for (const sheet of SHEETS) {
    const { sheetId, versionId } = results.sheets[sheet.key]
    const tag = `MO-${sheet.key} (${sheet.mode})`

    await driver.navigate(
      `/fichas-tecnicas/${sheetId}?tab=visao-geral&version=${versionId}`,
      '!!document.querySelector("#cost-calculate")',
      { settle: 1800 },
    )

    const assertions = []
    const perCase = {}
    /** `unit_cost` é `total ÷ Q`: o painel tem de mostrar o mesmo nas duas quantidades. */
    const unitCost = CASES[0].expected[sheet.key].total

    for (const item of CASES) {
      const exp = item.expected[sheet.key]
      const label = `${tag} · ${item.quantity} m²`

      results.ui[sheet.key] = results.ui[sheet.key] ?? {}

      // A tela só calcula no clique (o `change` do campo não dispara a chamada).
      await driver.setInput('#cost-quantity', item.quantity)
      await driver.click('#cost-calculate')

      const settled = await driver.waitUntil(
        `(() => {
          const rows = document.querySelectorAll('#cost-setup-breakdown table tbody tr').length;
          const quantity = (document.getElementById('cost-quantity-result') || {}).innerText || '';
          const batches = (document.getElementById('cost-setup-batches') || {}).innerText || '';
          return rows === 1 && quantity.indexOf(${JSON.stringify(`${item.quantity} `)}) === 0 && batches.trim() === ${JSON.stringify(String(item.batches))};
        })()`,
        { timeout: 25000 },
      )

      const ui = await driver.read(READ_PANEL)
      perCase[item.key] = ui

      await driver.shot(`b5-mo-${sheet.key.toLowerCase()}-q${item.quantity}`)

      const breakdownRow = ui.breakdownRows[0] ?? { cells: [] }
      const resourceRow = ui.resourceRows[0] ?? { cells: [] }
      const stageParcel = breakdownRow.cells[BREAKDOWN.stageAmount] ?? {}
      const resourceParcel = breakdownRow.cells[BREAKDOWN.resourceAmount] ?? {}
      const chargedCell = breakdownRow.cells[BREAKDOWN.chargedTotal] ?? {}
      const notChargedCell = breakdownRow.cells[BREAKDOWN.notCharged] ?? {}
      const perBatchCell = resourceRow.cells[RESOURCE.perBatch] ?? {}
      const setupCell = resourceRow.cells[RESOURCE.setup] ?? {}

      /** Dinheiro na tela é arredondado ao centavo: aqui a tolerância é R$ 0,01. */
      const uiMoney = (value, expected) => decEqual(value, expected, 0.01)


      const chargedLabel = exp.stageCharged ? 'Cobrado' : 'Informativo'
      const resourceLabel = exp.resourceCharged ? 'Cobrado' : 'Informativo'
      const stageNote = `R$ ${brl(exp.declared)} por lote × ${item.batches} lote(s)`
      const resourceNote = `1 recurso vinculado · R$ ${brl(REF.resourceSetup)} por lote × ${item.batches} lote(s)`

      assertions.push(
        { label: `${label} · painel convergiu para ${item.quantity} m² / ${item.batches} lote(s)`, ok: settled === true, actual: settled, expected: true },
        { label: `${label} · quantidade calculada na tela = ${item.quantity} ${REF.baseUnitLabel}`, ok: ui.quantityResult === `${item.quantity} ${REF.baseUnitLabel}`, actual: ui.quantityResult, expected: `${item.quantity} ${REF.baseUnitLabel}` },
        { label: `${label} · lotes de preparação na tela = ${item.batches}`, ok: String(ui.batches ?? '') === String(item.batches), actual: ui.batches, expected: String(item.batches) },
        { label: `${label} · total na tela = R$ ${brl(exp.total)}`, ok: uiMoney(ui.total, exp.total), actual: ui.total, expected: `R$ ${brl(exp.total)}` },
        { label: `${label} · custo unitário na tela = R$ ${brl(unitCost)}`, ok: uiMoney(ui.unit, unitCost), actual: ui.unit, expected: `R$ ${brl(unitCost)}` },
        { label: `${label} · preparação cobrada na tela = R$ ${brl(exp.setup)}`, ok: uiMoney(ui.setupTotal, exp.setup), actual: ui.setupTotal, expected: `R$ ${brl(exp.setup)}` },
        { label: `${label} · parcela da etapa no topo = R$ ${brl(expectedSetupStage)}`, ok: uiMoney(ui.setupStage, expectedSetupStage), actual: ui.setupStage, expected: `R$ ${brl(expectedSetupStage)}` },
        { label: `${label} · parcela dos recursos no topo = R$ ${brl(expectedSetupResource)}`, ok: uiMoney(ui.setupResource, expectedSetupResource), actual: ui.setupResource, expected: `R$ ${brl(expectedSetupResource)}` },
        { label: `${label} · painel sem erro, sem pendência e sem aviso de D-5`, ok: ui.error === null && Number(ui.blockers) === 0 && ui.fallback === null, actual: `${ui.error ?? 'sem erro'} · ${ui.blockers} pendência(s) · ${ui.fallback ? 'com fallback' : 'sem fallback'}`, expected: 'sem erro · 0 pendência(s) · sem fallback' },
        { label: `${label} · tabela “Preparação do lote” com 1 linha`, ok: ui.breakdownRows.length === 1, actual: ui.breakdownRows.length, expected: 1 },
        { label: `${label} · linha da tabela = ${sheet.label}`, ok: String((breakdownRow.cells[0]?.text ?? '')).includes(sheet.label), actual: breakdownRow.cells[0]?.text ?? null, expected: `1 · ${sheet.label}` },
        { label: `${label} · modalidade na tabela = ${sheet.modeLabel}`, ok: String((breakdownRow.cells[1]?.text ?? '')).includes(sheet.modeLabel), actual: breakdownRow.cells[1]?.text ?? null, expected: sheet.modeLabel },
      )


      assertions.push(
        { label: `${label} · custo da etapa na tabela = R$ ${brl(exp.stageAmount)} com selo ${chargedLabel}`, ok: uiMoney(stageParcel.strong, exp.stageAmount) && stageParcel.badge === chargedLabel, actual: `${stageParcel.strong ?? null} · ${stageParcel.badge ?? null}`, expected: `R$ ${brl(exp.stageAmount)} · ${chargedLabel}` },
        { label: `${label} · nota da parcela da etapa: “${stageNote}”`, ok: String(stageParcel.text ?? '').includes(stageNote), actual: stageParcel.text ?? null, expected: stageNote },
        { label: `${label} · custo dos recursos na tabela = R$ ${brl(exp.resourceAmount)} com selo ${resourceLabel}`, ok: uiMoney(resourceParcel.strong, exp.resourceAmount) && resourceParcel.badge === resourceLabel, actual: `${resourceParcel.strong ?? null} · ${resourceParcel.badge ?? null}`, expected: `R$ ${brl(exp.resourceAmount)} · ${resourceLabel}` },
        { label: `${label} · nota da parcela dos recursos: “${resourceNote}”`, ok: String(resourceParcel.text ?? '').includes(resourceNote), actual: resourceParcel.text ?? null, expected: resourceNote },
        { label: `${label} · “Cobrado na etapa” = R$ ${brl(exp.setup)}`, ok: uiMoney(chargedCell.strong, exp.setup), actual: chargedCell.strong ?? null, expected: `R$ ${brl(exp.setup)}` },
        { label: `${label} · “Fora do total” = R$ ${brl(exp.notCharged)}`, ok: uiMoney(notChargedCell.text, exp.notCharged), actual: notChargedCell.text ?? null, expected: `R$ ${brl(exp.notCharged)}` },
        { label: `${label} · aviso de parcela informativa ${Number(exp.notCharged) > 0 ? 'presente' : 'ausente'} (F3-V5)`, ok: (ui.informativeNote !== null) === (Number(exp.notCharged) > 0), actual: ui.informativeNote, expected: Number(exp.notCharged) > 0 ? 'aviso presente' : 'aviso ausente' },
        { label: `${label} · tabela “Recursos e tempo” com 1 linha`, ok: ui.resourceRows.length === 1, actual: ui.resourceRows.length, expected: 1 },
        { label: `${label} · recurso R1 marcado como principal`, ok: String(resourceRow.cells[1]?.text ?? '').includes(REF.resourceCode) && String(resourceRow.cells[1]?.text ?? '').includes('principal'), actual: resourceRow.cells[1]?.text ?? null, expected: `${REF.resourceCode} · principal` },
        { label: `${label} · preparação/lote na grade = R$ ${brl(REF.resourceSetup)}`, ok: uiMoney(perBatchCell.text, REF.resourceSetup), actual: perBatchCell.text ?? null, expected: `R$ ${brl(REF.resourceSetup)}` },
        { label: `${label} · preparação do recurso na grade = R$ ${brl(exp.resourceAmount)} com selo ${resourceLabel}`, ok: uiMoney(setupCell.strong, exp.resourceAmount) && setupCell.badge === resourceLabel, actual: `${setupCell.strong ?? null} · ${setupCell.badge ?? null}`, expected: `R$ ${brl(exp.resourceAmount)} · ${resourceLabel}` },
      )
    }

    results.ui[sheet.key] = perCase

    driver.record(
      `B5-UI-${sheet.key}`,
      `MO-${sheet.key} · painel “Custo estimado” repete o motor para 1 m² e 3 m², com selo por parcela`,
      assertions,
    )
  }


  // --- Banco: o que a API devolveu está gravado (verificação independente) ----
  driver.setStep('B4-BANCO')

  const dbAssertions = []
  const dbRows = {}

  for (const sheet of SHEETS) {
    const { sheetId, versionId } = results.sheets[sheet.key]
    const tag = `MO-${sheet.key}`

    const dbSheet = splitRows(sql(`SELECT id, code, last_version_number FROM technical_sheets WHERE code = '${sheet.code}' AND deleted_at IS NULL`))[0] ?? []
    const dbVersions = splitRows(sql(`SELECT id, version, status, base_quantity, base_unit, DATE_FORMAT(activated_at, '%Y-%m-%d') FROM technical_sheet_versions WHERE technical_sheet_id = ${sheetId} ORDER BY version`))
    const dbStages = splitRows(sql(`SELECT sequence, setup_cost_mode, setup_cost, setup_time_minutes, run_time_minutes FROM technical_sheet_stages WHERE technical_sheet_version_id = ${versionId} ORDER BY sequence`))
    const dbMaterials = splitRows(sql(`SELECT s.sequence, m.material_id, m.quantity, m.unit, m.waste_percent FROM technical_sheet_stage_materials m INNER JOIN technical_sheet_stages s ON s.id = m.technical_sheet_stage_id WHERE s.technical_sheet_version_id = ${versionId} ORDER BY s.sequence`))
    const dbResources = splitRows(sql(`SELECT s.sequence, r.productive_resource_id, r.quantity, r.is_primary FROM technical_sheet_stage_resources r INNER JOIN technical_sheet_stages s ON s.id = r.technical_sheet_stage_id WHERE s.technical_sheet_version_id = ${versionId} ORDER BY s.sequence`))

    const stageRow = dbStages[0] ?? []
    const materialRow = dbMaterials[0] ?? []
    const resourceRow = dbResources[0] ?? []

    dbRows[sheet.key] = {
      sheet: dbSheet,
      versions: dbVersions,
      stages: dbStages,
      materials: dbMaterials,
      resources: dbResources,
    }

    dbAssertions.push(
      { label: `${tag} · ficha gravada com o id devolvido pela API`, ok: Number(dbSheet[0]) === sheetId, actual: dbSheet[0] ?? null, expected: sheetId },
      { label: `${tag} · código gravado = ${sheet.code}`, ok: dbSheet[1] === sheet.code, actual: dbSheet[1] ?? null, expected: sheet.code },
      { label: `${tag} · last_version_number = 1`, ok: Number(dbSheet[2]) === 1, actual: dbSheet[2] ?? null, expected: 1 },
      { label: `${tag} · banco: 1 versão ativa, lote base 1,0000 m², ativada hoje`, ok: dbVersions.length === 1 && dbVersions[0][2] === 'active' && decEqual(dbVersions[0][3], REF.baseQuantity) && dbVersions[0][4] === REF.baseUnit && dbVersions[0][5] === TODAY, actual: dbVersions.map((row) => row.join('/')).join(' | '), expected: `active/${REF.baseQuantity}/${REF.baseUnit}/${TODAY}` },
      { label: `${tag} · banco: 1 etapa com modalidade ${sheet.mode} e setup_cost ${sheet.setupCost}`, ok: dbStages.length === 1 && stageRow[1] === sheet.mode && decEqual(stageRow[2], sheet.setupCost), actual: `${dbStages.length} · ${stageRow[1] ?? null}/${stageRow[2] ?? null}`, expected: `1 · ${sheet.mode}/${sheet.setupCost}` },
      { label: `${tag} · banco: preparação ${sheet.setupMinutes} min · execução ${sheet.runMinutes} min`, ok: decEqual(stageRow[3], sheet.setupMinutes) && decEqual(stageRow[4], sheet.runMinutes), actual: `${stageRow[3] ?? null}/${stageRow[4] ?? null}`, expected: `${sheet.setupMinutes}/${sheet.runMinutes}` },
      { label: `${tag} · banco: material 3 em m² (${sheet.materialQuantity} · perda ${sheet.materialWaste}%)`, ok: dbMaterials.length === 1 && Number(materialRow[1]) === REF.materialId && materialRow[3] === REF.baseUnit && decEqual(materialRow[2], sheet.materialQuantity) && decEqual(materialRow[4], sheet.materialWaste), actual: `${dbMaterials.length} · ${materialRow[1] ?? null}/${materialRow[3] ?? null}/${materialRow[2] ?? null}/${materialRow[4] ?? null}`, expected: `1 · ${REF.materialId}/${REF.baseUnit}/${sheet.materialQuantity}/${sheet.materialWaste}` },
      { label: `${tag} · banco: recurso 1 principal com multiplicidade 1,0000`, ok: dbResources.length === 1 && Number(resourceRow[1]) === REF.resourceId && decEqual(resourceRow[2], '1') && Number(resourceRow[3]) === 1, actual: `${dbResources.length} · ${resourceRow[1] ?? null}/${resourceRow[2] ?? null}/${resourceRow[3] ?? null}`, expected: `1 · ${REF.resourceId}/1.0000/1` },
    )
  }

  const dbModes = splitRows(sql(`SELECT s.code, st.setup_cost_mode FROM technical_sheet_stages st INNER JOIN technical_sheet_versions v ON v.id = st.technical_sheet_version_id INNER JOIN technical_sheets s ON s.id = v.technical_sheet_id WHERE s.code IN ('${SHEETS.map((sheet) => sheet.code).join("','")}') AND s.deleted_at IS NULL ORDER BY s.code`))
  const dbModesByCode = dbModes.map((row) => `${row[0]}=${row[1]}`)

  results.database = { sheets: dbRows, modes: dbModes }

  dbAssertions.push(
    { label: 'banco: as três fichas guardam as três modalidades distintas', ok: dbModes.length === SHEETS.length && SHEETS.every((sheet) => dbModes.some((row) => row[0] === sheet.code && row[1] === sheet.mode)), actual: dbModesByCode.join(' | '), expected: SHEETS.map((sheet) => `${sheet.code}=${sheet.mode}`).join(' | ') },
  )

  driver.record('B4-BANCO', 'Banco de dev confirma as três fichas, as três modalidades e os vínculos', dbAssertions)


  // --- Fechamento: escritas exatamente as do plano, sem ruído -----------------
  driver.setStep('B4-FECHAMENTO')

  const unsafe = calls.filter((call) => !['GET', 'HEAD', 'OPTIONS'].includes(call.method))
  const expectedWrites = [
    ...(results.cleanup.existed ? [`DELETE /technical-sheets/${ABORTED_SHEET}`] : []),
    ...SHEETS.flatMap((sheet) => [
      'POST /technical-sheets',
      `PUT /technical-sheets/${results.sheets[sheet.key].sheetId}/versions/${results.sheets[sheet.key].versionId}`,
      `PATCH /technical-sheets/${results.sheets[sheet.key].sheetId}/versions/${results.sheets[sheet.key].versionId}/status`,
    ]),
  ]
  const actualWrites = unsafe.map((call) => `${call.method} ${call.path}`)
  const browserWrites = driver.state.writes.filter((item) => !item.url.includes('/auth/login'))

  results.writes = { expected: expectedWrites, actual: actualWrites, browserWrites: browserWrites.length }

  driver.record('B4-ESCRITAS', 'Escritas exatamente as do plano: limpeza + 3 fichas + 3 versões + 3 ativações', [
    { label: `escritas não seguras = ${expectedWrites.length}`, ok: unsafe.length === expectedWrites.length, actual: unsafe.length, expected: expectedWrites.length },
    { label: 'sequência das escritas = plano (DELETE · POST/PUT/PATCH por ficha)', ok: JSON.stringify(actualWrites) === JSON.stringify(expectedWrites), actual: actualWrites.join(' | '), expected: expectedWrites.join(' | ') },
    { label: 'todas responderam 200/201', ok: unsafe.every((call) => [200, 201].includes(call.status)), actual: unsafe.map((call) => call.status).join(','), expected: '200/201' },
    { label: 'nenhuma escrita pelo navegador (só GET depois do login)', ok: browserWrites.length === 0, actual: browserWrites.map((item) => `${item.method} ${item.url}`).join(' | ') || 0, expected: 0 },
    { label: 'nenhum erro de console na rodada', ok: driver.state.consoleErrors.length === 0, actual: driver.state.consoleErrors.map((item) => item.text).join(' | ').slice(0, 300), expected: 0 },
    { label: 'nenhum erro de API no navegador', ok: driver.state.apiErrors.length === 0, actual: driver.state.apiErrors.map((item) => `${item.status} ${item.url}`).join(' | '), expected: 0 },
  ])

  driver.finish('r13f42b-b4b.json', {
    date: TODAY,
    design: 'três fichas (MO-A/MO-B/MO-C), uma etapa por modalidade — ver F4.2-D1',
    abortedSheet: results.cleanup,
    sheets: results.sheets,
    numeric: results.numeric,
    ui: results.ui,
    database: results.database,
    writes: results.writes,
    apiCalls: calls,
  })


  // --- Resumo legível no log --------------------------------------------------
  console.log('\n=== B4/B5 · três fichas de homologação (uma etapa por modalidade) ===')
  console.log(`limpeza da ficha ${ABORTED_SHEET}: ${results.cleanup.existed ? `DELETE ${results.cleanup.status} → GET ${results.cleanup.afterStatus}` : `já não existia (GET ${results.cleanup.afterStatus})`}`)

  for (const sheet of SHEETS) {
    const entry = results.sheets[sheet.key]
    console.log(
      `\n${entry.code} · ficha ${entry.sheetId} · versão ${entry.versionId} · ${sheet.mode}` +
        `\n  rascunho: /cost = ${entry.draftCost.status} ${entry.draftCost.code}` +
        `\n  etapa: setup ${entry.persisted.setupCost} · ${entry.persisted.modeLabel} · apta ${entry.persisted.calculationReady}` +
        `\n  ativação: ${entry.activation.versionStatus} em ${entry.activation.activatedAt}`,
    )

    for (const item of CASES) {
      const expected = item.expected[sheet.key]
      const api = results.numeric[sheet.key][item.key]
      const ui = results.ui[sheet.key][item.key]
      console.log(
        `  ${item.key} q=${item.quantity} · API ${api.totals.total} (esperado ${expected.total}) · ` +
          `etapa ${api.stage.setupStage} · recursos ${api.stage.setupResource} · fora ${api.stage.notChargedTotal} · ` +
          `UI ${ui.total} · selos ${ui.breakdownRows[0]?.cells[BREAKDOWN.stageAmount]?.badge ?? '-'}/${ui.breakdownRows[0]?.cells[BREAKDOWN.resourceAmount]?.badge ?? '-'}`,
      )
    }
  }

  console.log(`\nescritas não seguras: ${actualWrites.length} → ${actualWrites.join(' | ')}`)
} catch (error) {
  aborted = error

  console.error('B4 abortado:', error)
  driver.record('B4-ABORTO', 'Roteiro interrompido', [
    { label: 'erro durante a execução', ok: false, actual: String(error && error.message) },
  ])
  driver.finish('r13f42b-b4b.json', {
    date: TODAY,
    design: 'três fichas (MO-A/MO-B/MO-C), uma etapa por modalidade — ver F4.2-D1',
    abortedSheet: results.cleanup,
    sheets: results.sheets,
    numeric: results.numeric,
    ui: results.ui,
    database: results.database,
    apiCalls: calls,
    aborted: String(error && error.message),
  })
} finally {
  await driver.close()
}

if (aborted) process.exitCode = 1

