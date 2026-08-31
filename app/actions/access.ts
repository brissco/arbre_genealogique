'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { MIN_PASSWORD_LENGTH, generateTempPassword } from '@/lib/password'

export type AccessState = {
  error?: string
  success?: string
  /** Identifiants à transmettre de vive voix — affichés une seule fois. */
  credentials?: { email: string; password: string }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Crée le compte d'un descendant et lui délègue sa propre sous-branche.
 *
 * SEUL point de l'application qui utilise la clé service role (règle d'or n°1).
 * Le droit de l'appelant est vérifié AVANT, via la fonction SQL `can_manage_person`
 * appelée avec sa propre session — le service role ne sert qu'à créer le compte
 * auth, jamais à écrire des données de famille.
 */
export async function createAccessForPerson(
  _prevState: AccessState,
  formData: FormData
): Promise<AccessState> {
  const personId = String(formData.get('person_id') ?? '').trim()
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  const providedPassword = String(formData.get('password') ?? '')

  if (!personId) return { error: 'Fiche introuvable.' }
  if (!EMAIL_PATTERN.test(email)) {
    return {
      error:
        'Email invalide. Si la personne n’a pas d’adresse, utilise un identifiant du type prenom.nom@famille.local.',
    }
  }

  const password = providedPassword.trim() || generateTempPassword()
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.` }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expirée, reconnecte-toi.' }

  // 1. Vérifier que l'appelant a bien la main sur cette branche.
  const { data: allowed, error: rpcError } = await supabase.rpc('can_manage_person', {
    target_person_id: personId,
  })
  if (rpcError) return { error: 'Impossible de vérifier tes droits sur cette branche.' }
  if (allowed !== true) return { error: 'Tu ne gères pas cette branche.' }

  // 2. Refuser si la fiche a déjà un compte.
  const { data: existingLink } = await supabase
    .from('user_person_link')
    .select('user_id')
    .eq('person_id', personId)
    .maybeSingle()
  if (existingLink) return { error: 'Cette personne a déjà un accès.' }

  // 3. Créer le compte (service role : bypass RLS et confirmation email).
  let admin
  try {
    admin = createAdminClient()
  } catch {
    return {
      error:
        'La clé service role n’est pas configurée sur le serveur : la création de comptes est indisponible.',
    }
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // pas de vérification email : pas d'OTP, pas de lien magique
  })

  if (createError || !created?.user) {
    const message = createError?.message ?? ''
    if (/already|exists|registered/i.test(message)) {
      return { error: 'Un compte existe déjà avec cet email.' }
    }
    return { error: `Création du compte impossible : ${message}` }
  }

  const newUserId = created.user.id

  // 4. Lier le compte à la fiche + créer la permission — via le client "server",
  //    donc soumis aux RLS normales (cohérent avec ce que peut faire l'appelant).
  const { error: linkError } = await supabase.from('user_person_link').insert({
    user_id: newUserId,
    person_id: personId,
    password_set_by_admin: true,
  })
  if (linkError) {
    await admin.auth.admin.deleteUser(newUserId)
    return { error: `Le compte n’a pas pu être lié à la fiche : ${linkError.message}` }
  }

  const { error: permissionError } = await supabase.from('permissions').insert({
    user_id: newUserId,
    scope_person_id: personId,
    granted_by: user.id,
  })
  if (permissionError) {
    await supabase.from('user_person_link').delete().eq('user_id', newUserId)
    await admin.auth.admin.deleteUser(newUserId)
    return { error: `La délégation n’a pas pu être créée : ${permissionError.message}` }
  }

  revalidatePath(`/personne/${personId}`)
  revalidatePath(`/personne/${personId}/acces`)

  // Les identifiants sont communiqués manuellement (de vive voix, SMS, WhatsApp…).
  return { success: 'Accès créé.', credentials: { email, password } }
}

/**
 * Révoque une délégation. La policy RLS (`can_manage_person(scope_person_id)`)
 * autorise la révocation partout dans sa propre sous-branche — pas seulement
 * pour les accès qu'on a soi-même accordés (spec §8.1).
 * Le compte auth n'est pas supprimé : la personne perd son droit d'édition mais
 * peut toujours consulter l'arbre, comme tout membre de la famille.
 */
export async function revokeAccess(formData: FormData) {
  const permissionId = String(formData.get('permission_id') ?? '')
  const personId = String(formData.get('person_id') ?? '')
  if (!permissionId) return

  const supabase = await createClient()
  await supabase.from('permissions').delete().eq('id', permissionId)

  if (personId) {
    revalidatePath(`/personne/${personId}`)
    revalidatePath(`/personne/${personId}/acces`)
  }
}

/**
 * Réinitialise le mot de passe d'un descendant que l'on gère (il a perdu le sien).
 * Comme la création de compte, ce chemin passe par la service role — et le droit
 * est vérifié au préalable avec la session de l'appelant.
 */
export async function resetAccessPassword(
  _prevState: AccessState,
  formData: FormData
): Promise<AccessState> {
  const personId = String(formData.get('person_id') ?? '').trim()
  const targetUserId = String(formData.get('user_id') ?? '').trim()
  if (!personId || !targetUserId) return { error: 'Accès introuvable.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expirée, reconnecte-toi.' }
  if (user.id === targetUserId) {
    return { error: 'Change ton propre mot de passe depuis Paramètres.' }
  }

  const { data: allowed } = await supabase.rpc('can_manage_person', {
    target_person_id: personId,
  })
  if (allowed !== true) return { error: 'Tu ne gères pas cette branche.' }

  // Le compte visé doit bien être celui de cette fiche.
  const { data: link } = await supabase
    .from('user_person_link')
    .select('user_id')
    .eq('person_id', personId)
    .maybeSingle()
  if (!link || link.user_id !== targetUserId) return { error: 'Accès introuvable.' }

  let admin
  try {
    admin = createAdminClient()
  } catch {
    return { error: 'La clé service role n’est pas configurée sur le serveur.' }
  }

  const password = generateTempPassword()
  const { error } = await admin.auth.admin.updateUserById(targetUserId, { password })
  if (error) return { error: `Réinitialisation impossible : ${error.message}` }

  await supabase
    .from('user_person_link')
    .update({ password_set_by_admin: true })
    .eq('user_id', targetUserId)

  revalidatePath(`/personne/${personId}/acces`)

  const { data: authUser } = await admin.auth.admin.getUserById(targetUserId)
  return {
    success: 'Nouveau mot de passe généré.',
    credentials: { email: authUser?.user?.email ?? '', password },
  }
}

/**
 * Nomme un super admin. Seul un super admin déjà en place peut le faire.
 *
 * Le contrôle vit dans la fonction SQL `promote_to_super_admin` (security
 * definer) : c'est l'unique chemin par lequel `is_super_admin = true` peut
 * apparaître dans `permissions` — aucune policy RLS ne l'autorise (règle d'or
 * n°6). Rien n'est re-vérifié ici, pour ne pas dupliquer une règle qui
 * pourrait diverger.
 */
export async function promoteToSuperAdmin(
  _prevState: AccessState,
  formData: FormData
): Promise<AccessState> {
  const targetUserId = String(formData.get('user_id') ?? '').trim()
  if (!targetUserId) return { error: 'Compte introuvable.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('promote_to_super_admin', {
    target_user_id: targetUserId,
  })
  if (error) return { error: error.message }

  revalidatePath('/parametres')
  revalidatePath('/', 'layout')
  return { success: 'Super admin nommé.' }
}

/**
 * Retire le statut de super admin. La personne redevient déléguée de sa propre
 * branche. On ne peut pas se retirer soi-même : c'est ce qui garantit qu'il
 * reste toujours au moins un super admin.
 */
export async function revokeSuperAdmin(
  _prevState: AccessState,
  formData: FormData
): Promise<AccessState> {
  const targetUserId = String(formData.get('user_id') ?? '').trim()
  if (!targetUserId) return { error: 'Compte introuvable.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('revoke_super_admin', {
    target_user_id: targetUserId,
  })
  if (error) return { error: error.message }

  revalidatePath('/parametres')
  revalidatePath('/', 'layout')
  return { success: 'Statut de super admin retiré.' }
}
