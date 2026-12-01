/**
 * GRAF-IA-DEMO-02 → GRAF-IA-DEMO-04 — camada de voz do assistente (Web Speech API).
 *
 * Só usa o que o navegador oferece: `SpeechRecognition`
 * (`webkitSpeechRecognition` no Chrome) para ouvir e `speechSynthesis` para
 * falar. Não há serviço externo, chave de API nem áudio gravado/enviado pelo
 * produto: o áudio é consumido pelo próprio navegador.
 *
 * Este módulo não decide nada de negócio — ele apenas:
 *  - detecta suporte (o assistente continua utilizável por texto quando não há);
 *  - cria o reconhecedor em `pt-BR` e devolve um identificador abortável;
 *  - **escolhe a melhor voz portuguesa disponível** (GRAF-IA-DEMO-04): antes
 *    bastava ser a primeira `pt-BR` da lista, o que elegia vozes de novidade
 *    do macOS (`Eddy`, `Flo`, `Grandma`…). Agora a escolha é por qualidade
 *    conhecida, com as vozes de novidade no fim da fila;
 *  - **prepara o texto destinado à fala** (GRAF-IA-DEMO-04): `R$ 1.369,68`
 *    vira `mil trezentos e sessenta e nove reais e sessenta e oito centavos`,
 *    sem tocar no texto exibido na tela;
 *  - traduz `SpeechRecognitionErrorCode` em frase pt-BR para a interface.
 */

/** Superfície mínima do `SpeechRecognition` usada aqui (não está no lib.dom). */
type SpeechRecognitionAlternativeLike = { transcript: string }

type SpeechRecognitionResultLike = {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: {
    length: number
    [index: number]: SpeechRecognitionResultLike
  }
}

type SpeechRecognitionErrorLike = { error?: string; message?: string }

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionCtorLike = new () => SpeechRecognitionLike

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionCtorLike
  webkitSpeechRecognition?: SpeechRecognitionCtorLike
  /** Declarado no lib.dom apenas no escopo global; aqui é lido do `window`. */
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance
}

const speechWindow = (): SpeechWindow | null =>
  typeof window === 'undefined' ? null : (window as SpeechWindow)

/** Idioma fixo da demo (§7.1). */
export const SUPER_AGENT_SPEECH_LANG = 'pt-BR'

export type SuperAgentRecognitionHandlers = {
  onStart?: () => void
  onResult?: (transcript: string) => void
  /** `message` já vem pronta para a interface; `code` é o código do navegador. */
  onError?: (message: string, code: string) => void
  onEnd?: () => void
}

export type SuperAgentRecognitionHandle = {
  /** `false` quando o navegador recusou iniciar (permissão/uso simultâneo). */
  start: () => boolean
  /** Encerra e entrega o que já foi ouvido. */
  stop: () => void
  /** Encerra descartando o resultado (usado no fechamento do painel). */
  abort: () => void
}

export type SuperAgentSpeechHandlers = {
  onStart?: () => void
  onEnd?: () => void
  onError?: (message: string) => void
}

export type SuperAgentSpeechHandle = { cancel: () => void }

export type SuperAgentVoiceAvailability = {
  /** `SpeechRecognition` / `webkitSpeechRecognition` disponível. */
  recognition: boolean
  /** `speechSynthesis` + `SpeechSynthesisUtterance` disponíveis. */
  synthesis: boolean
  /** Contexto seguro (https ou localhost) — exigido pelo microfone. */
  secureContext: boolean
  /** Nome da voz portuguesa escolhida; `null` quando o sistema não tem nenhuma. */
  portugueseVoice: string | null
  /** Qualidade da voz escolhida — `none` quando não há voz portuguesa. */
  portugueseVoiceQuality: SuperAgentVoiceQuality
}

/**
 * Qualidade da voz escolhida, para a interface e para a homologação:
 * `preferred` (voz de leitura conhecida), `brazilian` (outra `pt-BR`/`pt-PT`),
 * `novelty` (voz de efeito, só usada quando não há outra) ou `none`.
 */
export type SuperAgentVoiceQuality = 'preferred' | 'brazilian' | 'novelty' | 'none'

export const getSpeechRecognitionCtor = (): SpeechRecognitionCtorLike | null => {
  const target = speechWindow()

  if (!target) return null

  return target.SpeechRecognition ?? target.webkitSpeechRecognition ?? null
}

export const isSpeechRecognitionSupported = (): boolean => getSpeechRecognitionCtor() !== null

