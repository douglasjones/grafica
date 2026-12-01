import { readFileSync } from 'node:fs'

const r = JSON.parse(readFileSync(new URL('./r13f42b-b4.json', import.meta.url), 'utf8'))

for (const [key, check] of Object.entries(r.checks)) {
  const failed = check.assertions.filter((item) => item.ok === false)
  console.log(`${key}\t${check.passed ? 'PASS' : 'FAIL'}\t${failed.length}/${check.assertions.length} falhas`)

  for (const item of failed.slice(0, 6)) {
    console.log(`   - ${item.label}\n     atual: ${JSON.stringify(item.actual)} | esperado: ${JSON.stringify(item.expected)}`)
  }
}
