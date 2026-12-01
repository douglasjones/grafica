/**
 * GRAF-IA-DEMO-04 — testes da camada de voz do Super Agente.
 *
 * Rodam em Node puro (`node --test`), sem dependência nova: `lib/superAgentVoice.ts`
 * não importa React nem os serviços (só toca `window` dentro das funções), e o
 * Node 22 lê o arquivo TypeScript diretamente.
 *
 * O que se prova aqui é o que é determinístico e já apareceu na demonstração:
 *  - a escolha da voz não pode cair em voz de novidade do macOS (`Eddy`);
 *  - o texto falado precisa sair legível para o alto-falante (`R$ 1.369,68` por
 *    extenso) sem alterar o texto exibido na tela;
 *  - o rótulo do gatilho anuncia o que o painel faz.
 *
 * A fala real (áudio, `speechSynthesis`, interrupção) é provada no roteiro CDP,
 * em navegador de verdade.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { SUPER_AGENT_STATUS_LABEL } from '../lib/superAgent.ts'
import { buildSheetCostReply } from '../lib/superAgentDemo.ts'
import {
  SUPER_AGENT_NOVELTY_VOICES,
  SUPER_AGENT_PREFERRED_VOICES,
  SUPER_AGENT_SPEECH_ERROR_MESSAGE,
  SUPER_AGENT_SPEECH_TIMEOUT_MESSAGE,
  brazilianMoneyInWords,
  cancelSpeech,
  classifyVoiceQuality,
  isBrazilianVoice,
  numberToPortugueseWords,
  pickPortugueseVoice,
  prepareSuperAgentSpeechText,
  resolveSpeechVoice,
  scorePortugueseVoice,
  speakPortuguese,
  speechLangForVoice,
} from '../lib/superAgentVoice.ts'

/* -------------------------------------------------------------------------
 * Fixtures: vozes reais do Chrome no macOS (recorte do dump de `getVoices()`)
 * ---------------------------------------------------------------------- */

const voice = (name, lang, localService = true) => ({ name, lang, localService, default: false })

/** As oito vozes de novidade vêm primeiro, ordenadas por nome. */
const MACOS_VOICES = [
  voice('Eddy', 'pt-BR'),
  voice('Flo', 'pt-BR'),
  voice('Grandma', 'pt-BR'),
  voice('Grandpa', 'pt-BR'),
  voice('Google português do Brasil', 'pt-BR', false),
  voice('Luciana', 'pt_BR'),
  voice('Reed', 'pt-BR'),
  voice('Rocko', 'pt-BR'),
  voice('Sandy', 'pt-BR'),
  voice('Shelley', 'pt-BR'),
  voice('Joana', 'pt-PT'),
]

/** Como era antes do GRAF-IA-DEMO-04: a primeira `pt-BR` da lista. */
const legacyPick = (voices) =>
  voices
    .filter((item) => item.lang.toLowerCase().startsWith('pt'))
    .find((item) => item.lang.toLowerCase() === 'pt-br')

/* -------------------------------------------------------------------------
 * Escolha da voz
 * ---------------------------------------------------------------------- */

test('a escolha antiga caía em voz de novidade; a nova escolhe Luciana', () => {
  assert.equal(legacyPick(MACOS_VOICES).name, 'Eddy')
  assert.equal(pickPortugueseVoice(MACOS_VOICES).name, 'Luciana')
})

test('sem a voz local, a voz de nuvem do Google vence as de novidade', () => {
  const withoutLuciana = MACOS_VOICES.filter((item) => item.name !== 'Luciana')

  assert.equal(pickPortugueseVoice(withoutLuciana).name, 'Google português do Brasil')
})

test('vozes de novidade só são usadas quando não há outra opção', () => {
  const onlyNovelty = MACOS_VOICES.filter((item) => SUPER_AGENT_NOVELTY_VOICES.includes(item.name))
  const picked = pickPortugueseVoice(onlyNovelty)

  assert.ok(picked)
  assert.equal(picked.lang.toUpperCase(), 'PT-BR')
  assert.ok(SUPER_AGENT_NOVELTY_VOICES.includes(picked.name))
})

