import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  children: ReactNode;
};

export function Button({ variant = 'primary', className = '', children, ...props }: ButtonProps) {
  const styles = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    quiet: 'inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-brand transition hover:bg-sage',
    danger: 'inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50',
  }[variant];
  return <button className={`${styles} ${className}`} {...props}>{children}</button>;
}
