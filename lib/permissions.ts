import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Person, UserPersonLink } from '@/lib/database.types'

export type SessionContext = {
  userId: string
  email: string | null
  /** Fiche de l'utilisateur dans l'arbre, si son compte est lié. */
  link: UserPersonLink | null
  person: Person | null
  isSuperAdmin: boolean
  /** Toutes les personnes que l'utilisateur peut éditer (sa branche). */
  manageableIds: Set<string>
}

/**
 * Toute autorisation passe par le modèle récursif en base — jamais par un
 * test de rôle codé en dur côté app (règle d'or n°2, CLAUDE.md).
 */
export async function getManageablePersonIds(): Promise<Set<string>> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_my_manageable_person_ids')
  if (error) {
    console.error('get_my_manageable_person_ids:', error.message)
    return new Set()
  }
  return new Set((data ?? []).map((row) => row.person_id))
}

export async function canManagePerson(personId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('can_manage_person', {
    target_person_id: personId,
  })
  if (error) {
    console.error('can_manage_person:', error.message)
    return false
  }
  return data === true
}

/**
 * Contexte complet de l'utilisateur connecté.
 * `cache()` déduplique l'appel : le layout et la page d'une même requête
 * partagent le même résultat sans re-interroger Supabase.
 * Renvoie null si la session est absente.
 */
export const getSessionContext = cache(async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const [linkResult, superAdminResult, manageableResult] = await Promise.all([
    supabase.from('user_person_link').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.rpc('current_user_is_super_admin'),
    supabase.rpc('get_my_manageable_person_ids'),
  ])

  const link = linkResult.data ?? null
  let person: Person | null = null
  if (link) {
    const { data } = await supabase
      .from('persons')
      .select('*')
      .eq('id', link.person_id)
      .maybeSingle()
    person = data ?? null
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    link,
    person,
    isSuperAdmin: superAdminResult.data === true,
    manageableIds: new Set((manageableResult.data ?? []).map((row) => row.person_id)),
  }
})