export const isSpeechSynthesisSupported = (): boolean => {
  const target = speechWindow()

  if (!target) return false

  return 'speechSynthesis' in target && typeof target.SpeechSynthesisUtterance === 'function'
}

export const isSecureContextAvailable = (): boolean => {
  const target = speechWindow()

  if (!target) return false

  return target.isSecureContext !== false
}

/** Tradução dos códigos de erro do reconhecedor para a interface. */
export const describeSpeechErrorCode = (code: string | null | undefined): string => {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'O navegador bloqueou o microfone. Autorize o acesso ao microfone e tente de novo, ou digite a pergunta.'
    case 'no-speech':
      return 'Não ouvi nada. Aproxime-se do microfone e fale de novo, ou digite a pergunta.'
    case 'audio-capture':
      return 'Nenhum microfone foi encontrado neste computador. Digite a pergunta.'
    case 'network':
      return 'O reconhecimento de voz precisa de conexão e ela falhou. Tente de novo ou digite a pergunta.'
    case 'language-not-supported':
      return 'Este navegador não reconhece português do Brasil. Digite a pergunta.'
    case 'service-unavailable':
      return 'O serviço de reconhecimento de voz do navegador está indisponível. Digite a pergunta.'
    case 'aborted':
      return 'Escuta cancelada.'
    default:
      return 'Não consegui ouvir a pergunta. Tente de novo ou digite no campo de texto.'
  }
}

/**
 * Cria o reconhecedor em `pt-BR`, uma fala por vez (`continuous = false`),
 * sem resultados parciais: a demo interpreta a frase final, não o rascunho.
 *
 * Devolve `null` quando o navegador não suporta — quem chama mostra o aviso e
 * mantém o campo de texto.
 */
export const createSpeechRecognition = (
  handlers: SuperAgentRecognitionHandlers = {},
): SuperAgentRecognitionHandle | null => {
  const RecognitionCtor = getSpeechRecognitionCtor()

  if (!RecognitionCtor) return null

  const recognition = new RecognitionCtor()

  recognition.lang = SUPER_AGENT_SPEECH_LANG
  recognition.continuous = false
  recognition.interimResults = false
  recognition.maxAlternatives = 1

  let active = false

  recognition.onstart = () => {
    handlers.onStart?.()
  }

  recognition.onresult = (event) => {
    let transcript = ''

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index]

      if (result && result.length > 0 && result[0]?.transcript) {
        transcript += result[0].transcript
      }
    }

    const trimmed = transcript.trim()

    if (trimmed !== '') handlers.onResult?.(trimmed)
  }

  recognition.onerror = (event) => {
    active = false

    const code = event?.error ?? 'unknown'

    // Cancelamento intencional (fechar painel, novo clique) não é erro.
    if (code === 'aborted') return

    handlers.onError?.(describeSpeechErrorCode(code), code)
  }

  recognition.onend = () => {
    active = false
    handlers.onEnd?.()
  }

  return {
    start: () => {
      if (active) return false

      try {
        recognition.start()
        active = true

        return true
      } catch {
        // `InvalidStateError` quando o navegador já está ouvindo.
        return false
      }
    },
    stop: () => {
      try {
        recognition.stop()
      } catch {
        // Ignora: encerrar um reconhecedor já parado não é erro de produto.
      }
    },
    abort: () => {
      active = false

      try {
        recognition.abort()
      } catch {
        // Idem.
      }
    },
  }
}

/** Cancela qualquer leitura em andamento (silencioso quando não há suporte). */
export const cancelSpeech = (): void => {
  if (!isSpeechSynthesisSupported()) return

  // Invalida a fala em curso: um `speakPortuguese` ainda aguardando a voz ou a
  // drenagem não inicia nada depois do fechamento do painel.
  speechGeneration += 1
  activeUtterance = null

  releaseSpeechSynthesis(window.speechSynthesis)
}


/**
 * Última lista de vozes lida do navegador.
 *
 * No macOS o Chrome entrega 19 vozes na primeira leitura e ~199 depois do
 * evento `voiceschanged`. Guardar a última lista evita reabrir a espera a cada
 * resposta falada — era um atraso perceptível entre a resposta escrita e o
 * início da fala.
 */
let voiceCache: SpeechSynthesisVoice[] = []

/**
 * Carrega as vozes do sistema. O Chrome entrega a lista de forma assíncrona
 * (`voiceschanged`), então esperamos o evento com um limite de tempo: sem voz
 * portuguesa o navegador usa a padrão, e a resposta continua sendo falada.
 */
