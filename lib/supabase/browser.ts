'use client'

import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'

/**
 * Client anon, pour les Composants Client.
 * Lecture de l'arbre uniquement (RLS = lecture ouverte à tout authentifié)
 * et opérations sur son propre compte (changement de mot de passe).
 * Aucune écriture sur les données de famille ici : elles passent par les
 * Server Actions (cf. CLAUDE.md § Conventions de code).
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
