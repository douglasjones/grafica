/**
 * GRAF-IA-DEMO-02 — testes do núcleo determinístico do Super Agente.
 *
 * Rodam em Node puro (`node --test`), sem dependência nova: o módulo
 * `lib/superAgentDemo.ts` não importa React nem os serviços, e o Node 22 lê o
 * arquivo TypeScript diretamente. As consultas entram por `deps` falsas — o
 * que se prova aqui é o roteamento, a formatação e o contrato de "nunca
 * inventar dado", não o HTTP real (esse é provado no roteiro CDP).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  SUPER_AGENT_MAX_QUANTITY,
  SUPER_AGENT_OUT_OF_SCOPE_MESSAGE,
  buildMaterialCostReply,
  buildSheetCostReply,
  buildSheetListReply,
  resolveSpokenSheetReference,
  resolveSuperAgentQuery,
  runSuperAgentQuestion,
  scoreSheetTermEvidence,
} from '../lib/superAgentDemo.ts'

/* -------------------------------------------------------------------------
 * Fixtures (recortes reais dos contratos da API)
 * ---------------------------------------------------------------------- */

const SHEET_LUM = {
  id: 32,
  code: 'HML04B-LUM-407447',
  name: 'Letreiro luminoso em LED',
  status: 'active',
  status_label: 'Ativa',
  catalog_item_code: '407447',
  notes: null,
}

const SHEET_ACM = {
  id: 31,
  code: 'HML04B-ACM-407447',
  name: 'Comunicação visual — placa ACM 3mm',
  status: 'active',
  status_label: 'Ativa',
  catalog_item_code: '407447',
  notes: null,
}

const MATERIAL_ACM = {
  id: 3,
  code: 'HML04B-ACM',
  name: 'Placa ACM 3mm (04.B)',
  unit_label: 'Metro quadrado (m²)',
  reference_cost: '187.4500',
}

const COST_LUM_3 = {
  version: 1,
  quantity: '3.0000',
  base_quantity: '1.0000',
  base_unit: 'unit',
  base_unit_label: 'Unidade (un)',
  setup_batches: 3,
  totals: { total: '1369.6800', unit_cost: '456.560000' },
}

/** `deps` que registram cada chamada; nenhuma toca a rede. */
const createDeps = (overrides = {}) => {
  const calls = {
    listActiveSheets: 0,
    searchSheets: [],
    findSheet: [],
    sheetCost: [],
    searchMaterials: [],
  }

  const deps = {
    listActiveSheets: async () => {
      calls.listActiveSheets += 1

      return { data: [SHEET_LUM, SHEET_ACM], meta: { total: 2 } }
    },
    searchSheets: async (term) => {
      calls.searchSheets.push(term)

      return { data: [SHEET_LUM], meta: { total: 1 } }
    },
    findSheet: async (sheetId) => {
      calls.findSheet.push(sheetId)

      return {
        id: sheetId,
        code: SHEET_LUM.code,
        name: SHEET_LUM.name,
        versions: [
          { id: 43, version: 2, status: 'draft', status_label: 'Rascunho' },
          { id: 37, version: 1, status: 'active', status_label: 'Ativa' },
        ],
      }
    },
    sheetCost: async (sheetId, versionId, quantity) => {
      calls.sheetCost.push({ sheetId, versionId, quantity })

      return COST_LUM_3
    },
    searchMaterials: async (term) => {
      calls.searchMaterials.push(term)

      return { data: [MATERIAL_ACM], meta: { total: 1 } }
    },
    ...overrides,
  }

  return { deps, calls }
}


/* -------------------------------------------------------------------------
 * Roteador de intenções
 * ---------------------------------------------------------------------- */

test('Q1: "quais fichas ativas" vira lista, sem termo e com quantidade neutra', () => {
  const query = resolveSuperAgentQuery('Quais fichas técnicas estão ativas?')

  assert.equal(query.intent, 'sheets.list')
  assert.equal(query.term, null)
  assert.equal(query.quantity, 1)
})

test('Q2: o termo preserva o código com hífen e a quantidade dita é lida', () => {
  const query = resolveSuperAgentQuery('Qual o custo de 3 lotes da ficha HML04B-LUM-407447?')

  assert.equal(query.intent, 'sheets.cost')
  assert.equal(query.term, 'HML04B-LUM-407447')
  assert.equal(query.quantity, 3)
  assert.equal(query.quantityUnit, 'lote')
})

test('Q2: quantidade em palavra e unidade alternativa (tiragem)', () => {
  const query = resolveSuperAgentQuery('custo de duas tiragens da ficha LUM')

  assert.equal(query.intent, 'sheets.cost')
  assert.equal(query.term, 'LUM')
  assert.equal(query.quantity, 2)
  assert.equal(query.quantityUnit, 'tiragem')
})