export const loadSpeechVoices = (timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> => {
  if (!isSpeechSynthesisSupported()) return Promise.resolve([])

  const synth = window.speechSynthesis
  const available = synth.getVoices()

  if (available.length > 0) {
    voiceCache = available

    return Promise.resolve(available)
  }

  if (voiceCache.length > 0) return Promise.resolve(voiceCache)

  return new Promise((resolve) => {

    let settled = false

    const finish = () => {
      if (settled) return

      settled = true

      try {
        synth.removeEventListener('voiceschanged', finish)
      } catch {
        // Ignora.
      }

      const voices = synth.getVoices()

      if (voices.length > 0) voiceCache = voices

      resolve(voices)
    }

    try {
      synth.addEventListener('voiceschanged', finish)
    } catch {
      // Ignora: alguns navegadores não implementam o evento.
    }

    window.setTimeout(finish, timeoutMs)
  })
}

/* -------------------------------------------------------------------------
 * Escolha da voz (GRAF-IA-DEMO-04)
 *
 * O macOS expõe 10 vozes `pt-BR` ao Chrome; oito delas são vozes de novidade
 * (`Eddy`, `Flo`, `Grandma`, `Grandpa`, `Reed`, `Rocko`, `Sandy`, `Shelley`),
 * feitas para efeito cômico e impróprias para ler números. A escolha anterior
 * ("primeira voz `pt-BR` da lista") caía justamente em `Eddy`, porque o Chrome
 * ordena as vozes locais por nome.
 * ---------------------------------------------------------------------- */

/**
 * Vozes conhecidas por qualidade de leitura em português do Brasil, em ordem de
 * preferência. `Luciana` é a voz local do macOS (sem rede, sem atraso);
 * `Google português do Brasil` é a voz de nuvem do Chrome (mais fluida, mas
 * depende de conexão) e entra como segunda opção.
 */
export const SUPER_AGENT_PREFERRED_VOICES = [
  'Luciana',
  'Google português do Brasil',
  'Felipe',
  'Fernanda',
  'Microsoft Francisca',
  'Microsoft Antonio',
  'Microsoft Maria',
  'Microsoft Daniel',
] as const

/** Vozes de novidade/efeito: nunca são preferidas, só faladas em último caso. */
export const SUPER_AGENT_NOVELTY_VOICES = [
  'Albert',
  'Bad News',
  'Bahh',
  'Bells',
  'Boing',
  'Bubbles',
  'Cellos',
  'Deranged',
  'Eddy',
  'Flo',
  'Good News',
  'Grandma',
  'Grandpa',
  'Hysterical',
  'Jester',
  'Junior',
  'Kathy',
  'Organ',
  'Pipe Organ',
  'Ralph',
  'Reed',
  'Rocko',
  'Sandy',
  'Shelley',
  'Superstar',
  'Trinoids',
  'Whisper',
  'Wobble',
  'Zarvox',
] as const
/** `pt_BR` e `PT-br` são a mesma coisa para efeito de comparação. */
const normalizeVoiceLang = (voice: SpeechSynthesisVoice | null | undefined): string =>
  (voice?.lang ?? '').toLowerCase().replace(/_/g, '-')

const normalizeVoiceName = (voice: SpeechSynthesisVoice | null | undefined): string =>
  (voice?.name ?? '').trim().toLowerCase()

const isNoveltyVoice = (voice: SpeechSynthesisVoice): boolean => {
  const name = normalizeVoiceName(voice)

  return SUPER_AGENT_NOVELTY_VOICES.some((candidate) => name.startsWith(candidate.toLowerCase()))
}

/**
 * Pontuação de uma voz portuguesa (quanto maior, melhor); `-Infinity` para voz
 * que não é portuguesa. `rate`/`pitch` continuam neutros: a naturalidade vem da
 * escolha da voz e do texto preparado, não de mexer na prosódia.
 */
export const scorePortugueseVoice = (voice: SpeechSynthesisVoice): number => {
  const lang = normalizeVoiceLang(voice)
  const name = normalizeVoiceName(voice)

  if (!lang.startsWith('pt')) return Number.NEGATIVE_INFINITY

  let score = 0

  // `pt-BR` antes de `pt-PT`: o produto fala português do Brasil.
  if (lang === 'pt-br') score += 50
  else if (lang.startsWith('pt-br')) score += 40

  const preferred = SUPER_AGENT_PREFERRED_VOICES.findIndex((candidate) =>
    name.startsWith(candidate.toLowerCase()),
  )

  if (preferred >= 0) score += 100 - preferred

  if (isNoveltyVoice(voice)) score -= 200

  // Voz local não depende de rede: menos risco de atraso na demonstração.
  if (voice.localService) score += 5

  return score
}

/**
 * Melhor voz portuguesa disponível.
 *
 * Ordem efetiva no MacBook de demonstração: `Luciana` (local) →
 * `Google português do Brasil` (nuvem) → qualquer `pt-BR` que não seja de
 * novidade → voz de novidade (`Eddy`, `Flo`, …) → `pt-PT`.
 */
export const pickPortugueseVoice = (
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null => {
  const portuguese = (voices ?? []).filter((voice) =>
    normalizeVoiceLang(voice).startsWith('pt'),
  )

  if (portuguese.length === 0) return null

  let best: SpeechSynthesisVoice | null = null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const voice of portuguese) {
    const score = scorePortugueseVoice(voice)

    // `>` mantém a ordem do navegador em caso de empate.
    if (score > bestScore) {
      best = voice
      bestScore = score
    }
  }

  return best
}

/**
 * Classifica a voz escolhida. Serve para a interface declarar (e para a
 * homologação provar) que a fala não caiu em voz de novidade nem ficou sem voz.
 */
export const classifyVoiceQuality = (
  voice: SpeechSynthesisVoice | null | undefined,
): SuperAgentVoiceQuality => {
  if (!voice) return 'none'

  const name = normalizeVoiceName(voice)
  const preferred = SUPER_AGENT_PREFERRED_VOICES.some((candidate) =>
    name.startsWith(candidate.toLowerCase()),
  )

  if (preferred) return 'preferred'

  return isNoveltyVoice(voice) ? 'novelty' : 'brazilian'
}

/* -------------------------------------------------------------------------
 * Preparação do texto falado (GRAF-IA-DEMO-04)
 *
 * O texto exibido no log não muda: continua sendo a resposta formatada em pt-BR
 * (`R$ 1.369,68`). O que muda é o que vai para o alto-falante. Sem isso, cada
 * voz lia o símbolo `R$`, o ponto de milhar e a vírgula decimal de um jeito —
 * e o valor saía errado, truncado ou no meio de uma pausa estranha.
 * ---------------------------------------------------------------------- */

const UNIT_WORDS_PT = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove',
  'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete',
  'dezoito', 'dezenove',
]

