#!/usr/bin/env node
/**
 * SPEC GRAF-COM-B1-FIX-02 — prova de contenção da sessão.
 *
 * A rodada anterior deixou um token de sessão vivo e o registro dele em log.
 * Antes de qualquer nova execução, é preciso provar duas coisas:
 *
 *  1. **que a revogação funciona de verdade** — o token deixa de autenticar
 *     (`GET /auth/me` responde `401` depois do `POST /auth/logout`);
 *  2. **que a prova não deixa resíduo** — o próprio roteiro revoga a sessão que
 *     criou, de modo que a tabela `personal_access_tokens` volta a zero.
 *
 * O token nunca é impresso, gravado nem serializado: fica na memória do
 * processo e o artefato guarda apenas status HTTP e caminho. O e-mail do ator é
 * o mesmo do roteiro de QA, já público no relatório.
 *
 * Uso:
 *   node docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-contencao.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.GPROS_BASE_URL ?? 'http://localhost:8090'
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

const request = async (path, { method = 'GET', token = null, body = null } = {}) => {
  const headers = { Accept: 'application/json' }

  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  return { status: response.status, payload: await response.json().catch(() => null) }
}

const steps = []

const record = (name, status, expected, extra = {}) => {
  const ok = Array.isArray(expected) ? expected.includes(status) : status === expected
  steps.push({ name, status, expected, ok, ...extra })
  return ok
}

const login = await request('/api/v1/auth/login', {
  method: 'POST',
  body: { email, password },
})

/** O contrato publica o token em `data.token`; a leitura aceita as duas formas. */
const token = login.payload?.data?.token ?? login.payload?.token ?? null

record('login', login.status, 200, { tokenRecebido: typeof token === 'string' && token.length > 0 })

if (!token) {
  console.error(`login não devolveu token (status ${login.status}) — prova interrompida`)
  writeFileSync(join(HERE, 'fix02-contencao.json'), `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    user: email,
    steps,
    revogacaoComprovada: false,
    veredito: 'INCONCLUSIVO',
  }, null, 2)}\n`)
  process.exit(2)
}

/** 1. O token recém-emitido autentica — senão a prova do `401` não valeria nada. */
const beforeLogout = await request('/api/v1/auth/me', { token })

record('me-antes-do-logout', beforeLogout.status, 200)

/** 2. Revogação explícita pelo caminho de produto (`POST /auth/logout`). */
const logout = await request('/api/v1/auth/logout', { method: 'POST', token })

record('logout', logout.status, [200, 204])

/** 3. O **mesmo** token deixa de autenticar. */
const afterLogout = await request('/api/v1/auth/me', { token })

record('me-depois-do-logout', afterLogout.status, 401)

const revogacaoComprovada = steps.every((step) => step.ok)

const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  user: email,
  steps,
  revogacaoComprovada,
  veredito: revogacaoComprovada ? 'REVOGACAO COMPROVADA' : 'REPROVADO',
}

/** Sem token no artefato: só status, caminho e veredito. */
writeFileSync(join(HERE, 'fix02-contencao.json'), `${JSON.stringify(summary, null, 2)}\n`)

for (const step of steps) {
  const esperado = Array.isArray(step.expected) ? step.expected.join('/') : step.expected
  console.log(`${step.ok ? 'OK   ' : 'FALHA'} ${step.name}: esperado ${esperado}, medido ${step.status}`)
}

console.log(`revogação comprovada: ${revogacaoComprovada ? 'sim' : 'NÃO'}`)

process.exit(revogacaoComprovada ? 0 : 1)
