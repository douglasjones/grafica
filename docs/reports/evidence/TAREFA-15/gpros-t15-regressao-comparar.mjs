/**
 * TAREFA 15 — comparação das duas rodadas de regressão (`antes` × `depois`).
 *
 * Compara, tela por tela:
 *  - o texto do `<main>` com datas/horas mascaradas (`textMasked`);
 *  - cabeçalhos, linhas e largura de coluna de cada `<table>`;
 *  - a geometria da tabela (x/y/w/h);
 *  - a contagem de linhas com `tabindex` (o novo `onRowClick`);
 *  - o SHA-256 do PNG.
 *
 * Uso: `node gpros-t15-regressao-comparar.mjs` → `regressao/comparacao.json`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))

const antes = JSON.parse(readFileSync(join(ROOT, 'regressao', 'antes', 'regressao-antes.json'), 'utf8'))
const depois = JSON.parse(readFileSync(join(ROOT, 'regressao', 'depois', 'regressao-depois.json'), 'utf8'))

const byslug = (report) => new Map(report.screens.map((screen) => [screen.slug, screen]))
const antesBySlug = byslug(antes)
const depoisBySlug = byslug(depois)

const screens = []

for (const [slug, before] of antesBySlug.entries()) {
  const after = depoisBySlug.get(slug)

  if (after === undefined) {
    screens.push({ slug, ok: false, why: 'tela ausente na rodada `depois`' })
    continue
  }

  const checks = {
    tabelas: before.signature.tables.length === after.signature.tables.length,
    textoMascarado: before.signature.textMasked === after.signature.textMasked,
    cabecalhos: JSON.stringify(before.signature.tables.map((t) => t.headers))
      === JSON.stringify(after.signature.tables.map((t) => t.headers)),
    linhas: JSON.stringify(before.signature.tables.map((t) => t.rows))
      === JSON.stringify(after.signature.tables.map((t) => t.rows)),
    larguraColunas: JSON.stringify(before.signature.tables.map((t) => t.columnWidths))
      === JSON.stringify(after.signature.tables.map((t) => t.columnWidths)),
    geometria: JSON.stringify(before.signature.tableBoxes) === JSON.stringify(after.signature.tableBoxes),
    semLinhasTabindex: before.signature.rowsWithTabindex === 0 && after.signature.rowsWithTabindex === 0,
    pngIdentico: before.sha256 === after.sha256,
  }

  /** O PNG pode variar por ruído de renderização; a estrutura não pode. */
  const estruturais = Object.entries(checks).filter(([key]) => key !== 'pngIdentico')

  screens.push({
    slug,
    path: before.path,
    ok: estruturais.every(([, value]) => value === true),
    checks,
    linhas: before.signature.tables.reduce((total, table) => total + table.rows.length, 0),
    colunas: before.signature.tables.map((table) => table.headers.length),
    larguraColunas: before.signature.tables.map((table) => table.columnWidths),
    geometria: before.signature.tableBoxes,
    png: { antes: before.file, depois: after.file, sha256Antes: before.sha256, sha256Depois: after.sha256 },
  })
}

const report = {
  task: 'TAREFA-15',
  comparedAt: new Date().toISOString(),
  viewport: antes.viewport,
  sharedFiles: antes.sharedFiles,
  consoleErrors: { antes: antes.consoleErrors.length, depois: depois.consoleErrors.length },
  allOk: screens.every((screen) => screen.ok === true),
  screens,
}

writeFileSync(join(ROOT, 'regressao', 'comparacao.json'), `${JSON.stringify(report, null, 2)}\n`)

for (const screen of screens) {
  console.log(`\n[${screen.slug}] ${screen.ok ? 'SEM DIFERENÇA' : 'DIFERENTE'} · ${screen.linhas} linha(s)`)
  Object.entries(screen.checks ?? {}).forEach(([key, value]) => console.log(`  ${value ? 'ok  ' : 'DIFF'} ${key}`))
}

console.log(
  `\nresultado: ${report.allOk ? 'todas as telas idênticas (estrutura)' : 'HOUVE DIFERENÇA'}`
    + ` · erros de console antes/depois: ${report.consoleErrors.antes}/${report.consoleErrors.depois}`,
)
