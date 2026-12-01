'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { InformationCircleIcon, SparklesIcon, XMarkIcon } from '@heroicons/react/24/outline';
import {
  SUPER_AGENT_NAME,
  SUPER_AGENT_PANEL_ID,
  superAgentModeLabel,
  type SuperAgentContext,
} from '@/lib/superAgent';
import SuperAgentAssistant from './SuperAgentAssistant';
import styles from './SuperAgent.module.css';

const TITLE_ID = 'super-agent-panel-title';
const DESCRIPTION_ID = 'super-agent-panel-description';

/**
 * Selo do painel a partir do GRAF-IA-DEMO-02.
 *
 * Desde o GRAF-IA-DEMO-04 o gatilho usa o mesmo rótulo
 * (`SUPER_AGENT_STATUS_LABEL` = 'Demonstração'): entrada e painel anunciam a
 * mesma coisa, sem prometer no botão algo diferente do que o painel faz.
 */
const PANEL_BADGE_LABEL = 'Demonstração';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const getFocusableElements = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.offsetParent !== null || element === container,
  );

type SuperAgentPanelProps = {
  /** Contexto de apresentação: modo, rota e título. Nada mais é coletado. */
  context: SuperAgentContext;
  onClose: () => void;
  /** Elemento que abriu o painel; recebe o foco de volta ao fechar. */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

/**
 * Painel do Super Agente (GRAF-UI-02.3 → GRAF-IA-DEMO-02).
 *
 * Diálogo central compartilhado pelas entradas global e contextual. O
 * conteúdo informativo da fase anterior deu lugar ao assistente de voz e
 * texto, que consulta as APIs do próprio produto (somente leitura). O contexto
 * desta entrada — modo e rota — continua apresentado no topo do painel e não é
 * enviado a lugar nenhum.
 */
export default function SuperAgentPanel({ context, onClose, returnFocusRef }: SuperAgentPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  const handleBackdropMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) {
        // Evita que o navegador mova o foco para o body antes de fecharmos:
        // assim o foco é devolvido ao gatilho no cleanup do efeito.
        event.preventDefault();
        onClose();
      }
    },
    [onClose],
  );

  // Foco inicial, contenção por Tab, Escape, bloqueio de rolagem e restauração de foco.
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousBodyOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = getFocusableElements(panel);

      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!active || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousBodyOverflow;

      // Devolve o foco ao gatilho que abriu o painel. Em navegadores que não
      // focam botões ao clique (ex.: Safari no macOS), o fallback é o
      // elemento que estava ativo antes da abertura.
      const returnTarget =
        (returnFocusRef?.current instanceof HTMLElement ? returnFocusRef.current : null) ??
        previouslyFocused;

      if (returnTarget && returnTarget.isConnected) {
        returnTarget.focus();
      }
    };
  }, [onClose, returnFocusRef]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className={styles.overlay} data-super-agent-overlay onMouseDown={handleBackdropMouseDown}>
      <div
        id={SUPER_AGENT_PANEL_ID}
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        aria-describedby={DESCRIPTION_ID}
        tabIndex={-1}
        data-super-agent-mode={context.mode}
      >
        <header className={styles.panelHeader}>
          <span className={styles.panelIcon} aria-hidden="true">
            <SparklesIcon />
          </span>

          <div className={styles.panelHeading}>
            <h2 id={TITLE_ID} className={styles.panelTitle}>
              {SUPER_AGENT_NAME}
            </h2>
            <span className={styles.badge}>{PANEL_BADGE_LABEL}</span>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label={`Fechar painel do ${SUPER_AGENT_NAME}`}
          >
            <XMarkIcon aria-hidden="true" />
          </button>
        </header>

        <div className={`${styles.panelBody} ${styles.panelBodyAssistant}`}>
          <p className={styles.panelMeta} data-super-agent-context>
            <span>{superAgentModeLabel(context.mode)}</span>
            <span aria-hidden="true">·</span>
            <code className={styles.contextCode}>{context.route}</code>
          </p>

          <p id={DESCRIPTION_ID} className={styles.lead}>
            Eu falo e ouço em português do Brasil e respondo com os dados do próprio sistema: fichas
            técnicas ativas, custo estimado de uma ficha por lote e custo de um material.
          </p>

          <SuperAgentAssistant />

          <p className={styles.note}>
            <InformationCircleIcon aria-hidden="true" />
            <span>
              Consultas somente leitura às APIs do GPROS Gráfica. Nenhuma pergunta é enviada a
              serviço externo de IA e a conversa não é gravada.
            </span>
          </p>
        </div>

        <footer className={styles.panelFooter}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
