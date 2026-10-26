/**
 * GRAF-BASE-04.C1.H01 — conferência independente do motor de custo.
 *
 * Este roteiro **não fala com a API nem com o navegador**: lê o MySQL de
 * desenvolvimento em modo somente leitura (`SELECT` apenas, via `mysql -N -B`
 * dentro do container) e reimplementa, do zero, as regras aprovadas:
 *
 *  - R-16 / 04.B §4.6: aptidão estrutural (`TechnicalSheetReadinessService`);
 *  - D-2 / 04.C1: material com `reference_cost` zero e recurso com
 *    `hourly_cost` zero bloqueiam o cálculo;
 *  - D-5 / §6.5: somente versão `active` é precificada (409).
 *
 * A saída (`h01-expected.json`) é a expectativa **externa** contra a qual o
 * roteiro de navegador compara as respostas reais do endpoint. Nenhum
 * `UPDATE`, `INSERT` ou `DELETE` é executado.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'

mkdirSync(OUT_DIR, { recursive: true })

/** Executa SELECT e devolve linhas como arrays de string (TSV, sem cabeçalho). */
function query(sql) {
  if (!/^\s*select/i.test(sql)) {
    throw new Error('Somente SELECT é permitido nesta conferência.')
  }

  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(`Falha ao consultar o MySQL: ${result.stderr || 'sem detalhe'}`)
  }

  return result.stdout
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t'))
}

// --- Vocabulário de unidades (espelho de UnitVocabulary::DIMENSIONS) --------
const DIMENSIONS = {
  unit: 'count',
  thousand: 'count',
  sheet: 'count',
  ream: 'count',
  kilogram: 'mass',
  gram: 'mass',
  liter: 'volume',
  milliliter: 'volume',
  linear_meter: 'length',
  square_meter: 'area',
  service: 'service',
}

const dimensionOf = (unit) => DIMENSIONS[unit] ?? null
const sameDimension = (a, b) => dimensionOf(a) !== null && dimensionOf(a) === dimensionOf(b)
const isNull = (value) => value === null || value === undefined || value === '' || value === 'NULL'
/** Comparação decimal por string: aqui só interessa "é zero?". */
const isZeroDecimal = (value) => isNull(value) || Number(value) === 0

// --- Carga (somente leitura) ----------------------------------------------
const versionRows = query(`
  SELECT v.id, v.technical_sheet_id, s.name, v.version, v.status, v.base_quantity, v.base_unit,
         ci.unit, ci.status, IFNULL(v.commercial_unit_factor, 'NULL'), IFNULL(s.deleted_at, 'NULL')
  FROM technical_sheet_versions v
  JOIN technical_sheets s ON s.id = v.technical_sheet_id
  JOIN catalog_items ci ON ci.id = s.catalog_item_id
  ORDER BY v.technical_sheet_id, v.version
`)

const stageRows = query(`
  SELECT st.id, st.technical_sheet_version_id, st.sequence, st.setup_time_minutes, st.setup_cost,
         st.run_time_minutes, st.is_outsourced, IFNULL(st.outsourced_cost, 'NULL'),
         IFNULL(st.outsourced_cost_basis, 'NULL'), IFNULL(op.status, 'NULL'), IFNULL(op.name, ''),
         (SELECT COUNT(*) FROM technical_sheet_stage_resources r
           WHERE r.technical_sheet_stage_id = st.id AND r.is_primary = 1)
  FROM technical_sheet_stages st
  LEFT JOIN productive_operations op ON op.id = st.productive_operation_id
  ORDER BY st.technical_sheet_version_id, st.sequence
`)

