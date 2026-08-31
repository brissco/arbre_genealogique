'use client'

import { useActionState, useState } from 'react'
import { createAccessForPerson, type AccessState } from '@/app/actions/access'
import { generateTempPassword } from '@/lib/password'
import { Alert, Button, Field, Input } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { CredentialsCard } from '@/components/access/CredentialsCard'

const initialState: AccessState = {}

/**
 * Création manuelle d'un compte pour un descendant (spec §4).
 * Aucun email n'est envoyé : les identifiants s'affichent une fois, à
 * transmettre de vive voix, par SMS ou WhatsApp.
 */
export function GrantAccessDialog({
  personId,
  personName,
  suggestedEmail,
}: {
  personId: string
  personName: string
  suggestedEmail: string
}) {
  const [state, formAction] = useActionState<AccessState, FormData>(
    createAccessForPerson,
    initialState
  )
  const [password, setPassword] = useState(() => generateTempPassword())

  if (state.credentials) {
    return (
      <CredentialsCard
        title={`Accès créé pour ${personName}`}
        credentials={state.credentials}
      />
    )
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="person_id" value={personId} />

      <Field
        label="Email ou identifiant"
        hint="Si la personne n’a pas d’adresse email, un identifiant du type prenom.nom@famille.local convient."
      >
        <Input
          name="email"
          type="email"
          required
          defaultValue={suggestedEmail}
          autoComplete="off"
        />
      </Field>

      <Field label="Mot de passe temporaire" hint="Lisible, facile à dicter au téléphone.">
        <div className="flex gap-2">
          <Input
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            autoComplete="off"
            className="font-mono"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => setPassword(generateTempPassword())}
          >
            Régénérer
          </Button>
        </div>
      </Field>

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      <SubmitButton pendingLabel="Création…">Créer l&apos;accès</SubmitButton>

      <p className="text-xs text-ink-faint">
        {personName} pourra modifier sa propre fiche et toute sa descendance, et
        déléguer à son tour à l&apos;un de ses descendants.
      </p>
    </form>
  )
}
