'use client'

import { useActionState, useMemo, useState } from 'react'
import {
  promoteToSuperAdmin,
  revokeSuperAdmin,
  type AccessState,
} from '@/app/actions/access'
import type { Person } from '@/lib/database.types'
import { fullName, lifespan } from '@/lib/format'
import { PersonAvatar } from '@/components/tree/PersonNode'
import { ConfirmSubmitButton } from '@/components/person/ConfirmSubmitButton'
import { Alert, Badge, Field, Input, Select } from '@/components/ui/primitives'

const initialState: AccessState = {}

export type SuperAdminEntry = { userId: string; person: Person | null }
export type CandidateEntry = { userId: string; person: Person }

/**
 * Nomination et retrait de super admins.
 *
 * Toute la règle vit dans `promote_to_super_admin` / `revoke_super_admin`
 * (security definer). Ce composant n'est qu'une façade : il ne décide de rien,
 * il n'est même rendu que si le serveur a déjà établi que l'appelant est super
 * admin (CLAUDE.md § Conventions de code).
 */
export function SuperAdminManager({
  superAdmins,
  candidates,
  currentUserId,
}: {
  superAdmins: SuperAdminEntry[]
  candidates: CandidateEntry[]
  currentUserId: string
}) {
  const [promoteState, promoteAction] = useActionState<AccessState, FormData>(
    promoteToSuperAdmin,
    initialState
  )
  const [revokeState, revokeAction] = useActionState<AccessState, FormData>(
    revokeSuperAdmin,
    initialState
  )
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return candidates.slice(0, 50)
    return candidates
      .filter((entry) =>
        `${fullName(entry.person)} ${entry.person.maiden_name ?? ''}`
          .toLowerCase()
          .includes(needle)
      )
      .slice(0, 50)
  }, [candidates, query])

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-ink">
          Super admins actuels ({superAdmins.length})
        </h3>
        <ul className="space-y-2">
          {superAdmins.map((entry) => {
            const isSelf = entry.userId === currentUserId
            return (
              <li
                key={entry.userId}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-parchment-deep/50 px-3 py-2"
              >
                {entry.person ? <PersonAvatar person={entry.person} size={32} /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">
                    {entry.person ? fullName(entry.person) : 'Compte sans fiche liée'}
                  </span>
                  <span className="block truncate text-xs text-ink-faint">
                    {entry.person ? (lifespan(entry.person) ?? '') : entry.userId}
                  </span>
                </span>
                {isSelf ? (
                  <Badge tone="gold">toi</Badge>
                ) : (
                  <form action={revokeAction}>
                    <input type="hidden" name="user_id" value={entry.userId} />
                    <ConfirmSubmitButton
                      message={`Retirer le statut de super admin à ${
                        entry.person ? fullName(entry.person) : 'ce compte'
                      } ? La personne redeviendra déléguée de sa propre branche.`}
                      pendingLabel="Retrait…"
                      className="text-xs"
                    >
                      Retirer
                    </ConfirmSubmitButton>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
        {revokeState.error ? (
          <div className="mt-3">
            <Alert tone="error">{revokeState.error}</Alert>
          </div>
        ) : null}
        {revokeState.success ? (
          <div className="mt-3">
            <Alert tone="success">{revokeState.success}</Alert>
          </div>
        ) : null}
        <p className="mt-3 text-xs text-ink-faint">
          Tu ne peux pas retirer ton propre statut — c&apos;est ce qui garantit
          qu&apos;il reste toujours au moins un super admin. Demande-le à un autre
          super admin.
        </p>
      </div>

      <div className="border-t border-line pt-6">
        <h3 className="mb-3 text-sm font-semibold text-ink">Nommer un super admin</h3>

        {candidates.length === 0 ? (
          <p className="text-sm text-ink-faint">
            Aucun autre membre n&apos;a de compte pour l&apos;instant. Crée d&apos;abord
            un accès depuis la fiche de la personne.
          </p>
        ) : (
          <form action={promoteAction} className="space-y-3">
            {candidates.length > 8 ? (
              <Field label="Rechercher">
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nom de la personne…"
                />
              </Field>
            ) : null}

            <Field
              label="Membre à promouvoir"
              hint="Seuls les membres ayant déjà un compte apparaissent ici."
            >
              <Select name="user_id" required defaultValue="">
                <option value="" disabled>
                  Choisir…
                </option>
                {filtered.map((entry) => (
                  <option key={entry.userId} value={entry.userId}>
                    {fullName(entry.person)}
                    {lifespan(entry.person) ? ` (${lifespan(entry.person)})` : ''}
                  </option>
                ))}
              </Select>
            </Field>

            {promoteState.error ? <Alert tone="error">{promoteState.error}</Alert> : null}
            {promoteState.success ? (
              <Alert tone="success">{promoteState.success}</Alert>
            ) : null}

            <ConfirmSubmitButton
              message="Cette personne pourra modifier toute la famille, déléguer n'importe quelle branche, et nommer d'autres super admins. Confirmer ?"
              variant="primary"
              pendingLabel="Nomination…"
            >
              Nommer super admin
            </ConfirmSubmitButton>
          </form>
        )}
      </div>
    </div>
  )
}