const materialRows = query(`
  SELECT m.id, st.technical_sheet_version_id, st.sequence, m.material_id, mat.code,
         IFNULL(mat.name, ''), mat.unit, m.unit, IFNULL(m.material_unit_factor, 'NULL'),
         IFNULL(m.base_unit_factor, 'NULL'), mat.reference_cost, mat.status, m.quantity,
         m.consumption_mode, m.waste_percent
  FROM technical_sheet_stage_materials m
  JOIN technical_sheet_stages st ON st.id = m.technical_sheet_stage_id
  JOIN materials mat ON mat.id = m.material_id
  ORDER BY st.technical_sheet_version_id, st.sequence, m.id
`)

const resourceRows = query(`
  SELECT r.id, st.technical_sheet_version_id, st.sequence, r.productive_resource_id,
         pr.code, pr.name, pr.hourly_cost, pr.status, r.quantity, r.is_primary
  FROM technical_sheet_stage_resources r
  JOIN technical_sheet_stages st ON st.id = r.technical_sheet_stage_id
  JOIN productive_resources pr ON pr.id = r.productive_resource_id
  ORDER BY st.technical_sheet_version_id, st.sequence, r.id
`)

// --- Estruturas -----------------------------------------------------------
const versions = versionRows.map((row) => ({
  versionId: Number(row[0]),
  sheetId: Number(row[1]),
  sheetName: row[2],
  version: Number(row[3]),
  status: row[4],
  baseQuantity: row[5],
  baseUnit: row[6],
  itemUnit: row[7],
  itemStatus: row[8],
  commercialUnitFactor: isNull(row[9]) ? null : row[9],
  sheetDeletedAt: isNull(row[10]) ? null : row[10],
  sheetDeleted: !isNull(row[10]),
  stages: [],
  materials: [],
  resources: [],
}))

const byVersion = new Map(versions.map((version) => [version.versionId, version]))

stageRows.forEach((row) => {
  const version = byVersion.get(Number(row[1]))
  if (!version) return
  version.stages.push({
    id: Number(row[0]),
    sequence: Number(row[2]),
    setupTimeMinutes: row[3],
    setupCost: row[4],
    runTimeMinutes: row[5],
    isOutsourced: row[6] === '1',
    outsourcedCost: isNull(row[7]) ? null : row[7],
    outsourcedCostBasis: isNull(row[8]) ? null : row[8],
    operationStatus: isNull(row[9]) ? null : row[9],
    operationName: row[10],
    primaryResources: Number(row[11]),
  })
})

materialRows.forEach((row) => {
  const version = byVersion.get(Number(row[1]))
  if (!version) return
  version.materials.push({
    id: Number(row[0]),
    sequence: Number(row[2]),
    materialId: Number(row[3]),
    materialCode: row[4],
    materialName: row[5],
    materialUnit: row[6],
    unit: row[7],
    materialUnitFactor: isNull(row[8]) ? null : row[8],
    baseUnitFactor: isNull(row[9]) ? null : row[9],
    referenceCost: row[10],
    materialStatus: row[11],
    quantity: row[12],
    consumptionMode: row[13],
    wastePercent: row[14],
  })
})

resourceRows.forEach((row) => {
  const version = byVersion.get(Number(row[1]))
  if (!version) return
  version.resources.push({
    id: Number(row[0]),
    sequence: Number(row[2]),
    resourceId: Number(row[3]),
    code: row[4],
    name: row[5],
    hourlyCost: row[6],
    status: row[7],
    multiplicity: row[8],
    isPrimary: row[9] === '1',
  })
})

// --- Regras reimplementadas (R-16/04.B §4.6 + D-2/04.C1 + D-5) ------------
const blocker = (code, message, path) => ({ code, message, path })

