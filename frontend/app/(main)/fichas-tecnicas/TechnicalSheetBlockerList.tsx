'use client';

import {
  ArrowRightIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import type { TechnicalSheetCalculationBlocker } from '@/services/technicalSheetService';
import { blockerFieldLabel } from './technicalSheetBlockerTargets';

type Props = {
  blockers: TechnicalSheetCalculationBlocker[];
  /**
   * Recebe o `path` da pendência: quem conhece o formulário resolve o foco.
   * Omitido, a lista é só leitura — caso das pendências de custo zero (D-2), que
   * se corrigem no cadastro do material/recurso, fora da ficha técnica.
   */
  onResolve?: (path: string) => void;
  /** Id do `<ul>` (alvo de foco/rolagem vindo de outras telas internas). */
  id?: string;
  emptyMessage?: string;
};

/**
 * GRAF-UX-03-F2 (P-2.4 / CA-UX-08): pendências de cálculo como checklist
 * navegável. A mensagem vem do backend (`calculation_blockers`) e o rótulo do
 * campo é derivado do `path` — nenhum cálculo ou reavaliação acontece aqui.
 */
export default function TechnicalSheetBlockerList({
  blockers,
  onResolve,
  id,
  /**
   * GRAF-BASE-04.C1.A01: o estado vazio fala do checklist, não de custo — a
   * aptidão do 04.B é estrutural e não garante custo disponível (D-2).
   */
  emptyMessage = 'Sem pendências para cálculo.',
}: Props) {
  if (blockers.length === 0) {
    return (
      <p style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
        <CheckCircleIcon
          className="bi"
          aria-hidden="true"
          style={{ width: 16, height: 16, color: 'var(--success)' }}
        />
        {emptyMessage}
      </p>
    );
  }

  return (
    <ul
      id={id}
      tabIndex={-1}
      aria-label="Pendências para cálculo"
      style={{
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      {blockers.map((blocker, index) => {
        const fieldLabel = blockerFieldLabel(blocker.path);

        return (
          <li
            key={`${blocker.code}-${blocker.path}-${index}`}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '10px 12px',
              border: '1px solid var(--border)',
              borderRadius: '10px',
            }}
          >
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <ExclamationTriangleIcon
                className="bi"
                aria-hidden="true"
                style={{
                  width: 16,
                  height: 16,
                  color: 'var(--warning)',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              />
              <div>
                <div>{blocker.message}</div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                  Campo: {fieldLabel}
                </div>
              </div>
            </div>

            {onResolve ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0 }}
                aria-label={`Ir para o campo ${fieldLabel}`}
                onClick={() => onResolve(blocker.path)}
              >
                Ir para o campo
                <ArrowRightIcon className="bi" aria-hidden="true" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
