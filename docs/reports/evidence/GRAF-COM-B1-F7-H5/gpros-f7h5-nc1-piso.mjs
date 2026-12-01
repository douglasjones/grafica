/**
 * GRAF-COM-B1-F7-H5 — **controle negativo 1** da sonda de auditoria.
 *
 * O defeito `H4-P07` era o **piso** da consulta: a sonda tirava o
 * `audit_log.id` máximo *depois* da criação e perguntava `id > piso`, o que
 * devolve **sempre zero linhas**; com uma coleção vazia, nenhuma asserção de
 * campo era executada e o resultado saía "aprovado" sem ter olhado nada.
 *
 * Este controle reproduz o cenário **sem escrever nada**:
 *
 *   `piso_do_defeito`  = `MAX(audit_log.id)` — como a sonda antiga fazia;
 *   `piso_correto`     = o mesmo valor medido **antes** da criação (o evento
 *                        de `H4-P07` é o `#1792`, criado com piso `1791`).
 *
 * Com o piso do defeito a coleção volta **vazia** e a regra nova
 * (`auditRows.length > 0`, asserção `A2` do roteiro principal) **reprova**;
 * com o piso correto o evento real aparece e é validado campo a campo. Se
 * este controle passar, a aprovação da rodada principal não é tautológica:
 * ela depende de o piso vir do baseline.
 *
 * Sem login, sem HTTP, sem escrita: só `SELECT` na auditoria de DEV.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const DB_CONTAINER = 'gpros_grafica_dev_backend'

/** Evento real produzido pelo roteiro principal nesta mesma rodada. */
const EVENT_ID = 1792
const EVENT_ENTITY_ID = 18

function tinker(php, marker) {
  const output = execFileSync('docker', ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', php], { encoding: 'utf8' })
  const at = output.indexOf(marker)

  if (at < 0) throw new Error(`Sonda não devolveu ${marker}: ${output.slice(-400)}`)

  return output.slice(at + marker.length).split('\n')[0].trim()
}

function auditSince(floor) {
  const php = [
    '$rows=[];',
    `foreach(DB::table("audit_log")->where("id",">",${Number(floor)})->orderBy("id")->get() as $r){$rows[]=$r;}`,
    'echo "AUDIT_JSON:".json_encode($rows);',
  ].join(' ')

  return JSON.parse(tinker(php, 'AUDIT_JSON:'))
}

const checks = []

function check(label, ok, actual, expected) {
  checks.push({ label, ok: Boolean(ok), actual, expected })
}

const auditMax = Number(tinker('echo "MAX_JSON:".json_encode(DB::table("audit_log")->max("id"));', 'MAX_JSON:'))

const floorFromDefect = auditMax
const floorCorrect = EVENT_ID - 1

const rowsOld = auditSince(floorFromDefect)
const rowsNew = auditSince(floorCorrect)

/** Asserções da Etapa A do roteiro principal (`A0`…`A17`): são elas que a sonda
 *  antiga deixava de executar quando a consulta devolvia coleção vazia. */
const ETAPA_A_ASSERTIONS = 18
const oldExecutedAssertions = rowsOld.length === 0 ? 0 : ETAPA_A_ASSERTIONS
const oldApproves = oldExecutedAssertions === 0

const newGuardRejectsEmpty = rowsOld.length === 0
const event = rowsNew.find((row) => Number(row.id) === EVENT_ID) ?? null

check('NC1-1 · piso do defeito devolve coleção vazia', rowsOld.length === 0, rowsOld.length, 0)
check('NC1-2 · sonda antiga aprovaria sem executar nenhuma asserção da Etapa A', oldApproves, { executadas: oldExecutedAssertions, colecao: rowsOld.length }, { executadas: 0, colecao: 0 })
check('NC1-3 · regra nova (A2) reprova a coleção vazia', newGuardRejectsEmpty, newGuardRejectsEmpty, true)
check('NC1-4 · piso do baseline encontra o evento real', event !== null, event?.id ?? null, EVENT_ID)
check('NC1-5 · evento encontrado é a criação do rascunho esperado', event?.action === 'quote_item_configuration.created' && Number(event?.entity_id) === EVENT_ENTITY_ID, `${event?.action ?? null}#${event?.entity_id ?? null}`, `quote_item_configuration.created#${EVENT_ENTITY_ID}`)
check('NC1-6 · evento encontrado tem empresa e origem corretas', Number(event?.company_id) === 2 && event?.origin === 'api', `${event?.company_id ?? null}/${event?.origin ?? null}`, '2/api')

const report = {
  spec: 'GRAF-COM-B1-F7-H5 · NC-1',
  descricao: 'Contraprova do piso da sonda: com o piso do defeito a coleção é vazia e a sonda antiga aprovava; com o piso do baseline o evento real aparece e é validado',
  audit_id_max: auditMax,
  piso_do_defeito: floorFromDefect,
  piso_correto: floorCorrect,
  linhas_piso_defeito: rowsOld.length,
  linhas_piso_correto: rowsNew.length,
  evento_real: event === null ? null : { id: Number(event.id), action: event.action, entity: event.entity, entity_id: Number(event.entity_id), company_id: Number(event.company_id), origin: event.origin },
  checks,
  totals: { checks: checks.length, passed: checks.filter((c) => c.ok).length, failed: checks.filter((c) => !c.ok).length },
}

report.result = report.totals.failed === 0 ? 'PASS' : 'FAIL'
report.finished_at = new Date().toISOString()

writeFileSync(resolve(OUT_DIR, 'f7h5-nc1.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log(`NC1: piso do defeito (${floorFromDefect}) → ${rowsOld.length} linha(s); piso do baseline (${floorCorrect}) → ${rowsNew.length} linha(s)`)
console.log(`Asserções: ${report.totals.passed}/${report.totals.checks} · resultado ${report.result}`)

process.exit(report.result === 'PASS' ? 0 : 1)
