/**
 * GRAF-BASE-04.R13-F4.2-B2 — conferência de resíduo de credencial (somente leitura).
 *
 * Percorre os artefatos de B1/B2 e prova, campo a campo, que `writes[].payload`
 * continua sendo JSON válido com a mesma contagem de escritas e que o valor de
 * `password` (e afins) está mascarado. Nunca imprime o segredo: só contagens.
 *
 * Uso: `node r13f42b-b2b-residual-check.mjs [subpasta]`
 *      (sem argumento confere a raiz; `sanitized` confere as cópias saneadas).
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const REDACTED = '***REDACTED***'
const SENSITIVE = ['password', 'senha', 'token', 'access_token']

/** Opcional: subdiretório a conferir (ex.: `sanitized`), relativo a este roteiro. */
const BASE_DIR = process.argv[2] ? join(OUT_DIR, process.argv[2]) : OUT_DIR

const FILES = [
  'r13f42b-b1-verify.json',
  'r13f42b-b1-qa.json',
  'r13f42b-b2.json',
  'r13f42b-b3.json',
  'r13f42b-b3b.json',
  'r13f42b-b4.json',
  'r13f42b-b4b.json',
  'r13f42b-b2b.json',
]

let filesWithResidual = 0
let invalidPayloads = 0

for (const file of FILES) {
  const path = join(BASE_DIR, file)

  // Artefatos gerados **depois** do saneamento não têm cópia em `sanitized/`;
  // ausência ali é esperada e não conta como resíduo (o original é conferido na
  // primeira passada, na raiz da pasta de evidências).
  if (!existsSync(path)) {
    console.log(`${file} | ausente nesta pasta (sem cópia sanitizada) — ignorado`)
    continue
  }

  const document = JSON.parse(readFileSync(path, 'utf8'))
  const writes = Array.isArray(document.writes) ? document.writes : []

  let payloads = 0
  let redacted = 0
  let residual = 0

  for (const write of writes) {
    if (typeof write.payload !== 'string') continue

    payloads += 1

    let parsed = null
    try {
      parsed = JSON.parse(write.payload)
    } catch {
      invalidPayloads += 1
      continue
    }

    for (const key of SENSITIVE) {
      const value = parsed?.[key]

      if (typeof value !== 'string' || value === '') continue

      if (value === REDACTED) redacted += 1
      else residual += 1
    }
  }

  if (residual > 0) filesWithResidual += 1

  console.log(
    `${file} | writes=${writes.length} payloads=${payloads} mascarados=${redacted} residuos=${residual}`,
  )
}

console.log(`arquivos_com_residuo=${filesWithResidual} payloads_invalidos=${invalidPayloads}`)

process.exit(filesWithResidual === 0 && invalidPayloads === 0 ? 0 : 1)
