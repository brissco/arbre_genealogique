import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getSessionContext } from '@/lib/permissions'
import { NavBar } from '@/components/layout/NavBar'
import { PasswordSuggestionBanner } from '@/components/layout/PasswordSuggestionBanner'

/**
 * Vérifie la session et injecte le contexte utilisateur.
 * Aucun écran obligatoire n'est intercalé ici : le changement de mot de passe
 * reste une suggestion (règle d'or n°5, CLAUDE.md).
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  return (
    <>
      <NavBar
        email={session.email}
        personId={session.person?.id ?? null}
        isSuperAdmin={session.isSuperAdmin}
      />
      {session.link?.password_set_by_admin ? <PasswordSuggestionBanner /> : null}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 print-full">
        {children}
      </main>
      <footer className="no-print border-t border-line px-4 py-6 text-center text-xs text-ink-faint">
        Mémoire de la famille — les modifications sont limitées à ta branche.
      </footer>
    </>
  )
}
