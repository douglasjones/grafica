import React from 'react'
import styles from './Tabs.module.css'

export type TabsItem<Key extends string> = {
  key: Key
  label: string
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  disabled?: boolean
}

type TabsProps<Key extends string> = {
  items: Array<TabsItem<Key>>
  activeKey: Key
  onChange: (key: Key) => void
  className?: string
  tabClassName?: string
  ariaLabel?: string
}

export default function Tabs<Key extends string>({
  items,
  activeKey,
  onChange,
  className = '',
  tabClassName = '',
  ariaLabel = 'Navegação por abas',
}: TabsProps<Key>) {
  const rootClassName = [styles.tabs, className].filter(Boolean).join(' ')

  return (
    <div className={rootClassName} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const Icon = item.icon
        const isActive = item.key === activeKey
        const buttonClassName = [
          styles.tab,
          isActive ? styles.tabActive : '',
          tabClassName,
        ]
          .filter(Boolean)
          .join(' ')

        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-current={isActive ? 'page' : undefined}
            disabled={item.disabled}
            className={buttonClassName}
            onClick={() => onChange(item.key)}
          >
            {Icon ? <Icon className={styles.icon} aria-hidden="true" /> : null}
            <span className={styles.label}>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