test('Q4: o termo sai depois de "placa" e ignora as palavras de ligação', () => {
  const query = resolveSuperAgentQuery('Quanto custa o metro quadrado da placa ACM?')

  assert.equal(query.intent, 'materials.cost')
  assert.equal(query.term, 'ACM')
})

test('quantidade fora da faixa é sinalizada no roteamento', () => {
  const query = resolveSuperAgentQuery(
    `Qual o custo de ${SUPER_AGENT_MAX_QUANTITY + 1} lotes da ficha LUM?`,
  )

  assert.equal(query.intent, 'sheets.cost')
  assert.equal(query.quantityOutOfRange, true)
})

test('pergunta fora do escopo não vira nenhuma das três intenções', () => {
  assert.equal(resolveSuperAgentQuery('Qual é a previsão do tempo para amanhã?').intent, 'unknown')
})

/* -------------------------------------------------------------------------
 * Formatação das respostas
 * ---------------------------------------------------------------------- */

test('Q1 cita até três códigos e usa a contagem real do backend', () => {
  const reply = buildSheetListReply({ data: [SHEET_LUM, SHEET_ACM], meta: { total: 8 } })

  assert.equal(reply.status, 'answered')
  assert.equal(reply.intent, 'sheets.list')
  assert.equal(
    reply.text,
    'São 8 fichas técnicas ativas. As três primeiras são HML04B-LUM-407447 e HML04B-ACM-407447.',
  )
  assert.match(reply.source, /status=active/)
})

test('Q1 sem nenhuma ficha ativa não inventa lista', () => {
  const reply = buildSheetListReply({ data: [], meta: { total: 0 } })

  assert.equal(reply.text, 'Nenhuma ficha técnica está ativa nesta empresa agora.')
})

test('Q2 formata o total em pt-BR a partir do payload (nada é recalculado)', () => {
  const reply = buildSheetCostReply({
    sheet: { id: 32, code: SHEET_LUM.code },
    versionId: 37,
    quantityUnit: 'lote',
    cost: COST_LUM_3,
  })

  assert.equal(
    reply.text,
    'A ficha HML04B-LUM-407447, versão 1, custa R$ 1.369,68 para 3 lotes — R$ 456,56 por lote.',
  )
  assert.equal(reply.status, 'answered')
  assert.match(reply.source, /Q=3/)
})

test('Q2 com um lote usa o singular', () => {
  const reply = buildSheetCostReply({
    sheet: { id: 32, code: SHEET_LUM.code },
    versionId: 37,
    quantityUnit: 'lote',
    cost: { ...COST_LUM_3, quantity: '1.0000' },
  })

  assert.match(reply.text, /para 1 lote — /)
})

test('Q2 sem totais no payload vira erro honesto, não R$ 0,00', () => {
  const reply = buildSheetCostReply({
    sheet: { id: 32, code: SHEET_LUM.code },
    versionId: 37,
    quantityUnit: 'lote',
    cost: { ...COST_LUM_3, totals: {} },
  })

  assert.equal(reply.status, 'error')
  assert.match(reply.text, /sem os totais/)
  assert.doesNotMatch(reply.text, /R\$ 0,00/)
})

test('Q4 formata o custo de referência com a unidade do material', () => {
  const reply = buildMaterialCostReply(MATERIAL_ACM)

  assert.equal(reply.text, 'Placa ACM 3mm (04.B) está a R$ 187,45 por Metro quadrado (m²).')
  assert.equal(reply.source, 'material 3 · HML04B-ACM')
})

test('Q4 sem custo de referência diz que falta cadastro', () => {
  const reply = buildMaterialCostReply({ ...MATERIAL_ACM, reference_cost: null })

  assert.equal(reply.status, 'error')
  assert.match(reply.text, /sem custo de referência/)
})

/* -------------------------------------------------------------------------
 * Orquestração (runSuperAgentQuestion) com deps falsas
 * ---------------------------------------------------------------------- */

test('Q1 executa só a listagem de fichas ativas', async () => {
  const { deps, calls } = createDeps()

  const reply = await runSuperAgentQuestion('Quais fichas técnicas estão ativas?', deps)

  assert.equal(reply.intent, 'sheets.list')
  assert.equal(calls.listActiveSheets, 1)
  assert.deepEqual(calls.searchSheets, [])
  assert.deepEqual(calls.sheetCost, [])
})

test('Q2 consulta o custo da versão ATIVA (não do rascunho) com a quantidade dita', async () => {
  const { deps, calls } = createDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha LUM?', deps)

  assert.equal(reply.status, 'answered')
  assert.deepEqual(calls.searchSheets, ['LUM'])
  assert.deepEqual(calls.findSheet, [32])
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '3' }])
})

