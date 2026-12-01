/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B1 (verificação somente leitura).
 *
 * O primeiro passe de B1 gravou os 4 custos (4 × PUT 200) mas o **próprio
 * roteiro** errou uma asserção: `dec('2.3470')` tratava o ponto da API como
 * separador de milhar. O leitor decimal foi corrigido em `r13f42b-lib.mjs`;
 * este script reconfere o resultado **sem escrever nada** (apenas GET e leitura
 * de tela), reutilizando o token do login real para as consultas de API.
 *
 * Execução: node r13f42b-b1-verify.mjs > r13f42b-b1-verify.log 2>&1
 */
import { startDriver, dec, decEqual, BASE_URL } from './r13f42b-lib.mjs'

const TARGETS = [
  { id: 2, code: 'HML04B-PAPEL', api: '2.3470' },
  { id: 3, code: 'HML04B-ACM', api: '187.4500' },
  { id: 4, code: 'HML04B-LED', api: '12.7500' },
  { id: 5, code: 'HML04B-ADESIVO', api: '38.9000' },
]

const TODAY = new Date().toISOString().slice(0, 10)

const ptBR = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

const driver = await startDriver({ port: 9402, tag: 'r13f42b-b1v' })
const results = {}
let aborted = null

try {
  const login = await driver.login()
  const token = await driver.evaluate('localStorage.getItem("gpros_token")')

  const apiGet = async (path) => {
    const response = await fetch(`${BASE_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })

    return { status: response.status, body: await response.json().catch(() => null) }
  }

  driver.record('B1V-LOGIN', 'Login real e leitura do token da própria sessão', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token disponível para GET', ok: typeof token === 'string' && token.length > 20 },
  ])

  for (const target of TARGETS) {
    driver.setStep(`B1V-M${target.id}`)

    // --- API (GET somente leitura) ----------------------------------------
    const api = await apiGet(`/materials/${target.id}`)
    const apiData = api.body?.data ?? api.body ?? {}

    // --- Tela de edição ---------------------------------------------------
    await driver.navigate(`/materiais/${target.id}`, "!!document.querySelector('#reference_cost')")

    const formCode = String(await driver.valueOf('#code')).trim()
    const formName = String(await driver.valueOf('#name')).trim()
    const formCost = await driver.valueOf('#reference_cost')
    const formDate = await driver.valueOf('#cost_updated_at')

    await driver.shot(`b1v-material-${target.id}`)

    // --- Histórico --------------------------------------------------------
    await driver.navigate(
      `/materiais/${target.id}/custos`,
      "document.body.innerText.includes('Histórico de custo') "
      + "&& !document.body.innerText.includes('Carregando histórico de custo')",
    )

    const header = await driver.textOf('.page-header p')
    const row = await driver.textOf('.table-card tbody tr')
    const rows = await driver.countOf('.table-card tbody tr')

    await driver.shot(`b1v-material-${target.id}-historico`)

    const display = ptBR.format(Number(target.api))

    results[target.id] = {
      code: target.code,
      apiStatus: api.status,
      apiCost: apiData.reference_cost ?? null,
      apiDate: apiData.cost_updated_at ?? null,
      formCost,
      formDate,
      header,
      row,
      rows,
    }

    driver.record(`B1V-M${target.id}`, `M${target.id} — ${target.code} persistido em ${target.api}`, [
      { label: 'GET /materials/{id} respondeu 200', ok: api.status === 200, actual: api.status },
      { label: 'API devolve o custo alvo', ok: decEqual(apiData.reference_cost, target.api), actual: apiData.reference_cost, expected: target.api },
      { label: 'vigência da API é a data da escrita', ok: String(apiData.cost_updated_at ?? '').slice(0, 10) === TODAY, actual: apiData.cost_updated_at, expected: TODAY },
      { label: 'formulário mostra o custo alvo', ok: decEqual(formCost, target.api), actual: formCost, expected: target.api },
      { label: 'formulário mostra a vigência gravada', ok: String(formDate).slice(0, 10) === TODAY, actual: formDate, expected: TODAY },
      { label: 'código do material preservado', ok: formCode === target.code, actual: formCode, expected: target.code },
      { label: 'nome do material preservado', ok: formName.length > 0, actual: formName },
      { label: 'histórico com 1 linha nova', ok: Number(rows) === 1, actual: rows, expected: 1 },
      { label: 'linha do histórico: anterior 0,00 → novo custo', ok: String(row ?? '').includes('0,00') && String(row ?? '').includes(display), actual: row, expected: display },
      { label: 'cabeçalho do histórico com custo e vigência', ok: String(header ?? '').includes(display) && String(header ?? '').includes('26/10/2026'), actual: header },
    ])
  }

  // A tela de materiais deve listar os 4 com custo (prova de leitura coletiva).
  driver.setStep('B1V-LISTA')
  await driver.navigate('/materiais', "!!document.querySelector('.table-card, table')")
  const listText = await driver.textOf('body')
  await driver.shot('b1v-lista-materiais')

  driver.record('B1V-LISTA', 'Listagem de materiais reflete os 4 custos', [
    { label: 'nenhuma escrita nesta rodada (só o POST de login, nenhum método não seguro de negócio)', ok: driver.state.writes.filter((item) => !item.url.includes('/auth/login')).length === 0, actual: driver.state.writes.map((item) => `${item.method} ${item.url}`), expected: [] },
    { label: 'nenhum erro de API', ok: driver.state.apiErrors.length === 0, actual: driver.state.apiErrors },
    { label: 'nenhum erro de console', ok: driver.state.consoleErrors.length === 0, actual: driver.state.consoleErrors },
    { label: 'listagem renderizada com as 4 linhas', ok: ['HML04B-PAPEL', 'HML04B-ACM', 'HML04B-LED', 'HML04B-ADESIVO'].every((code) => String(listText ?? '').includes(code)), actual: 'pagina inicial da listagem' },
  ])
} catch (error) {
  aborted = error.message
  console.error(`ROTEIRO INTERROMPIDO: ${error.message}`)
} finally {
  const payload = driver.finish('r13f42b-b1-verify.json', {
    date: TODAY,
    targets: TARGETS.map((item) => ({ id: item.id, code: item.code, expected: item.api })),
    results,
    aborted,
  })

  await driver.close()

  process.exitCode = payload.summary.assertionsFailed + (aborted ? 1 : 0) === 0 ? 0 : 1
}
