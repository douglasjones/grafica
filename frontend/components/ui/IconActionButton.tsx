'use client'

import { ButtonHTMLAttributes, ReactNode } from 'react'

type IconActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tooltip: string
  children: ReactNode
}

export default function IconActionButton({
  tooltip,
  children,
  className = '',
  type = 'button',
  ...props
}: IconActionButtonProps) {
  const classes = ['btn', 'btn-secondary', 'btn-sm', 'icon-action-btn', className]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type={type}
      className={classes}
      title={tooltip}
      aria-label={tooltip}
      data-tooltip={tooltip}
      {...props}
    >
      {children}
    </button>
  )
}