test('Q2 sem versão ativa pede ativação e não chama o motor de custo', async () => {
  const { deps, calls } = createDeps({
    findSheet: async (sheetId) => ({
      id: sheetId,
      code: SHEET_LUM.code,
      name: SHEET_LUM.name,
      versions: [{ id: 43, version: 2, status: 'draft', status_label: 'Rascunho' }],
    }),
  })

  const reply = await runSuperAgentQuestion('Qual o custo de 1 lote da ficha LUM?', deps)

  assert.equal(reply.intent, 'sheets.cost')
  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /não tem versão ativa/)
  assert.deepEqual(calls.sheetCost, [])
})

test('Q2 busca pela palavra primária quando o termo completo não retorna nada', async () => {
  const { deps, calls } = createDeps({
    searchSheets: async (term) => {
      calls.searchSheets.push(term)

      return term === 'LUM'
        ? { data: [SHEET_LUM], meta: { total: 1 } }
        : { data: [], meta: { total: 0 } }
    },
  })

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha LUM por favor?', deps)

  assert.equal(reply.status, 'answered')
  // "por" é palavra de ligação: o termo vai como "LUM favor" e cai para "LUM".
  assert.deepEqual(calls.searchSheets, ['LUM favor', 'LUM'])
})

test('Q2 com empate de pontuação pede refinamento e não escolhe no chute', async () => {
  const { deps, calls } = createDeps({
    searchSheets: async (term) => {
      calls.searchSheets.push(term)

      return { data: [SHEET_LUM, SHEET_ACM], meta: { total: 2 } }
    },
  })

  const reply = await runSuperAgentQuestion('Quanto custa a ficha 407447?', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /Encontrei 2 fichas/)
  assert.deepEqual(calls.findSheet, [])
})

test('Q4 consulta o material e responde o custo de referência', async () => {
  const { deps, calls } = createDeps()

  const reply = await runSuperAgentQuestion('Quanto custa o metro quadrado da placa ACM?', deps)

  assert.equal(reply.intent, 'materials.cost')
  assert.equal(reply.status, 'answered')
  assert.deepEqual(calls.searchMaterials, ['ACM'])
})

test('Q4 sem resultado diz que não encontrou o material', async () => {
  const { deps } = createDeps({
    searchMaterials: async () => ({ data: [], meta: { total: 0 } }),
  })

  const reply = await runSuperAgentQuestion('Quanto custa o material ZZZ999?', deps)

  assert.equal(reply.status, 'not_found')
  assert.match(reply.text, /Não encontrei material/)
})

/* -------------------------------------------------------------------------
 * GRAF-IA-DEMO-04A — o código ditado pelo reconhecedor (`lmu`, `mll`)
 *
 * O backend busca o termo literalmente: `lmu` devolve 0 resultado. O reparo é
 * local, conservador e só no acervo de fichas ativas — e sempre anunciado na
 * primeira frase da resposta. Quando duas fichas empatam, ele pergunta (A-07).
 * ---------------------------------------------------------------------- */

const SHEET_LED = {
  id: 35,
  code: 'HML04B-LED-500001',
  name: 'Painel de LED',
  status: 'active',
  status_label: 'Ativa',
  catalog_item_code: '500001',
  notes: null,
}

/** Busca literal sempre vazia: força o caminho do acervo (só leitura). */
const createSpokenDeps = (catalog = [SHEET_LUM, SHEET_ACM]) => {
  const calls = { listActiveSheets: 0, searchSheets: [], findSheet: [], sheetCost: [] }

  const deps = {
    listActiveSheets: async () => {
      calls.listActiveSheets += 1

      return { data: catalog, meta: { total: catalog.length } }
    },
    searchSheets: async (term) => {
      calls.searchSheets.push(term)

      return { data: [], meta: { total: 0 } }
    },
    findSheet: async (sheetId) => {
      calls.findSheet.push(sheetId)

      const sheet = catalog.find((item) => item.id === sheetId) ?? SHEET_LUM

      return {
        id: sheetId,
        code: sheet.code,
        name: sheet.name,
        versions: [{ id: 37, version: 1, status: 'active', status_label: 'Ativa' }],
      }
    },
    sheetCost: async (sheetId, versionId, quantity) => {
      calls.sheetCost.push({ sheetId, versionId, quantity })

      return COST_LUM_3
    },
    searchMaterials: async () => ({ data: [], meta: { total: 0 } }),
  }

  return { deps, calls }
}

