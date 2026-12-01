'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  InformationCircleIcon,
  MicrophoneIcon,
  PaperAirplaneIcon,
  StopIcon,
} from '@heroicons/react/24/outline';
import {
  runSuperAgentQuestion,
  type SuperAgentDemoDeps,
  type SuperAgentIntent,
  type SuperAgentReply,
  type SuperAgentReplyStatus,
} from '@/lib/superAgentDemo';
import {
  cancelSpeech,
  createSpeechRecognition,
  describeVoiceAvailability,
  speakPortuguese,
  type SuperAgentRecognitionHandle,
  type SuperAgentSpeechHandle,
  type SuperAgentVoiceAvailability,
} from '@/lib/superAgentVoice';
import { materialService } from '@/services/materialService';
import { technicalSheetService } from '@/services/technicalSheetService';

import styles from './SuperAgent.module.css';

const INPUT_ID = 'super-agent-question';

/** Estados exibidos ao usuário (§7.2 do GRAF-IA-DEMO-02). */
type AssistantState = 'ready' | 'listening' | 'querying' | 'responding';

const STATE_LABEL: Record<AssistantState, string> = {
  ready: 'Pronto para ouvir',
  listening: 'Ouvindo…',
  querying: 'Consultando o sistema…',
  responding: 'Respondendo em voz alta…',
};

const GREETING =
  'Pergunte em voz alta ou por texto. Sei listar as fichas técnicas ativas, calcular o custo de uma ficha por lote e informar o custo de um material.';

const EXAMPLES = [
  'Quais fichas técnicas estão ativas?',
  'Qual o custo de 3 lotes da ficha LUM?',
  'Quanto custa o metro quadrado da placa ACM?',
];

type AssistantMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  source: string | null;
  status: SuperAgentReplyStatus | null;
  intent: SuperAgentIntent | null;
};

/**
 * Assistente do Super Agente (GRAF-IA-DEMO-02).
 *
 * Fala e ouve pelo que o navegador oferece (Web Speech API) e responde
 * **somente** com dados dos serviços do produto — `technicalSheetService` e
 * `materialService`, ambos no cliente autenticado já existente. Não há IA
 * generativa, nem chamada a serviço externo, nem gravação de conversa: o log
 * vive apenas no estado deste componente.
 */
