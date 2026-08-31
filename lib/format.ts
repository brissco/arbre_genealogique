import type { Person } from '@/lib/database.types'

export function fullName(person: Pick<Person, 'first_name' | 'last_name'>): string {
  return [person.first_name, person.last_name].filter(Boolean).join(' ')
}

export function initials(person: Pick<Person, 'first_name' | 'last_name'>): string {
  const first = person.first_name?.[0] ?? ''
  const last = person.last_name?.[0] ?? ''
  return (first + last).toUpperCase() || '?'
}

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDate(value: string | null): string | null {
  if (!value) return null
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return null
  return dateFormatter.format(parsed)
}

export function yearOf(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 4)
}

/** « 1932 – 1998 », « né en 1975 », ou null si aucune date connue. */
export function lifespan(person: Pick<Person, 'birth_date' | 'death_date'>): string | null {
  const birth = yearOf(person.birth_date)
  const death = yearOf(person.death_date)
  if (birth && death) return `${birth} – ${death}`
  if (birth) return birth
  if (death) return `† ${death}`
  return null
}

export function ageAt(
  person: Pick<Person, 'birth_date' | 'death_date'>
): number | null {
  if (!person.birth_date) return null
  const birth = new Date(`${person.birth_date}T00:00:00`)
  const end = person.death_date ? new Date(`${person.death_date}T00:00:00`) : new Date()
  if (Number.isNaN(birth.getTime()) || Number.isNaN(end.getTime())) return null
  let age = end.getFullYear() - birth.getFullYear()
  const monthDiff = end.getMonth() - birth.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && end.getDate() < birth.getDate())) age -= 1
  return age >= 0 ? age : null
}

export function genderLabel(gender: Person['gender']): string {
  switch (gender) {
    case 'M':
      return 'Homme'
    case 'F':
      return 'Femme'
    case 'other':
      return 'Autre'
    default:
      return 'Non renseigné'
  }
}
