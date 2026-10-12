import Link from 'next/link';
import React from 'react';
import styles from './Button.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
type ButtonSize = 'md' | 'icon';

type BaseProps = {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  danger?: boolean;
  fullWidth?: boolean;
  className?: string;
};

type ButtonAsButtonProps = BaseProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: never;
  };

type ButtonAsLinkProps = BaseProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

function getClassName({
  variant = 'primary',
  size = 'md',
  danger = false,
  fullWidth = false,
  className = '',
}: Pick<ButtonProps, 'variant' | 'size' | 'danger' | 'fullWidth' | 'className'>) {
  return [
    styles.button,
    styles[variant],
    styles[size],
    danger ? styles.danger : '',
    fullWidth ? styles.fullWidth : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export default function Button(props: ButtonProps) {
  const className = getClassName(props)

  if ('href' in props && props.href) {
    const {
      children,
      href,
      variant: _variant,
      size: _size,
      danger: _danger,
      fullWidth: _fullWidth,
      className: _className,
      ...linkProps
    } = props

    const anchorProps = linkProps as React.AnchorHTMLAttributes<HTMLAnchorElement>

    return (
      <Link href={href} className={className} {...anchorProps}>
        {children}
      </Link>
    )
  }

  const {
    children,
    type = 'button',
    variant: _variant,
    size: _size,
    danger: _danger,
    fullWidth: _fullWidth,
    className: _className,
    ...buttonProps
  } = props

  const nativeButtonProps = buttonProps as React.ButtonHTMLAttributes<HTMLButtonElement>
  const buttonType: 'button' | 'submit' | 'reset' = type === 'submit' || type === 'reset' ? type : 'button'

  return (
    <button type={buttonType} className={className} {...nativeButtonProps}>
      {children}
    </button>
  )
}