const TENS_WORDS_PT = [
  '', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa',
]

const HUNDREDS_WORDS_PT = [
  '', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos',
  'setecentos', 'oitocentos', 'novecentos',
]

const belowHundredToWords = (value: number): string => {
  if (value < 20) return UNIT_WORDS_PT[value]

  const tens = TENS_WORDS_PT[Math.floor(value / 10)]
  const units = value % 10

  return units === 0 ? tens : `${tens} e ${UNIT_WORDS_PT[units]}`
}

const belowThousandToWords = (value: number): string => {
  if (value === 100) return 'cem'
  if (value < 100) return belowHundredToWords(value)

  const hundreds = HUNDREDS_WORDS_PT[Math.floor(value / 100)]
  const rest = value % 100

  return rest === 0 ? hundreds : `${hundreds} e ${belowHundredToWords(rest)}`
}

const SCALES_PT = [
  { size: 1_000_000_000, singular: 'bilhão', plural: 'bilhões' },
  { size: 1_000_000, singular: 'milhão', plural: 'milhões' },
  { size: 1_000, singular: 'mil', plural: 'mil' },
]

/** `1369` → `mil trezentos e sessenta e nove` (até 999 bilhões). */
export const numberToPortugueseWords = (value: number): string => {
  if (!Number.isFinite(value)) return ''

  const sign = value < 0 ? 'menos ' : ''
  const amount = Math.trunc(Math.abs(value))

  if (amount === 0) return `${sign}zero`

  // Acima do que a demonstração usa: devolve o número e o navegador decide.
  if (amount > 999_999_999_999) return `${sign}${amount}`

  const parts: string[] = []
  let rest = amount

  for (const scale of SCALES_PT) {
    if (rest < scale.size) continue

    const count = Math.floor(rest / scale.size)

    rest %= scale.size

    if (scale.size === 1_000) {
      parts.push(count === 1 ? 'mil' : `${belowThousandToWords(count)} mil`)
    } else {
      parts.push(
        count === 1 ? `um ${scale.singular}` : `${belowThousandToWords(count)} ${scale.plural}`,
      )
    }
  }

  if (rest > 0) {
    const tail = belowThousandToWords(rest)

    parts.push(rest < 100 && parts.length > 0 ? `e ${tail}` : tail)
  }

  return `${sign}${parts.join(' ')}`
}