test('português de Portugal entra como última opção, não como nulo', () => {
  const onlyPtPt = MACOS_VOICES.filter((item) => item.lang === 'pt-PT')

  assert.equal(pickPortugueseVoice(onlyPtPt).name, 'Joana')
})

test('sem voz portuguesa devolve null (o navegador usa a voz padrão)', () => {
  assert.equal(pickPortugueseVoice([voice('Daniel', 'en-GB'), voice('Samantha', 'en-US')]), null)
  assert.equal(pickPortugueseVoice([]), null)
  assert.equal(pickPortugueseVoice(undefined), null)
})

test('`pt_BR` e `pt-BR` são tratados como o mesmo idioma', () => {
  assert.equal(
    scorePortugueseVoice(voice('Luciana', 'pt_BR')),
    scorePortugueseVoice(voice('Luciana', 'pt-BR')),
  )
})

test('a ordem de preferência declarada é respeitada', () => {
  const ordered = SUPER_AGENT_PREFERRED_VOICES.map((name) => voice(name, 'pt-BR'))
  const scores = ordered.map((item) => scorePortugueseVoice(item))

  for (let index = 1; index < scores.length; index += 1) {
    assert.ok(scores[index] < scores[index - 1], `posição ${index} deveria pontuar menos`)
  }

  assert.equal(pickPortugueseVoice(ordered).name, SUPER_AGENT_PREFERRED_VOICES[0])
})

test('voz de novidade pontua abaixo de qualquer voz de qualidade', () => {
  const novelty = scorePortugueseVoice(voice('Grandma', 'pt-BR'))

  assert.ok(novelty < scorePortugueseVoice(voice('Voz Desconhecida', 'pt-BR')))
  assert.ok(novelty < scorePortugueseVoice(voice('Luciana', 'pt-BR')))
})

/* -------------------------------------------------------------------------
 * Números e dinheiro por extenso
 * ---------------------------------------------------------------------- */

test('números cardinais em português do Brasil', () => {
  const cases = [
    [0, 'zero'],
    [1, 'um'],
    [19, 'dezenove'],
    [20, 'vinte'],
    [21, 'vinte e um'],
    [100, 'cem'],
    [101, 'cento e um'],
    [187, 'cento e oitenta e sete'],
    [456, 'quatrocentos e cinquenta e seis'],
    [1000, 'mil'],
    [1100, 'mil cem'],
    [1234, 'mil duzentos e trinta e quatro'],
    [1369, 'mil trezentos e sessenta e nove'],
    [2000, 'dois mil'],
    [2500, 'dois mil quinhentos'],
    [100000, 'cem mil'],
    [1000000, 'um milhão'],
    [2000000, 'dois milhões'],
  ]

  for (const [value, expected] of cases) {
    assert.equal(numberToPortugueseWords(value), expected, `número ${value}`)
  }
})

test('valor monetário por extenso, com centavos e singular', () => {
  const cases = [
    [[1369, 68], 'mil trezentos e sessenta e nove reais e sessenta e oito centavos'],
    [[456, 56], 'quatrocentos e cinquenta e seis reais e cinquenta e seis centavos'],
    [[187, 45], 'cento e oitenta e sete reais e quarenta e cinco centavos'],
    [[1094, 50], 'mil e noventa e quatro reais e cinquenta centavos'],
    [[2500, 0], 'dois mil quinhentos reais'],
    [[1, 0], 'um real'],
    [[0, 5], 'cinco centavos'],
    [[0, 0], 'zero reais'],
    [[1000000, 0], 'um milhão de reais'],
  ]

  for (const [[reais, cents], expected] of cases) {
    assert.equal(brazilianMoneyInWords(reais, cents), expected, `valor ${reais},${cents}`)
  }
})

/* -------------------------------------------------------------------------
 * Preparação do texto falado
 * ---------------------------------------------------------------------- */

