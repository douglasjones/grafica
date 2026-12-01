/**
 * GRAF-BASE-04.R13-F4.2-B3 — verificação aritmética da MO dividida.
 *
 * Contexto: a MO autorizada (§4.3 da Etapa A) exige UMA ficha com três etapas que
 * repetem o recurso 1 e o material 3. O backend rejeita esse payload (regra
 * `distinct` com wildcard aninhado — ver r13f42b-b3-validacao.txt), limitação já
 * registrada no R13-F1 §5.3. A execução anterior dividiu a MO em três fichas
 * (MOA/MOB/MOC), uma etapa cada.
 *
 * Este script NÃO escreve no produto: apenas lê
 *  - r13f42-expected.json  (expectativa externa aprovada, caso com fixed_setup_cost = 22,75)
 *  - r13f42b-b3-probe.json (leitura real da API feita no B3)
 * e compara, ao centésimo de milésimo, a soma das três fichas com a expectativa da
 * ficha única. Saída: r13f42b-b3-soma-mod.json (exit 1 se houver divergência).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => JSON.parse(readFileSync(join(here, name), 'utf8'));

const expected = read('r13f42-expected.json');
const probe = read('r13f42b-b3-probe.json');

/** Converte para unidades de 1/10000 (aritmética inteira, sem erro de ponto flutuante). */
const frac = (value) => Math.round(Number(value ?? 0) * 10000);
const money = (value) => (value / 10000).toFixed(4);

const caseOf = (quantity) =>
  expected.modalitiesSheet.cases.find(
    (item) => item.quantity === quantity && item.resourceFixedSetupCost === '22.75',
  );

const costOf = (sheetId, quantity) => {
  const found = probe.cost.find(
    (item) => item.sheetId === sheetId && item.quantity === quantity,
  );
  if (!found) throw new Error(`Sem leitura de custo para ficha ${sheetId} Q=${quantity}`);
  if (found.httpStatus !== 200) {
    throw new Error(`Custo da ficha ${sheetId} Q=${quantity} retornou ${found.httpStatus}`);
  }
  return found;
};

/** Ficha dividida → etapa correspondente na MO única. */
const SPLIT = [
  { sheetId: 181, code: 'HML-R13F42-MOA', sequence: 1, mode: 'stage' },
  { sheetId: 182, code: 'HML-R13F42-MOB', sequence: 2, mode: 'resource' },
  { sheetId: 183, code: 'HML-R13F42-MOC', sequence: 3, mode: 'stage_plus_resource' },
];

const compareCase = (quantity) => {
  const model = caseOf(quantity);
  if (!model) throw new Error(`Expectativa sem caso Q=${quantity} com fixed_setup_cost 22,75`);

  const stages = SPLIT.map((sheet) => {
    const cost = costOf(sheet.sheetId, quantity);
    const stageModel = model.stages.find((item) => item.sequence === sheet.sequence);
    const observed = {
      materials: frac(cost.totals.materials),
      time: frac(cost.totals.time),
      setupStage: frac(cost.totals.setup_stage),
      setupResource: frac(cost.totals.setup_resource),
    };
    const wanted = {
      materials: frac(stageModel.materials),
      time: frac(stageModel.time),
      setupStage: frac(stageModel.setupStage),
      setupResource: frac(stageModel.setupResource),
    };
    const deltas = Object.fromEntries(
      Object.keys(wanted).map((key) => [key, money(observed[key] - wanted[key])]),
    );
    return {
      sheetId: sheet.sheetId,
      code: sheet.code,
      sequence: sheet.sequence,
      mode: sheet.mode,
      modeLabel: cost.stages[0]?.setup_cost_mode,
      modeMatches: cost.stages[0]?.setup_cost_mode === sheet.mode,
      observed: Object.fromEntries(Object.entries(observed).map(([k, v]) => [k, money(v)])),
      expected: Object.fromEntries(Object.entries(wanted).map(([k, v]) => [k, money(v)])),
      deltas,
      matches: Object.values(deltas).every((value) => value === '0.0000'),
      sheetTotal: cost.totals.total,
    };
  });

  const sum = (key) =>
    SPLIT.reduce((acc, sheet) => acc + frac(costOf(sheet.sheetId, quantity).totals[key]), 0);

  const observedTotals = {
    materials: sum('materials'),
    time: sum('time'),
    setupStage: sum('setup_stage'),
    setupResource: sum('setup_resource'),
    setup: sum('setup'),
    total: sum('total'),
  };
  const expectedTotals = {
    materials: frac(model.materials),
    time: frac(model.time),
    setupStage: frac(model.setupStage),
    setupResource: frac(model.setupResource),
    setup: frac(model.setup),
    total: frac(model.total),
  };

  const totals = Object.keys(expectedTotals).map((key) => {
    const delta = observedTotals[key] - expectedTotals[key];
    return {
      field: key,
      observed: money(observedTotals[key]),
      expected: money(expectedTotals[key]),
      delta: money(delta),
      // Tolerância de 1/10000 apenas no tempo: a API soma minutos etapa a etapa e a
      // expectativa soma em outra ordem (ruído de arredondamento de 4 casas).
      withinTolerance: Math.abs(delta) <= (key === 'time' ? 1 : 0),
    };
  });

  return {
    quantity,
    batches: model.batches,
    resourceFixedSetupCost: model.resourceFixedSetupCost,
    expectedInformative: model.informative,
    // `informative` não é exposto por `totals` no contrato atual; não é comparado aqui.
    informativeCompared: false,
    stages,
    totals,
    matches: totals.every((item) => item.withinTolerance) && stages.every((item) => item.matches),
  };
};

