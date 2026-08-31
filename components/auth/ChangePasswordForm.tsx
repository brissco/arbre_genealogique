'use client'

import { useActionState } from 'react'
import { changePassword, type FormState } from '@/app/actions/auth'
import { MIN_PASSWORD_LENGTH } from '@/lib/password'
import { Alert, Field, Input } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'

const initialState: FormState = {}

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changePassword, initialState)

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Nouveau mot de passe" hint={`${MIN_PASSWORD_LENGTH} caractères minimum.`}>
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>

      <Field label="Confirmation">
        <Input
          name="password_confirmation"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <SubmitButton pendingLabel="Mise à jour…">Changer le mot de passe</SubmitButton>
    </form>
  )
}