test('texto vazio não vira fala', () => {
  assert.equal(prepareSuperAgentSpeechText(''), '')
  assert.equal(prepareSuperAgentSpeechText('   '), '')
  assert.equal(prepareSuperAgentSpeechText(null), '')
  assert.equal(prepareSuperAgentSpeechText(undefined), '')
})

test('Q2: dinheiro por extenso, travessão em vírgula, código sem hífen', () => {
  const spoken = prepareSuperAgentSpeechText(
    'A ficha HML04B-LUM-407447, versão 1, custa R$ 1.369,68 para 3 lotes — R$ 456,56 por lote.',
  )

  assert.equal(
    spoken,
    'A ficha HML04B LUM 407447, versão 1, custa mil trezentos e sessenta e nove reais e ' +
      'sessenta e oito centavos para 3 lotes, quatrocentos e cinquenta e seis reais e ' +
      'cinquenta e seis centavos por lote.',
  )
})

test('Q4: unidade entre parênteses curtos sai, nome do material fica', () => {
  const spoken = prepareSuperAgentSpeechText(
    'Placa ACM 3mm está a R$ 187,45 por Metro quadrado (m²).',
  )

  assert.equal(
    spoken,
    'Placa ACM 3mm está a cento e oitenta e sete reais e quarenta e cinco centavos por Metro quadrado.',
  )
})

test('Q1: lista de códigos perde hífen e mantém a pontuação', () => {
  const spoken = prepareSuperAgentSpeechText(
    'São 5 fichas técnicas ativas: HML04B-ACM-407447, HML04B-LUM-407447 e HML04B-LUM-408001.',
  )

  assert.equal(
    spoken,
    'São 5 fichas técnicas ativas: HML04B ACM 407447, HML04B LUM 407447 e HML04B LUM 408001.',
  )
})

test('desambiguação: aspas saem e o nome entre parênteses longos fica', () => {
  const spoken = prepareSuperAgentSpeechText(
    'Encontrei 2 fichas para "407447": HML04B-LUM-407447 (Letreiro luminoso em LED). Qual delas você quer?',
  )

  assert.equal(
    spoken,
    'Encontrei 2 fichas para 407447: HML04B LUM 407447 (Letreiro luminoso em LED). Qual delas você quer?',
  )
})

test('texto sem nada a preparar sai intacto', () => {
  const plain = 'Nenhuma ficha técnica está ativa nesta empresa agora.'

  assert.equal(prepareSuperAgentSpeechText(plain), plain)
})

test('palavra com hífen sem dígito não é mexida', () => {
  assert.equal(prepareSuperAgentSpeechText('Recurso guarda-chuva.'), 'Recurso guarda-chuva.')
})

test('a preparação é idempotente', () => {
  const samples = [
    'A ficha HML04B-LUM-407447, versão 1, custa R$ 1.369,68 para 3 lotes — R$ 456,56 por lote.',
    'Placa ACM 3mm está a R$ 187,45 por Metro quadrado (m²).',
    'O lote base é 1.000 unit.',
  ]

  for (const sample of samples) {
    const once = prepareSuperAgentSpeechText(sample)

    assert.equal(prepareSuperAgentSpeechText(once), once, sample)
  }
})

test('nada que a voz leria errado sobra no texto falado', () => {
  const samples = [
    'A ficha HML04B-LUM-407447, versão 1, custa R$ 1.369,68 para 3 lotes — R$ 456,56 por lote.',
    'São 5 fichas técnicas ativas: HML04B-ACM-407447, HML04B-LUM-407447 e HML04B-LUM-408001.',
    'Placa ACM 3mm está a R$ 187,45 por Metro quadrado (m²).',
  ]

  for (const sample of samples) {
    const spoken = prepareSuperAgentSpeechText(sample)

    assert.ok(!spoken.includes('R$'), `R$ sobrou em: ${spoken}`)
    assert.ok(!spoken.includes('—'), `travessão sobrou em: ${spoken}`)
    assert.ok(!spoken.includes('"'), `aspas sobraram em: ${spoken}`)
    assert.ok(!/[\p{L}\p{N}]-[\p{L}\p{N}]/u.test(spoken), `hífen de código sobrou em: ${spoken}`)
  }
})

