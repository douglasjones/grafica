/**
 * GRAF-BASE-04.R13-F4.2-B2 — varredura de vazamento da credencial (somente leitura).
 *
 * O segredo é lido de uma cópia do artefato **não saneado** (blob de checkpoint,
 * copiado para /tmp) e usado apenas como agulha de busca. O script nunca imprime
 * o valor: só caminhos de arquivo e contagens de ocorrência.
 *
 * Uso: `node r13f42b-b2b-leak-scan.mjs /tmp/cp64-b2.json`
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..')
const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'vendor',
  '.next',
  'storage',
  'var',
  'dist',
  'build',
  'coverage',
  '.codegraph',
  'sanitized',
])
const EXTENSIONS = new Set([
  '.json',
  '.jsonl',
  '.txt',
  '.log',
  '.err',
  '.mjs',
  '.js',
  '.cjs',
  '.ts',
  '.tsx',
  '.md',
  '.php',
  '.sql',
  '.html',
  '.csv',
  '.yml',
  '.yaml',
])

const sourceFile = process.argv[2]

if (!sourceFile) {
  console.error('informe o caminho do artefato não saneado (cópia do blob de checkpoint)')
  process.exit(2)
}

const document = JSON.parse(readFileSync(sourceFile, 'utf8'))
const loginWrite = (document.writes || []).find((item) => typeof item.payload === 'string')
const credentials = loginWrite ? JSON.parse(loginWrite.payload) : {}
const needles = ['password', 'senha', 'token', 'access_token']
  .map((key) => credentials[key])
  .filter((value) => typeof value === 'string' && value.length >= 6)

if (needles.length === 0) {
  console.error('nenhum segredo encontrado no artefato de origem')
  process.exit(2)
}

console.log(`agulhas=${needles.length} raiz=${relative(process.cwd(), ROOT) || '.'}`)

const hits = []

const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.env.local') {
      if (entry.isDirectory()) continue
    }

    const full = join(dir, entry.name)

    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(full)
      continue
    }

    if (!EXTENSIONS.has(extname(entry.name))) continue

    let stats
    try {
      stats = statSync(full)
    } catch {
      continue
    }

    if (stats.size > 4_000_000) continue

    let content
    try {
      content = readFileSync(full, 'utf8')
    } catch {
      continue
    }

    let count = 0
    for (const needle of needles) {
      count += content.split(needle).length - 1
    }

    if (count > 0) hits.push({ file: relative(ROOT, full), count })
  }
}

walk(ROOT)

for (const hit of hits) {
  console.log(`OCORRENCIA ${hit.file} (${hit.count})`)
}

console.log(`arquivos_com_ocorrencia=${hits.length}`)
process.exit(hits.length === 0 ? 0 : 1)
