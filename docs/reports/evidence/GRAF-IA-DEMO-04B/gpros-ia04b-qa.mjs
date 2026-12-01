/**
 * GRAF-IA-DEMO-04B — roteiro de homologação em API real (somente leitura).
 *
 * Roda o núcleo determinístico do Super Agente (`lib/superAgentDemo.ts`) contra a
 * API real de homologação, com as **mesmas** `deps` que o painel monta em
 * `SuperAgentAssistant.tsx` (`technicalSheetService`/`materialService`). O que se
 * prova aqui é a política de confiança da identificação da ficha, não o HTTP.
 *
 * Credenciais vêm de `~/.config/gpros-grafica-core/core-credentials.json`
 * (`gpros:provision-core`), fora do repositório. Único método não seguro do
 * roteiro é o `POST /auth/login`; todo o resto é `GET` — o roteiro confere isso e
 * falha se aparecer qualquer escrita.
 *
 * Uso: node docs/reports/evidence/GRAF-IA-DEMO-04B/gpros-ia04b-qa.mjs
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { formatSuperAgentMoney, runSuperAgentQuestion } from '../../../../frontend/lib/superAgentDemo.ts'

const BASE = process.env.GPROS_API_URL ?? 'http://localhost:8090/api/v1'
const EVIDENCE_DIR = path.dirname(new URL(import.meta.url).pathname)

const requests = []
let token = null

const login = async () => {
  const credentialsPath = path.join(os.homedir(), '.config/gpros-grafica-core/core-credentials.json')
  const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'))

  requests.push({ method: 'POST', path: '/auth/login' })

  const response = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: credentials.user.email, password: credentials.password }),
  })
  const body = await response.json()

  if (!response.ok) throw new Error(`login falhou: ${response.status}`)

  token = body.data?.token
}

const get = async (pathname, sink = requests) => {
  sink.push({ method: 'GET', path: pathname })

  const response = await fetch(`${BASE}${pathname}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(`GET ${pathname} → ${response.status}`)
    error.response = { status: response.status }

    throw error
  }

  return body
}

/** Espelho das `deps` de produção (mesmos serviços, mesma forma de payload). */
const deps = {
  listActiveSheets: () => get('/technical-sheets?status=active&per_page=100').then((body) => ({
    data: body?.data ?? [],
    meta: body?.meta ?? {},
  })),
  searchSheets: (term) =>
    get(`/technical-sheets?q=${encodeURIComponent(term)}&per_page=100`).then((body) => ({
      data: body?.data ?? [],
      meta: body?.meta ?? {},
    })),
  findSheet: (sheetId) => get(`/technical-sheets/${sheetId}`).then((body) => body?.data),
  sheetCost: (sheetId, versionId, quantity) =>
    get(
      `/technical-sheets/${sheetId}/versions/${versionId}/cost?quantity=${encodeURIComponent(quantity)}`,
    ).then((body) => body?.data),
  searchMaterials: (term) =>
    get(`/materials?search=${encodeURIComponent(term)}&per_page=50`).then((body) => ({
      data: body?.data ?? [],
      meta: body?.meta ?? {},
    })),
}

/* -------------------------------------------------------------------------
 * Verificações
 * ---------------------------------------------------------------------- */

const probeRequests = []
const results = []

