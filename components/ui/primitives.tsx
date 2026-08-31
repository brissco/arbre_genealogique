import type { ReactNode, ComponentPropsWithoutRef } from 'react'

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50'

export const buttonStyles = {
  primary: cn(BUTTON_BASE, 'bg-bark text-parchment hover:bg-bark-deep'),
  secondary: cn(
    BUTTON_BASE,
    'border border-line bg-white text-ink hover:bg-parchment-deep'
  ),
  ghost: cn(BUTTON_BASE, 'text-ink-soft hover:bg-parchment-deep hover:text-ink'),
  danger: cn(BUTTON_BASE, 'border border-clay/30 bg-clay-soft text-clay hover:bg-clay hover:text-white'),
}

export type ButtonVariant = keyof typeof buttonStyles

export function Button({
  variant = 'primary',
  className,
  ...props
}: ComponentPropsWithoutRef<'button'> & { variant?: ButtonVariant }) {
  return <button className={cn(buttonStyles[variant], className)} {...props} />
}

export function Card({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border border-line bg-white p-5', className)}>
      {children}
    </div>
  )
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-faint">
        {children}
      </h2>
      {action}
    </div>
  )
}

const FIELD_INPUT =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-bark focus:outline-none'

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink-soft">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink-faint">{hint}</span> : null}
    </label>
  )
}

export function Input({ className, ...props }: ComponentPropsWithoutRef<'input'>) {
  return <input className={cn(FIELD_INPUT, className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentPropsWithoutRef<'textarea'>) {
  return <textarea className={cn(FIELD_INPUT, 'min-h-24 resize-y', className)} {...props} />
}

export function Select({ className, ...props }: ComponentPropsWithoutRef<'select'>) {
  return <select className={cn(FIELD_INPUT, className)} {...props} />
}

export function Alert({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'error' | 'success'
  children: ReactNode
}) {
  const tones = {
    info: 'border-gold/30 bg-gold-soft text-ink',
    error: 'border-clay/30 bg-clay-soft text-clay',
    success: 'border-leaf/30 bg-leaf-soft text-leaf',
  }
  return (
    <div className={cn('rounded-lg border px-3 py-2 text-sm', tones[tone])} role="status">
      {children}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'leaf' | 'gold'
}) {
  const tones = {
    neutral: 'border-line bg-parchment-deep text-ink-soft',
    leaf: 'border-leaf/30 bg-leaf-soft text-leaf',
    gold: 'border-gold/30 bg-gold-soft text-gold',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium',
        tones[tone]
      )}
    >
      {children}
    </span>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      {children ? <div className="mt-2 text-sm text-ink-faint">{children}</div> : null}
    </div>
  )
}
