'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { MIN_PASSWORD_LENGTH } from '@/lib/password'

export type FormState = { error?: string; success?: string }

/**
 * Connexion : email + mot de passe uniquement.
 * Ni lien magique, ni OTP, à aucune étape (règle d'or n°4, CLAUDE.md).
 */
export async function signIn(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const redirectTo = String(formData.get('redirect') ?? '') || '/arbre'

  if (!email || !password) {
    return { error: 'Renseigne ton email et ton mot de passe.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    // Message volontairement générique : ne pas révéler quels emails existent.
    return { error: 'Email ou mot de passe incorrect.' }
  }

  redirect(redirectTo.startsWith('/') ? redirectTo : '/arbre')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

/**
 * Changement de mot de passe — toujours à l'initiative de l'utilisateur,
 * jamais imposé (règle d'or n°5).
 */
export async function changePassword(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const password = String(formData.get('password') ?? '')
  const confirmation = String(formData.get('password_confirmation') ?? '')

  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.` }
  }
  if (password !== confirmation) {
    return { error: 'Les deux mots de passe ne sont pas identiques.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expirée, reconnecte-toi.' }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: error.message }

  // La suggestion de changement de mot de passe n'a plus lieu d'être.
  await supabase
    .from('user_person_link')
    .update({ password_set_by_admin: false })
    .eq('user_id', user.id)

  revalidatePath('/', 'layout')
  return { success: 'Mot de passe mis à jour.' }
}

/** Ferme définitivement la bannière de suggestion, sans changer le mot de passe. */
export async function dismissPasswordSuggestion() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return

  await supabase
    .from('user_person_link')
    .update({ password_set_by_admin: false })
    .eq('user_id', user.id)

  revalidatePath('/', 'layout')
}
