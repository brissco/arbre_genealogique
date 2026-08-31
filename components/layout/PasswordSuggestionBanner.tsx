import Link from 'next/link'
import { dismissPasswordSuggestion } from '@/app/actions/auth'

/**
 * Bannière discrète et NON bloquante (règle d'or n°5, CLAUDE.md).
 * Elle informe, elle ne redirige pas : l'utilisateur peut l'ignorer et
 * continuer à utiliser l'app normalement.
 */
export function PasswordSuggestionBanner() {
  return (
    <div className="no-print border-b border-gold/30 bg-gold-soft">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-ink">
        <span>
          Ton mot de passe a été défini par un administrateur — tu peux le changer
          quand tu veux dans{' '}
          <Link href="/parametres" className="font-medium underline">
            Paramètres
          </Link>
          .
        </span>
        <form action={dismissPasswordSuggestion} className="ml-auto">
          <button
            type="submit"
            className="rounded-md px-2 py-1 text-xs font-medium text-ink-soft hover:bg-white/60"
          >
            Ne plus afficher
          </button>
        </form>
      </div>
    </div>
  )
}
