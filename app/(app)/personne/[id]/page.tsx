import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { buildGraph, marriageDateBetween } from '@/lib/tree'
import type { Person, Relationship } from '@/lib/database.types'
import { ageAt, formatDate, fullName, genderLabel, lifespan } from '@/lib/format'
import { PersonAvatar } from '@/components/tree/PersonNode'
import { PersonForm } from '@/components/person/PersonForm'
import { PhotoUpload } from '@/components/person/PhotoUpload'
import { RelationshipPicker } from '@/components/person/RelationshipPicker'
import { ConfirmSubmitButton } from '@/components/person/ConfirmSubmitButton'
import { PrintButton } from '@/components/layout/PrintButton'
import { deletePerson, removeRelationship } from '@/app/actions/person'
import {
  Alert,
  Badge,
  Card,
  SectionTitle,
  buttonStyles,
} from '@/components/ui/primitives'

export async function generateMetadata({ params }: PageProps<'/personne/[id]'>) {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from('persons')
    .select('first_name, last_name')
    .eq('id', id)
    .maybeSingle()
  return { title: data ? `${fullName(data)} — Arbre généalogique` : 'Fiche introuvable' }
}

type RelatedEntry = { person: Person; relationship: Relationship }

export default async function PersonPage({ params }: PageProps<'/personne/[id]'>) {
  const { id } = await params
  const session = await getSessionContext()
  if (!session) redirect('/login')

  const supabase = await createClient()
  const [personsResult, relationshipsResult, linkResult] = await Promise.all([
    supabase.from('persons').select('*'),
    supabase.from('relationships').select('*'),
    supabase.from('user_person_link').select('*').eq('person_id', id).maybeSingle(),
  ])

  const persons = personsResult.data ?? []
  const relationships = relationshipsResult.data ?? []
  const person = persons.find((candidate) => candidate.id === id)
  if (!person) notFound()

  const graph = buildGraph(persons, relationships)
  const canEdit = session.manageableIds.has(person.id)
  const isSelf = session.person?.id === person.id

  const byId = graph.byId
  const parents: RelatedEntry[] = []
  const children: RelatedEntry[] = []
  const spouses: RelatedEntry[] = []

  for (const relationship of relationships) {
    if (relationship.type === 'parent') {
      if (relationship.related_person_id === person.id) {
        const parent = byId.get(relationship.person_id)
        if (parent) parents.push({ person: parent, relationship })
      } else if (relationship.person_id === person.id) {
        const child = byId.get(relationship.related_person_id)
        if (child) children.push({ person: child, relationship })
      }
    } else if (
      relationship.person_id === person.id ||
      relationship.related_person_id === person.id
    ) {
      const otherId =
        relationship.person_id === person.id
          ? relationship.related_person_id
          : relationship.person_id
      const spouse = byId.get(otherId)
      if (spouse) spouses.push({ person: spouse, relationship })
    }
  }

  // Frères et sœurs : les autres enfants des mêmes parents.
  const siblingIds = new Set<string>()
  for (const { person: parent } of parents) {
    for (const childId of graph.childrenOf.get(parent.id) ?? []) {
      if (childId !== person.id) siblingIds.add(childId)
    }
  }
  const siblings = [...siblingIds]
    .map((siblingId) => byId.get(siblingId))
    .filter((value): value is Person => Boolean(value))

  const age = ageAt(person)
  const hasAccess = Boolean(linkResult.data)

  // Fiche saisie sans lien : le bloc de rattachement est ce qu'on vient y faire,
  // on l'ouvre plutôt que de le laisser replié.
  const hasNoRelation =
    parents.length === 0 && children.length === 0 && spouses.length === 0

  return (
    <div className="space-y-8">
      <div className="no-print flex flex-wrap items-center gap-2 text-sm text-ink-faint">
        <Link href="/arbre" className="hover:text-ink">
          ← Retour à l&apos;arbre
        </Link>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <PrintButton label="Imprimer la fiche" />
          {canEdit ? (
            <Link href={`/personne/${person.id}/acces`} className={buttonStyles.secondary}>
              Gérer les accès
            </Link>
          ) : null}
        </span>
      </div>

      <header className="flex flex-wrap items-start gap-5">
        <PersonAvatar person={person} size={96} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink">{fullName(person)}</h1>
            {isSelf ? <Badge tone="gold">Ta fiche</Badge> : null}
            {canEdit ? <Badge tone="leaf">Modifiable</Badge> : null}
            {hasAccess ? <Badge>Compte actif</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {lifespan(person) ?? 'Dates inconnues'}
            {age !== null
              ? person.is_deceased
                ? ` · décédé·e à ${age} ans`
                : ` · ${age} ans`
              : ''}
          </p>
          {person.birth_place ? (
            <p className="text-sm text-ink-faint">Né·e à {person.birth_place}</p>
          ) : null}
        </div>
      </header>

      {!canEdit ? (
        <Alert>
          Cette fiche est en lecture seule pour toi : elle ne fait pas partie de la
          branche qui t&apos;a été déléguée.
        </Alert>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-8">
          <section>
            <SectionTitle>Identité</SectionTitle>
            <Card>
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                <Detail label="Prénom" value={person.first_name} />
                <Detail label="Nom" value={person.last_name} />
                <Detail label="Nom de naissance" value={person.maiden_name} />
                <Detail label="Genre" value={genderLabel(person.gender)} />
                <Detail label="Naissance" value={formatDate(person.birth_date)} />
                <Detail label="Décès" value={formatDate(person.death_date)} />
                <Detail label="Lieu de naissance" value={person.birth_place} />
              </dl>
              {person.bio ? (
                <div className="mt-5 border-t border-line pt-4">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                    {person.bio}
                  </p>
                </div>
              ) : null}
            </Card>
          </section>

          <section>
            <SectionTitle>Liens de famille</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <RelationGroup
                title="Parents"
                entries={parents}
                personId={person.id}
                manageableIds={session.manageableIds}
                emptyLabel="Aucun parent enregistré."
              />
              <RelationGroup
                title="Conjoints"
                entries={spouses.map((entry) => ({
                  ...entry,
                  note: marriageDateBetween(graph, person.id, entry.person.id)
                    ? `marié·e le ${formatDate(
                        marriageDateBetween(graph, person.id, entry.person.id)
                      )}`
                    : undefined,
                }))}
                personId={person.id}
                manageableIds={session.manageableIds}
                emptyLabel="Aucun conjoint enregistré."
              />
              <RelationGroup
                title="Enfants"
                entries={children}
                personId={person.id}
                manageableIds={session.manageableIds}
                emptyLabel="Aucun enfant enregistré."
              />
              <SimpleGroup
                title="Frères et sœurs"
                persons={siblings}
                emptyLabel="Aucun frère ou sœur enregistré."
              />
            </div>
          </section>

          {canEdit ? (
            <section className="no-print space-y-4">
              <SectionTitle>Modifier</SectionTitle>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/personne/nouveau?attachTo=${person.id}&as=child`}
                  className={buttonStyles.primary}
                >
                  Ajouter un enfant
                </Link>
                <Link
                  href={`/personne/nouveau?attachTo=${person.id}&as=spouse`}
                  className={buttonStyles.secondary}
                >
                  Ajouter un conjoint
                </Link>
                {/* Remonter d'une génération élargit le périmètre vers le haut :
                    réservé au super admin, dont le périmètre couvre déjà tout. */}
                {session.isSuperAdmin ? (
                  <Link
                    href={`/personne/nouveau?attachTo=${person.id}&as=parent`}
                    className={buttonStyles.secondary}
                  >
                    Ajouter un parent
                  </Link>
                ) : null}
              </div>

              {session.isSuperAdmin ? (
                <p className="text-xs text-ink-faint">
                  Tu peux aussi{' '}
                  <Link href="/personne/nouveau" className="underline hover:text-ink">
                    créer une personne détachée
                  </Link>{' '}
                  puis la relier à n&apos;importe qui — utile pour saisir une
                  belle-famille ou une branche encore isolée.
                </p>
              ) : null}

              <details className="rounded-xl border border-line bg-white">
                <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-ink">
                  Modifier la fiche
                </summary>
                <div className="border-t border-line p-5">
                  <PersonForm person={person} />
                </div>
              </details>

              <details
                open={hasNoRelation}
                className="rounded-xl border border-line bg-white"
              >
                <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-ink">
                  Relier à une personne déjà dans l&apos;arbre
                </summary>
                <div className="border-t border-line p-5">
                  <RelationshipPicker
                    subject={person}
                    candidates={persons}
                    manageableIds={[...session.manageableIds]}
                  />
                </div>
              </details>

              <details className="rounded-xl border border-clay/30 bg-clay-soft/40">
                <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-clay">
                  Supprimer cette fiche
                </summary>
                <div className="border-t border-clay/20 p-5">
                  <p className="mb-3 text-sm text-ink-soft">
                    La suppression retire aussi tous les liens de cette personne.
                    Ses descendants ne sont pas supprimés, mais ils se retrouveront
                    détachés de l&apos;arbre.
                  </p>
                  <form action={deletePerson}>
                    <input type="hidden" name="person_id" value={person.id} />
                    <ConfirmSubmitButton
                      message={`Supprimer définitivement la fiche de ${fullName(person)} ?`}
                    >
                      Supprimer la fiche
                    </ConfirmSubmitButton>
                  </form>
                </div>
              </details>
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          <section>
            <SectionTitle>Photo</SectionTitle>
            <Card>
              {person.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={person.photo_url}
                  alt={`Photo de ${fullName(person)}`}
                  className="mb-4 w-full rounded-lg object-cover"
                />
              ) : (
                <p className="mb-4 text-sm text-ink-faint">Aucune photo.</p>
              )}
              {canEdit ? (
                <div className="no-print">
                  <PhotoUpload personId={person.id} hasPhoto={Boolean(person.photo_url)} />
                </div>
              ) : null}
            </Card>
          </section>

          <section className="no-print">
            <SectionTitle>Accès</SectionTitle>
            <Card>
              <p className="text-sm text-ink-soft">
                {hasAccess
                  ? 'Cette personne a un compte : elle peut modifier sa branche.'
                  : "Cette personne n'a pas encore de compte."}
              </p>
              {canEdit ? (
                <Link
                  href={`/personne/${person.id}/acces`}
                  className="mt-3 inline-block text-sm font-medium text-bark underline"
                >
                  {hasAccess ? 'Voir les délégations' : 'Créer un accès'}
                </Link>
              ) : null}
            </Card>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink-faint">{label}</dt>
      <dd className="text-sm text-ink">{value || '—'}</dd>
    </div>
  )
}

function RelationGroup({
  title,
  entries,
  personId,
  manageableIds,
  emptyLabel,
}: {
  title: string
  entries: (RelatedEntry & { note?: string })[]
  personId: string
  manageableIds: Set<string>
  emptyLabel: string
}) {
  return (
    <Card>
      <h3 className="mb-3 text-sm font-semibold text-ink">{title}</h3>
      {entries.length === 0 ? (
        <p className="text-sm text-ink-faint">{emptyLabel}</p>
      ) : (
        <ul className="space-y-2">
          {entries.map(({ person: related, relationship, note }) => (
            <li key={relationship.id} className="flex items-center gap-2">
              <Link
                href={`/personne/${related.id}`}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 hover:bg-parchment-deep"
              >
                <PersonAvatar person={related} size={28} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink">
                    {fullName(related)}
                  </span>
                  <span className="block truncate text-xs text-ink-faint">
                    {note ?? lifespan(related) ?? ''}
                  </span>
                </span>
              </Link>
              {/* La policy DELETE exige can_manage_person(person_id) de la relation */}
              {manageableIds.has(relationship.person_id) ? (
                <form action={removeRelationship} className="no-print">
                  <input type="hidden" name="relationship_id" value={relationship.id} />
                  <input type="hidden" name="subject_id" value={personId} />
                  <ConfirmSubmitButton
                    message={`Retirer le lien avec ${fullName(related)} ?`}
                    variant="ghost"
                    pendingLabel="…"
                    className="px-2 py-1 text-xs"
                  >
                    Retirer
                  </ConfirmSubmitButton>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function SimpleGroup({
  title,
  persons,
  emptyLabel,
}: {
  title: string
  persons: Person[]
  emptyLabel: string
}) {
  return (
    <Card>
      <h3 className="mb-3 text-sm font-semibold text-ink">{title}</h3>
      {persons.length === 0 ? (
        <p className="text-sm text-ink-faint">{emptyLabel}</p>
      ) : (
        <ul className="space-y-2">
          {persons.map((related) => (
            <li key={related.id}>
              <Link
                href={`/personne/${related.id}`}
                className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-parchment-deep"
              >
                <PersonAvatar person={related} size={28} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink">
                    {fullName(related)}
                  </span>
                  <span className="block truncate text-xs text-ink-faint">
                    {lifespan(related) ?? ''}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
