/**
 * GRAF-BASE-04.C1.H02 — expectativa independente da homologação numérica.
 *
 * Este roteiro **não fala com a API nem com o navegador**: lê o MySQL de
 * desenvolvimento em modo somente leitura (`SELECT` apenas, via `mysql -N -B`
 * dentro do container) e reimplementa, do zero:
 *
 *  - R-16 / 04.B §4.6 — aptidão estrutural (15 códigos de pendência);
 *  - D-2 / 04.C1 — material com `reference_cost` zero bloqueia o cálculo;
 *  - C1/C2/C3/C5/C6/C7 + D-3 — a aritmética do motor
 *    (`TechnicalSheetCostService`) para uma quantidade `Q`.
 *
 * A aritmética é feita com `BigInt` sobre escala fixa de 12 casas — um espelho
 * independente das semânticas de `bcadd`/`bcsub`/`bcmul`/`bcdiv`/`bccomp` e do
 * arredondamento comercial (`BcMath::round`, meio para cima) descritas no
 * contrato publicado. **Nenhum `float` participa do cálculo.**
 *
 * Saída: `h02-expected.json`, com
 *  - `baseline`  — estado do banco no momento da leitura (custo original);
 *  - `numeric`   — expectativa para `--cost=<teste>`, nas três quantidades.
 *
 * Uso:
 *   node gpros-base04c1h02-independent.mjs --cost=0.1250
 *   node gpros-base04c1h02-independent.mjs            # usa o custo do banco
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'

/** Alvo homologado (SPEC §3.2). */
const TARGET = {
  companyId: 2,
  sheetId: 30,
  materialId: 2,
  materialCode: 'HML04B-PAPEL',
}

mkdirSync(OUT_DIR, { recursive: true })

/**
 * Executa SQL e devolve linhas como arrays de string (TSV, sem cabeçalho).
 * A guarda recusa qualquer instrução que não seja `SELECT`/`SHOW`.
 */