/* -------------------------------------------------------------------------
 * Contrato com o texto exibido (só a fala muda)
 * ---------------------------------------------------------------------- */

test('a resposta exibida continua com R$; só o campo falado muda', () => {
  const reply = buildSheetCostReply({
    sheet: { id: 32, code: 'HML04B-LUM-407447' },
    versionId: 37,
    quantityUnit: 'lote',
    cost: {
      version: 1,
      quantity: '3.0000',
      base_quantity: '1.0000',
      base_unit: 'unit',
      base_unit_label: 'Unidade (un)',
      setup_batches: 3,
      totals: { total: '1369.6800', unit_cost: '456.560000' },
    },
  })

  assert.match(reply.text, /R\$ 1\.369,68/)
  assert.match(reply.text, /—/)

  const spoken = prepareSuperAgentSpeechText(reply.speech)

  assert.ok(!spoken.includes('R$'))
  assert.match(spoken, /mil trezentos e sessenta e nove reais e sessenta e oito centavos/)
})

test('o gatilho anuncia demonstração, não promessa futura', () => {
  assert.equal(SUPER_AGENT_STATUS_LABEL, 'Demonstração')
})

/* -------------------------------------------------------------------------
 * Idioma declarado e qualidade da voz (GRAF-IA-DEMO-04A)
 * ---------------------------------------------------------------------- */

test('o idioma declarado na fala nunca sai de português', () => {
  assert.equal(speechLangForVoice(null), 'pt-BR')
  assert.equal(speechLangForVoice(voice('Luciana', 'pt_BR')), 'pt-BR')
  assert.equal(speechLangForVoice(voice('Joana', 'pt-PT')), 'pt-PT')
  assert.equal(speechLangForVoice(voice('Daniel', 'en-GB')), 'pt-BR')
})

test('só pt-BR/pt_BR conta como voz brasileira', () => {
  assert.equal(isBrazilianVoice(voice('Luciana', 'pt_BR')), true)
  assert.equal(isBrazilianVoice(voice('Joana', 'pt-PT')), false)
  assert.equal(isBrazilianVoice(voice('Daniel', 'en-GB')), false)
  assert.equal(isBrazilianVoice(null), false)
})

test('a qualidade da voz escolhida é declarada para a homologação', () => {
  assert.equal(classifyVoiceQuality(null), 'none')
  assert.equal(classifyVoiceQuality(voice('Luciana', 'pt-BR')), 'preferred')
  assert.equal(classifyVoiceQuality(voice('Eddy', 'pt-BR')), 'novelty')
  assert.equal(classifyVoiceQuality(voice('Ana', 'pt-BR')), 'brazilian')
})

/* -------------------------------------------------------------------------
 * Fala real com `speechSynthesis` falso (GRAF-IA-DEMO-04A)
 *
 * O roteiro CDP prova o áudio num Chrome de verdade. Aqui se prova a
 * **sequência** que travava no macOS: `getVoices()` vazio na primeira leitura e
 * `cancel()` + `speak()` no mesmo ciclo (utterance aceita, sem `start` e sem
 * `error`). Nada de áudio: só a ordem das chamadas e os eventos entregues.
 * ---------------------------------------------------------------------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const flushMicrotasks = async (times = 4) => {
  for (let index = 0; index < times; index += 1) await Promise.resolve()
}

const waitFor = async (predicate, timeoutMs = 1500) => {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    if (predicate()) return true
    await sleep(5)
  }

  return predicate()
}

/** `window` mínimo com síntese controlável: sem áudio, tudo observável. */
const installSpeechWindow = (initialVoices) => {
  const listeners = new Set()

  const synth = {
    voices: [...initialVoices],
    speaking: false,
    pending: false,
    paused: false,
    cancelCount: 0,
    resumeCount: 0,
    spoken: [],
    getVoices: () => synth.voices,
    addEventListener: (type, handler) => {
      if (type === 'voiceschanged') listeners.add(handler)
    },
    removeEventListener: (type, handler) => {
      if (type === 'voiceschanged') listeners.delete(handler)
    },
    cancel: () => {
      synth.cancelCount += 1
      synth.speaking = false
      synth.pending = false
    },
    resume: () => {
      synth.resumeCount += 1
      synth.paused = false
    },
    speak: (utterance) => {
      synth.spoken.push(utterance)
      synth.speaking = true
    },
    voiceschangedListeners: () => listeners.size,
    setVoices: (next) => {
      synth.voices = next

      for (const listener of [...listeners]) listener({ type: 'voiceschanged' })
    },
  }

  class FakeUtterance {
    constructor(text) {
      this.text = text
      this.lang = ''
      this.voice = null
      this.rate = 1
      this.pitch = 1
      this.volume = 1
      this.onstart = null
      this.onend = null
      this.onerror = null
    }
  }

  globalThis.window = {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: FakeUtterance,
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (timer) => clearTimeout(timer),
    addEventListener: () => {},
    isSecureContext: true,
  }

  return {
    synth,
    restore: () => {
      delete globalThis.window
    },
  }
}

