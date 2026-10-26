/**
 * GRAF-BASE-04.C1.H02 — guarda-corpo do custo temporário.
 *
 * A homologação numérica exige um `reference_cost` positivo no único material
 * da versão ativa da ficha #30. Este roteiro é o **único** ponto autorizado a
 * escrever no banco, e faz isso de forma restrita:
 *
 *  - só aceita `UPDATE materials` com `WHERE id = 2 AND company_id = 2 AND code = 'HML04B-PAPEL'`;
 *  - registra a linha **completa** antes da alteração em `h02-cost-change.json`;
 *  - recusa aplicar duas vezes e recusa aplicar sobre valor diferente do original;
 *  - `restore` devolve `reference_cost` **e** os metadados de auditoria da linha
 *    (`cost_updated_at`, `updated_at`, `updated_by`) e prova a igualdade coluna
 *    a coluna com o snapshot.
 *
 * Uso:
 *   node gpros-base04c1h02-cost.mjs apply --cost=0.1250
 *   node gpros-base04c1h02-cost.mjs restore
 *   node gpros-base04c1h02-cost.mjs show
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const STATE_FILE = join(OUT_DIR, 'h02-cost-change.json')
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'

const TARGET = { materialId: 2, companyId: 2, code: 'HML04B-PAPEL' }
const ORIGINAL_COST = '0.0000'

function runMysql(sql, batch = true) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} ${batch ? '-N -B' : ''}`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(`Falha no MySQL: ${result.stderr || 'sem detalhe'}`)
  }

  return result.stdout
}

function select(sql) {
  if (!/^\s*(select|show)\b/i.test(sql)) {
    throw new Error('Consulta recusada: este utilitário só lê com SELECT.')
  }

  return runMysql(sql).split('\n').filter((line) => line.length > 0).map((line) => line.split('\t'))
}

/** Guarda dupla: comando é UPDATE e o filtro é exatamente o alvo homologado. */
function guardedUpdate(sql) {
  const normalized = sql.trim()

  if (!/^update\s+materials\s+set\b/i.test(normalized)) {
    throw new Error('Escrita recusada: apenas UPDATE em `materials`.')
  }

  const expected = new RegExp(
    `where\\s+id\\s*=\\s*${TARGET.materialId}\\s+and\\s+company_id\\s*=\\s*${TARGET.companyId}\\s+and\\s+code\\s*=\\s*'${TARGET.code}'\\s*$`,
    'i',
  )

  if (!expected.test(normalized)) {
    throw new Error('Escrita recusada: o WHERE precisa ser exatamente o material homologado.')
  }

  return runMysql(sql)
}

const COLUMNS = select(`
  SELECT column_name, data_type FROM information_schema.columns
  WHERE table_schema = '${DATABASE}' AND table_name = 'materials'
  ORDER BY ordinal_position
`).map(([name, type]) => ({ name, type }))

const TEXT_TYPES = new Set(['char', 'varchar', 'text', 'mediumtext', 'longtext', 'date', 'datetime', 'timestamp', 'time', 'year', 'enum'])

const sqlValue = (type, value) => {
  if (value === null || value === undefined || value === '' || value === 'NULL') {
    return 'NULL'
  }

  return TEXT_TYPES.has(type) ? `'${String(value).replace(/'/g, "''")}'` : String(value)
}

function readRow() {
  const [values] = select(`SELECT ${COLUMNS.map((column) => column.name).join(', ')} FROM materials WHERE id = ${TARGET.materialId}`)

  if (!values) {
    throw new Error(`Material #${TARGET.materialId} não encontrado.`)
  }

  return Object.fromEntries(COLUMNS.map((column, index) => [column.name, values[index] ?? null]))
}

const sameRow = (left, right) => COLUMNS.every((column) => (left[column.name] ?? null) === (right[column.name] ?? null))

const diffColumns = (before, after) => COLUMNS
  .filter((column) => (before[column.name] ?? null) !== (after[column.name] ?? null))
  .map((column) => ({ column: column.name, expected: before[column.name], found: after[column.name] }))

const loadState = () => (existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : null)

function guardTarget(row) {
  if (Number(row.id) !== TARGET.materialId
    || Number(row.company_id) !== TARGET.companyId
    || row.code !== TARGET.code) {
    throw new Error(`Alvo divergente: #${row.id} empresa ${row.company_id} código ${row.code}.`)
  }
}

