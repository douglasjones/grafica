/**
 * GRAF-COM-B1 FE-02 FIX-01 — sonda de leitura da API real (sem mock).
 *
 * Confirma, contra o backend DEV real e com token de login real, que o recurso
 * `commercial.cost-rules` existe e responde depois das migrations
 * `2026_11_05_120200`/`120300` (as únicas aplicadas nesta execução).
 *
 * Somente `GET`: nenhuma escrita. Uso: node fix01-api-baseline.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'http://localhost:8090';
const OUT_DIR = dirname(fileURLToPath(import.meta.url));
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`;

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'));

const login = await fetch(`${BASE_URL}/api/v1/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({
    email: credentials.user.email,
    password: credentials.password,
    company_id: credentials.company.id,
  }),
});

const loginBody = await login.json();
const token = loginBody?.data?.token ?? loginBody?.token ?? null;

const call = async (path) => {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  const text = await response.text();
  let body = null;

  try {
    body = JSON.parse(text);
  } catch {
    body = text.slice(0, 400);
  }

  return { path, status: response.status, body };
};

const results = {
  baseUrl: BASE_URL,
  companyId: credentials.company.id,
  loginStatus: login.status,
  tokenIssued: typeof token === 'string' && token.length > 20,
  calls: [
    await call('/api/v1/commercial/cost-rules?catalog_item_id=3&technical_sheet_version_id=35'),
    await call('/api/v1/commercial/cost-rules?catalog_item_id=3&technical_sheet_version_id=32'),
    await call('/api/v1/commercial/cost-rules'),
    await call('/api/v1/commercial/configurations/1'),
    await call('/api/v1/commercial/cost-rules/987654'),
  ],
};

writeFileSync(join(OUT_DIR, 'fix01-api-baseline.json'), `${JSON.stringify(results, null, 2)}\n`);

console.log(JSON.stringify(results, null, 2));
