/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B / B1: aplica M1..M4 (custos de referência dos
 * 4 materiais) **pela tela de Materiais**, com login real e sem interceptação.
 *
 * Guardas: antes de escrever, confere que o custo atual é 0,0000 (estado do
 * snapshot `r13f42b-snapshot-before.txt`); depois, relê a tela de edição e o
 * histórico de custo para provar o valor gravado e a trilha append-only.
 *
 * Execução: node r13f42b-b1-materiais.mjs > r13f42b-b1.log 2>&1
 */
import { startDriver, dec, decEqual } from './r13f42b-lib.mjs'

/** Data de vigência usada nas 4 escritas (UTC, a mesma que o formulário usa). */
const TODAY = new Date().toISOString().slice(0, 10)

/** M1..M4 — valores aprovados na Etapa A (§4.2). */
const TARGETS = [
  { id: 2, code: 'HML04B-PAPEL', input: '2,3470', api: '2.3470' },
  { id: 3, code: 'HML04B-ACM', input: '187,4500', api: '187.4500' },
  { id: 4, code: 'HML04B-LED', input: '12,7500', api: '12.7500' },
  { id: 5, code: 'HML04B-ADESIVO', input: '38,9000', api: '38.9000' },
]

/** Texto da tela (Intl pt-BR, min 2 / max 4 casas) — usado só para display. */
const ptBR = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

const driver = await startDriver({ port: 9401, tag: 'r13f42b-b1' })
const results = {}
let aborted = null