test('"lmu" (letras trocadas) chega ao LUM e a interpretação é anunciada', async () => {
  const { deps, calls } = createSpokenDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha lmu?', deps)

  assert.equal(reply.intent, 'sheets.cost')
  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "lmu" como HML04B-LUM-407447 \(Letreiro luminoso em LED\)\./)
  assert.match(reply.speech, /^Interpretei "lmu"/)
  assert.match(reply.source, /interpretação "lmu" → HML04B-LUM-407447/)
  assert.match(reply.text, /R\$ 1\.369,68/)
  // A busca literal foi tentada antes; o acervo entrou só porque ela voltou vazia.
  assert.equal(calls.searchSheets.length, 1)
  assert.equal(calls.listActiveSheets, 1)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '3' }])
})

test('"mll" (vogal trocada) também chega ao LUM, sem casar com o prefixo comum', async () => {
  const { deps, calls } = createSpokenDeps()

  const reply = await runSuperAgentQuestion('custo de 2 lotes da ficha mll', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "mll" como HML04B-LUM-407447/)
  assert.deepEqual(calls.findSheet, [32])
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '2' }])
})

/**
 * Catálogo real do ambiente de demonstração (8 fichas ativas): três fichas da
 * série `HML-R13F42-*` e cinco `HML04B-*`. Serve para provar a regra dos
 * trechos compartilhados com o vocabulário de verdade — no catálogo pequeno
 * (`SHEET_LUM` + `SHEET_ACM`) o prefixo comum não aparece.
 */
const REAL_CATALOG = [
  { id: 181, code: 'HML-R13F42-MOA', name: 'HML R13-F4.2 — MO-A custo da etapa', status: 'active' },
  { id: 182, code: 'HML-R13F42-MOB', name: 'HML R13-F4.2 — MO-B custo dos recursos', status: 'active' },
  { id: 183, code: 'HML-R13F42-MOC', name: 'HML R13-F4.2 — MO-C etapa + recursos', status: 'active' },
  { id: 30, code: 'HML04B-DIG-407447', name: 'Impressao digital — cartao de visita 4/4 407447', status: 'active' },
  { id: 28, code: 'HML04B-407447', name: 'Ficha homologacao 04.B 407447', status: 'active' },
  { id: 33, code: 'HML04B-ADE-407447', name: 'Adesivacao veicular completa 407447', status: 'active' },
  { id: 31, code: 'HML04B-ACM-407447', name: 'Comunicacao visual — placa ACM 3mm 407447', status: 'active' },
  { id: 32, code: 'HML04B-LUM-407447', name: 'Letreiro luminoso em LED 407447', status: 'active' },
]

test('catálogo real: "mll" não casa com o prefixo `hml` das três fichas da série', async () => {
  const { deps, calls } = createSpokenDeps(REAL_CATALOG)

  const reply = await runSuperAgentQuestion('custo de 2 lotes da ficha mll', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "mll" como HML04B-LUM-407447/)
  assert.deepEqual(calls.findSheet, [32])
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '2' }])
})

test('catálogo real: "lmu" também chega ao LUM pela transposição', async () => {
  const { deps, calls } = createSpokenDeps(REAL_CATALOG)

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha lmu?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "lmu" como HML04B-LUM-407447/)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '3' }])
})

test('catálogo real: trecho que só existe em várias fichas continua virando pergunta', async () => {
  const { deps, calls } = createSpokenDeps(REAL_CATALOG)

  const reply = await runSuperAgentQuestion('custo de 2 lotes da ficha r13f42', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /mais de uma do acervo poderia ser a certa/)
  assert.match(reply.text, /HML-R13F42-MOA/)
  assert.deepEqual(calls.sheetCost, [])
})


test('código ditado certo não ganha aviso de interpretação', async () => {
  const { deps, calls } = createSpokenDeps()

  const reply = await runSuperAgentQuestion('custo de 1 lote da ficha LUM', deps)

  assert.equal(reply.status, 'answered')
  assert.ok(!reply.text.includes('Interpretei'), reply.text)
  assert.ok(!reply.source.includes('interpretação'), reply.source)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '1' }])
})

test('número ditado não é reparado: continua pedindo o código', async () => {
  const { deps, calls } = createSpokenDeps()

  const reply = await runSuperAgentQuestion('custo de 2 lotes da ficha 407447', deps)

  assert.equal(reply.status, 'not_found')
  assert.match(reply.text, /Não encontrei ficha técnica para "407447"/)
  assert.deepEqual(calls.sheetCost, [])
})

test('duas fichas parecidas no acervo = pergunta, nunca escolha no chute', async () => {
  const { deps, calls } = createSpokenDeps([SHEET_LUM, SHEET_LED])

  const reply = await runSuperAgentQuestion('custo de 2 lotes da ficha LED', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /mais de uma do acervo poderia ser a certa/)
  assert.match(reply.text, /HML04B-LUM-407447/)
  assert.match(reply.text, /HML04B-LED-500001/)
  assert.deepEqual(calls.findSheet, [])
  assert.deepEqual(calls.sheetCost, [])
})


