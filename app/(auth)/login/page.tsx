import { LoginForm } from '@/components/auth/LoginForm'

export const metadata = { title: 'Connexion — Arbre généalogique' }

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams
  const raw = params?.redirect
  const redirectTo = typeof raw === 'string' && raw.startsWith('/') ? raw : '/arbre'

  return (
    <div className="rounded-2xl border border-line bg-white p-7">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-bark">
          Famille
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">Arbre généalogique</h1>
        <p className="mt-2 text-sm text-ink-faint">
          Connecte-toi avec l&apos;email et le mot de passe qui t&apos;ont été
          communiqués. Les comptes sont créés par un administrateur de la famille.
        </p>
      </div>
      <LoginForm redirectTo={redirectTo} />
    </div>
  )
}