export function query(sql) {
  if (!/^\s*(select|show)\b/i.test(sql)) {
    throw new Error(`Somente leitura é permitida nesta conferência: ${String(sql).slice(0, 40)}`)
  }

  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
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

/** `NULL` do MySQL chega como string literal nesta consulta. */
const isNull = (value) => value === null || value === undefined || value === '' || value === 'NULL'

// --- Motor decimal (espelho de BcMath, sem ponto flutuante) -----------------
/**
 * Representação única: `BigInt` com 12 casas decimais fixas
 * (`BcMath::INTERNAL_SCALE`). Todas as operações abaixo devolvem `BigInt`
 * nessa mesma escala; a conversão para string acontece **só na saída**.
 */
const DIGITS = 12
const TEN = 10n
const UNIT = TEN ** BigInt(DIGITS)

/** String decimal → inteiro de escala 12 (trunca o excedente, como `of()`). */
function units(value) {
  const raw = String(value ?? '0').trim()

  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Valor decimal inválido: '${value}'.`)
  }

  const negative = raw.startsWith('-')
  const [integer, fraction = ''] = (negative ? raw.slice(1) : raw).split('.')
  const padded = `${fraction}${'0'.repeat(DIGITS)}`.slice(0, DIGITS)
  const result = BigInt(integer) * UNIT + BigInt(padded)

  return negative ? -result : result
}

/** Inteiro de escala 12 → string decimal com as casas pedidas. */
function decimal(value, scale) {
  const negative = value < 0n
  const absolute = negative ? -value : value
  const integer = absolute / UNIT
  const fraction = (absolute % UNIT).toString().padStart(DIGITS, '0').slice(0, scale)

  return `${negative ? '-' : ''}${integer}${scale > 0 ? `.${fraction}` : ''}`
}

const add = (left, right) => left + right
/** `bcmul(..., 12)`: produto truncado em direção a zero na 12ª casa. */
const mul = (left, right) => (left * right) / UNIT
/** `bcdiv(..., 12)`: quociente truncado em direção a zero na 12ª casa. */
function div(dividend, divisor) {
  if (divisor === 0n) {
    throw new Error('Divisão por zero no cálculo de custo.')
  }

  return (dividend * UNIT) / divisor
}
const compare = (left, right) => (left === right ? 0 : (left > right ? 1 : -1))
const isZero = (value) => value === 0n
const sum = (values) => values.reduce((total, item) => total + item, 0n)

/** `BcMath::round` — meio para cima, afastando-se do zero, na saída. */
function round(value, scale) {
  if (scale <= 0) {
    return decimal(value < 0n ? value - UNIT / 2n : value + UNIT / 2n, 0)
  }

  const factor = TEN ** BigInt(scale)
  const half = (5n * (UNIT / 10n)) / factor // 0.5 × 10^-scale, na escala 12
  const shifted = value < 0n ? value - half : value + half

  return decimal((shifted / factor) * factor, scale)
}

/** `BcMath::ceilDiv` — `ceil(a / b)` com truncamento inteiro, sem float. */
function ceilDiv(dividend, divisor) {
  if (divisor <= 0n) {
    throw new Error('Divisor inválido no arredondamento de lotes.')
  }

  const integer = (dividend * UNIT) / divisor / UNIT
  const remainder = dividend - integer * divisor

  return remainder > 0n ? integer + 1n : integer
}

const money = (value) => round(value, 4)
const quantityOf = (value) => round(value, 6)
const minutesOf = (value) => round(value, 4)
const percentOf = (value) => round(value, 2)

// --- Vocabulário de unidades (espelho de UnitVocabulary) -------------------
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
const sameDimension = (left, right) => {
  const leftDimension = dimensionOf(left)

  return leftDimension !== null && leftDimension === dimensionOf(right)
}

// --- Carga (somente leitura) ----------------------------------------------
const versionRows = query(`
  SELECT v.id, v.technical_sheet_id, v.version, v.status, v.base_quantity, v.base_unit,
         IFNULL(v.commercial_unit_factor, 'NULL'), s.name, IFNULL(s.deleted_at, 'NULL'),
         ci.unit, ci.status
  FROM technical_sheet_versions v
  JOIN technical_sheets s ON s.id = v.technical_sheet_id
  JOIN catalog_items ci ON ci.id = s.catalog_item_id
  WHERE v.technical_sheet_id = ${TARGET.sheetId} AND v.status = 'active'
  ORDER BY v.version
`)

if (versionRows.length !== 1) {
  throw new Error(`Esperava exatamente uma versão ativa na ficha #${TARGET.sheetId}; encontrei ${versionRows.length}.`)
}

const [versionRow] = versionRows

const version = {
  versionId: Number(versionRow[0]),
  sheetId: Number(versionRow[1]),
  version: Number(versionRow[2]),
  status: versionRow[3],
  baseQuantity: versionRow[4],
  baseUnit: versionRow[5],
  commercialUnitFactor: isNull(versionRow[6]) ? null : versionRow[6],
  sheetName: versionRow[7],
  sheetDeleted: !isNull(versionRow[8]),
  itemUnit: versionRow[9],
  itemStatus: versionRow[10],
  stages: [],
  materials: [],
  resources: [],
}

const stageRows = query(`
  SELECT st.id, st.sequence, IFNULL(st.label, ''), st.productive_operation_id,
         st.run_time_minutes, st.setup_time_minutes, st.setup_cost, st.is_outsourced,
         IFNULL(st.outsourced_cost, 'NULL'), IFNULL(st.outsourced_cost_basis, 'NULL'),
         IFNULL(op.status, 'NULL'), IFNULL(op.name, ''),
         (SELECT COUNT(*) FROM technical_sheet_stage_resources r
           WHERE r.technical_sheet_stage_id = st.id AND r.is_primary = 1)
  FROM technical_sheet_stages st
  LEFT JOIN productive_operations op ON op.id = st.productive_operation_id
  WHERE st.technical_sheet_version_id = ${version.versionId}
  ORDER BY st.sequence
`)

stageRows.forEach((row) => {
  version.stages.push({
    id: Number(row[0]),
    sequence: Number(row[1]),
    label: row[2],
    productiveOperationId: Number(row[3]),
    runTimeMinutes: row[4],
    setupTimeMinutes: row[5],
    setupCost: row[6],
    isOutsourced: row[7] === '1',
    outsourcedCost: isNull(row[8]) ? null : row[8],
    outsourcedCostBasis: isNull(row[9]) ? null : row[9],
    operationStatus: isNull(row[10]) ? null : row[10],
    operationName: row[11],
    primaryResources: Number(row[12]),
  })
})

const materialRows = query(`
  SELECT m.id, st.sequence, m.material_id, mat.code, IFNULL(mat.name, ''), mat.unit,
         mat.reference_cost, mat.status, m.quantity, m.consumption_mode, m.unit,
         IFNULL(m.material_unit_factor, 'NULL'), IFNULL(m.base_unit_factor, 'NULL'), m.waste_percent
  FROM technical_sheet_stage_materials m
  JOIN technical_sheet_stages st ON st.id = m.technical_sheet_stage_id
  JOIN materials mat ON mat.id = m.material_id
  WHERE st.technical_sheet_version_id = ${version.versionId}
  ORDER BY st.sequence, m.id
`)

materialRows.forEach((row) => {
  version.materials.push({
    id: Number(row[0]),
    sequence: Number(row[1]),
    materialId: Number(row[2]),
    materialCode: row[3],
    materialName: row[4],
    materialUnit: row[5],
    referenceCost: row[6],
    materialStatus: row[7],
    quantity: row[8],
    consumptionMode: row[9],
    unit: row[10],
    materialUnitFactor: isNull(row[11]) ? null : row[11],
    baseUnitFactor: isNull(row[12]) ? null : row[12],
    wastePercent: row[13],
  })
})

const resourceRows = query(`
  SELECT r.id, st.sequence, r.productive_resource_id, pr.code, IFNULL(pr.name, ''),
         pr.hourly_cost, pr.status, r.quantity, r.is_primary
  FROM technical_sheet_stage_resources r
  JOIN technical_sheet_stages st ON st.id = r.technical_sheet_stage_id
  LEFT JOIN productive_resources pr ON pr.id = r.productive_resource_id
  WHERE st.technical_sheet_version_id = ${version.versionId}
  ORDER BY st.sequence, r.id
`)

resourceRows.forEach((row) => {
  version.resources.push({
    id: Number(row[0]),
    sequence: Number(row[1]),
    resourceId: Number(row[2]),
    code: row[3],
    name: row[4],
    hourlyCost: row[5],
    status: row[6],
    multiplicity: row[7],
    isPrimary: row[8] === '1',
  })
})

/** Linha completa do material alvo — a prova de restauração é por igualdade. */
const materialColumns = query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = '${DATABASE}' AND table_name = 'materials'
  ORDER BY ordinal_position

`).map((row) => row[0])

export function readMaterialRow(materialId = TARGET.materialId) {
  const [values] = query(`SELECT ${materialColumns.join(', ')} FROM materials WHERE id = ${Number(materialId)}`)

  if (!values) {
    throw new Error(`Material #${materialId} não encontrado.`)
  }

  return Object.fromEntries(materialColumns.map((column, index) => [column, values[index] ?? null]))
}