test('pergunta fora do escopo não faz nenhuma requisição', async () => {
  const { deps, calls } = createDeps()

  const reply = await runSuperAgentQuestion('Qual é a previsão do tempo para amanhã?', deps)

  assert.equal(reply.status, 'unsupported')
  assert.equal(reply.text, SUPER_AGENT_OUT_OF_SCOPE_MESSAGE)
  assert.equal(reply.source, null)
  assert.equal(calls.listActiveSheets + calls.searchSheets.length + calls.searchMaterials.length, 0)
})

test('quantidade fora da faixa pede repetição sem consultar a API', async () => {
  const { deps, calls } = createDeps()

  const reply = await runSuperAgentQuestion(
    `Qual o custo de ${SUPER_AGENT_MAX_QUANTITY + 1} lotes da ficha LUM?`,
    deps,
  )

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /de 1 a 99 lotes/)
  assert.deepEqual(calls.sheetCost, [])
})

test('erro 422 do motor vira frase sobre pendência da ficha, sem derrubar o assistente', async () => {
  const { deps } = createDeps({
    sheetCost: async () => {
      const error = new Error('Unprocessable')
      error.response = { status: 422 }

      throw error
    },
  })

  const reply = await runSuperAgentQuestion('Qual o custo de 1 lote da ficha LUM?', deps)

  assert.equal(reply.status, 'error')
  assert.match(reply.text, /pendência na ficha/)
})

test('falha inesperada das deps nunca lança: devolve resposta de erro', async () => {
  const { deps } = createDeps({
    listActiveSheets: async () => {
      throw new Error('sem rede')
    },
  })

  const reply = await runSuperAgentQuestion('Quais fichas técnicas estão ativas?', deps)

  assert.equal(reply.status, 'error')
  assert.equal(typeof reply.text, 'string')
  assert.notEqual(reply.text, '')
})



/* -------------------------------------------------------------------------
 * GRAF-IA-DEMO-04B — identificação fail-safe do código ditado
 *
 * Defeito observado na homologação: `custo de 3 lotes da ficha mu` respondia o
 * custo do **ACM**. A busca do backend é `LIKE %termo%`
 * (`TechnicalSheetService::applySearch`), então `q=mu` devolve a ficha
 * "Comunicacao visual — placa ACM 3mm" porque "co-MU-nicacao" contém as duas
 * letras **no meio da palavra**: a API voltou 1 registro e o ranking antigo
 * (`name.includes(term)`) tratou isso como identificação.
 *
 * Correção da 04B: candidato da API não é evidência (só código completo ou
 * palavra inteira identificam), e o que sobra vira **pergunta** — três faixas de
 * confiança (`exact` / `interpretation` / `uncertain`) em vez de um limiar
 * global. Catálogo, listas de busca e custos abaixo foram lidos da API real de
 * homologação em 27/10/2026 (ficha 28 / versão ativa 32 no roteiro).
 * ---------------------------------------------------------------------- */

/** Acervo real: 9 fichas (8 ativas + 1 rascunho `HML-R13F42-MOD`). */
const LIVE_CATALOG = [
  { id: 181, code: 'HML-R13F42-MOA', name: 'HML R13-F4.2 — MO-A custo da etapa', status: 'active', catalog_item_code: null, notes: null },
  { id: 182, code: 'HML-R13F42-MOB', name: 'HML R13-F4.2 — MO-B custo dos recursos', status: 'active', catalog_item_code: null, notes: null },
  { id: 183, code: 'HML-R13F42-MOC', name: 'HML R13-F4.2 — MO-C etapa + recursos', status: 'active', catalog_item_code: null, notes: null },
  { id: 180, code: 'HML-R13F42-MOD', name: 'HML R13-F4.2 — tres modalidades de preparacao', status: 'draft', catalog_item_code: null, notes: null },
  { id: 30, code: 'HML04B-DIG-407447', name: 'Impressao digital — cartao de visita 4/4 407447', status: 'active', catalog_item_code: '407447', notes: null },
  { id: 28, code: 'HML04B-407447', name: 'Ficha homologacao 04.B 407447', status: 'active', catalog_item_code: '407447', notes: null },
  { id: 33, code: 'HML04B-ADE-407447', name: 'Adesivacao veicular completa 407447', status: 'active', catalog_item_code: '407447', notes: null },
  { id: 31, code: 'HML04B-ACM-407447', name: 'Comunicacao visual — placa ACM 3mm 407447', status: 'active', catalog_item_code: '407447', notes: null },
  { id: 32, code: 'HML04B-LUM-407447', name: 'Letreiro luminoso em LED 407447', status: 'active', catalog_item_code: '407447', notes: null },
]