function readinessBlockers(version) {
  const blockers = []

  if (version.stages.length === 0) {
    blockers.push(blocker('version.no_stages', 'A versão não possui etapas.', 'stages'))
  }

  if (version.baseUnit !== version.itemUnit) {
    if (!sameDimension(version.baseUnit, version.itemUnit)) {
      blockers.push(blocker(
        'version.base_unit_mismatch',
        'A unidade de saída é incompatível com a unidade comercial do item.',
        'base_unit',
      ))
    } else if (version.commercialUnitFactor === null) {
      blockers.push(blocker(
        'version.commercial_unit_factor_missing',
        'Informe o fator entre a unidade de saída e a unidade comercial do item.',
        'commercial_unit_factor',
      ))
    }
  }

  if (version.itemStatus !== 'active') {
    blockers.push(blocker('item.inactive', 'O item do catálogo está inativo.', 'catalog_item_id'))
  }

  version.stages.forEach((stage, index) => {
    const prefix = `stages.${index}.`

    if (stage.operationStatus !== null && stage.operationStatus !== 'active') {
      blockers.push(blocker(
        'stage.operation_inactive',
        `Etapa ${stage.sequence}: a operação '${stage.operationName}' está inativa.`,
        `${prefix}productive_operation_id`,
      ))
    }

    if (isNull(stage.setupTimeMinutes)) {
      blockers.push(blocker('stage.setup_time_missing', `Etapa ${stage.sequence}: informe o tempo de preparação.`, `${prefix}setup_time_minutes`))
    }

    if (isNull(stage.setupCost)) {
      blockers.push(blocker('stage.setup_cost_missing', `Etapa ${stage.sequence}: informe o custo fixo de preparação.`, `${prefix}setup_cost`))
    }

    if (isNull(stage.runTimeMinutes)) {
      blockers.push(blocker('stage.run_time_missing', `Etapa ${stage.sequence}: informe o tempo de execução por unidade.`, `${prefix}run_time_minutes`))
    }

    if (!stage.isOutsourced && stage.primaryResources === 0) {
      blockers.push(blocker('stage.primary_resource_missing', `Etapa ${stage.sequence}: defina o recurso principal.`, `${prefix}resources`))
    }

    version.resources
      .filter((resource) => resource.sequence === stage.sequence)
      .forEach((resource, resourceIndex) => {
        if (resource.status !== 'active') {
          blockers.push(blocker(
            'stage.resource_inactive',
            `Etapa ${stage.sequence}: o recurso '${resource.name}' está inativo.`,
            `${prefix}resources.${resourceIndex}.productive_resource_id`,
          ))
        }
      })

    version.materials
      .filter((material) => material.sequence === stage.sequence)
      .forEach((material, materialIndex) => {
        if (material.materialStatus !== 'active') {
          blockers.push(blocker(
            'stage.material_inactive',
            `Etapa ${stage.sequence}: o material '${material.materialName}' está inativo.`,
            `${prefix}materials.${materialIndex}.material_id`,
          ))
        }

        if (material.unit !== material.materialUnit && material.materialUnitFactor === null) {
          blockers.push(blocker(
            'material.material_unit_factor_missing',
            `Etapa ${stage.sequence}: informe a conversão entre '${material.unit}' e '${material.materialUnit}'.`,
            `${prefix}materials.${materialIndex}.material_unit_factor`,
          ))
        }

        if (
          material.unit !== version.baseUnit
          && sameDimension(material.unit, version.baseUnit)
          && material.baseUnitFactor === null
        ) {
          blockers.push(blocker(
            'material.base_unit_factor_missing',
            `Etapa ${stage.sequence}: informe o rendimento entre '${material.unit}' e '${version.baseUnit}'.`,
            `${prefix}materials.${materialIndex}.base_unit_factor`,
          ))
        }
      })

    if (stage.isOutsourced) {
      if (stage.outsourcedCost === null) {
        blockers.push(blocker('outsourced.cost_missing', `Etapa ${stage.sequence}: informe o custo do serviço terceirizado.`, `${prefix}outsourced_cost`))
      }

      if (stage.outsourcedCostBasis === null) {
        blockers.push(blocker('outsourced.basis_missing', `Etapa ${stage.sequence}: informe a base de cobrança do serviço terceirizado.`, `${prefix}outsourced_cost_basis`))
      }
    }
  })

  return blockers
}

