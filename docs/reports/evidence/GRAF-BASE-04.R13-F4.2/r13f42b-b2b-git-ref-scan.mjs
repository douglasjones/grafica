/**
 * GRAF-BASE-04.R13-F4.2-B2 — onde a credencial ainda existe **dentro do Git**.
 *
 * Lê o segredo de uma cópia do artefato não saneado (fora do repositório), usa-o
 * apenas como agulha (`git grep -F -e …`) e imprime só SHAs curtos, caminhos e
 * contagens — nunca o valor.
 *
 * Cobre três universos, porque um blob pode sobreviver fora das pontas:
 *   1. todo commit alcançável por alguma ref (`git rev-list --all`);
 *   2. commits inalcançáveis ainda no object store (`git fsck --unreachable`);
 *   3. árvore de trabalho (feita por `r13f42b-b2b-leak-scan.mjs`).
 *
 * Uso: `node r13f42b-b2b-git-ref-scan.mjs /tmp/cp64-b2.json`
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..')

const git = (args, allowExitOne = false) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch (error) {
    if (allowExitOne && error.status === 1) return ''
    throw error
  }
}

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

const lines = (text) => text.split('\n').map((line) => line.trim()).filter((line) => line !== '')

/** `COMMIT:caminho` para cada arquivo que contém alguma agulha. */
const grepTrees = (commits) => {
  if (commits.length === 0) return []

  const patternArgs = needles.flatMap((needle) => ['-e', needle])
  const output = git(['grep', '-l', '-F', ...patternArgs, ...commits, '--', '.'], true)

  return lines(output)
}

const reachable = lines(git(['rev-list', '--all']))
const unreachable = lines(git(['fsck', '--unreachable', '--no-reflogs'], true))
  .filter((line) => line.includes('unreachable commit'))
  .map((line) => line.split(' ').pop())

const hitsReachable = grepTrees(reachable)
const hitsUnreachable = grepTrees(unreachable)

const commitsOf = (hits) => new Set(hits.map((hit) => hit.split(':')[0]))

const reachableHits = commitsOf(hitsReachable)
const unreachableHits = commitsOf(hitsUnreachable)

const isAncestorOfMain = (sha) => {
  try {
    git(['merge-base', '--is-ancestor', sha, 'origin/main'])
    return true
  } catch (error) {
    if (error.status === 1) return false
    throw error
  }
}

console.log(`agulhas=${needles.length}`)
console.log(`head=${git(['rev-parse', '--short', 'HEAD']).trim()} origin/main=${git(['rev-parse', '--short', 'origin/main']).trim()}`)
console.log(`commits_alcancaveis=${reachable.length} commits_inalcancaveis=${unreachable.length}`)

for (const hit of hitsReachable) {
  const [sha, ...rest] = hit.split(':')
  console.log(`OCORRENCIA ${sha.slice(0, 7)} ${rest.join(':')} de_origin_main=${isAncestorOfMain(sha)}`)
}

for (const hit of hitsUnreachable) {
  const [sha, ...rest] = hit.split(':')
  console.log(`OCORRENCIA_INALCANCAVEL ${sha.slice(0, 7)} ${rest.join(':')}`)
}

for (const ref of ['HEAD', 'origin/main']) {
  const hits = lines(git(['grep', '-l', '-F', ...needles.flatMap((needle) => ['-e', needle]), ref, '--', '.'], true))
  console.log(`ref=${ref} arquivos_com_ocorrencia=${hits.length}`)
  for (const path of hits) console.log(`  ${path}`)
}

const fromMain = [...reachableHits].filter((sha) => isAncestorOfMain(sha))

console.log(
  `commits_com_ocorrencia=${reachableHits.size + unreachableHits.size}`
    + ` alcancaveis=${reachableHits.size} inalcancaveis=${unreachableHits.size}`
    + ` alcancaveis_de_origin_main=${fromMain.length}`,
)

process.exit(fromMain.length === 0 ? 0 : 1)

