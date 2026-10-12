'use client'

import Link from 'next/link'

export type BreadcrumbItem = {
  label: string
  href?: string
}

export default function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <div className="breadcrumb">
      {items.map((item, index) => {
        const isCurrent = index === items.length - 1

        return (
          <span key={`${item.label}-${index}`}>
            {item.href && !isCurrent ? (
              <Link href={item.href}>{item.label}</Link>
            ) : (
              <span className={isCurrent ? 'current' : undefined}>{item.label}</span>
            )}
            {!isCurrent ? <span className="sep">{' / '}</span> : null}
          </span>
        )
      })}
    </div>
  )
}