/**
 * D-2: custo zero não é custo — bloqueia apontando o cadastro a corrigir.
 * Reimplementado a partir do contrato (não importa código do backend).
 */
function zeroCostBlockers(version) {
  const blockers = []

  version.stages.forEach((stage, stageIndex) => {
    const stageMaterials = version.materials.filter((material) => material.sequence === stage.sequence)
    const stageResources = version.resources.filter((resource) => resource.sequence === stage.sequence)

    stageMaterials.forEach((material, materialIndex) => {
      if (isZeroDecimal(material.referenceCost)) {
        blockers.push({
          code: 'material.zero_cost',
          message: `Etapa ${stage.sequence}: o material "${material.materialName}" está com custo unitário zero.`,
          path: `stages.${stageIndex}.materials.${materialIndex}.material_id`,
          materialCode: material.materialCode,
        })
      }
    })

    stageResources.forEach((resource, resourceIndex) => {
      if (isZeroDecimal(resource.hourlyCost)) {
        blockers.push({
          code: 'stage.resource_zero_cost',
          message: `Etapa ${stage.sequence}: o recurso "${resource.name}" está com custo/hora zero.`,
          path: `stages.${stageIndex}.resources.${resourceIndex}.productive_resource_id`,
          resourceCode: resource.code,
        })
      }
    })
  })

  return blockers
}

const expectations = versions.map((version) => {
  // Ordem do motor (`TechnicalSheetCostService::calculate`): resolve ficha →
  // confere vínculo → exige versão ativa (409) → aptidão do 04.B → D-2.
  const priceable = !version.sheetDeleted && version.status === 'active'
  const readiness = priceable ? readinessBlockers(version) : []
  const zeroCost = priceable && readiness.length === 0 ? zeroCostBlockers(version) : []
  const blockers = [...readiness, ...zeroCost]

  let expectedHttpStatus = 200
  if (version.sheetDeleted) expectedHttpStatus = 404
  else if (version.status !== 'active') expectedHttpStatus = 409
  else if (blockers.length > 0) expectedHttpStatus = 422

  return {
    versionId: version.versionId,
    sheetId: version.sheetId,
    sheetName: version.sheetName,
    sheetDeleted: version.sheetDeleted,
    sheetDeletedAt: version.sheetDeletedAt,
    version: version.version,
    status: version.status,
    baseQuantity: version.baseQuantity,
    baseUnit: version.baseUnit,
    itemUnit: version.itemUnit,
    commercialUnitFactor: version.commercialUnitFactor,
    stageCount: version.stages.length,
    materialCount: version.materials.length,
    resourceCount: version.resources.length,
    readinessBlockers: readiness,
    zeroCostBlockers: zeroCost,
    blockers,
    expectedHttpStatus,
    expectedBlockerCodes: blockers.map((item) => item.code),
  }
})

const payload = {
  generatedAt: new Date().toISOString(),
  source: `MySQL ${DATABASE} (SELECT somente leitura via container ${CONTAINER})`,
  rules: [
    'R-16/04.B §4.6 — aptidão estrutural',
    'D-2/04.C1 — material com reference_cost zero e recurso com hourly_cost zero bloqueiam',
    'D-5/§6.5 — somente versão active é precificada (409)',
    'Isolamento — ficha descartada (soft delete) responde 404',
  ],
  activeVersions: expectations.filter((item) => item.status === 'active' && !item.sheetDeleted),
  versions: expectations,
}

writeFileSync(join(OUT_DIR, 'h01-expected.json'), `${JSON.stringify(payload, null, 2)}\n`)

console.log('Versões analisadas:', expectations.length)
expectations.forEach((item) => {
  console.log(
    `  v${item.version} (#${item.versionId}, ficha #${item.sheetId}) status=${item.status} `
    + `etapas=${item.stageCount} HTTP esperado=${item.expectedHttpStatus} `
    + `bloqueios=${item.expectedBlockerCodes.join(',') || '—'}`,
  )
})



