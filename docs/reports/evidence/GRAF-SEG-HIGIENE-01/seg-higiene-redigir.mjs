/**
 * TAREFA 4 — Higiene de segurança: redação de um valor secreto em um arquivo de evidência.
 *
 * Substitui **somente o valor** pela marca `<redacted>`, preservando byte a byte todo o
 * restante do arquivo (chaves, escape de JSON, indentação). Aborta se o valor não for
 * encontrado exatamente o número de vezes esperado — evita redação parcial silenciosa.
 *
 * O segredo entra por argumento e **nunca** é impresso.
 *
 * Uso:
 *   node seg-higiene-redigir.mjs <arquivo> <segredo> [ocorrenciasEsperadas=1]
 *
 * Saída: `redigido <arquivo> ocorrencias=<n> bytes=<antes>-><depois>`
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs'

const [file, secret, expectedArg] = process.argv.slice(2)
const expected = expectedArg === undefined ? 1 : Number(expectedArg)

if (!file || !secret) {
  console.error('uso: node seg-higiene-redigir.mjs <arquivo> <segredo> [ocorrenciasEsperadas]')
  process.exit(2)
}

if (secret.length < 6) {
  console.error('segredo curto demais para redação segura (mínimo 6 caracteres)')
  process.exit(2)
}

const before = readFileSync(file, 'utf8')
const occurrences = before.split(secret).length - 1

if (occurrences !== expected) {
  console.error(`ABORTADO ${file}: ocorrencias=${occurrences} esperado=${expected}`)
  process.exit(1)
}

const after = before.split(secret).join('<redacted>')

writeFileSync(file, after)

const bytesBefore = statSync(file).size
console.log(`redigido ${file} ocorrencias=${occurrences} bytes=${before.length}->${after.length} disco=${bytesBefore}`)