/** `GET /technical-sheets?q=<termo>` real: ids devolvidos pelo backend. */
const LIVE_SEARCH = {
  mu: [31],
  lum: [32],
  lmu: [],
  mll: [],
  acm: [181, 182, 183, 180, 31],
  mo: [181, 182, 183, 180, 28],
  ac: [181, 182, 183, 180, 28, 33, 31],
  led: [32],
  hml04b: [30, 28, 33, 31, 32],
  r13f42: [181, 182, 183, 180],
  '555999': [],
  zz: [],
}

/** `GET .../cost?quantity=n` real: totais do motor (nada recalculado aqui). */
const LIVE_COST = {
  '32:1': { total: '456.5600', unitCost: '456.560000' },
  '32:2': { total: '913.1200', unitCost: '456.560000' },
  '32:3': { total: '1369.6800', unitCost: '456.560000' },
  '31:3': { total: '908.3409', unitCost: '302.780292' },
}

/** Versão ativa real de cada ficha da série 04.B (resolvida por `status`). */
const LIVE_ACTIVE_VERSION = { 31: 36, 32: 37 }

/** `deps` com o comportamento real de busca/custo (lista e custo vêm de fora). */
const createLiveDeps = (options = {}) => {
  const catalog = options.catalog ?? LIVE_CATALOG
  const search = options.search ?? LIVE_SEARCH
  const calls = { listActiveSheets: 0, searchSheets: [], findSheet: [], sheetCost: [] }

  const deps = {
    listActiveSheets: async () => {
      calls.listActiveSheets += 1

      const active = catalog.filter((sheet) => (sheet.status ?? 'active') === 'active')

      return { data: active, meta: { total: active.length } }
    },
    searchSheets: async (term) => {
      calls.searchSheets.push(term)

      const ids = search[term] ?? []
      const data = ids
        .map((id) => catalog.find((sheet) => sheet.id === id))
        .filter((sheet) => Boolean(sheet))

      return { data, meta: { total: data.length } }
    },
    findSheet: async (sheetId) => {
      calls.findSheet.push(sheetId)

      const sheet = catalog.find((item) => item.id === sheetId)
      const activeVersion = LIVE_ACTIVE_VERSION[sheetId] ?? null

      return {
        id: sheetId,
        code: sheet?.code ?? '',
        name: sheet?.name ?? '',
        versions: activeVersion
          ? [{ id: activeVersion, version: 1, status: 'active', status_label: 'Ativa' }]
          : [],
      }
    },
    sheetCost: async (sheetId, versionId, quantity) => {
      calls.sheetCost.push({ sheetId, versionId, quantity })

      const fixture = LIVE_COST[`${sheetId}:${quantity}`]

      return {
        version: 1,
        quantity: `${quantity}.0000`,
        base_quantity: '1.0000',
        base_unit: sheetId === 31 ? 'square_meter' : 'unit',
        base_unit_label: sheetId === 31 ? 'Metro quadrado (m²)' : 'Unidade (un)',
        setup_batches: Number(quantity),
        totals: { total: fixture?.total ?? null, unit_cost: fixture?.unitCost ?? null },
      }
    },
    searchMaterials: async () => ({ data: [], meta: { total: 0 } }),
    ...options.overrides,
  }

  return { deps, calls }
}

test('04B: "ficha mu" pergunta e NUNCA responde o custo do ACM', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha mu?', deps)

  assert.equal(reply.intent, 'sheets.cost')
  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /Não tenho certeza de qual ficha é "mu"/)
  // A pista fundamentada é citada para a pessoa reconhecer o nome...
  assert.match(reply.text, /HML04B-LUM-407447/)
  // ...mas o acidente de substring (`mu` ⊂ "comunicação") não vira candidata.
  assert.ok(!reply.text.includes('HML04B-ACM-407447'), reply.text)
  assert.ok(!/R\$/.test(reply.text), reply.text)
  assert.match(reply.source, /identificação incerta \(fragment\)/)
  // A busca real devolveu 1 registro (o ACM) e mesmo assim nada foi calculado.
  assert.deepEqual(calls.searchSheets, ['mu'])
  assert.deepEqual(calls.findSheet, [])
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: "ficha lum" (3 lotes) responde R$ 1.369,68 sem aviso de interpretação', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha lum?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^A ficha HML04B-LUM-407447, versão 1, custa R\$ 1\.369,68 para 3 lotes/)
  assert.ok(!reply.text.includes('Interpretei'), reply.text)
  // Palavra inteira do código resolve sem varrer o acervo (1 requisição só).
  assert.equal(calls.listActiveSheets, 0)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '3' }])
})

test('04B: "ficha lmu" (2 lotes) chega ao LUM e anuncia a interpretação', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha lmu?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "lmu" como HML04B-LUM-407447 \(Letreiro luminoso em LED 407447\)\./)
  assert.match(reply.text, /R\$ 913,12/)
  assert.match(reply.source, /interpretação "lmu" → HML04B-LUM-407447/)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '2' }])
})

