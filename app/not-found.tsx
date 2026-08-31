import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-bark">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">Page introuvable</h1>
        <p className="mt-2 text-sm text-ink-faint">
          Cette fiche a peut-être été supprimée, ou le lien est incorrect.
        </p>
        <Link
          href="/arbre"
          className="mt-6 inline-block rounded-lg bg-bark px-4 py-2 text-sm font-medium text-parchment hover:bg-bark-deep"
        >
          Retour à l&apos;arbre
        </Link>
      </div>
    </main>
  )
}