const cases = ['1', '3'].map(compareCase);

const report = {
  generatedAt: new Date().toISOString(),
  kind: 'soma-da-mo-dividida',
  note:
    'A MO autorizada é uma ficha única com três etapas; o backend rejeita recurso/material ' +
    'repetidos entre etapas (r13f42b-b3-validacao.txt). Este arquivo compara a soma das três ' +
    'fichas da execução anterior com a expectativa da ficha única.',
  sources: {
    expected: 'r13f42-expected.json (modalitiesSheet.cases, fixed_setup_cost = 22,75)',
    observed: 'r13f42b-b3-probe.json (GET /cost, leitura real)',
    split: SPLIT.map((sheet) => `${sheet.sheetId}:${sheet.code}`),
  },
  cases,
  summary: {
    allMatches: cases.every((item) => item.matches),
    perCase: cases.map((item) => `Q=${item.quantity} => ${item.matches ? 'confere' : 'DIVERGE'}`),
  },
};

writeFileSync(join(here, 'r13f42b-b3-soma-mod.json'), `${JSON.stringify(report, null, 2)}\n`);

console.log('== soma da MO dividida (181/182/183) x expectativa da ficha unica ==');
for (const item of cases) {
  console.log(`\n-- Q=${item.quantity} (lotes=${item.batches}, fixed_setup_cost=22,75) --`);
  for (const stage of item.stages) {
    console.log(
      `  etapa ${stage.sequence} ${stage.code} modo=${stage.modeLabel} ` +
        `modoConfere=${stage.modeMatches} ` +
        `mat=${stage.observed.materials}/${stage.expected.materials} ` +
        `tempo=${stage.observed.time}/${stage.expected.time} ` +
        `prepEtapa=${stage.observed.setupStage}/${stage.expected.setupStage} ` +
        `prepRecurso=${stage.observed.setupResource}/${stage.expected.setupResource} ` +
        `=> ${stage.matches ? 'OK' : 'DIVERGE'}`,
    );
  }
  for (const total of item.totals) {
    console.log(
      `  total ${total.field}: soma=${total.observed} esperado=${total.expected} ` +
        `delta=${total.delta} ${total.withinTolerance ? 'OK' : 'DIVERGE'}`,
    );
  }
  console.log(`  veredito Q=${item.quantity}: ${item.matches ? 'CONFERE' : 'DIVERGE'}`);
}
console.log(`\nveredito geral: ${report.summary.allMatches ? 'CONFERE' : 'DIVERGE'}`);

process.exit(report.summary.allMatches ? 0 : 1);
