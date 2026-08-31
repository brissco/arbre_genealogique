'use client'

import { useActionState } from 'react'
import { signIn, type FormState } from '@/app/actions/auth'
import { Alert, Field, Input } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'

const initialState: FormState = {}

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const [state, formAction] = useActionState(signIn, initialState)

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="redirect" value={redirectTo} />

      <Field label="Email">
        <Input
          name="email"
          type="email"
          autoComplete="username"
          required
          placeholder="prenom.nom@famille.local"
        />
      </Field>

      <Field label="Mot de passe">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      <SubmitButton pendingLabel="Connexion…" className="w-full">
        Se connecter
      </SubmitButton>

      <p className="text-center text-xs text-ink-faint">
        Mot de passe oublié ? Demande à la personne qui t&apos;a créé ton accès.
      </p>
    </form>
  )
}
