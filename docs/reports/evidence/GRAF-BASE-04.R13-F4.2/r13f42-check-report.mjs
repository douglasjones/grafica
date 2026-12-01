// Verificação de consistência da Etapa A: todo valor do r13f42-expected.json
// precisa aparecer no relatório GRAF-BASE-04.R13-F4.2-EtapaA-relatorio.md.
// Compara valor (não formatação): aceita 302,7803 ou 302,780300000000.
// Uso: node r13f42-check-report.mjs   (exit 0 = relatório e JSON batem)
import { readFileSync } from 'node:fs'

const j = JSON.parse(readFileSync(new URL('./r13f42-expected.json', import.meta.url), 'utf8'))
const reportUrl = new URL('../../GRAF-BASE-04.R13-F4.2-EtapaA-relatorio.md', import.meta.url)
const txt = readFileSync(reportUrl, 'utf8')

const br = (v) => {
  const [i, f = ''] = v.split('.')
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return f ? `${g},${f}` : g
}

const canon = (s) => {
  const raw = String(s).trim()
  const plain = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  if (!/^-?\d+(\.\d+)?$/.test(plain)) return null
  const [i, f = ''] = plain.split('.')
  const frac = f.replace(/0+$/, '')
  return frac ? `${i}.${frac}` : i
}

const present = new Set()
for (const m of txt.match(/-?\d[\d.]*(?:,\d+)?/g) ?? []) {
  const c = canon(m)
  if (c !== null) present.add(c)
}

const missing = []
let checked = 0
const check = (label, v) => {
  checked += 1
  if (!present.has(canon(v))) missing.push(`${label}=${br(v)}`)
}

for (const sc of j.scenarios) {
  for (const c of sc.cases) {
    for (const k of ['total', 'materials', 'time', 'setupStage', 'setupResource']) {
      check(`${sc.key}/${c.quantity}/${c.mode} ${k}`, c[k])
    }
  }
}

for (const c of j.modalitiesSheet.cases) {
  for (const k of ['total', 'materials', 'time', 'setup', 'informative']) {
    check(`MO/${c.quantity}/${c.resourceFixedSetupCost} ${k}`, c[k])
  }
  for (const st of c.stages) {
    for (const k of ['materials', 'time', 'setupStage', 'setupResource']) {
      check(`MO/${c.quantity}/${c.resourceFixedSetupCost}/etapa${st.sequence} ${k}`, st[k])
    }
  }
}

const uniq = [...new Set(missing)]
console.log(`valores verificados: ${checked} | distintos ausentes no relatório: ${uniq.length}`)
uniq.forEach((m) => console.log('  ausente:', m))
process.exit(uniq.length === 0 ? 0 : 1)