try {
  const login = await driver.login()

  driver.record('B1-LOGIN', 'Login real na aplicação', [
    { label: 'saiu de /login', ok: login.loggedIn === true, actual: login.pathname },
    { label: 'token gravado pelo próprio login', ok: login.hasToken === true },
  ])

  for (const target of TARGETS) {
    const step = `B1-M${target.id}`
    driver.setStep(step)

    const editPath = `/materiais/${target.id}`
    const readyEdit = "!!document.querySelector('#reference_cost')"

    // --- Estado anterior ---------------------------------------------------
    await driver.navigate(editPath, readyEdit)

    const beforeCode = String(await driver.valueOf('#code')).trim()
    const beforeName = String(await driver.valueOf('#name')).trim()
    const beforeCost = await driver.valueOf('#reference_cost')
    const beforeDate = await driver.valueOf('#cost_updated_at')

    await driver.shot(`b1-material-${target.id}-antes`)

    if (!decEqual(beforeCost, '0.0000')) {
      throw new Error(
        `material ${target.id}: custo inicial ${beforeCost} != 0,0000 `
        + '(o snapshot pré-escrita não confere: roteiro interrompido)',
      )
    }

    // --- Escrita pela tela -------------------------------------------------
    await driver.setInput('#reference_cost', target.input)
    await driver.setInput('#cost_updated_at', TODAY)

    const typedCost = await driver.valueOf('#reference_cost')
    await driver.shot(`b1-material-${target.id}-preenchido`)

    await driver.clickByText('button[type="submit"]', 'Salvar alterações')

    const leftForm = await driver.waitUntil("location.pathname === '/materiais'", { timeout: 30000 })
    const sawSuccess = await driver.waitUntil(
      "document.body.innerText.includes('Material atualizado com sucesso.')",
      { timeout: 20000 },
    )

    await driver.shot(`b1-material-${target.id}-salvo`)

    const write = driver.state.writes.find((item) => (
      item.step === step && item.method === 'PUT' && item.url.includes(`/materials/${target.id}`)
    ))

    // --- Releitura da tela de edição --------------------------------------
    await driver.navigate(editPath, readyEdit)

    const afterCode = String(await driver.valueOf('#code')).trim()
    const afterName = String(await driver.valueOf('#name')).trim()
    const afterCost = await driver.valueOf('#reference_cost')
    const afterDate = await driver.valueOf('#cost_updated_at')

    await driver.shot(`b1-material-${target.id}-depois`)

    // --- Histórico de custo (append-only) ---------------------------------
    await driver.navigate(
      `/materiais/${target.id}/custos`,
      "document.body.innerText.includes('Histórico de custo') "
      + "&& !document.body.innerText.includes('Carregando histórico de custo')",
    )

    const historyHeader = await driver.textOf('.page-header p')
    const historyRow = await driver.textOf('.table-card tbody tr')
    const historyRows = await driver.countOf('.table-card tbody tr')

    await driver.shot(`b1-material-${target.id}-historico`)

    results[target.id] = {
      code: target.code,
      beforeCost,
      beforeDate,
      typedCost,
      afterCost,
      afterDate,
      historyHeader,
      historyRow,
      historyRows,
      writeStatus: write?.status ?? null,
    }

    const expectedDisplay = ptBR.format(Number(target.api))

    driver.record(step, `M${target.id} — ${target.code} custo de referência ${target.api}`, [
      { label: 'custo anterior era 0,0000', ok: decEqual(beforeCost, '0.0000'), actual: beforeCost, expected: '0.0000' },
      { label: 'campo recebeu exatamente o valor digitado', ok: String(typedCost).trim() === target.input, actual: typedCost, expected: target.input },
      { label: 'salvamento voltou para a lista', ok: leftForm === true },
      { label: 'lista confirmou “Material atualizado com sucesso.”', ok: sawSuccess === true },
      { label: 'PUT do formulário respondeu 200', ok: write?.status === 200, actual: write?.status ?? null, expected: 200 },
      { label: 'tela de edição relida mostra o novo custo', ok: decEqual(afterCost, target.api), actual: afterCost, expected: target.api },
      { label: 'vigência gravada é a data informada', ok: String(afterDate).slice(0, 10) === TODAY, actual: afterDate, expected: TODAY },
      { label: 'código não mudou', ok: afterCode === beforeCode && afterCode === target.code, actual: afterCode, expected: target.code },
      { label: 'nome não mudou', ok: afterName === beforeName, actual: afterName, expected: beforeName },
      { label: 'histórico ganhou linha (append-only)', ok: Number(historyRows) >= 1, actual: historyRows, expected: '>= 1' },
      { label: 'histórico exibe o novo custo', ok: String(historyRow ?? '').includes(expectedDisplay), actual: expectedDisplay },
      { label: 'cabeçalho do histórico exibe o custo atual', ok: String(historyHeader ?? '').includes(expectedDisplay), actual: expectedDisplay },
    ])
  }

  const materialPuts = driver.state.writes.filter((item) => item.method === 'PUT' && item.url.includes('/materials/'))

  driver.record('B1-RESUMO', 'Só as 4 escritas autorizadas de custo de material', [
    { label: '4 PUT /materials', ok: materialPuts.length === 4, actual: materialPuts.length, expected: 4 },
    { label: 'todos responderam 200', ok: materialPuts.every((item) => item.status === 200), actual: materialPuts.map((item) => item.status) },
    { label: 'nenhuma escrita fora de /materials', ok: driver.state.writes.filter((item) => item.method === 'PUT' && !item.url.includes('/materials/')).length === 0, actual: driver.state.writes.map((item) => `${item.method} ${item.url}`) },
    { label: 'nenhum erro de API', ok: driver.state.apiErrors.length === 0, actual: driver.state.apiErrors },
    { label: 'nenhum erro de console', ok: driver.state.consoleErrors.length === 0, actual: driver.state.consoleErrors },
  ])
} catch (error) {
  aborted = error.message
  console.error(`ROTEIRO INTERROMPIDO: ${error.message}`)
} finally {
  const payload = driver.finish('r13f42b-b1-qa.json', {
    date: TODAY,
    targets: TARGETS.map((item) => ({ id: item.id, code: item.code, target: item.api })),
    results,
    aborted,
  })

  await driver.close()

  const failed = payload.summary.assertionsFailed + (aborted ? 1 : 0)
  process.exitCode = failed === 0 ? 0 : 1
}
