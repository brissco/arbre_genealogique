import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { buildGraph } from '@/lib/tree'
import type { Person } from '@/lib/database.types'
import { formatDate, fullName } from '@/lib/format'
import { revokeAccess } from '@/app/actions/access'
import { GrantAccessDialog } from '@/components/access/GrantAccessDialog'
import { ResetPasswordForm } from '@/components/access/ResetPasswordForm'
import { ConfirmSubmitButton } from '@/components/person/ConfirmSubmitButton'
import { PersonAvatar } from '@/components/tree/PersonNode'
import { Alert, Badge, Card, EmptyState, SectionTitle } from '@/components/ui/primitives'

export const metadata = { title: 'Accès — Arbre généalogique' }

/** Identifiant de secours pour une personne sans email : prenom.nom@famille.local */
function slugify(value: string) {
  return value
    .normalize('NFD')
    .split('')
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0
      return code < 0x0300 || code > 0x036f // retire les accents décomposés
    })
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default async function AccesPage({ params }: PageProps<'/personne/[id]/acces'>) {
  const { id } = await params
  const session = await getSessionContext()
  if (!session) redirect('/login')

  const supabase = await createClient()
  const [personsResult, relationshipsResult, linksResult, permissionsResult] =
    await Promise.all([
      supabase.from('persons').select('*'),
      supabase.from('relationships').select('*'),
      supabase.from('user_person_link').select('*'),
      supabase.from('permissions').select('*').order('created_at', { ascending: false }),
    ])

  const persons = personsResult.data ?? []
  const person = persons.find((candidate) => candidate.id === id)
  if (!person) notFound()

  const canEdit = session.manageableIds.has(person.id)
  const graph = buildGraph(persons, relationshipsResult.data ?? [])

  const links = linksResult.data ?? []
  const personByUserId = new Map<string, Person>()
  for (const link of links) {
    const linked = graph.byId.get(link.person_id)
    if (linked) personByUserId.set(link.user_id, linked)
  }

  const ownLink = links.find((link) => link.person_id === person.id) ?? null

  // Délégations actives quelque part dans cette branche (la RLS a déjà filtré
  // ce que l'appelant a le droit de voir).
  const branchIds = new Set<string>()
  const collect = (personId: string) => {
    if (branchIds.has(personId)) return
    branchIds.add(personId)
    for (const childId of graph.childrenOf.get(personId) ?? []) collect(childId)
  }
  collect(person.id)

  const delegations = (permissionsResult.data ?? []).filter(
    (permission) => !permission.is_super_admin && branchIds.has(permission.scope_person_id)
  )

  const suggestedEmail = `${slugify(person.first_name)}.${slugify(
    person.last_name ?? ''
  )}@famille.local`.replace('.@', '@')

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="text-sm text-ink-faint">
        <Link href={`/personne/${person.id}`} className="hover:text-ink">
          ← Retour à la fiche de {fullName(person)}
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-ink">
          Accès de la branche de {fullName(person)}
        </h1>
        <p className="mt-1 text-sm text-ink-faint">
          Une personne à qui tu donnes l&apos;accès peut modifier sa fiche et toute
          sa descendance — et déléguer à son tour, sans limite de profondeur. Le
          pouvoir ne peut que se rétrécir en descendant l&apos;arbre.
        </p>
      </div>

      {!canEdit ? (
        <Alert tone="error">
          Tu ne gères pas cette branche : tu ne peux ni créer ni révoquer
          d&apos;accès ici.
        </Alert>
      ) : null}

      {canEdit ? (
        <section>
          <SectionTitle>Compte de {fullName(person)}</SectionTitle>
          <Card>
            {ownLink ? (
              <div className="space-y-4">
                <p className="text-sm text-ink-soft">
                  Cette personne a déjà un compte
                  {ownLink.password_set_by_admin
                    ? ' (mot de passe défini par un administrateur, pas encore changé).'
                    : '.'}
                </p>
                {ownLink.user_id !== session.userId ? (
                  <ResetPasswordForm
                    personId={person.id}
                    userId={ownLink.user_id}
                    personName={fullName(person)}
                  />
                ) : (
                  <p className="text-sm text-ink-faint">
                    C&apos;est ton propre compte — change ton mot de passe depuis
                    Paramètres.
                  </p>
                )}
              </div>
            ) : (
              <GrantAccessDialog
                personId={person.id}
                personName={fullName(person)}
                suggestedEmail={suggestedEmail}
              />
            )}
          </Card>
        </section>
      ) : null}

      <section>
        <SectionTitle>Délégations actives dans cette branche</SectionTitle>
        {delegations.length === 0 ? (
          <EmptyState title="Aucune délégation dans cette branche.">
            Ouvre la fiche d&apos;un descendant et crée-lui un accès pour qu&apos;il
            renseigne lui-même sa partie de l&apos;arbre.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {delegations.map((permission) => {
              const holder = personByUserId.get(permission.user_id)
              const scope = graph.byId.get(permission.scope_person_id)
              const grantedBy = permission.granted_by
                ? personByUserId.get(permission.granted_by)
                : null
              const revocable = canEdit && session.manageableIds.has(permission.scope_person_id)

              return (
                <li key={permission.id}>
                  <Card className="flex flex-wrap items-center gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {holder ? <PersonAvatar person={holder} size={36} /> : null}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {holder ? fullName(holder) : 'Compte sans fiche liée'}
                          {permission.user_id === session.userId ? (
                            <span className="ml-2">
                              <Badge tone="gold">toi</Badge>
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-xs text-ink-faint">
                          Gère la branche de{' '}
                          {scope ? (
                            <Link
                              href={`/personne/${scope.id}`}
                              className="underline hover:text-ink"
                            >
                              {fullName(scope)}
                            </Link>
                          ) : (
                            'une personne supprimée'
                          )}
                          {grantedBy ? ` · accordé par ${fullName(grantedBy)}` : ''}
                          {` · ${formatDate(permission.created_at.slice(0, 10)) ?? ''}`}
                        </p>
                      </div>
                    </div>

                    {revocable ? (
                      <form action={revokeAccess}>
                        <input type="hidden" name="permission_id" value={permission.id} />
                        <input type="hidden" name="person_id" value={person.id} />
                        <ConfirmSubmitButton
                          message={`Révoquer l'accès de ${
                            holder ? fullName(holder) : 'ce compte'
                          } ? Le compte restera actif en lecture seule.`}
                          pendingLabel="Révocation…"
                          className="text-xs"
                        >
                          Révoquer
                        </ConfirmSubmitButton>
                      </form>
                    ) : null}
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