export default function SuperAgentAssistant() {
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    { id: 0, role: 'assistant', text: GREETING, source: null, status: null, intent: null },
  ]);
  const [input, setInput] = useState('');
  const [state, setState] = useState<AssistantState>('ready');
  const [voice, setVoice] = useState<SuperAgentVoiceAvailability | null>(null);
  const [microphoneError, setMicrophoneError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const messageIdRef = useRef(0);
  const queryingRef = useRef(false);
  const recognitionRef = useRef<SuperAgentRecognitionHandle | null>(null);
  const speechRef = useRef<SuperAgentSpeechHandle | null>(null);
  /**
   * Sequência da fala: cada nova pergunta/fechamento invalida os callbacks da
   * fala anterior, para "respondendo" nunca voltar por um evento atrasado.
   */
  const speechSeqRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  // O log acompanha a última mensagem, como em qualquer conversa.
  useEffect(() => {
    const log = logRef.current;

    if (!log) return;

    log.scrollTop = log.scrollHeight;
  }, [messages]);

  const pushMessage = useCallback((message: Omit<AssistantMessage, 'id'>) => {
    messageIdRef.current += 1;
    const id = messageIdRef.current;

    setMessages((current) => [...current, { ...message, id }]);
  }, []);

  /** Consultas reais, usando os serviços já existentes do produto (só GET). */
  const deps = useMemo<SuperAgentDemoDeps>(
    () => ({
      listActiveSheets: () => technicalSheetService.list({ status: 'active', per_page: 100 }),
      searchSheets: (term) => technicalSheetService.list({ q: term, per_page: 100 }),
      findSheet: (sheetId) => technicalSheetService.find(sheetId),
      sheetCost: (sheetId, versionId, quantity) =>
        technicalSheetService.cost(sheetId, versionId, quantity),
      searchMaterials: (term) => materialService.list({ search: term, per_page: 50 }),
    }),
    [],
  );

  // Disponibilidade de voz é detectada ao abrir o painel...
  useEffect(() => {
    let cancelled = false;

    describeVoiceAvailability().then((availability) => {
      if (!cancelled) setVoice(availability);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // ... e reconsultada quando a lista de vozes chega depois (GRAF-IA-DEMO-04A).
  // No macOS o Chrome entrega `getVoices()` vazio e anuncia as 19 vozes em
  // `voiceschanged`; sem esta assinatura o painel ficava dizendo "sem voz".
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (voice?.portugueseVoice) return;

    const synth = window.speechSynthesis;
    let cancelled = false;

    const refresh = () => {
      describeVoiceAvailability().then((availability) => {
        if (!cancelled) setVoice(availability);
      });
    };

    try {
      synth.addEventListener('voiceschanged', refresh);
    } catch {
      return;
    }

    return () => {
      cancelled = true;

      try {
        synth.removeEventListener('voiceschanged', refresh);
      } catch {
        // Ignora: navegador sem o evento.
      }
    };
  }, [voice?.portugueseVoice]);

  // Fechar o painel (Escape inclusive) desmonta o assistente: nada fica ouvindo.
  useEffect(
    () => () => {
      speechSeqRef.current += 1;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      speechRef.current?.cancel();
      speechRef.current = null;
      cancelSpeech();
    },
    [],
  );

  const stopSpeaking = useCallback(() => {
    speechSeqRef.current += 1;
    speechRef.current?.cancel();
    speechRef.current = null;
    cancelSpeech();
    setState('ready');
  }, []);

  /** Pergunta em texto (digitada, vinda do microfone ou de um exemplo). */
  const ask = useCallback(
    async (question: string) => {
      const trimmed = question.trim();

      if (trimmed === '' || queryingRef.current) return;

      queryingRef.current = true;
      speechSeqRef.current += 1;
      speechRef.current?.cancel();
      speechRef.current = null;

      setInput('');
      setMicrophoneError(null);
      setSpeechError(null);
      setState('querying');
      pushMessage({ role: 'user', text: trimmed, source: null, status: null, intent: null });

      let reply: SuperAgentReply;

      try {
        reply = await runSuperAgentQuestion(trimmed, deps);
      } catch {
        // `runSuperAgentQuestion` já trata os erros; este é o último anteparo.
        reply = {
          text: 'Não consegui consultar o sistema agora. Tente de novo.',
          speech: 'Não consegui consultar o sistema agora. Tente de novo.',
          status: 'error',
          source: null,
          intent: 'unknown',
        };
      }

      pushMessage({
        role: 'assistant',
        text: reply.text,
        source: reply.source,
        status: reply.status,
        intent: reply.intent,
      });

      queryingRef.current = false;

      // Mantém o foco no campo: o painel contém o Tab e o foco não pode cair no
      // body quando o envio vem de um exemplo ou do microfone.
      inputRef.current?.focus();

      const sequence = speechSeqRef.current;

      // Navegador sem síntese de voz: a resposta está no texto e o estado volta a
      // "pronto" na hora, sem anunciar "respondendo em voz alta" para uma fala
      // que o navegador não vai fazer (GRAF-IA-DEMO-04).
      if (voice?.synthesis === false) {
        setState('ready');

        return;
      }

      setState('responding');

      const handle = await speakPortuguese(reply.speech, {
        onEnd: () => {
          if (speechSeqRef.current !== sequence) return;

          setState('ready');
        },
        onError: (message) => {
          if (speechSeqRef.current !== sequence) return;

          setSpeechError(message);
          setState('ready');
        },
      });

      if (speechSeqRef.current !== sequence) {
        // Outra pergunta começou enquanto a voz carregava: descarta esta fala.
        handle?.cancel();

        return;
      }

      speechRef.current = handle;

      if (!handle) setState('ready');
    },
    [deps, pushMessage, voice],
  );

  /** Microfone: alterna entre ouvir e parar de ouvir (uma fala por vez). */
  const handleMicrophoneToggle = useCallback(() => {
    if (state === 'listening') {
      recognitionRef.current?.stop();

      return;
    }

    if (queryingRef.current) return;

    stopSpeaking();
    setMicrophoneError(null);

    const recognition = createSpeechRecognition({
      onStart: () => {
        setState('listening');
      },
      onResult: (transcript) => {
        setState('ready');
        void ask(transcript);
      },
      onError: (message) => {
        setMicrophoneError(message);
        setState('ready');
      },
      onEnd: () => {
        setState((current) => (current === 'listening' ? 'ready' : current));
      },
    });

    recognitionRef.current = recognition;

    if (!recognition) {
      setMicrophoneError(
        'Reconhecimento de voz indisponível neste navegador. Digite a pergunta no campo de texto.',
      );

      return;
    }

    if (!recognition.start()) {
      setMicrophoneError('Não foi possível iniciar o microfone agora. Tente de novo.');
    }
  }, [ask, state, stopSpeaking]);

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void ask(input);
    },
    [ask, input],
  );

  const recognitionUnavailable = voice !== null && !voice.recognition;
  const busy = state === 'querying';
  const listening = state === 'listening';

  const voiceNotice =
    voice === null
      ? null
      : [
          voice.secureContext ? null : 'O microfone exige https ou localhost: neste endereço ele fica indisponível.',
          voice.recognition ? null : 'Este navegador não tem reconhecimento de voz; use o campo de texto.',
          voice.synthesis ? null : 'Este navegador não fala em voz alta; a resposta fica no texto.',
        ]
          .filter((item): item is string => item !== null)
          .join(' ');


  return (
    <div
      className={styles.assistant}
      data-super-agent-assistant
      data-super-agent-voice-quality={voice?.portugueseVoiceQuality ?? 'unknown'}
    >
      <div
        className={styles.assistantLog}
        ref={logRef}
        role="log"
        aria-label="Conversa com o Super Agente"
        aria-live="polite"
        aria-relevant="additions"
        data-super-agent-log
      >
        {messages.map((message) => (
          <div
            key={message.id}
            className={`${styles.message} ${
              message.role === 'user' ? styles.messageUser : styles.messageAssistant
            }`}
            data-super-agent-message={message.role}
            data-super-agent-reply-status={message.status ?? undefined}
            data-super-agent-intent={message.intent ?? undefined}
          >
            <p className={styles.messageText}>{message.text}</p>

            {message.source ? (
              <p className={styles.messageSource} data-super-agent-source>
                {message.source}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className={styles.assistantStatusRow}>
        <p
          className={styles.assistantStatus}
          role="status"
          aria-live="polite"
          data-super-agent-state={state}
        >
          <span className={styles.assistantDot} aria-hidden="true" />
          {STATE_LABEL[state]}
        </p>

        {state === 'responding' ? (
          <button
            type="button"
            className={styles.assistantGhostButton}
            onClick={stopSpeaking}
            data-super-agent-stop-speech
          >
            <StopIcon aria-hidden="true" />
            Parar leitura
          </button>
        ) : null}
      </div>

      {messages.length === 1 ? (
        <ul className={styles.assistantExamples} aria-label="Perguntas de exemplo">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                className={styles.assistantExampleButton}
                onClick={() => {
                  void ask(example);
                }}
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {voiceNotice ? (
        <p className={styles.assistantNotice} data-super-agent-voice-notice>
          <InformationCircleIcon aria-hidden="true" />
          <span>{voiceNotice}</span>
        </p>
      ) : null}

      {microphoneError ? (
        <p className={styles.assistantError} role="alert" data-super-agent-mic-error>
          {microphoneError}
        </p>
      ) : null}

      {speechError ? (
        <p className={styles.assistantError} role="alert" data-super-agent-speech-error>
          {speechError}
        </p>
      ) : null}

      <div className={styles.assistantComposer}>
        <button
          type="button"
          className={`${styles.micButton} ${listening ? styles.micButtonActive : ''}`}
          onClick={handleMicrophoneToggle}
          aria-pressed={listening}
          aria-label={listening ? 'Parar de ouvir' : 'Falar a pergunta'}
          disabled={busy || recognitionUnavailable}
          data-super-agent-mic={listening ? 'listening' : 'idle'}
        >
          <MicrophoneIcon aria-hidden="true" />
        </button>

        <form className={styles.assistantForm} onSubmit={handleSubmit}>
          <input
            id={INPUT_ID}
            ref={inputRef}
            className={styles.assistantInput}
            type="text"
            name="super-agent-question"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ex.: quais fichas técnicas estão ativas?"
            aria-label="Pergunta para o Super Agente"
            autoComplete="off"
            readOnly={busy}
            data-super-agent-input
          />

          <button
            type="submit"
            className={styles.sendButton}
            aria-label="Enviar pergunta"
            disabled={busy || input.trim() === ''}
            data-super-agent-send
          >
            <PaperAirplaneIcon aria-hidden="true" />
          </button>
        </form>
      </div>

      {voice?.portugueseVoice ? (
        <p className={styles.assistantVoice} data-super-agent-voice>
          Voz: {voice.portugueseVoice}
        </p>
      ) : null}
    </div>
  );
}