const materialRow = readMaterialRow()

if (Number(materialRow.id) !== TARGET.materialId
  || Number(materialRow.company_id) !== TARGET.companyId
  || materialRow.code !== TARGET.materialCode) {
  throw new Error(`Material alvo divergente: #${materialRow.id} empresa ${materialRow.company_id} código ${materialRow.code}.`)
}
// --- Regras reimplementadas (R-16/04.B §4.6 + D-2/04.C1) -------------------
const blocker = (code, message, path) => ({ code, message, path })

/** Aptidão estrutural — os 15 códigos do contrato do 04.B, na mesma ordem. */
function readinessBlockers() {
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

        if (material.unit !== version.baseUnit
          && sameDimension(material.unit, version.baseUnit)
          && material.baseUnitFactor === null) {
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

/** D-2: custo zero não é custo — bloqueia apontando o cadastro a corrigir. */
function zeroCostBlockers(costOf) {
  const blockers = []

  version.stages.forEach((stage, stageIndex) => {
    version.materials
      .filter((material) => material.sequence === stage.sequence)
      .forEach((material, materialIndex) => {
        if (isZero(units(costOf(material.materialId)))) {
          blockers.push({
            code: 'material.zero_cost',
            message: `Etapa ${stage.sequence}: o material "${material.materialName}" está com custo unitário zero.`,
            path: `stages.${stageIndex}.materials.${materialIndex}.material_id`,
            materialCode: material.materialCode,
          })
        }
      })

    version.resources
      .filter((resource) => resource.sequence === stage.sequence)
      .forEach((resource, resourceIndex) => {
        if (isZero(units(resource.hourlyCost))) {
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

/** Ordem do motor: aptidão do 04.B e, **só se limpa**, o D-2. */
function evaluateBlockers(costOf) {
  const readiness = readinessBlockers()

  return readiness.length === 0 ? zeroCostBlockers(costOf) : readiness
}

/** Custo vigente por material — do banco, salvo o override da homologação. */
function databaseCost(materialId) {
  const link = version.materials.find((material) => material.materialId === Number(materialId))

  return link ? link.referenceCost : '0'
}

// --- Aritmética do motor (C1/C2/C3/C5/C6/C7 + D-3) -------------------------
/** C1/C6: consumo declarado → unidade do material → perda → custo. */
function computeMaterial(link, quantity, baseQuantity, costOf) {
  const declared = units(link.quantity)

  // §3.11: `per_unit` escala linearmente com Q; `per_batch` na proporção Q/BQ.
  const consumedBase = link.consumptionMode === 'per_batch'
    ? div(mul(declared, quantity), baseQuantity)
    : mul(declared, quantity)

  // C6: `f_m` converte o consumo; `f_b` **não** entra na multiplicação.
  const materialUnitFactor = link.materialUnitFactor !== null ? units(link.materialUnitFactor) : units('1')
  const consumedMaterial = div(consumedBase, materialUnitFactor)

  const wastePercent = units(link.wastePercent)
  const wasteFactor = add(units('1'), div(wastePercent, units('100')))
  const consumedWithWaste = mul(consumedMaterial, wasteFactor)

  const unitCost = units(costOf(link.materialId))
  const cost = mul(consumedWithWaste, unitCost)

  return {
    cost,
    payload: {
      id: link.id,
      material_id: link.materialId,
      material_code: link.materialCode,
      material_name: link.materialName,
      consumption_mode: link.consumptionMode,
      unit: link.unit,
      material_unit: link.materialUnit,
      material_unit_factor: link.materialUnitFactor !== null ? quantityOf(materialUnitFactor) : null,
      declared_quantity: round(declared, 4),
      consumed_base_quantity: quantityOf(consumedBase),
      consumed_material_quantity: quantityOf(consumedMaterial),
      consumed_with_waste_quantity: quantityOf(consumedWithWaste),
      waste_percent: percentOf(wastePercent),
      unit_cost: money(unitCost),
      cost: money(cost),
    },
  }
}

/** C5: terceirização é adicional e não sofre preparação de recurso. */
function computeOutsourced(stage, quantity, baseQuantity) {
  if (!stage.isOutsourced || stage.outsourcedCost === null) {
    return units('0')
  }

  const cost = units(stage.outsourcedCost)

  return stage.outsourcedCostBasis === 'per_batch'
    ? mul(cost, div(quantity, baseQuantity))
    : mul(cost, quantity)
}

function computeStage(stage, quantity, baseQuantity, batches, costOf) {
  // C2: execução escala com a quantidade produzida.
  const runMinutes = mul(units(stage.runTimeMinutes), quantity)

  // C3/D-3: preparação vale por lote inteiro iniciado.
  // `batches` é contagem inteira; converter para a escala 12 antes de multiplicar.
  const batchCount = batches * UNIT
  const setupMinutes = mul(units(stage.setupTimeMinutes), batchCount)
  const totalMinutes = add(runMinutes, setupMinutes)
  const hours = div(totalMinutes, units('60'))

  const materialResults = version.materials
    .filter((material) => material.sequence === stage.sequence)
    .map((link) => computeMaterial(link, quantity, baseQuantity, costOf))

  const resourceResults = version.resources
    .filter((resource) => resource.sequence === stage.sequence)
    .map((link) => {
      const hourlyCost = units(link.hourlyCost)
      const multiplicity = units(link.multiplicity)
      const cost = mul(mul(hours, hourlyCost), multiplicity)

      return {
        cost,
        payload: {
          id: link.id,
          productive_resource_id: link.resourceId,
          code: link.code,
          name: link.name,
          is_primary: link.isPrimary,
          quantity: round(multiplicity, 4),
          hourly_cost: money(hourlyCost),
          minutes: minutesOf(totalMinutes),
          cost: money(cost),
        },
      }
    })

  const materialsCost = sum(materialResults.map((item) => item.cost))
  const timeCost = sum(resourceResults.map((item) => item.cost))
  const setupCost = mul(units(stage.setupCost), batchCount)
  const outsourcedCost = computeOutsourced(stage, quantity, baseQuantity)
  const totalCost = add(add(materialsCost, timeCost), add(setupCost, outsourcedCost))

  return {
    materials: materialsCost,
    time: timeCost,
    setup: setupCost,
    outsourced: outsourcedCost,
    payload: {
      id: stage.id,
      sequence: stage.sequence,
      label: stage.label.trim() !== '' ? stage.label.trim() : `Etapa ${stage.sequence}`,
      productive_operation_id: stage.productiveOperationId,
      operation_name: stage.operationName || null,
      is_outsourced: stage.isOutsourced,
      run_minutes: minutesOf(runMinutes),
      setup_minutes: minutesOf(setupMinutes),
      total_minutes: minutesOf(totalMinutes),
      materials: materialResults.map((item) => item.payload),
      resources: resourceResults.map((item) => item.payload),
      materials_cost: money(materialsCost),
      time_cost: money(timeCost),
      setup_cost: money(setupCost),
      outsourced_cost: money(outsourcedCost),
      total: money(totalCost),
    },
  }
}

/** Resultado completo para uma quantidade `Q` — a forma de `data` na resposta. */
function expectationFor(quantityText, costOf) {
  const quantity = units(quantityText)
  const baseQuantity = units(version.baseQuantity)
  const batches = ceilDiv(quantity, baseQuantity)

  const stages = version.stages.map((stage) => computeStage(stage, quantity, baseQuantity, batches, costOf))

  const totals = {
    materials: sum(stages.map((stage) => stage.materials)),
    time: sum(stages.map((stage) => stage.time)),
    setup: sum(stages.map((stage) => stage.setup)),
    outsourced: sum(stages.map((stage) => stage.outsourced)),
  }

  const total = add(add(totals.materials, totals.time), add(totals.setup, totals.outsourced))
  const commercialFactor = version.commercialUnitFactor !== null ? units(version.commercialUnitFactor) : null

  return {
    quantity: round(quantity, 4),
    quantity_plain: round(quantity, 4).replace(/\.?0+$/, '') || '0',
    setup_batches: Number(batches),
    base_quantity: round(baseQuantity, 4),
    base_unit: version.baseUnit,
    commercial_unit_factor: commercialFactor !== null ? quantityOf(commercialFactor) : null,
    commercial_quantity: commercialFactor !== null ? quantityOf(div(quantity, commercialFactor)) : null,
    totals: {
      materials: money(totals.materials),
      time: money(totals.time),
      setup: money(totals.setup),
      outsourced: money(totals.outsourced),
      total: money(total),
      unit_cost: round(div(total, quantity), 6),
    },
    stages: stages.map((stage) => stage.payload),
  }
}


// --- Quantidades conferidas (SPEC §3.8) -----------------------------------
const baseUnits = units(version.baseQuantity)
const quantityCases = [
  { key: 'lote-base', value: baseUnits },
  { key: 'abaixo-do-lote', value: baseUnits / 2n },
  { key: 'acima-do-lote-nao-multipla', value: mul(baseUnits, units('2.5')) },
].map((item) => ({
  key: item.key,
  text: round(item.value, 4).replace(/\.?0+$/, '') || '0',
  batches: Number(ceilDiv(item.value, baseUnits)),
}))

// --- Custo de teste ------------------------------------------------------
const costArgument = process.argv.slice(2).find((argument) => argument.startsWith('--cost='))
const testCost = costArgument ? costArgument.slice('--cost='.length).trim() : null

if (testCost !== null && (!/^\d+(\.\d{1,4})?$/.test(testCost) || isZero(units(testCost)))) {
  throw new Error(`Custo de teste inválido: '${testCost}' (esperado decimal positivo com até 4 casas).`)
}

const costWithTest = (materialId) => (
  testCost !== null && Number(materialId) === TARGET.materialId ? testCost : databaseCost(materialId)
)

const baselineBlockers = evaluateBlockers(databaseCost)
const numericBlockers = testCost !== null ? evaluateBlockers(costWithTest) : baselineBlockers
const numericReady = testCost !== null && numericBlockers.length === 0

const expectations = numericReady
  ? quantityCases.map((item) => ({ case: item.key, ...expectationFor(item.text, costWithTest) }))
  : []

const payload = {
  generatedAt: new Date().toISOString(),
  source: `MySQL ${DATABASE} — SELECT somente leitura via container ${CONTAINER}`,
  rules: [
    'R-16/04.B §4.6 — aptidão estrutural (15 códigos)',
    'D-2/04.C1 — material com reference_cost zero bloqueia o cálculo',
    'C1/C6 — consumo × reference_cost, convertido por f_m (f_b fora da multiplicação)',
    'C2 — (minutos / 60) × hourly_cost × multiplicidade',
    'C3/D-3 — preparação e custo fixo por lote inteiro: ceil(Q / BQ)',
    'C5 — terceirizado é adicional e não soma preparação',
    'C7 — BCMath com escala interna 12; arredondamento comercial só na saída',
  ],
  target: {
    companyId: TARGET.companyId,
    sheetId: version.sheetId,
    sheetName: version.sheetName,
    versionId: version.versionId,
    version: version.version,
    status: version.status,
    baseQuantity: version.baseQuantity,
    baseUnit: version.baseUnit,
    commercialUnitFactor: version.commercialUnitFactor,
    itemUnit: version.itemUnit,
    material: materialRow,
  },
  structure: {
    stageCount: version.stages.length,
    materialCount: version.materials.length,
    resourceCount: version.resources.length,
    stages: version.stages,
    materials: version.materials,
    resources: version.resources,
  },
  testCost,
  quantities: quantityCases,
  baseline: {
    referenceCost: materialRow.reference_cost,
    blockers: baselineBlockers,
    blockerCodes: baselineBlockers.map((item) => item.code),
    expectedHttpStatus: baselineBlockers.length > 0 ? 422 : 200,
  },
  numeric: {
    ready: numericReady,
    blockers: numericBlockers,
    blockerCodes: numericBlockers.map((item) => item.code),
    expectedHttpStatus: numericReady ? 200 : 422,
    quantities: expectations,
  },
}

writeFileSync(join(OUT_DIR, 'h02-expected.json'), `${JSON.stringify(payload, null, 2)}\n`)

console.log(`Ficha #${version.sheetId} — ${version.sheetName}`)
console.log(`Versão ativa v${version.version} (#${version.versionId}) · lote base ${version.baseQuantity} ${version.baseUnit}`)
console.log(`Etapas ${version.stages.length} · materiais ${version.materials.length} · recursos ${version.resources.length}`)
console.log(`Material alvo #${materialRow.id} ${materialRow.code} · reference_cost no banco = ${materialRow.reference_cost}`)
console.log(`Aptidão 04.B: ${readinessBlockers().length === 0 ? 'sem pendências estruturais' : 'COM pendências'}`)
console.log(`Baseline: HTTP ${payload.baseline.expectedHttpStatus} · ${payload.baseline.blockerCodes.join(',') || 'sem bloqueio'}`)

if (testCost !== null) {
  console.log(`Custo de teste ${testCost}: HTTP ${payload.numeric.expectedHttpStatus} · ${payload.numeric.blockerCodes.join(',') || 'sem bloqueio'}`)

  expectations.forEach((item) => {
    console.log(
      `[${item.case}] Q=${item.quantity_plain} lotes=${item.setup_batches}`
      + ` total=${item.totals.total} unit=${item.totals.unit_cost}`
      + ` (material=${item.totals.materials} tempo=${item.totals.time} prep=${item.totals.setup})`,
    )
  })
}

