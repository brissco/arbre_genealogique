import Link from 'next/link'
import { signOut } from '@/app/actions/auth'
import { Badge } from '@/components/ui/primitives'

export function NavBar({
  email,
  personId,
  isSuperAdmin,
}: {
  email: string | null
  personId: string | null
  isSuperAdmin: boolean
}) {
  return (
    <header className="no-print border-b border-line bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <Link href="/arbre" className="flex items-baseline gap-2">
          <span className="text-lg font-semibold text-ink">Arbre familial</span>
        </Link>

        <nav className="flex items-center gap-1 text-sm">
          <NavLink href="/arbre">L&apos;arbre</NavLink>
          <NavLink href="/recherche">Recherche</NavLink>
          {personId ? <NavLink href={`/personne/${personId}`}>Ma fiche</NavLink> : null}
          <NavLink href="/parametres">Paramètres</NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {isSuperAdmin ? <Badge tone="gold">Super admin</Badge> : null}
          <span className="hidden text-xs text-ink-faint sm:inline">{email}</span>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-lg px-3 py-1.5 text-sm text-ink-soft hover:bg-parchment-deep hover:text-ink"
            >
              Déconnexion
            </button>
          </form>
        </div>
      </div>
    </header>
  )
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-lg px-3 py-1.5 text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink"
    >
      {children}
    </Link>
  )
}
