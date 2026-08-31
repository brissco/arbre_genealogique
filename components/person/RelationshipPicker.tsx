'use client'

import { useActionState, useMemo, useState } from 'react'
import { addRelationship, type ActionState } from '@/app/actions/person'
import type { Person } from '@/lib/database.types'
import { fullName, lifespan } from '@/lib/format'
import { Alert, Field, Input, Select } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'

const initialState: ActionState = {}

type Kind = 'child' | 'parent' | 'spouse'

/**
 * Relie la fiche courante à une personne DÉJÀ présente dans l'arbre.
 *
 * Un lien « parent » n'est possible que si l'on gère le futur parent : le droit
 * ne s'étend jamais vers le haut de l'arbre (spec §3). Le message d'erreur
 * renvoyé par la Server Action l'explique si le cas se présente.
 */
export function RelationshipPicker({
  subject,
  candidates,
  manageableIds,
}: {
  subject: Person
  candidates: Person[]
  manageableIds: string[]
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    addRelationship,
    initialState
  )
  const [kind, setKind] = useState<Kind>('child')
  const [query, setQuery] = useState('')

  const manageable = useMemo(() => new Set(manageableIds), [manageableIds])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = candidates.filter((person) => person.id !== subject.id)
    if (!needle) return list.slice(0, 50)
    return list
      .filter((person) =>
        `${fullName(person)} ${person.maiden_name ?? ''}`.toLowerCase().includes(needle)
      )
      .slice(0, 50)
  }, [candidates, query, subject.id])

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="subject_id" value={subject.id} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type de lien">
          <Select
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as Kind)}
          >
            <option value="child">…est l&apos;enfant de cette personne</option>
            <option value="spouse">…est le conjoint de cette personne</option>
            <option value="parent">…est le parent de cette personne</option>
          </Select>
        </Field>

        <Field label="Rechercher">
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nom de la personne…"
          />
        </Field>
      </div>

      <Field
        label="Personne à relier"
        hint={
          kind === 'parent'
            ? 'Tu dois gérer la branche du parent choisi — le droit ne remonte jamais dans l’arbre.'
            : undefined
        }
      >
        <Select name="related_person_id" required defaultValue="">
          <option value="" disabled>
            Choisir…
          </option>
          {filtered.map((person) => (
            <option key={person.id} value={person.id}>
              {fullName(person)}
              {lifespan(person) ? ` (${lifespan(person)})` : ''}
              {kind === 'parent' && !manageable.has(person.id) ? ' — hors de ta branche' : ''}
            </option>
          ))}
        </Select>
      </Field>

      {kind === 'spouse' ? (
        <Field label="Date de mariage">
          <Input type="date" name="marriage_date" />
        </Field>
      ) : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <SubmitButton variant="secondary" pendingLabel="Ajout…">
        Ajouter le lien
      </SubmitButton>
    </form>
  )
}
