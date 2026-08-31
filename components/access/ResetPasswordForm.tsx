'use client'

import { useActionState } from 'react'
import { resetAccessPassword, type AccessState } from '@/app/actions/access'
import { Alert } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { CredentialsCard } from '@/components/access/CredentialsCard'

const initialState: AccessState = {}

/** Le descendant a perdu son mot de passe : on lui en génère un nouveau. */
export function ResetPasswordForm({
  personId,
  userId,
  personName,
}: {
  personId: string
  userId: string
  personName: string
}) {
  const [state, formAction] = useActionState<AccessState, FormData>(
    resetAccessPassword,
    initialState
  )

  if (state.credentials) {
    return (
      <CredentialsCard
        title={`Nouveau mot de passe pour ${personName}`}
        credentials={state.credentials}
      />
    )
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="person_id" value={personId} />
      <input type="hidden" name="user_id" value={userId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <SubmitButton variant="secondary" pendingLabel="Génération…">
        Générer un nouveau mot de passe
      </SubmitButton>
    </form>
  )
}
