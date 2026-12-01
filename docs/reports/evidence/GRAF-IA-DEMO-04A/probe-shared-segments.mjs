/**
 * GRAF-IA-DEMO-04A — sonda somente-leitura do reparo de código ditado.
 *
 * Loga na API real (`POST /auth/login`, único método não seguro), lê o acervo
 * por `GET` e roda as mesmas frases ditadas pelo **mesmo caminho do painel**:
 * `runSuperAgentQuestion` → interpretação → busca → custo. Não abre navegador e
 * não escreve nada. Serve para mostrar, com o catálogo real, quais trechos são
 * compartilhados entre fichas e como cada transcrição do reconhecimento de voz
 * é resolvida (a prova em tela é o roteiro CDP).
 *
 *   node probe-shared-segments.mjs > probe-shared-segments.log 2>&1
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'

import {
  runSuperAgentQuestion,
  spokenSheetSegments,
} from '../../../../frontend/lib/superAgentDemo.ts'

const credentials = JSON.parse(
  readFileSync(`${homedir()}/.config/gpros-grafica-core/core-credentials.json`, 'utf8'),
)
const BASE_URL = process.env.GPROS_BASE_URL ?? 'http://localhost:8090/api/v1'

const login = await fetch(`${BASE_URL}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({ email: credentials.user.email, password: credentials.password }),
})
const token = (await login.json()).data?.token

if (!token) {
  console.error('login falhou', login.status)
  process.exit(1)
}

const response = await fetch(`${BASE_URL}/technical-sheets?per_page=100`, {
  headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
})
const payload = await response.json()
const sheets = (payload?.data ?? []).map((sheet) => ({
  id: sheet.id,
  code: sheet.code,
  name: sheet.name,
  status: sheet.status,
}))

console.log(`login ${login.status} · GET /technical-sheets ${response.status} · ${sheets.length} fichas`)

const frequency = new Map()

for (const sheet of sheets) {
  for (const segment of spokenSheetSegments(sheet)) {
    frequency.set(segment, (frequency.get(segment) ?? 0) + 1)
  }
}

const shared = [...frequency.entries()]
  .filter(([, count]) => count > 1)
  .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))

console.log('\n[trechos presentes em mais de uma ficha — ignorados na 1ª passada]')

for (const [segment, count] of shared) {
  const codes = sheets
    .filter((sheet) => spokenSheetSegments(sheet).includes(segment))
    .map((sheet) => sheet.code)

  console.log(`  ${segment} → ${count} fichas: ${codes.join(', ')}`)
}

/** Mesmo cliente HTTP do painel, porém direto na API: tudo `GET`. */
const api = async (path) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })

  const body = await res.json().catch(() => null)

  console.log(`    GET ${path} → ${res.status}`)

  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`)

  return body
}

const deps = {
  listActiveSheets: () => api('/technical-sheets?status=active&per_page=100'),
  searchSheets: (term) => api(`/technical-sheets?q=${encodeURIComponent(term)}&per_page=100`),
  findSheet: async (sheetId) => (await api(`/technical-sheets/${sheetId}`)).data,
  sheetCost: async (sheetId, versionId, quantity) =>
    (await api(`/technical-sheets/${sheetId}/versions/${versionId}/cost?quantity=${quantity}`)).data,
  searchMaterials: (term) => api(`/materials?search=${encodeURIComponent(term)}&per_page=50`),
}

const phrases = [
  'custo de 3 lotes da ficha lmu',
  'custo de 2 lotes da ficha mll',
  'quanto custa 1 lote da ficha lum',
  'custo de 2 lotes da ficha r13f42',
  'custo de 2 lotes da ficha mob',
  'quanto custa 1 lote da ficha acm',
  'quanto custa 3 m² de placa ACM',
  'quanto custa 2 lotes da ficha 555999',
]

console.log('\n[mesmas frases ditadas, pelo caminho do painel — catálogo e API reais]')

for (const phrase of phrases) {
  console.log(`\n  "${phrase}"`)

  const reply = await runSuperAgentQuestion(phrase, deps)

  console.log(`    ← status=${reply.status} · intent=${reply.intent}`)
  console.log(`    ← texto: ${reply.text}`)

  if (reply.source) console.log(`    ← origem: ${reply.source}`)
}

