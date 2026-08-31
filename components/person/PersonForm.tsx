'use client'

import { useActionState } from 'react'
import { createPerson, updatePerson, type ActionState } from '@/app/actions/person'
import type { Person } from '@/lib/database.types'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'

const initialState: ActionState = {}

export type AttachMode = 'child' | 'parent' | 'spouse'

type Props = {
  /** Fiche existante en édition ; absente = création. */
  person?: Person
  /** Création rattachée : id de la personne de référence. */
  attachTo?: string
  attachAs?: AttachMode
  submitLabel?: string
}

const ATTACH_LABEL: Record<AttachMode, string> = {
  child: 'Nouvel enfant',
  parent: 'Nouveau parent',
  spouse: 'Nouveau conjoint',
}

export function PersonForm({ person, attachTo, attachAs = 'child', submitLabel }: Props) {
  const action = person ? updatePerson : createPerson
  const [state, formAction] = useActionState<ActionState, FormData>(action, initialState)

  return (
    <form action={formAction} className="space-y-4">
      {person ? <input type="hidden" name="person_id" value={person.id} /> : null}
      {!person && attachTo ? (
        <>
          <input type="hidden" name="attach_to" value={attachTo} />
          <input type="hidden" name="attach_as" value={attachAs} />
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom">
          <Input
            name="first_name"
            required
            maxLength={80}
            defaultValue={person?.first_name ?? ''}
            autoComplete="off"
          />
        </Field>
        <Field label="Nom">
          <Input name="last_name" defaultValue={person?.last_name ?? ''} autoComplete="off" />
        </Field>
        <Field label="Nom de naissance" hint="Si différent du nom actuel.">
          <Input
            name="maiden_name"
            defaultValue={person?.maiden_name ?? ''}
            autoComplete="off"
          />
        </Field>
        <Field label="Genre">
          <Select name="gender" defaultValue={person?.gender ?? ''}>
            <option value="">Non renseigné</option>
            <option value="M">Homme</option>
            <option value="F">Femme</option>
            <option value="other">Autre</option>
          </Select>
        </Field>
        <Field label="Date de naissance">
          <Input type="date" name="birth_date" defaultValue={person?.birth_date ?? ''} />
        </Field>
        <Field label="Date de décès" hint="Laisser vide si la personne est vivante.">
          <Input type="date" name="death_date" defaultValue={person?.death_date ?? ''} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Lieu de naissance">
            <Input name="birth_place" defaultValue={person?.birth_place ?? ''} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Biographie" hint="Métier, parcours, anecdotes de famille…">
            <Textarea name="bio" rows={5} defaultValue={person?.bio ?? ''} />
          </Field>
        </div>
      </div>

      {!person && attachTo && attachAs === 'spouse' ? (
        <Field label="Date de mariage">
          <Input type="date" name="marriage_date" />
        </Field>
      ) : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="flex items-center gap-3">
        <SubmitButton pendingLabel="Enregistrement…">
          {submitLabel ??
            (person ? 'Enregistrer' : `Créer ${ATTACH_LABEL[attachAs].toLowerCase()}`)}
        </SubmitButton>
      </div>
    </form>
  )
}