const record = (name, ok, detail) => {
  results.push({ check: name, ok: Boolean(ok), detail })

  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const ask = async (question) => {
  const reply = await runSuperAgentQuestion(question, deps)

  return {
    question,
    status: reply.status,
    intent: reply.intent,
    text: reply.text,
    source: reply.source,
  }
}

/** Expectativa derivada da API real, nunca digitada à mão. */
const apiCost = (sheetId, versionId, quantity) =>
  get(
    `/technical-sheets/${sheetId}/versions/${versionId}/cost?quantity=${quantity}`,
    probeRequests,
  ).then((body) => body?.data)

const money = (value) => formatSuperAgentMoney(value)

const main = async () => {
  await login()

  const active = await deps.listActiveSheets()
  const catalog = active.data ?? []
  const byCodePrefix = (prefix) => catalog.find((sheet) => sheet.code.startsWith(prefix)) ?? null

  const lum = byCodePrefix('HML04B-LUM')
  const acm = byCodePrefix('HML04B-ACM')
  const versionOf = (sheet) =>
    sheet?.active_version_id ?? sheet?.current_version?.id ?? sheet?.current_version_id ?? null

  record(
    'A1 · acervo real carregado pela mesma dep do painel',
    catalog.length > 0 && Boolean(lum) && Boolean(acm),
    `${catalog.length} ativa(s) · LUM=${lum?.code} v${versionOf(lum)} · ACM=${acm?.code} v${versionOf(acm)}`,
  )

  /* P1 — Q1 continua respondendo o acervo. */
  const q1 = await ask('Quais fichas técnicas estão ativas?')

  record(
    'P1 · Q1 (listar fichas ativas) responde com o total da API',
    q1.status === 'answered' && q1.text.includes(String(catalog.length)),
    `status=${q1.status} · "${q1.text}"`,
  )



  /* P2 — o defeito: `mu` não pode virar ACM. */
  const mu = await ask('Qual o custo de 3 lotes da ficha mu?')
  const muMentionsAcm = /ACM/.test(mu.text)
  const muHasMoney = /R\$/.test(mu.text)

  record(
    'P2 · "mu" pergunta em vez de responder (e nunca cita o ACM)',
    mu.status === 'needs_refinement' && !muHasMoney && !muMentionsAcm,
    `status=${mu.status} · temR$=${muHasMoney} · citaACM=${muMentionsAcm}`,
  )

  record(
    'P2b · a pista de "mu" é o LUM (continência), com pedido de código explícito',
    mu.text.includes(lum?.code ?? '\u0000') && /Repita o código completo/.test(mu.text),
    mu.text,
  )

  /* P3 — `lum` responde o LUM, com o total da API. */
  const lumCost3 = await apiCost(lum.id, versionOf(lum), '3')
  const lumCost2 = await apiCost(lum.id, versionOf(lum), '2')
  const lumTotal3 = money(lumCost3?.totals?.total)
  const lumTotal2 = money(lumCost2?.totals?.total)

  const lumReply = await ask('Qual o custo de 3 lotes da ficha lum?')

  record(
    'P3 · "lum" (3 lotes) responde o total da API, sem aviso de interpretação',
    lumReply.status === 'answered' &&
      lumReply.text.includes(lumTotal3 ?? '\u0000') &&
      !/Interpretei/.test(lumReply.text),
    `API=${lumTotal3} · status=${lumReply.status} · "${lumReply.text}"`,
  )

  /* P4/P5 — variantes ditadas: chegam ao LUM anunciando a interpretação. */
  const lmu = await ask('Qual o custo de 2 lotes da ficha lmu?')
  const mll = await ask('Qual o custo de 2 lotes da ficha mll?')

  record(
    'P4 · "lmu" (2 lotes) chega ao LUM anunciando a interpretação',
    lmu.status === 'answered' &&
      lmu.text.includes(lumTotal2 ?? '\u0000') &&
      /Interpretei "lmu"/.test(lmu.text),
    `API=${lumTotal2} · status=${lmu.status} · "${lmu.text}"`,
  )

  record(
    'P5 · "mll" (2 lotes) chega ao mesmo LUM com o mesmo total',
    mll.status === 'answered' &&
      mll.text.includes(lumTotal2 ?? '\u0000') &&
      /Interpretei "mll"/.test(mll.text),
    `status=${mll.status} · "${mll.text}"`,
  )

  /* P6 — `acm` continua respondendo (a correção não cega o acerto legítimo). */
  const acmCost3 = await apiCost(acm.id, versionOf(acm), '3')
  const acmTotal3 = money(acmCost3?.totals?.total)
  const acmReply = await ask('Qual o custo de 3 lotes da ficha acm?')

  record(
    'P6 · "acm" (3 lotes) responde o ACM com o total da API',
    acmReply.status === 'answered' && acmReply.text.includes(acmTotal3 ?? '\u0000'),
    `API=${acmTotal3} · status=${acmReply.status} · "${acmReply.text}"`,
  )

  /* P7 — trecho compartilhado por três fichas: pergunta, e o rascunho não entra. */
  const series = await ask('Qual o custo de 2 lotes da ficha r13f42?')

  record(
    'P7 · "r13f42" pergunta qual das três ativas (rascunho fora da pergunta)',
    series.status === 'needs_refinement' &&
      /Encontrei 3 fichas/.test(series.text) &&
      !/MOD/.test(series.text) &&
      !/R\$/.test(series.text),
    `status=${series.status} · "${series.text}"`,
  )

  /* P8 — nada no acervo: pede o código, sem inventar. */
  const missing = await ask('Qual o custo de 2 lotes da ficha 555999?')

  record(
    'P8 · "555999" não inventa ficha nem custo',
    missing.status === 'not_found' && !/R\$/.test(missing.text),
    `status=${missing.status} · "${missing.text}"`,
  )

  /* P9 — Q4 (material) intacta pela correção. */
  const materials = await deps.searchMaterials('ACM')
  const acmMaterial = (materials.data ?? []).find((material) => material.reference_cost != null) ?? null
  const materialReply = await ask('Qual o custo do material ACM?')

  record(
    'P9 · Q4 (custo de material) responde o custo de referência da API',
    materialReply.status === 'answered' &&
      materialReply.text.includes(money(acmMaterial?.reference_cost) ?? '\u0000'),
    `API=${money(acmMaterial?.reference_cost)} · status=${materialReply.status} · "${materialReply.text}"`,
  )

  /* Higiene: nenhuma escrita de negócio e nenhum custo calculado na incerteza. */
  const unsafe = requests.filter(
    (request) =>
      request.method !== 'GET' &&
      !(request.method === 'POST' && request.path === '/auth/login'),
  )
  const costCalls = requests.filter((request) => /\/cost\?/.test(request.path))

  record(
    'R1 · só GET no núcleo do agente (a única escrita do roteiro é o login)',
    unsafe.length === 0,
    `não seguros: ${JSON.stringify(unsafe)}`,
  )

  record(
    'R2 · as três perguntas incertas não chamaram o motor de custo',
    costCalls.length === 4,
    `${costCalls.length} chamada(s) /cost para 4 respostas com número (lum, lmu, mll, acm)`,
  )

  const failed = results.filter((result) => !result.ok)

  fs.writeFileSync(
    path.join(EVIDENCE_DIR, 'ia04b-qa.json'),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        api: BASE,
        catalog: catalog.map((sheet) => ({
          id: sheet.id,
          code: sheet.code,
          status: sheet.status,
          activeVersion: versionOf(sheet),
        })),
        expectations: { lumTotal3, lumTotal2, acmTotal3, material: money(acmMaterial?.reference_cost) },
        replies: [q1, mu, lumReply, lmu, mll, acmReply, series, missing, materialReply],
        agentRequests: requests,
        probeRequests,
        results,
        summary: { total: results.length, passed: results.length - failed.length, failed: failed.length },
      },
      null,
      2,
    )}\n`,
  )

  console.log(
    `\n${results.length - failed.length}/${results.length} verificações aprovadas · ` +
      `${requests.length} requisição(ões) do agente · ${probeRequests.length} de expectativa`,
  )

  process.exit(failed.length === 0 ? 0 : 1)
}

main().catch((error) => {
  console.error(`roteiro abortado: ${error?.message ?? error}`)
  process.exit(2)
})