/**
 * Valor monetário em palavras: `(1369, 68)` →
 * `mil trezentos e sessenta e nove reais e sessenta e oito centavos`.
 */
export const brazilianMoneyInWords = (reais: number, centavos: number): string => {
  const whole = Math.trunc(Math.abs(reais))
  const cents = Math.trunc(Math.abs(centavos))
  const parts: string[] = []

  if (whole > 0) {
    const words = numberToPortugueseWords(whole)
    // `um milhão de reais`, mas `mil e duzentos reais`.
    const needsDe = /(milh(?:ão|ões)|bilh(?:ão|ões))$/.test(words)

    parts.push(`${words} ${needsDe ? 'de ' : ''}${whole === 1 ? 'real' : 'reais'}`)
  }

  if (cents > 0) {
    parts.push(`${numberToPortugueseWords(cents)} ${cents === 1 ? 'centavo' : 'centavos'}`)
  }

  return parts.length > 0 ? parts.join(' e ') : 'zero reais'
}

/**
 * Texto que será realmente falado — o exibido na tela **não** muda.
 *
 * Regras, todas de apresentação:
 *  1. `R$ 1.369,68` → valor por extenso (elimina símbolo, ponto de milhar e
 *     vírgula decimal, que cada voz lia de um jeito);
 *  2. códigos com hífen (`HML04B-LUM-407447`) perdem o hífen, para a voz não
 *     dizer "traço" no meio do código;
 *  3. milhar com ponto fora de dinheiro (`1.000`) perde o ponto;
 *  4. aspas saem (só delimitam o termo digitado);
 *  5. parênteses curtos de abreviação (`(m²)`, `(un)`, `(04.B)`) saem, porque a
 *     voz lia o símbolo em vez da palavra que já aparece antes dele;
 *  6. travessão vira vírgula: pausa curta, sem "traço" falado.
 */