// --- CLI -------------------------------------------------------------------
const [command, ...rest] = process.argv.slice(2)
const costArgument = rest.find((argument) => argument.startsWith('--cost='))

if (command === 'show') {
  const row = readRow()
  guardTarget(row)

  console.log(JSON.stringify({ current: row, state: loadState() }, null, 2))
  process.exit(0)
}

if (command === 'apply') {
  if (!costArgument) {
    throw new Error('Informe --cost=<valor> ao aplicar.')
  }

  const testCost = costArgument.slice('--cost='.length).trim()

  if (!/^\d+(\.\d{1,4})?$/.test(testCost) || /^0+(\.0+)?$/.test(testCost) || testCost === ORIGINAL_COST) {
    throw new Error(`Custo de teste inválido: '${testCost}' (decimal positivo com até 4 casas).`)
  }

  const previous = loadState()

  if (previous && previous.status === 'applied') {
    throw new Error('Já existe uma alteração aplicada e não restaurada; rode `restore` antes.')
  }

  const rowBefore = readRow()
  guardTarget(rowBefore)

  if (rowBefore.reference_cost !== ORIGINAL_COST) {
    throw new Error(`O custo original esperado era ${ORIGINAL_COST}, mas o banco tem ${rowBefore.reference_cost}. Abortando.`)
  }

  guardedUpdate(
    `UPDATE materials SET reference_cost = ${sqlValue('decimal', testCost)} `
    + `WHERE id = ${TARGET.materialId} AND company_id = ${TARGET.companyId} AND code = '${TARGET.code}'`,
  )

  const rowAfter = readRow()

  if (rowAfter.reference_cost !== testCost) {
    throw new Error(`A alteração não foi confirmada: reference_cost = ${rowAfter.reference_cost}.`)
  }

  const state = {
    status: 'applied',
    target: TARGET,
    testCost,
    originalCost: ORIGINAL_COST,
    appliedAt: new Date().toISOString(),
    rowBefore,
    rowAtApply: rowAfter,
    columnsChangedByApply: diffColumns(rowBefore, rowAfter),
  }

  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`)

  console.log(`Custo aplicado: #${TARGET.materialId} ${TARGET.code} reference_cost = ${testCost} (era ${ORIGINAL_COST})`)
  console.log(`Colunas afetadas pelo UPDATE: ${state.columnsChangedByApply.map((item) => item.column).join(', ') || 'nenhuma'}`)

  process.exit(0)
}

if (command === 'restore') {
  const state = loadState()

  if (!state || !state.rowBefore) {
    throw new Error('Não há snapshot de alteração para restaurar.')
  }

  guardTarget(state.rowBefore)

  const current = readRow()
  const assignments = [
    `reference_cost = ${sqlValue('decimal', state.originalCost)}`,
    `cost_updated_at = ${sqlValue('date', state.rowBefore.cost_updated_at)}`,
    `updated_at = ${sqlValue('datetime', state.rowBefore.updated_at)}`,
    `updated_by = ${sqlValue('bigint', state.rowBefore.updated_by)}`,
  ]

  guardedUpdate(
    `UPDATE materials SET ${assignments.join(', ')} `
    + `WHERE id = ${TARGET.materialId} AND company_id = ${TARGET.companyId} AND code = '${TARGET.code}'`,
  )

  const restored = readRow()
  const identical = sameRow(state.rowBefore, restored)
  const differences = diffColumns(state.rowBefore, restored)

  writeFileSync(STATE_FILE, `${JSON.stringify({
    ...state,
    status: identical ? 'restored' : 'restore_failed',
    restoredAt: new Date().toISOString(),
    rowAtRestoreRequest: current,
    rowAfterRestore: restored,
    identicalToSnapshot: identical,
    remainingDifferences: differences,
  }, null, 2)}\n`)

  console.log(`Restauração: reference_cost = ${restored.reference_cost} · linha idêntica ao snapshot = ${identical}`)

  if (!identical) {
    console.error(JSON.stringify(differences, null, 2))
    process.exit(1)
  }

  process.exit(0)
}

throw new Error(`Comando desconhecido: '${command}'. Use apply, restore ou show.`)
