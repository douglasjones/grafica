import React from 'react'
import styles from './SectionHeader.module.css'

type SectionHeaderProps = {
  title: string
  subtitle?: string
  className?: string
}

export default function SectionHeader({ title, subtitle, className = '' }: SectionHeaderProps) {
  const rootClassName = [styles.header, className].filter(Boolean).join(' ')

  return (
    <div className={rootClassName}>
      <span className={styles.accent} aria-hidden="true" />
      <div className={styles.content}>
        <h3 className={styles.title}>{title}</h3>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
    </div>
  )
}
