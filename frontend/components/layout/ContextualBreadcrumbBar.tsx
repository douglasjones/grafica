'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import { resolveContextualOrigin } from '@/lib/contextualNavigation'
import styles from './ContextualBreadcrumbBar.module.css'

type ContextualBreadcrumbBarProps = {
  /** Texto do breadcrumb já existente na tela (ex.: "Administração / Usuários"). */
  breadcrumb: string
  /** Valor bruto de `?from=` — validado antes de exibir o retorno. */
  origin?: string | null
}

/**
 * Linha de navegação das páginas internas: mantém o breadcrumb existente e,
 * quando a tela foi aberta por um atalho de "Meu Trabalho", acrescenta à
 * direita uma ação discreta de retorno para a origem.
 */
export default function ContextualBreadcrumbBar({
  breadcrumb,
  origin,
}: ContextualBreadcrumbBarProps) {
  const backTo = resolveContextualOrigin(origin)

  return (
    <div className={styles.row}>
      <div className="breadcrumb">{breadcrumb}</div>

      {backTo ? (
        <Link href={backTo} className={styles.backLink}>
          <ArrowLeftIcon className={styles.icon} aria-hidden="true" />
          Voltar para Meu Trabalho
        </Link>
      ) : null}
    </div>
  )
}