const waitForUtterance = async (synth, count, timeoutMs = 1500) => {
  const reached = await waitFor(() => synth.spoken.length >= count, timeoutMs)

  assert.ok(reached, `o navegador recebeu ${synth.spoken.length} fala(s); esperava ${count}`)

  return synth.spoken[count - 1]
}

test('a voz tardia do macOS é encontrada: a resolução espera voiceschanged', async () => {
  const fake = installSpeechWindow([])

  try {
    const pending = resolveSpeechVoice(1500)
    const listening = await waitFor(() => fake.synth.voiceschangedListeners() > 0, 500)

    assert.ok(listening, 'a resolução precisava escutar voiceschanged')

    fake.synth.setVoices(MACOS_VOICES)

    const resolution = await pending

    assert.equal(resolution.waited, true)
    assert.equal(resolution.voice.name, 'Luciana')
    assert.ok(resolution.reads >= 2, `leituras: ${resolution.reads}`)
  } finally {
    fake.restore()
  }
})

test('sem voz portuguesa a resolução devolve null, mas a fala continua em pt-BR', async () => {
  const fake = installSpeechWindow([voice('Daniel', 'en-GB')])

  try {
    const resolution = await resolveSpeechVoice(60)

    assert.equal(resolution.voice, null)
    assert.equal(resolution.waited, true)
    assert.equal(speechLangForVoice(resolution.voice), 'pt-BR')
  } finally {
    fake.restore()
  }
})

test('a primeira resposta fala na voz brasileira mesmo com getVoices() vazio', async () => {
  const fake = installSpeechWindow([])

  try {
    const events = []
    const pending = speakPortuguese('A ficha LUM custa mil trezentos e sessenta e nove reais.', {
      onStart: () => events.push('start'),
      onEnd: () => events.push('end'),
      onError: (message) => events.push(`erro: ${message}`),
    })

    await waitFor(() => fake.synth.voiceschangedListeners() > 0, 500)
    fake.synth.setVoices(MACOS_VOICES)

    const utterance = await waitForUtterance(fake.synth, 1)

    assert.equal(utterance.lang, 'pt-BR')
    assert.equal(utterance.voice.name, 'Luciana')

    utterance.onstart()
    utterance.onend()

    const handle = await pending

    assert.ok(handle, 'a fala precisa devolver o identificador de interrupção')
    assert.deepEqual(events, ['start', 'end'])
    assert.equal(fake.synth.spoken.length, 1)
  } finally {
    fake.restore()
  }
})

test('a fila é drenada antes do novo speak (cancel + speak no mesmo ciclo travava)', async () => {
  const fake = installSpeechWindow(MACOS_VOICES)

  try {
    // Chrome em pleno falatório: `cancel()` demora a refletir no estado.
    fake.synth.speaking = true
    fake.synth.cancel = () => {
      fake.synth.cancelCount += 1

      setTimeout(() => {
        fake.synth.speaking = false
      }, 80)
    }

    const pending = speakPortuguese('Segunda resposta.')

    await sleep(30)

    assert.equal(fake.synth.cancelCount, 1, 'a fala anterior precisava ser cancelada')
    assert.equal(fake.synth.spoken.length, 0, 'falou antes de a fila esvaziar')

    const utterance = await waitForUtterance(fake.synth, 1)

    assert.equal(utterance.voice.name, 'Luciana')

    utterance.onstart()
    utterance.onend()

    await pending
  } finally {
    fake.restore()
  }
})

