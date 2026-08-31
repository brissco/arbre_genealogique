'use client'

import { useState } from 'react'
import { Alert, Button } from '@/components/ui/primitives'

/**
 * Affichage unique des identifiants. Ils ne sont stockés nulle part côté app :
 * une fois la page quittée, le mot de passe n'est plus récupérable (il faudra
 * en générer un nouveau).
 */
export function CredentialsCard({
  title,
  credentials,
}: {
  title: string
  credentials: { email: string; password: string }
}) {
  const [copied, setCopied] = useState(false)

  const text = `Identifiant : ${credentials.email}\nMot de passe : ${credentials.password}`

  return (
    <div className="space-y-3">
      <Alert tone="success">{title}</Alert>

      <div className="rounded-lg border border-line bg-parchment-deep p-4">
        <dl className="space-y-2 font-mono text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-faint">Identifiant</dt>
            <dd className="break-all text-ink">{credentials.email}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-faint">
              Mot de passe
            </dt>
            <dd className="break-all text-ink">{credentials.password}</dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              setCopied(true)
              setTimeout(() => setCopied(false), 2500)
            } catch {
              setCopied(false)
            }
          }}
        >
          {copied ? 'Copié' : 'Copier'}
        </Button>
        <p className="text-xs text-ink-faint">
          Note-les maintenant : ils ne seront plus affichés. Transmets-les de vive
          voix, par SMS ou WhatsApp.
        </p>
      </div>
    </div>
  )
}