test('04B: "ficha mll" (2 lotes) também é interpretação segura do LUM', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha mll?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^Interpretei "mll" como HML04B-LUM-407447/)
  assert.match(reply.text, /R\$ 913,12/)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '2' }])
})

test('04B: "ficha acm" (3 lotes) continua respondendo o ACM — 5 candidatos, 1 evidência', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha acm?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^A ficha HML04B-ACM-407447, versão 1, custa R\$ 908,34 para 3 lotes/)
  assert.ok(!reply.text.includes('Interpretei'), reply.text)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 31, versionId: 36, quantity: '3' }])
})

test('04B: "ficha r13f42" (2 lotes) pergunta qual das três da série', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha r13f42?', deps)

  assert.equal(reply.status, 'needs_refinement')
  // A API devolve 4 (a série `-MOD` está em rascunho); a pergunta cita as 3 ativas.
  assert.match(reply.text, /Encontrei 3 fichas para "r13f42"/)
  assert.match(reply.text, /HML-R13F42-MOA/)
  assert.match(reply.text, /HML-R13F42-MOC/)
  assert.ok(!reply.text.includes('HML-R13F42-MOD'), 'rascunho não entra na pergunta')
  assert.ok(!/R\$/.test(reply.text), reply.text)
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: "ficha 555999" (2 lotes) segue pedindo o código, sem inventar ficha', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha 555999?', deps)

  assert.equal(reply.status, 'not_found')
  assert.match(reply.text, /Não encontrei ficha técnica para "555999"/)
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: "ficha mo" (2 lotes) para nas três MO-* em vez de escolher uma', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha mo?', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /HML-R13F42-MOA/)
  assert.match(reply.text, /HML-R13F42-MOB/)
  assert.match(reply.text, /HML-R13F42-MOC/)
  assert.ok(!/R\$/.test(reply.text), reply.text)
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: "ficha ac" sugere o ACM como pista, mas não calcula nada', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha ac?', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /Não tenho certeza de qual ficha é "ac"/)
  assert.match(reply.text, /poderia ser HML04B-ACM-407447/)
  assert.ok(!/R\$/.test(reply.text), reply.text)
  assert.deepEqual(calls.findSheet, [])
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: prefixo comum "hml04b" vale para 5 fichas — pergunta', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha hml04b?', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /Encontrei 5 fichas/)
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: termo curto sem pista nenhuma pede o código completo', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 2 lotes da ficha zz?', deps)

  assert.equal(reply.status, 'needs_refinement')
  assert.match(reply.text, /"zz" é curto demais/)
  assert.match(reply.text, /Repita o código completo/)
  assert.deepEqual(calls.sheetCost, [])
})

test('04B: "ficha led" responde o LUM porque LED é palavra do nome (não substring)', async () => {
  const { deps, calls } = createLiveDeps()

  const reply = await runSuperAgentQuestion('Qual o custo de 1 lote da ficha led?', deps)

  assert.equal(reply.status, 'answered')
  assert.match(reply.text, /^A ficha HML04B-LUM-407447, versão 1, custa R\$ 456,56/)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '1' }])
})

/* -------------------------------------------------------------------------
 * Política de confiança isolada (sem HTTP): as três faixas e a margem
 * ---------------------------------------------------------------------- */

test('04B: as três faixas de confiança sobre o acervo real', () => {
  const resolve = (term) => {
    const resolution = resolveSpokenSheetReference(term, LIVE_CATALOG)

    return {
      confidence: resolution.confidence,
      uncertain: resolution.uncertain,
      code: resolution.sheet?.code ?? null,
      alternatives: resolution.alternatives.map((sheet) => sheet.code),
    }
  }

  // Termo curto com pista de continência: pergunta (nunca responde).
  assert.deepEqual(resolve('mu'), {
    confidence: 'uncertain',
    uncertain: 'fragment',
    code: null,
    alternatives: ['HML04B-LUM-407447'],
  })

  // `mo` não é palavra do código, mas cobre `moa`/`mob`/`moc`: pergunta.
  assert.deepEqual(resolve('mo'), {
    confidence: 'uncertain',
    uncertain: 'fragment',
    code: null,
    alternatives: ['HML-R13F42-MOA', 'HML-R13F42-MOB', 'HML-R13F42-MOC'],
  })

  // Palavra inteira do código: responde sem aviso.
  assert.deepEqual(resolve('lum'), {
    confidence: 'exact',
    uncertain: null,
    code: 'HML04B-LUM-407447',
    alternatives: [],
  })

  assert.deepEqual(resolve('acm'), {
    confidence: 'exact',
    uncertain: null,
    code: 'HML04B-ACM-407447',
    alternatives: [],
  })

  // Variantes com evidência distintiva: interpretação anunciada.
  assert.equal(resolve('lmu').confidence, 'interpretation')
  assert.equal(resolve('lmu').code, 'HML04B-LUM-407447')
  assert.equal(resolve('mll').confidence, 'interpretation')
  assert.equal(resolve('mll').code, 'HML04B-LUM-407447')

  // Trecho compartilhado: pergunta, sem escolher.
  assert.deepEqual(resolve('r13f42'), {
    confidence: 'uncertain',
    uncertain: 'competitors',
    code: null,
    alternatives: ['HML-R13F42-MOA', 'HML-R13F42-MOB', 'HML-R13F42-MOC'],
  })
  assert.equal(resolve('hml04b').alternatives.length, 3) // teto de exibição (SUPER_AGENT_MAX_MATCHES)
  assert.equal(resolve('hml04b').confidence, 'uncertain')

  // Nada no acervo: nem sugestão.
  assert.deepEqual(resolve('555999'), {
    confidence: 'none',
    uncertain: null,
    code: null,
    alternatives: [],
  })
})

