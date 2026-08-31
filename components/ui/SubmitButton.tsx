'use client'

import { useFormStatus } from 'react-dom'
import { Button, type ButtonVariant } from '@/components/ui/primitives'

export function SubmitButton({
  children,
  pendingLabel = 'Enregistrement…',
  variant = 'primary',
  className,
  name,
  value,
}: {
  children: React.ReactNode
  pendingLabel?: string
  variant?: ButtonVariant
  className?: string
  /** Permet à deux boutons de soumission de distinguer l'intention. */
  name?: string
  value?: string
}) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      name={name}
      value={value}
      variant={variant}
      disabled={pending}
      className={className}
    >
      {pending ? pendingLabel : children}
    </Button>
  )
}
