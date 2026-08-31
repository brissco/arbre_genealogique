import { cookies } from 'next/headers'
import { createServerClient as createSSRClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'

/**
 * Client porteur de la session de l'utilisateur réel (cookies).
 * À utiliser dans les Server Components, Server Actions et Route Handlers :
 * toutes les requêtes restent soumises aux RLS avec la bonne identité.
 *
 * Ne jamais basculer sur `admin.ts` par facilité — on perdrait la protection
 * RLS et la trace de qui a fait quoi (CLAUDE.md § Conventions de code).
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createSSRClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Appelé depuis un Server Component : le refresh de session est
            // assuré par middleware.ts, on peut ignorer.
          }
        },
      },
    }
  )
}
