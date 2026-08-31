import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { TreeView } from '@/components/tree/TreeView'
import { PrintButton } from '@/components/layout/PrintButton'
import { Alert, buttonStyles } from '@/components/ui/primitives'

export const metadata = { title: "L'arbre — Arbre généalogique" }

export default async function ArbrePage() {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  const supabase = await createClient()
  const [personsResult, relationshipsResult] = await Promise.all([
    supabase.from('persons').select('*').order('birth_date', { nullsFirst: false }),
    supabase.from('relationships').select('*'),
  ])

  const persons = personsResult.data ?? []
  const relationships = relationshipsResult.data ?? []
  const loadError = personsResult.error ?? relationshipsResult.error

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">L&apos;arbre de la famille</h1>
          <p className="mt-1 text-sm text-ink-faint">
            Tout le monde voit l&apos;arbre entier. Les fiches bordées de vert sont
            celles que tu peux modifier.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PrintButton />
          {session.isSuperAdmin ? (
            <Link href="/personne/nouveau" className={buttonStyles.primary}>
              Ajouter une personne
            </Link>
          ) : session.person ? (
            <Link
              href={`/personne/nouveau?attachTo=${session.person.id}&as=child`}
              className={buttonStyles.primary}
            >
              Ajouter un enfant
            </Link>
          ) : null}
        </div>
      </div>

      {loadError ? (
        <div className="mb-6">
          <Alert tone="error">
            L&apos;arbre n&apos;a pas pu être chargé : {loadError.message}
          </Alert>
        </div>
      ) : null}

      {persons.length === 0 && session.isSuperAdmin ? (
        <div className="mb-6">
          <Alert>
            L&apos;arbre est vide. Crée d&apos;abord la personne la plus ancienne
            que tu connais — les générations suivantes se rattacheront à elle.
          </Alert>
        </div>
      ) : null}

      <TreeView
        persons={persons}
        relationships={relationships}
        manageableIds={[...session.manageableIds]}
        currentPersonId={session.person?.id ?? null}
      />
    </div>
  )
}
