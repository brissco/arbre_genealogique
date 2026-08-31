import 'server-only'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

/**
 * Client `service role` — CONTOURNE TOUTES LES RLS.
 *
 * Règle d'or n°1 (CLAUDE.md) : ce fichier est le seul endroit où la clé
 * service role est lue, et il n'est appelé que depuis la Server Action de
 * création de compte (`app/actions/access.ts`). Jamais dans un composant
 * client, jamais logué, jamais dans une variable NEXT_PUBLIC_*.
 *
 * `import 'server-only'` fait échouer le build si ce module se retrouve
 * un jour dans un bundle client.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY manquante : la création de comptes est indisponible.'
    )
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
