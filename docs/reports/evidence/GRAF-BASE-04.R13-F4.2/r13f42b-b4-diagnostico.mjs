/**
 * Diagnóstico pontual (não faz parte da evidência): repete o PUT da MO contra a
 * versão em rascunho e imprime `errors` da validação, para corrigir o payload
 * do roteiro B4. Não cria nada; apenas reenvia o mesmo conteúdo planejado.
 */
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:8090/api/v1'
const credentials = JSON.parse(
  readFileSync(`${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`, 'utf8'),
)
const auth = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({
    email: credentials.user.email,
    password: credentials.password,
  }),
})
const authBody = await auth.json()
const token = authBody?.data?.token ?? authBody?.token

if (!token) {
  console.log('login falhou', auth.status, JSON.stringify(authBody).slice(0, 400))
  process.exit(1)
}

const sheetId = Number(process.argv[2] ?? 180)
const versionId = Number(process.argv[3] ?? 210)
const today = new Date().toISOString().slice(0, 10)

const stage = (sequence, mode, setupCost, setupMinutes, runMinutes, materialQuantity, materialWaste) => ({
  sequence,
  productive_operation_id: 5,
  label: `Etapa ${sequence} — ${mode}`,
  setup_time_minutes: setupMinutes,
  setup_cost: setupCost,
  setup_cost_mode: mode,
  run_time_minutes: runMinutes,
  is_parallelizable: false,
  is_outsourced: false,
  outsourced_cost: null,
  outsourced_cost_basis: null,
  outsourced_supplier_name: null,
  notes: null,
  resources: [{ productive_resource_id: 1, quantity: 1, is_primary: true, notes: null }],
  materials: [{
    material_id: 3,
    consumption_mode: 'per_unit',
    quantity: materialQuantity,
    unit: 'square_meter',
    material_unit_factor: null,
    base_unit_factor: null,
    waste_percent: materialWaste,
    notes: null,
  }],
})

const body = {
  base_quantity: 1,
  base_unit: 'square_meter',
  commercial_unit_factor: null,
  effective_from: today,
  notes: 'Diagnostico de payload (B4).',
  stages: [
    stage(1, 'stage', 40, 15, 2.5, 1.05, 5),
    stage(2, 'resource', 60, 30, 45, 1, 0),
    stage(3, 'stage_plus_resource', 35, 25, 60, 2, 0),
  ],
  variables: [],
}

const response = await fetch(`${BASE}/technical-sheets/${sheetId}/versions/${versionId}`, {
  method: 'PUT',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(body),
})
const payload = await response.json().catch(() => null)

console.log('status', response.status)
console.log(JSON.stringify(payload?.errors ?? payload, null, 1).slice(0, 3000))
