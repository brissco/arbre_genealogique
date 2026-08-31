'use client'

import { useActionState } from 'react'
import { uploadPhoto, removePhoto, type ActionState } from '@/app/actions/person'
import { Alert, Button } from '@/components/ui/primitives'
import { SubmitButton } from '@/components/ui/SubmitButton'

const initialState: ActionState = {}

export function PhotoUpload({
  personId,
  hasPhoto,
}: {
  personId: string
  hasPhoto: boolean
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    uploadPhoto,
    initialState
  )

  return (
    <div className="space-y-3">
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="person_id" value={personId} />
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp,image/avif"
          required
          className="block w-full text-sm text-ink-soft file:mr-3 file:rounded-lg file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-sm file:text-ink hover:file:bg-parchment-deep"
        />
        <p className="text-xs text-ink-faint">JPEG, PNG, WebP ou AVIF — 5 Mo maximum.</p>

        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}

        <SubmitButton variant="secondary" pendingLabel="Envoi…">
          Envoyer la photo
        </SubmitButton>
      </form>

      {hasPhoto ? (
        <form action={removePhoto}>
          <input type="hidden" name="person_id" value={personId} />
          <Button type="submit" variant="ghost" className="px-0 text-xs">
            Retirer la photo actuelle
          </Button>
        </form>
      ) : null}
    </div>
  )
}
