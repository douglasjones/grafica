/**
 * GRAF-COM-B1-F7-H5 — **inventário de versões ativas** (somente leitura).
 *
 * A classificação do `T-HM-03` não pode depender só das versões que já têm
 * configuração: se existir **qualquer** versão ativa que o motor recuse com
 * `cost.blocked`, o cenário de bloqueio é alcançável pela interface (basta
 * configurar um item nessa versão) e o veredito não pode ser “bloqueado por
 * dados”. Este roteiro enumera **todas** as versões ativas do DEV e chama
 * `GET /technical-sheets/{sheet}/versions/{version}/cost` em cada uma.
 *
 * `GET` de custo é leitura: não persiste snapshot nem altera linha (provado
 * pelo delta da rodada principal, `f7h5-diff.json` → `preview: []`).
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const DB_CONTAINER = 'gpros_grafica_dev_backend'
const API = 'http://localhost:8090/api/v1'

function credential() {
  const path = resolve(homedir(), '.config/gpros-grafica-core/core-credentials.json')
  const json = JSON.parse(readFileSync(path, 'utf8'))
  // Formato do provisionamento (`gpros:provision-core`): `user.email` + `password`.
  const email = json.user?.email ?? json.email
  const password = json.password

  if (!email || !password) throw new Error('Credenciais não encontradas')

  return { email, password }
}

async function call(method, path, body, token) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await response.text()

  let parsed = null

  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = { raw: text.slice(0, 400) }
  }

  return { status: response.status, body: parsed }
}

function classify(status, code) {
  if (status === 200) return 'pronta'
  if (status === 422 && code === 'cost.blocked') return 'bloqueio_custo'
  if (status === 409 && code === 'version.not_active') return 'versao_inativa'
  if (status >= 400 && status < 500) return 'recusa_de_contrato'

  return 'erro'
}

function tinker(php, marker) {
  const output = execFileSync('docker', ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', php], { encoding: 'utf8' })
  const at = output.indexOf(marker)

  if (at < 0) throw new Error(`Sonda não devolveu ${marker}: ${output.slice(-400)}`)

  return output.slice(at + marker.length).split('\n')[0].trim()
}

const php = [
  '$out=[];',
  // `technical_sheet_versions` não tem soft delete (colunas conferidas em
  // `SHOW COLUMNS`): o filtro de exclusão existe só na ficha.
  '$rows=DB::table("technical_sheet_versions as v")',
  '->join("technical_sheets as s","s.id","=","v.technical_sheet_id")',
  '->whereNull("s.deleted_at")',
  '->where("v.status","active")',
  '->orderBy("s.id")->orderBy("v.id")',
  '->get(["v.id as version_id","v.version as version_number","s.id as sheet_id","s.company_id"]);',
  'foreach($rows as $r){$out[]=$r;}',
  'echo "VERSIONS_JSON:".json_encode($out);',
].join(' ')

const versions = JSON.parse(tinker(php, 'VERSIONS_JSON:'))
const { email, password } = credential()
const login = await call('POST', '/auth/login', { email, password })
const token = login.body?.data?.token

if (!token) throw new Error(`Login falhou: ${login.status}`)

const measured = []

for (const row of versions) {
  const cost = await call('GET', `/technical-sheets/${row.sheet_id}/versions/${row.version_id}/cost?quantity=1`, undefined, token)

  measured.push({
    sheet_id: Number(row.sheet_id),
    version_id: Number(row.version_id),
    version_number: Number(row.version_number),
    company_id: Number(row.company_id),
    status: cost.status,
    code: cost.body?.code ?? null,
    desfecho: classify(cost.status, cost.body?.code ?? null),
    blockers: (cost.body?.errors?.calculation_blockers ?? []).map((b) => b.code ?? b),
  })
}

const byOutcome = measured.reduce((acc, item) => {
  acc[item.desfecho] = (acc[item.desfecho] ?? 0) + 1

  return acc
}, {})

const blocked = measured.filter((item) => item.desfecho === 'bloqueio_custo')

const report = {
  spec: 'GRAF-COM-B1-F7-H5 · versões ativas',
  descricao: 'Toda versão ativa do DEV medida pelo motor de custo: decide se o cenário de bloqueio do T-HM-03 é alcançável pela interface',
  total_versoes_ativas: measured.length,
  resumo_desfechos: byOutcome,
  versoes_com_bloqueio_de_custo: blocked,
  cenario_alcancavel: blocked.length > 0,
  versoes: measured,
  result: 'PASS',
  finished_at: new Date().toISOString(),
}

writeFileSync(resolve(OUT_DIR, 'f7h5-versoes-ativas.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log(`Versões ativas medidas: ${measured.length} · desfechos ${JSON.stringify(byOutcome)}`)
console.log(`Cenário de bloqueio alcançável pela interface: ${report.cenario_alcancavel}`)
process.exit(0)