export const prepareSuperAgentSpeechText = (text: string): string => {
  if (typeof text !== 'string') return ''

  const trimmed = text.trim()

  if (trimmed === '') return ''

  return trimmed
    .replace(
      /R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g,
      (match, whole: string, cents?: string) => {
        const reais = Number.parseInt(String(whole).replace(/\./g, ''), 10)
        const centavos =
          cents === undefined ? 0 : Number.parseInt(cents.length === 1 ? `${cents}0` : cents, 10)

        if (!Number.isFinite(reais) || !Number.isFinite(centavos)) return match

        return brazilianMoneyInWords(reais, centavos)
      },
    )
    .replace(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+/gu, (token) =>
      /\p{L}/u.test(token) && /\p{N}/u.test(token) ? token.replace(/-/g, ' ') : token,
    )
    .replace(/(?<![\p{L}\p{N}.,])\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\p{L}\p{N}])/gu, (number) =>
      number.replace(/\./g, ''),
    )
    .replace(/[“”"]/g, '')
    .replace(/\s*\([^()]{1,6}\)/g, ' ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])\1+/g, '$1')
    .trim()
}

/**
 * Última fala entregue ao navegador. Segurar a referência evita a coleta de
 * lixo do `SpeechSynthesisUtterance`, que faz o Chrome parar no meio da frase.
 */
let activeUtterance: SpeechSynthesisUtterance | null = null

/* -------------------------------------------------------------------------
 * GRAF-IA-DEMO-04A — fala em pt-BR de ponta a ponta
 *
 * Duas falhas de campo motivaram este bloco:
 *
 *  1. **Inglês na primeira resposta.** No macOS o Chrome entrega
 *     `getVoices()` vazio na primeira leitura (as 19 vozes chegam depois do
 *     `voiceschanged`). A escolha acontecia uma única vez, dentro de uma espera
 *     de 1,5 s que terminava com a lista vazia: `pickPortugueseVoice([])` dava
 *     `null`, nenhuma voz era atribuída e o navegador falava na voz padrão do
 *     sistema — em inglês.
 *  2. **Fila travada ao interromper.** `cancel()` seguido de `speak()` no mesmo
 *     ciclo deixa a utterance nova numa fila já cancelada: o Chrome aceita,
 *     nunca emite `start`, nunca emite `error`. O painel ficava em
 *     "Respondendo" e a próxima resposta herdava o estado quebrado.
 *
 * O que muda aqui: a voz é resolvida **na hora de falar** (esperando
 * `voiceschanged` enquanto não houver voz portuguesa), a fila é drenada antes
 * do novo `speak()`, `resume()` é chamado quando o Chrome fica `paused`, cada
 * tentativa tem um vigia de início e uma nova tentativa — e só depois disso o
 * painel recebe o erro honesto, em vez de ficar preso.
 * ---------------------------------------------------------------------- */

/** Quanto tempo a resolução da voz espera por `voiceschanged`. */
export const SUPER_AGENT_VOICE_WAIT_MS = 2500

/** Quanto tempo a fila de fala pode levar para esvaziar antes do novo `speak()`. */
export const SUPER_AGENT_SPEECH_DRAIN_MS = 600

/** Sem `start` neste prazo, a tentativa é considerada travada. */
export const SUPER_AGENT_SPEECH_START_TIMEOUT_MS = 1600

/** Teto de segurança para o `end` que o Chrome às vezes omite. */
export const SUPER_AGENT_SPEECH_END_GUARD_MIN_MS = 4000
export const SUPER_AGENT_SPEECH_END_GUARD_PER_CHAR_MS = 110

export const SUPER_AGENT_SPEECH_TIMEOUT_MESSAGE =
  'A leitura em voz alta não começou neste navegador. A resposta está no texto.'

export const SUPER_AGENT_SPEECH_ERROR_MESSAGE =
  'A leitura em voz alta falhou neste navegador. A resposta está no texto.'

/** `true` para voz cuja tag é exatamente `pt-BR` (`pt_BR` incluído). */
export const isBrazilianVoice = (voice: SpeechSynthesisVoice | null | undefined): boolean =>
  normalizeVoiceLang(voice) === 'pt-br'

/**
 * Idioma declarado na `SpeechSynthesisUtterance`.
 *
 * Nunca deixa a fala em inglês: sem voz (ou com voz não portuguesa) declara
 * `pt-BR`, que é o idioma do produto e o critério que o Chrome usa para buscar
 * uma voz; com voz portuguesa de outro país (`pt-PT`) declara a tag da própria
 * voz para o navegador não substituí-la pela padrão.
 */
export const speechLangForVoice = (
  voice: SpeechSynthesisVoice | null | undefined,
): string => {
  const lang = normalizeVoiceLang(voice)

  if (lang === '' || lang === 'pt-br') return SUPER_AGENT_SPEECH_LANG
  if (lang.startsWith('pt')) return (voice?.lang ?? SUPER_AGENT_SPEECH_LANG).replace('_', '-')

  return SUPER_AGENT_SPEECH_LANG
}

export type SuperAgentVoiceResolution = {
  /** Voz escolhida; `null` quando o sistema não tem nenhuma voz portuguesa. */
  voice: SpeechSynthesisVoice | null
  /** `true` quando foi preciso esperar `voiceschanged` para achar a voz. */
  waited: boolean
  /** Quantas leituras de `getVoices()` a resolução fez (diagnóstico). */
  reads: number
}

/** Última voz portuguesa escolhida (reaproveitada só se ainda existir). */
let rememberedVoice: SpeechSynthesisVoice | null = null

const sameVoice = (
  left: SpeechSynthesisVoice | null | undefined,
  right: SpeechSynthesisVoice | null | undefined,
): boolean =>
  Boolean(left && right) &&
  normalizeVoiceName(left) === normalizeVoiceName(right) &&
  normalizeVoiceLang(left) === normalizeVoiceLang(right)

const findRememberedVoice = (
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null => {
  if (!rememberedVoice) return null

  // Voz lembrada que sumiu da lista (troca de sistema/perfil) é descartada:
  // atribuir voz inexistente faz o Chrome voltar para a voz padrão — em inglês.
  return voices.find((voice) => sameVoice(voice, rememberedVoice)) ?? null
}

/** Resolve o `voiceschanged` (ou o prazo) sem deixar listener pendurado. */
const waitForVoicesChanged = (timeoutMs: number): Promise<void> => {
  const synth = window.speechSynthesis

  return new Promise((resolve) => {
    let settled = false
    let timer = 0

    const finish = () => {
      if (settled) return

      settled = true
      window.clearTimeout(timer)

      try {
        synth.removeEventListener('voiceschanged', finish)
      } catch {
        // Ignora: alguns navegadores não implementam o evento.
      }

      resolve()
    }

    timer = window.setTimeout(finish, Math.max(30, timeoutMs))

    try {
      synth.addEventListener('voiceschanged', finish)
    } catch {
      finish()
    }
  })
}

/**
 * Voz portuguesa resolvida **na hora da fala**.
 *
 * Lê a lista atual; se ela estiver vazia **ou** sem voz portuguesa — o caso da
 * primeira resposta no macOS, em que `getVoices()` chega vazio e as 19 vozes
 * aparecem depois — espera `voiceschanged` até `timeoutMs` e relê. A voz
 * lembrada da fala anterior só é reaproveitada se ainda estiver na lista.
 */
export const resolveSpeechVoice = async (
  timeoutMs = SUPER_AGENT_VOICE_WAIT_MS,
): Promise<SuperAgentVoiceResolution> => {
  if (!isSpeechSynthesisSupported()) return { voice: null, waited: false, reads: 0 }

  const synth = window.speechSynthesis
  let reads = 0

  const read = (): SpeechSynthesisVoice[] => {
    reads += 1

    const voices = synth.getVoices()

    if (voices.length > 0) voiceCache = voices

    return voices
  }

  const first = read()
  const withoutWaiting = findRememberedVoice(first) ?? pickPortugueseVoice(first)

  if (withoutWaiting) {
    rememberedVoice = withoutWaiting

    return { voice: withoutWaiting, waited: false, reads }
  }

  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    await waitForVoicesChanged(deadline - Date.now())

    const voices = read()
    const found = findRememberedVoice(voices) ?? pickPortugueseVoice(voices)

    if (found) {
      rememberedVoice = found

      return { voice: found, waited: true, reads }
    }
  }

  return { voice: null, waited: true, reads }
}

const releaseSpeechSynthesis = (synth: SpeechSynthesis): void => {
  try {
    synth.cancel()
  } catch {
    // Ignora: cancelar sem fala ativa é no-op.
  }

  // `cancel()` deixa o Chrome `paused` em algumas versões; sem `resume()` a
  // fala seguinte também não começa.
  try {
    if (synth.paused) synth.resume()
  } catch {
    // Ignora.
  }
}

/** Espera `speaking`/`pending` caírem; `false` quando o prazo acabou antes. */
const waitForSpeechSilence = async (
  synth: SpeechSynthesis,
  timeoutMs: number,
): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    if (!synth.speaking && !synth.pending) return true

    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 25)
    })
  }

  return !synth.speaking && !synth.pending
}

