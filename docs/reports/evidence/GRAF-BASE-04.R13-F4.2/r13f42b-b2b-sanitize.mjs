/**
 * GRAF-BASE-04.R13-F4.2-B2 — saneamento de credencial nos artefatos de B1/B2.
 *
 * Contexto: o driver CDP registra toda escrita em `writes[]`. O `POST /auth/login`
 * entrou nessa lista e o campo `payload` (corpo serializado da requisição) carrega
 * `email`, `company_id` e `password` em texto claro.
 *
 * Regras deste script:
 *  - nunca imprime o valor do segredo (só contagens, caminhos e nomes de arquivo);
 *  - preserva uma cópia saneada em `sanitized/` antes de tocar no original;
 *  - a substituição é textual sobre o valor JSON-escapado, para não reformatar o
 *    restante do artefato (o diff fica restrito ao segredo);
 *  - falha (exit 1) se algum arquivo deixar de ser JSON válido ou se o segredo
 *    continuar presente depois do saneamento.
 *
 * Uso: `node r13f42b-b2b-sanitize.mjs`
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const SANITIZED_DIR = join(OUT_DIR, 'sanitized')
const REDACTED = '***REDACTED***'

const FILES = [
  'r13f42b-b1-verify.json',
  'r13f42b-b1-qa.json',
  'r13f42b-b2.json',
  'r13f42b-b3.json',
  'r13f42b-b3b.json',
  'r13f42b-b4.json',
  'r13f42b-b4b.json',
]

/** Todas as ocorrências de segredo dentro de `writes[]` (o restante é preservado). */
const secretsOf = (payloadText) => {
  const secrets = new Set()
  let parsed

  try {
    parsed = JSON.parse(payloadText)
  } catch {
    return secrets
  }

  if (!parsed || typeof parsed !== 'object') return secrets

  for (const key of ['password', 'senha', 'token', 'access_token']) {
    const value = parsed[key]
    if (typeof value === 'string' && value !== '' && value !== REDACTED) {
      secrets.add(value)
    }
  }

  return secrets
}

const collectSecrets = (document) => {
  const secrets = new Set()

  for (const write of Array.isArray(document.writes) ? document.writes : []) {
    const payload = write?.payload

    if (typeof payload === 'string') {
      for (const secret of secretsOf(payload)) secrets.add(secret)
    } else if (payload && typeof payload === 'object') {
      for (const key of ['password', 'senha', 'token', 'access_token']) {
        const value = payload[key]
        if (typeof value === 'string' && value !== '' && value !== REDACTED) secrets.add(value)
      }
    }
  }

  return secrets
}

/** Conta o segredo em qualquer string do documento (chave ou valor). */
const countInDocument = (document, secret) => {
  let count = 0

  const walk = (node) => {
    if (typeof node === 'string') {
      if (node.includes(secret)) count += 1
      return
    }

    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }

    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (key.includes(secret)) count += 1
        walk(value)
      }
    }
  }

  walk(document)

  return count
}

/**
 * Substituição em duas camadas: o `payload` é uma **string** que contém um JSON
 * (logo, aspas escapadas no artefato). Primeiro sanea-se o JSON interno, depois
 * troca-se a string inteira pela sua nova forma serializada — o restante do
 * arquivo permanece byte a byte igual.
 */
const redactText = (text, document, secrets) => {
  let output = text
  let replaced = 0

  for (const write of Array.isArray(document.writes) ? document.writes : []) {
    const payload = write?.payload

    if (typeof payload !== 'string') continue

    let nextPayload = payload

    for (const secret of secrets) {
      const quoted = JSON.stringify(secret)
      const parts = nextPayload.split(quoted)

      if (parts.length > 1) {
        replaced += parts.length - 1
        nextPayload = parts.join(JSON.stringify(REDACTED))
      }
    }

    if (nextPayload === payload) continue

    const before = JSON.stringify(payload)
    const after = JSON.stringify(nextPayload)

    if (!output.includes(before)) {
      throw new Error('payload serializado não localizado no artefato')
    }

    output = output.split(before).join(after)
  }

  return { output, replaced }
}

mkdirSync(SANITIZED_DIR, { recursive: true })

const summary = []
let failures = 0

for (const file of FILES) {
  const path = join(OUT_DIR, file)
  const original = readFileSync(path, 'utf8')
  const document = JSON.parse(original)
  const secrets = collectSecrets(document)

  if (secrets.size === 0) {
    summary.push({ file, secrets: 0, replaced: 0, sanitized: false })
    continue
  }

  const { output, replaced } = redactText(original, document, secrets)
  const candidate = JSON.parse(output)

  // O saneamento não pode remover nenhum outro dado: mesmo nº de writes e de chaves.
  const sameShape = JSON.stringify(Object.keys(document).sort()) === JSON.stringify(Object.keys(candidate).sort())
  const sameWrites = (document.writes?.length ?? 0) === (candidate.writes?.length ?? 0)

  let residual = 0
  for (const secret of secrets) residual += countInDocument(candidate, secret)

  if (!sameShape || !sameWrites || residual > 0 || replaced === 0) {
    failures += 1
    summary.push({ file, secrets: secrets.size, replaced, sanitized: false, sameShape, sameWrites, residual, error: 'saneamento reprovado' })
    continue
  }

  writeFileSync(join(SANITIZED_DIR, file), output, 'utf8')
  writeFileSync(path, output, 'utf8')

  summary.push({ file, secrets: secrets.size, replaced, sanitized: true, sameShape, sameWrites, residual })
}

writeFileSync(join(OUT_DIR, 'r13f42b-b2b-sanitize.log'), `${JSON.stringify({ at: new Date().toISOString(), sanitizedDir: 'sanitized/', summary }, null, 2)}\n`, 'utf8')

for (const item of summary) {
  console.log(`${item.file}: secrets=${item.secrets} replaced=${item.replaced} sanitized=${item.sanitized}`)
}

if (failures > 0) {
  console.error(`FALHAS=${failures}`)
  process.exit(1)
}

console.log('OK: artefatos saneados e cópias preservadas em sanitized/')
