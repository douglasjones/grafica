/**
 * Confere a aritmética de precificação **do próprio driver** (extraída do fonte,
 * sem cópia) contra os valores congelados no banco DEV para o item já gravado.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const DRIVER = '/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica/docs/reports/evidence/GRAF-COM-B2-ORC-02-HOM-01/gpros-hom01-qa.mjs'
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'

const source = readFileSync(DRIVER, 'utf8')
const from = source.indexOf('const scaled = (text) => {')
const to = source.indexOf('* Chrome + CDP')

if (from < 0 || to < 0 || to <= from) {
  throw new Error('não foi possível extrair a aritmética do driver')
}

const block = source.slice(from, source.lastIndexOf('}', to) + 1)
const { priceFromCost, unitPriceFromTotal } = new Function(
  `${block}; return { priceFromCost, unitPriceFromTotal }`,
)()

const db = (sql) => {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(result.stderr)
  }

  const rows = result.stdout.split('\n').filter((line) => line.trim() !== '')

  return rows.map((line) => line.split('\t'))
}

const [row] = db(`
  SELECT qi.id, qi.quote_id, qi.quote_item_cost_snapshot_id, qi.quote_item_price_snapshot_id
  FROM quote_items qi ORDER BY qi.id DESC LIMIT 1;`)

const [itemId, quoteId, costSnapshotId, priceSnapshotId] = row.map(Number)

const [[costTotal, itemQuantity]] = db(
  `SELECT result->>'$.totals.total', quantity FROM quote_item_cost_snapshots WHERE id = ${costSnapshotId};`,
)
const [[markupPercent, totalPrice, unitPrice]] = db(
  `SELECT markup_percent, total_price, unit_price FROM quote_item_price_snapshots WHERE id = ${priceSnapshotId};`,
)

const recomputedTotal = priceFromCost(costTotal, markupPercent)
const recomputedUnit = unitPriceFromTotal(totalPrice, itemQuantity)

console.log(JSON.stringify({
  quoteId,
  itemId,
  costSnapshotId,
  priceSnapshotId,
  entradas: { costTotal, markupPercent, quantity: itemQuantity },
  congelado: { totalPrice, unitPrice },
  recalculado: { totalPrice: recomputedTotal, unitPrice: recomputedUnit },
  totalOk: recomputedTotal === totalPrice,
  unitOk: recomputedUnit === unitPrice,
}, null, 2))

process.exit(recomputedTotal === totalPrice && recomputedUnit === unitPrice ? 0 : 1)