test('fechar o painel antes da voz chegar não deixa fala fantasma', async () => {
  const fake = installSpeechWindow([])

  try {
    const pending = speakPortuguese('Não deve ser falado.')

    await waitFor(() => fake.synth.voiceschangedListeners() > 0, 500)

    cancelSpeech()
    fake.synth.setVoices(MACOS_VOICES)

    const handle = await pending

    assert.ok(handle)
    assert.equal(fake.synth.spoken.length, 0)
  } finally {
    fake.restore()
  }
})

test('uma fala nova interrompe a anterior sem herdar o estado travado', async () => {
  const fake = installSpeechWindow(MACOS_VOICES)

  try {
    const firstEvents = []
    const secondEvents = []

    const firstPending = speakPortuguese('Primeira resposta, mais longa que a segunda.', {
      onStart: () => firstEvents.push('start'),
      onEnd: () => firstEvents.push('end'),
      onError: (message) => firstEvents.push(`erro: ${message}`),
    })

    const firstUtterance = await waitForUtterance(fake.synth, 1)

    firstUtterance.onstart()

    const secondPending = speakPortuguese('Segunda resposta.', {
      onStart: () => secondEvents.push('start'),
      onEnd: () => secondEvents.push('end'),
    })

    const secondUtterance = await waitForUtterance(fake.synth, 2)

    assert.ok(fake.synth.cancelCount >= 1, 'a fala anterior ficou na fila')
    assert.equal(secondUtterance.lang, 'pt-BR')
    assert.equal(secondUtterance.voice.name, 'Luciana')

    secondUtterance.onstart()
    secondUtterance.onend()
    // A primeira utterance só termina agora: já não é dona do painel.
    firstUtterance.onend()

    const [firstHandle, secondHandle] = await Promise.all([firstPending, secondPending])

    assert.ok(firstHandle && secondHandle)
    // A fala interrompida não anuncia fim: quem manda no painel é a mais nova.
    assert.deepEqual(firstEvents, ['start'])
    assert.deepEqual(secondEvents, ['start', 'end'])
    assert.equal(fake.synth.spoken.length, 2)
  } finally {
    fake.restore()
  }
})

test('erro do navegador vira mensagem honesta no painel', async () => {
  const fake = installSpeechWindow(MACOS_VOICES)

  try {
    const errors = []
    const pending = speakPortuguese('Resposta.', { onError: (message) => errors.push(message) })

    const utterance = await waitForUtterance(fake.synth, 1)

    utterance.onerror()
    await pending

    assert.deepEqual(errors, [SUPER_AGENT_SPEECH_ERROR_MESSAGE])
  } finally {
    fake.restore()
  }
})

test(
  'utterance aceita e nunca iniciada é retentada uma vez e depois avisa o painel',
  { timeout: 20000 },
  async () => {
    const fake = installSpeechWindow(MACOS_VOICES)

    try {
      const errors = []
      const pending = speakPortuguese('Resposta que o Chrome engole.', {
        onError: (message) => errors.push(message),
      })

      // Nenhum `start`: é exatamente o travamento visto na demonstração.
      await waitForUtterance(fake.synth, 1)

      const handle = await pending

      assert.ok(handle)
      assert.equal(fake.synth.spoken.length, 2, 'deveria haver uma nova tentativa')
      assert.ok(fake.synth.cancelCount >= 2, 'a fila precisava ser limpa antes de cada tentativa')
      assert.deepEqual(errors, [SUPER_AGENT_SPEECH_TIMEOUT_MESSAGE])
    } finally {
      fake.restore()
    }
  },
)