test('04B: concorrente dentro da margem converte interpretação em pergunta', () => {
  const LUX = {
    id: 90,
    code: 'HML04B-LUX-900001',
    name: 'Letreiro lux',
    status: 'active',
    catalog_item_code: '900001',
    notes: null,
  }

  // Só o LUM no acervo: a troca de letras é interpretação segura.
  const alone = resolveSpokenSheetReference('lmu', [LIVE_CATALOG.find((s) => s.id === 32)])

  assert.equal(alone.confidence, 'interpretation')
  assert.equal(alone.sheet?.code, 'HML04B-LUM-407447')

  // Com um concorrente a 0,6 (0,9 - 0,6 = 0,3 < margem 0,35) a resposta é pergunta.
  const contested = resolveSpokenSheetReference('lmu', [
    LIVE_CATALOG.find((s) => s.id === 32),
    LUX,
  ])

  assert.equal(contested.confidence, 'uncertain')
  assert.equal(contested.uncertain, 'competitors')
  assert.equal(contested.sheet, null)
  assert.deepEqual(
    contested.alternatives.map((sheet) => sheet.code),
    ['HML04B-LUM-407447', 'HML04B-LUX-900001'],
  )
})

test('04B: evidência por palavra inteira — o `LIKE %mu%` não identifica', () => {
  const acm = LIVE_CATALOG.find((sheet) => sheet.id === 31)
  const lum = LIVE_CATALOG.find((sheet) => sheet.id === 32)

  // "co-MU-nicacao": acidente de substring ordena, mas não responde.
  assert.deepEqual(scoreSheetTermEvidence('mu', acm), {
    kind: 'substring',
    score: 2,
    decisive: false,
  })

  assert.deepEqual(scoreSheetTermEvidence('lum', lum), { kind: 'code', score: 3, decisive: true })
  assert.deepEqual(scoreSheetTermEvidence('acm', acm), { kind: 'code', score: 3, decisive: true })
  assert.deepEqual(scoreSheetTermEvidence('comunicacao', acm), {
    kind: 'word',
    score: 2.5,
    decisive: true,
  })
  assert.deepEqual(scoreSheetTermEvidence('HML04B-LUM-407447', lum), {
    kind: 'code',
    score: 4,
    decisive: true,
  })
  assert.deepEqual(scoreSheetTermEvidence('zz', acm), { kind: 'none', score: 0, decisive: false })
})

test('04B: perguntas simultâneas não compartilham decisão (mu pergunta, lum responde)', async () => {
  const { deps, calls } = createLiveDeps()

  const [ambiguous, answered] = await Promise.all([
    runSuperAgentQuestion('Qual o custo de 3 lotes da ficha mu?', deps),
    runSuperAgentQuestion('Qual o custo de 3 lotes da ficha lum?', deps),
  ])

  assert.equal(ambiguous.status, 'needs_refinement')
  assert.ok(!/R\$/.test(ambiguous.text), ambiguous.text)
  assert.equal(answered.status, 'answered')
  assert.match(answered.text, /R\$ 1\.369,68/)
  assert.deepEqual(calls.sheetCost, [{ sheetId: 32, versionId: 37, quantity: '3' }])
})

test('04B: repetir a mesma pergunta curta devolve a mesma resposta e nenhum cálculo', async () => {
  const { deps, calls } = createLiveDeps()

  const first = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha mu?', deps)
  const second = await runSuperAgentQuestion('Qual o custo de 3 lotes da ficha mu?', deps)

  assert.equal(first.text, second.text)
  assert.equal(first.source, second.source)
  assert.equal(first.status, 'needs_refinement')
  assert.deepEqual(calls.sheetCost, [])
  assert.deepEqual(calls.findSheet, [])
})

