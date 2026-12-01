/**
 * TAREFA 4 — Higiene de segurança: varredura de segredos versionados (somente leitura).
 *
 * Escopo: todos os arquivos versionados no commit indicado (padrão: HEAD).
 * O blob é lido de `git cat-file`, nunca do disco, para que o resultado descreva o
 * *commit* e não o estado transitório da árvore de trabalho.
 *
 * Regras:
 *   R1 sanctum-token      — token Laravel Sanctum/Passport no formato `id|segredo`
 *   R2 bearer-token       — cabeçalho `Authorization: Bearer <segredo>`
 *   R3 jwt                — JWT de três segmentos (`eyJ…`)
 *   R4 senha-em-evidencia — `password`/`senha` com valor **não** mascarado em docs/reports/**
 *
 * O script nunca imprime o segredo: apenas arquivo, linha, regra e o tamanho do achado.
 *
 * Uso:
 *   node seg-higiene-scan.mjs            # varre HEAD
 *   node seg-higiene-scan.mjs <rev>      # varre um commit específico
 *
 * Saída: uma linha por achado + resumo. Exit 0 quando 0 achados, 1 quando há achados.
 */
import { execFileSync } from 'node:child_process'
import { extname } from 'node:path'

const REV = process.argv[2] || 'HEAD'
const MAX_BYTES = 4_000_000
const SKIP_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.woff', '.woff2', '.ttf',
])

const git = (...args) =>
  execFileSync('git', args, { maxBuffer: 512 * 1024 * 1024, cwd: process.cwd() })

const RULES = [
  {
    id: 'R1-sanctum-token',
    scope: 'all',
    // ex.: 3845|AbCdEf...   (id numérico + segredo de 40+ caracteres)
    regex: /\b\d{1,7}\|[A-Za-z0-9]{40,}\b/g,
  },
  {
    id: 'R2-bearer-token',
    scope: 'all',
    // ex.: Authorization: Bearer 3845|AbCd...  ou  Bearer AbCd...<20+>
    regex: /Bearer\s+(?:[A-Za-z0-9]{1,7}\|)?[A-Za-z0-9._-]{20,}/g,
  },
  {
    id: 'R3-jwt',
    scope: 'all',
    regex: /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  },
  {
    id: 'R4-senha-em-evidencia',
    scope: 'evidence',
    // aplicada sobre a linha com as barras de escape removidas
    regex: /"(?:password|senha)"\s*:\s*"([^"]*)"/g,
    // valores aceitos como mascarados/placeholder
    ignoreValue: (value) => {
      const trimmed = value.trim()
      if (trimmed === '') return true
      if (/redacted/i.test(trimmed)) return true          // <REDACTED_BY_…>, ***REDACTED***
      if (/^<[^>]*>$/.test(trimmed)) return true          // <redacted>, <senha>
      if (/^[*•x]+$/i.test(trimmed)) return true          // ***, •••
      if (/^[…\.]+$/.test(trimmed)) return true           // valor literal "…" em prosa de documentação
      if (/^\$\{?\w+\}?$/.test(trimmed)) return true      // ${PASSWORD}
      if (/^(password|senha|secret|token)$/i.test(trimmed)) return true
      return false
    },
  },
  {
    id: 'R5-credencial-em-url',
    scope: 'all',
    // ex.: GET de login com a credencial na query string (valor percent-encoded ou literal)
    regex: /[?&](?:password|senha|token|access_token|api_key)=([^&\s"'\\)]{6,})/gi,
    ignoreValue: (value) => {
      const trimmed = value.trim()
      if (trimmed === '') return true
      if (/redacted/i.test(trimmed)) return true
      if (/^(?:\*\*\*|%2A%2A%2A|\.\.\.|…)$/i.test(trimmed)) return true
      if (/^%?3C[^%]*%?3E$/i.test(trimmed)) return true      // <redacted> percent-encoded
      if (/^\$|\$\{/.test(trimmed)) return true              // interpolação ${password}
      if (/^(password|senha|secret|token)$/i.test(trimmed)) return true
      return false
    },
  },
]

const appliesTo = (rule, path) =>
  rule.scope === 'all' || path.startsWith('docs/reports/')

const files = git('ls-tree', '-r', '-z', '--name-only', REV)
  .toString('utf8')
  .split('\0')
  .filter(Boolean)

const findings = []
let scanned = 0
let skippedBinary = 0
let skippedBig = 0

for (const path of files) {
  if (SKIP_EXTENSIONS.has(extname(path).toLowerCase())) continue

  let blob
  try {
    blob = git('cat-file', 'blob', `${REV}:${path}`)
  } catch {
    continue
  }

  if (blob.length > MAX_BYTES) {
    skippedBig += 1
    continue
  }

  // binário? (NUL no primeiro 8 KB)
  if (blob.subarray(0, 8192).includes(0)) {
    skippedBinary += 1
    continue
  }

  const text = blob.toString('utf8')
  scanned += 1

  const lines = text.split('\n')
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const normalized = line.replace(/\\/g, '')

    for (const rule of RULES) {
      if (!appliesTo(rule, path)) continue

      rule.regex.lastIndex = 0
      let match
      while ((match = rule.regex.exec(rule.scope === 'evidence' && rule.ignoreValue ? normalized : line)) !== null) {
        if (rule.ignoreValue && rule.ignoreValue(match[1] ?? '')) continue
        findings.push({
          path,
          line: index + 1,
          rule: rule.id,
          length: match[0].length,
        })
      }
    }
  }
}

const byRule = findings.reduce((acc, item) => {
  acc[item.rule] = (acc[item.rule] || 0) + 1
  return acc
}, {})

console.log(`revisao=${REV}`)
console.log(`arquivos_versionados=${files.length} varridos=${scanned} binarios_ignorados=${skippedBinary} grandes_ignorados=${skippedBig}`)

for (const finding of findings) {
  console.log(`ACHADO ${finding.rule} ${finding.path}:${finding.line} (len=${finding.length})`)
}

for (const [rule, count] of Object.entries(byRule)) {
  console.log(`regra ${rule}: ${count}`)
}

const affected = new Set(findings.map((item) => item.path))
console.log(`arquivos_com_achado=${affected.size} achados=${findings.length}`)

for (const path of [...affected].sort()) console.log(`ARQUIVO ${path}`)

process.exit(findings.length === 0 ? 0 : 1)
