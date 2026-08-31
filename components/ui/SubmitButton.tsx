'use client'

import { useFormStatus } from 'react-dom'
import { Button, type ButtonVariant } from '@/components/ui/primitives'

export function SubmitButton({
  children,
  pendingLabel = 'Enregistrement…',
  variant = 'primary',
  className,
}: {
  children: React.ReactNode
  pendingLabel?: string
  variant?: ButtonVariant
  className?: string
}) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant={variant} disabled={pending} className={className}>
      {pending ? pendingLabel : children}
    </Button>
  )
}