const createUtterance = (
  content: string,
  voice: SpeechSynthesisVoice | null,
  lang: string,
): SpeechSynthesisUtterance => {
  const utterance = new window.SpeechSynthesisUtterance(content)

  if (voice) utterance.voice = voice

  utterance.lang = lang
  utterance.rate = 1
  utterance.pitch = 1
  utterance.volume = 1

  return utterance
}

type SpeechAttemptOutcome = 'ended' | 'error' | 'timeout' | 'cancelled'

type SpeechAttemptHooks = {
  onStart?: () => void
  /** `true` quando o painel cancelou ou uma fala mais nova assumiu. */
  isCancelled: () => boolean
}

/**
 * Uma tentativa de fala com dois vigias: início (`start` que nunca vem depois
 * de um `cancel()` no mesmo ciclo) e fim (`end` que o Chrome às vezes omite com
 * texto longo).
 */
const runSpeechAttempt = (
  synth: SpeechSynthesis,
  content: string,
  voice: SpeechSynthesisVoice | null,
  lang: string,
  hooks: SpeechAttemptHooks,
): Promise<SpeechAttemptOutcome> =>
  new Promise((resolve) => {
    const utterance = createUtterance(content, voice, lang)

    let settled = false
    let startWatchdog = 0
    let endWatchdog = 0

    const clearWatchdogs = () => {
      if (startWatchdog !== 0) {
        window.clearTimeout(startWatchdog)
        startWatchdog = 0
      }

      if (endWatchdog !== 0) {
        window.clearTimeout(endWatchdog)
        endWatchdog = 0
      }
    }

    const settle = (outcome: SpeechAttemptOutcome) => {
      if (settled) return

      settled = true
      clearWatchdogs()
      resolve(outcome)
    }

    utterance.onstart = () => {
      if (startWatchdog !== 0) {
        window.clearTimeout(startWatchdog)
        startWatchdog = 0
      }

      hooks.onStart?.()

      endWatchdog = window.setTimeout(
        () => settle('ended'),
        Math.max(
          SUPER_AGENT_SPEECH_END_GUARD_MIN_MS,
          content.length * SUPER_AGENT_SPEECH_END_GUARD_PER_CHAR_MS,
        ),
      )
    }

    utterance.onend = () => settle('ended')
    utterance.onerror = () => settle('error')

    activeUtterance = utterance

    startWatchdog = window.setTimeout(
      () => settle(hooks.isCancelled() ? 'cancelled' : 'timeout'),
      SUPER_AGENT_SPEECH_START_TIMEOUT_MS,
    )

    try {
      synth.speak(utterance)
    } catch {
      settle('error')
    }
  })

