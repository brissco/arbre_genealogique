import Link from 'next/link'
import type { Person } from '@/lib/database.types'
import { fullName, initials, lifespan } from '@/lib/format'
import { cn } from '@/components/ui/primitives'

const GENDER_RING: Record<string, string> = {
  M: 'bg-[#e7eef5] text-[#3d5a72]',
  F: 'bg-[#f6e9ec] text-[#8a4a5c]',
  other: 'bg-parchment-deep text-ink-soft',
}

export function PersonAvatar({
  person,
  size = 40,
}: {
  person: Pick<Person, 'first_name' | 'last_name' | 'gender' | 'photo_url'>
  size?: number
}) {
  const tone = GENDER_RING[person.gender ?? 'other'] ?? GENDER_RING.other

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold',
        tone
      )}
      style={{ width: size, height: size }}
    >
      {person.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={person.photo_url}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        initials(person)
      )}
    </span>
  )
}

/**
 * Carte d'une personne dans l'arbre. `canEdit` vient du serveur
 * (get_my_manageable_person_ids) : on n'affiche jamais une action d'édition en
 * se reposant sur le fait que la RLS la refuserait (CLAUDE.md § Conventions).
 */
export function PersonCard({
  person,
  canEdit,
  isSelf,
  compact = false,
}: {
  person: Person
  canEdit: boolean
  isSelf?: boolean
  compact?: boolean
}) {
  const years = lifespan(person)

  return (
    <Link
      href={`/personne/${person.id}`}
      className={cn(
        'group flex items-center gap-3 rounded-xl border bg-white px-3 py-2 transition-colors hover:border-bark',
        canEdit ? 'border-leaf/40' : 'border-line',
        isSelf && 'ring-2 ring-bark/30'
      )}
    >
      <PersonAvatar person={person} size={compact ? 32 : 40} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-ink">{fullName(person)}</span>
          {person.is_deceased ? (
            <span className="text-xs text-ink-faint" title="Décédé·e">
              †
            </span>
          ) : null}
        </span>
        <span className="block truncate text-xs text-ink-faint">
          {years ?? 'Dates inconnues'}
          {person.maiden_name ? ` · née ${person.maiden_name}` : ''}
        </span>
      </span>
    </Link>
  )
}
