'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SparklesIcon } from '@heroicons/react/24/outline';
import {
  SUPER_AGENT_NAME,
  SUPER_AGENT_PANEL_ID,
  SUPER_AGENT_STATUS_LABEL,
  buildSuperAgentContext,
  type SuperAgentMode,
} from '@/lib/superAgent';
import SuperAgentPanel from './SuperAgentPanel';
import styles from './SuperAgent.module.css';

type SuperAgentTriggerProps = {
  /** `global` no cabeçalho do shell; `contextual` nas telas autorizadas. */
  mode: SuperAgentMode;
  /** Título da página usado no contexto exibido pelo painel. */
  pageTitle?: string;
  className?: string;
};

/**
 * Entrada do Super Agente (GRAF-UI-02.3).
 *
 * O mesmo gatilho atende os dois modos e abre sempre o mesmo painel
 * informativo (`SuperAgentPanel`). Nenhum dado é enviado: o contexto é
 * montado localmente e limitado a modo, rota e título da página.
 */
export default function SuperAgentTrigger({ mode, pageTitle, className }: SuperAgentTriggerProps) {
  const pathname = usePathname();
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const previousPathname = useRef(pathname);

  const openPanel = useCallback(() => {
    setIsPanelOpen(true);
  }, []);

  const closePanel = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

  // Troca de rota encerra o painel para não exibir contexto de outra tela.
  useEffect(() => {
    if (previousPathname.current === pathname) return;

    previousPathname.current = pathname;
    setIsPanelOpen(false);
  }, [pathname]);

  const context = buildSuperAgentContext({ mode, pathname, pageTitle });
  const triggerClassName = [styles.trigger, className].filter(Boolean).join(' ');

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className={triggerClassName}
        onClick={openPanel}
        aria-haspopup="dialog"
        aria-expanded={isPanelOpen}
        aria-controls={isPanelOpen ? SUPER_AGENT_PANEL_ID : undefined}
        title={`${SUPER_AGENT_NAME} — ${SUPER_AGENT_STATUS_LABEL}`}
        data-super-agent-entry={mode}
      >
        <SparklesIcon className={styles.triggerIcon} aria-hidden="true" />
        <span className={styles.triggerLabel}>{SUPER_AGENT_NAME}</span>
        {mode === 'contextual' ? <span className={styles.srOnly}> nesta tela</span> : null}
        <span className={styles.badge}>{SUPER_AGENT_STATUS_LABEL}</span>
      </button>

      {isPanelOpen ? (
        <SuperAgentPanel context={context} onClose={closePanel} returnFocusRef={triggerRef} />
      ) : null}
    </>
  );
}
