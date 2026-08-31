'use client'

import { useFormStatus } from 'react-dom'
import { Button, type ButtonVariant } from '@/components/ui/primitives'

/**
 * Bouton de soumission avec confirmation navigateur.
 * Utilisé pour les suppressions (fiche, lien, délégation) : irréversibles,
 * on ne les déclenche jamais sur un simple clic.
 */
export function ConfirmSubmitButton({
  children,
  message,
  variant = 'danger',
  pendingLabel = 'Suppression…',
  className,
}: {
  children: React.ReactNode
  message: string
  variant?: ButtonVariant
  pendingLabel?: string
  className?: string
}) {
  const { pending } = useFormStatus()

  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault()
      }}
    >
      {pending ? pendingLabel : children}
    </Button>
  )
}
