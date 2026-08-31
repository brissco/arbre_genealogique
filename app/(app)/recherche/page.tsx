import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { buildGraph, ancestryPath } from '@/lib/tree'
import { fullName, lifespan } from '@/lib/format'
import { PersonAvatar } from '@/components/tree/PersonNode'
import { Badge, Card, EmptyState, Input, SectionTitle } from '@/components/ui/primitives'

export const metadata = { title: 'Recherche — Arbre généalogique' }

export default async function RecherchePage({ searchParams }: PageProps<'/recherche'>) {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  const params = await searchParams
  const raw = params?.q
  const query = (typeof raw === 'string' ? raw : '').trim()

  const supabase = await createClient()
  const [personsResult, relationshipsResult] = await Promise.all([
    supabase.from('persons').select('*'),
    supabase.from('relationships').select('*'),
  ])

  const persons = personsResult.data ?? []
  const graph = buildGraph(persons, relationshipsResult.data ?? [])

  const needle = query.toLowerCase()
  const results = needle
    ? persons
        .filter((person) =>
          [person.first_name, person.last_name, person.maiden_name, person.birth_place]
            .filter(Boolean)
            .some((field) => field!.toLowerCase().includes(needle))
        )
        .sort((a, b) => fullName(a).localeCompare(fullName(b), 'fr'))
        .slice(0, 100)
    : []

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Recherche</h1>
        <p className="mt-1 text-sm text-ink-faint">
          Par prénom, nom, nom de naissance ou lieu de naissance.
        </p>
      </div>

      <form method="get" className="flex gap-2">
        <Input
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Nom, prénom, lieu…"
          aria-label="Rechercher une personne"
        />
      </form>

      {query === '' ? (
        <EmptyState title="Saisis un nom pour lancer la recherche." />
      ) : results.length === 0 ? (
        <EmptyState title={`Aucun résultat pour « ${query} ».`} />
      ) : (
        <section>
          <SectionTitle>
            {results.length} résultat{results.length > 1 ? 's' : ''}
          </SectionTitle>
          <ul className="space-y-2">
            {results.map((person) => {
              const ancestors = ancestryPath(graph, person.id)
              return (
                <li key={person.id}>
                  <Card className="flex items-center gap-3">
                    <PersonAvatar person={person} size={40} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/personne/${person.id}`}
                        className="block truncate text-sm font-medium text-ink hover:underline"
                      >
                        {fullName(person)}
                      </Link>
                      <p className="truncate text-xs text-ink-faint">
                        {lifespan(person) ?? 'Dates inconnues'}
                        {person.birth_place ? ` · ${person.birth_place}` : ''}
                      </p>
                      {ancestors.length > 0 ? (
                        <p className="mt-1 truncate text-xs text-ink-faint">
                          Descendant·e de{' '}
                          {ancestors
                            .slice(0, 3)
                            .map((ancestor) => fullName(ancestor))
                            .join(' ← ')}
                        </p>
                      ) : null}
                    </div>
                    {session.manageableIds.has(person.id) ? (
                      <Badge tone="leaf">Modifiable</Badge>
                    ) : null}
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
