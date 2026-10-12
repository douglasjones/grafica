import React from 'react';
import styles from './Card.module.css';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export default function Card({ children, className = '', ...divProps }: CardProps) {
  return <div className={`${styles.card} ${className}`.trim()} {...divProps}>{children}</div>;
}