/** Fala mais nova invalida a anterior: a antiga não reporta nada à interface. */
let speechGeneration = 0

/**
 * Fala em português e devolve um identificador para interromper.
 *
 * GRAF-IA-DEMO-04A — a ordem importa:
 *  1. uma geração nova invalida a fala anterior e a fila é **drenada** antes do
 *     próximo `speak()`; `cancel()` + `speak()` no mesmo ciclo é justamente o
 *     que deixava a utterance presa no Chrome (aceita, sem `start`, sem erro);
 *  2. a voz é resolvida **agora** (`resolveSpeechVoice`), esperando
 *     `voiceschanged`: sem isso a primeira resposta saía na voz padrão do
 *     sistema, em inglês;
 *  3. cada tentativa tem vigia de início; se o Chrome aceitar e nunca começar,
 *     a fila é limpa e há **uma** nova tentativa;
 *  4. só depois disso o painel recebe erro honesto — nunca fica preso em
 *     "Respondendo".
 *
 * `cancel()` no handle não chama `onEnd`: quem chama é dono do estado da interface.
 */
export const speakPortuguese = async (
  text: string,
  handlers: SuperAgentSpeechHandlers = {},
): Promise<SuperAgentSpeechHandle | null> => {
  const content = prepareSuperAgentSpeechText(text)

  if (content === '' || !isSpeechSynthesisSupported()) return null

  const synth = window.speechSynthesis

  speechGeneration += 1

  const generation = speechGeneration
  let cancelled = false

  const isLive = () => !cancelled && generation === speechGeneration
  const isCancelled = () => cancelled || generation !== speechGeneration

  if (synth.speaking || synth.pending) releaseSpeechSynthesis(synth)

  const handle: SuperAgentSpeechHandle = {
    cancel: () => {
      cancelled = true
      activeUtterance = null
      speechGeneration += 1
      releaseSpeechSynthesis(synth)
    },
  }

  await waitForSpeechSilence(synth, SUPER_AGENT_SPEECH_DRAIN_MS)

  if (!isLive()) return handle

  const { voice } = await resolveSpeechVoice()

  if (!isLive()) return handle

  const lang = speechLangForVoice(voice)
  const attempt = () =>
    runSpeechAttempt(synth, content, voice, lang, {
      onStart: () => {
        if (isLive()) handlers.onStart?.()
      },
      isCancelled,
    })

  let outcome = await attempt()

  if (outcome === 'timeout' && isLive()) {
    // O Chrome aceitou a utterance e nunca iniciou: limpa a fila, retoma a
    // síntese e tenta uma vez mais antes de desistir.
    releaseSpeechSynthesis(synth)
    await waitForSpeechSilence(synth, SUPER_AGENT_SPEECH_DRAIN_MS)

    if (isLive()) outcome = await attempt()
  }

  if (!isLive()) return handle

  activeUtterance = null

  if (outcome === 'ended') {
    handlers.onEnd?.()
  } else if (outcome === 'error') {
    handlers.onError?.(SUPER_AGENT_SPEECH_ERROR_MESSAGE)
  } else if (outcome === 'timeout') {
    releaseSpeechSynthesis(synth)
    handlers.onError?.(SUPER_AGENT_SPEECH_TIMEOUT_MESSAGE)
  }

  return handle
}

/**
 * Resumo do que o navegador oferece — usado no aviso de indisponibilidade.
 *
 * Usa a mesma resolução da fala (espera `voiceschanged`): no macOS a primeira
 * leitura vem vazia e o rótulo dizia "sem voz portuguesa" com as vozes a caminho.
 */
export const describeVoiceAvailability = async (): Promise<SuperAgentVoiceAvailability> => {
  const resolution = isSpeechSynthesisSupported()
    ? await resolveSpeechVoice()
    : { voice: null, waited: false, reads: 0 }

  return {
    recognition: isSpeechRecognitionSupported(),
    synthesis: isSpeechSynthesisSupported(),
    secureContext: isSecureContextAvailable(),
    portugueseVoice: resolution.voice
      ? `${resolution.voice.name} (${resolution.voice.lang})`
      : null,
    portugueseVoiceQuality: classifyVoiceQuality(resolution.voice),
  }
}

