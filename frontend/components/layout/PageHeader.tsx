import React from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  breadcrumb?: string[];
}

export default function PageHeader({ title, subtitle, actions, breadcrumb }: PageHeaderProps) {
  return (
    <div className={styles.wrapper}>
      {breadcrumb?.length ? (
        <div className={styles.breadcrumb}>{breadcrumb.join(' / ')}</div>
      ) : null}

      <div className={styles.header}>
        <div className={styles.text}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>

        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
    </div>
  );
}
