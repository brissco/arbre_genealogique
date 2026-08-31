'use client'

import { buttonStyles } from '@/components/ui/primitives'

/** Export « papier » : impression navigateur (PDF via l'imprimante système). */
export function PrintButton({ label = 'Imprimer / PDF' }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonStyles.secondary}>
      {label}
    </button>
  )
}
