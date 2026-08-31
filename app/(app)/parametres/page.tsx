import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { fullName } from '@/lib/format'
import type { Person } from '@/lib/database.types'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'
import {
  SuperAdminManager,
  type CandidateEntry,
  type SuperAdminEntry,
} from '@/components/access/SuperAdminManager'
import { Alert, Badge, Card, SectionTitle } from '@/components/ui/primitives'

export const metadata = { title: 'Paramètres — Arbre généalogique' }

export default async function ParametresPage() {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  // La liste des super admins n'a de sens que pour un super admin : la policy
  // SELECT sur `permissions` ne renverrait de toute façon rien d'utile aux autres.
  let superAdmins: SuperAdminEntry[] = []
  let candidates: CandidateEntry[] = []

  if (session.isSuperAdmin) {
    const supabase = await createClient()
    const [permissionsResult, linksResult, personsResult] = await Promise.all([
      supabase.from('permissions').select('user_id, is_super_admin'),
      supabase.from('user_person_link').select('user_id, person_id'),
      supabase.from('persons').select('*'),
    ])

    const personById = new Map<string, Person>(
      (personsResult.data ?? []).map((person) => [person.id, person])
    )
    const personByUserId = new Map<string, Person>()
    for (const link of linksResult.data ?? []) {
      const person = personById.get(link.person_id)
      if (person) personByUserId.set(link.user_id, person)
    }

    const superAdminIds = new Set(
      (permissionsResult.data ?? [])
        .filter((permission) => permission.is_super_admin)
        .map((permission) => permission.user_id)
    )

    superAdmins = [...superAdminIds].map((userId) => ({
      userId,
      person: personByUserId.get(userId) ?? null,
    }))

    // Candidats : les comptes liés à une fiche, pas déjà super admins.
    candidates = [...personByUserId.entries()]
      .filter(([userId]) => !superAdminIds.has(userId))
      .map(([userId, person]) => ({ userId, person }))
      .sort((a, b) => fullName(a.person).localeCompare(fullName(b.person), 'fr'))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Paramètres</h1>
        <p className="mt-1 text-sm text-ink-faint">
          Ton compte et l&apos;étendue de tes droits sur l&apos;arbre.
        </p>
      </div>

      <section>
        <SectionTitle>Compte</SectionTitle>
        <Card>
          <dl className="space-y-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-faint">
                Identifiant
              </dt>
              <dd className="text-sm text-ink">{session.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-faint">
                Fiche liée
              </dt>
              <dd className="text-sm text-ink">
                {session.person ? (
                  <Link
                    href={`/personne/${session.person.id}`}
                    className="underline hover:text-bark"
                  >
                    {fullName(session.person)}
                  </Link>
                ) : (
                  'Aucune fiche liée à ce compte'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-faint">Droits</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink">
                {session.isSuperAdmin ? (
                  <Badge tone="gold">Super admin — tout l&apos;arbre</Badge>
                ) : (
                  <Badge tone="leaf">
                    {session.manageableIds.size} fiche
                    {session.manageableIds.size > 1 ? 's' : ''} modifiable
                    {session.manageableIds.size > 1 ? 's' : ''}
                  </Badge>
                )}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section>
        <SectionTitle>Mot de passe</SectionTitle>
        <Card>
          <p className="mb-4 text-sm text-ink-soft">
            Tu peux changer ton mot de passe quand tu veux — ce n&apos;est jamais
            obligatoire.
          </p>
          <ChangePasswordForm />
        </Card>
      </section>

      {session.isSuperAdmin ? (
        <>
          <section>
            <SectionTitle>Super admins</SectionTitle>
            <Card>
              <p className="mb-5 text-sm text-ink-soft">
                Un super admin peut modifier n&apos;importe quelle fiche de
                l&apos;arbre, déléguer n&apos;importe quelle branche, et nommer
                d&apos;autres super admins. À n&apos;accorder qu&apos;à des personnes
                de confiance.
              </p>
              <SuperAdminManager
                superAdmins={superAdmins}
                candidates={candidates}
                currentUserId={session.userId}
              />
            </Card>
          </section>

          <Alert>
            Le tout premier super admin reste créé à la main en base — aucune UI ne
            peut le faire. Ici, tu ne peux que partager un statut que tu détiens
            déjà.
          </Alert>
        </>
      ) : null}
    </div>
  )
}
