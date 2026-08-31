'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type {
  Gender,
  PersonInsert,
  RelationshipInsert,
  RelationshipType,
} from '@/lib/database.types'

export type ActionState = {
  error?: string
  success?: string
  /** Fiche qui vient d'être créée, quand on reste sur le formulaire. */
  createdId?: string
  createdName?: string
}

const GENDERS: Gender[] = ['M', 'F', 'other']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

function text(formData: FormData, key: string): string | null {
  const value = String(formData.get(key) ?? '').trim()
  return value === '' ? null : value
}

function date(formData: FormData, key: string): string | null {
  const value = text(formData, key)
  if (!value) return null
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

function gender(formData: FormData): Gender | null {
  const value = text(formData, 'gender')
  return value && GENDERS.includes(value as Gender) ? (value as Gender) : null
}

function readPersonFields(formData: FormData) {
  return {
    first_name: text(formData, 'first_name') ?? '',
    last_name: text(formData, 'last_name'),
    maiden_name: text(formData, 'maiden_name'),
    gender: gender(formData),
    birth_date: date(formData, 'birth_date'),
    death_date: date(formData, 'death_date'),
    birth_place: text(formData, 'birth_place'),
    bio: text(formData, 'bio'),
  }
}

function validate(fields: ReturnType<typeof readPersonFields>): string | null {
  if (!fields.first_name) return 'Le prénom est obligatoire.'
  if (fields.first_name.length > 80) return 'Le prénom est trop long.'
  if (fields.birth_date && fields.death_date && fields.death_date < fields.birth_date) {
    return 'La date de décès ne peut pas précéder la date de naissance.'
  }
  return null
}

/** Toute autorisation passe par la fonction SQL (règle d'or n°2, CLAUDE.md). */
async function assertCanManage(personId: string): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('can_manage_person', {
    target_person_id: personId,
  })
  if (error) return 'Impossible de vérifier tes droits sur cette branche.'
  if (data !== true) return 'Tu ne gères pas cette branche.'
  return null
}

/**
 * Crée une fiche, puis la rattache immédiatement.
 *
 * Le rattachement est le vrai contrôle d'accès : une fiche orpheline ne donne
 * aucun droit. Si le rattachement échoue (branche hors périmètre), on supprime
 * la fiche pour ne pas laisser de personne flottante dans l'arbre.
 */
export async function createPerson(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const fields = readPersonFields(formData)
  const invalid = validate(fields)
  if (invalid) return { error: invalid }

  const attachTo = text(formData, 'attach_to')
  const attachAs = text(formData, 'attach_as') // 'child' | 'parent' | 'spouse'
  const marriageDate = date(formData, 'marriage_date')

  if (attachTo && !attachAs) return { error: 'Précise le type de lien.' }
  if (attachTo) {
    const denied = await assertCanManage(attachTo)
    if (denied) return { error: denied }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expirée, reconnecte-toi.' }

  const payload: PersonInsert = { ...fields, created_by: user.id }
  const { data: created, error } = await supabase
    .from('persons')
    .insert(payload)
    .select('id')
    .single()

  if (error || !created) {
    return { error: error?.message ?? "La fiche n'a pas pu être créée." }
  }

  if (attachTo) {
    const link: RelationshipInsert =
      attachAs === 'parent'
        ? { person_id: created.id, related_person_id: attachTo, type: 'parent' }
        : attachAs === 'spouse'
          ? {
              person_id: attachTo,
              related_person_id: created.id,
              type: 'spouse',
              marriage_date: marriageDate,
            }
          : { person_id: attachTo, related_person_id: created.id, type: 'parent' }

    const { error: linkError } = await supabase.from('relationships').insert(link)

    if (linkError) {
      // Rollback applicatif : sans lien, la fiche n'a pas de place dans l'arbre.
      await supabase.from('persons').delete().eq('id', created.id)
      return {
        error:
          attachAs === 'parent'
            ? 'Tu ne peux pas ajouter un parent au-dessus de cette personne : cela sortirait de ta branche.'
            : `Le lien n'a pas pu être créé : ${linkError.message}`,
      }
    }
  }

  revalidatePath('/arbre')
  if (attachTo) revalidatePath(`/personne/${attachTo}`)

  // « Créer et enchaîner » : on reste sur le formulaire vide pour saisir la
  // personne suivante, au lieu d'ouvrir la fiche qu'on vient de créer.
  if (formData.get('then') === 'stay') {
    return {
      success: 'Fiche créée.',
      createdId: created.id,
      createdName: [fields.first_name, fields.last_name].filter(Boolean).join(' '),
    }
  }

  redirect(`/personne/${created.id}`)
}

export async function updatePerson(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const personId = text(formData, 'person_id')
  if (!personId) return { error: 'Fiche introuvable.' }

  const denied = await assertCanManage(personId)
  if (denied) return { error: denied }

  const fields = readPersonFields(formData)
  const invalid = validate(fields)
  if (invalid) return { error: invalid }

  const supabase = await createClient()
  const { error } = await supabase.from('persons').update(fields).eq('id', personId)
  if (error) return { error: error.message }

  revalidatePath('/arbre')
  revalidatePath(`/personne/${personId}`)
  return { success: 'Fiche enregistrée.' }
}

export async function deletePerson(formData: FormData) {
  const personId = String(formData.get('person_id') ?? '')
  if (!personId) return

  const denied = await assertCanManage(personId)
  if (denied) return

  const supabase = await createClient()
  await supabase.from('persons').delete().eq('id', personId)

  revalidatePath('/arbre')
  redirect('/arbre')
}

/**
 * Relie deux fiches existantes.
 * `person_id` porte le droit : pour un lien 'parent', c'est le parent ;
 * la policy RLS exige `can_manage_person(person_id)`.
 */
export async function addRelationship(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const subjectId = text(formData, 'subject_id')
  const otherId = text(formData, 'related_person_id')
  const kind = text(formData, 'kind') // 'child' | 'parent' | 'spouse'
  const marriageDate = date(formData, 'marriage_date')

  if (!subjectId || !otherId) return { error: 'Choisis une personne à relier.' }
  if (subjectId === otherId) {
    return { error: 'Une personne ne peut pas être reliée à elle-même.' }
  }

  const type: RelationshipType = kind === 'spouse' ? 'spouse' : 'parent'
  const parentId = kind === 'parent' ? otherId : subjectId
  const childId = kind === 'parent' ? subjectId : otherId

  const ownerId = type === 'spouse' ? subjectId : parentId
  const denied = await assertCanManage(ownerId)
  if (denied) {
    return {
      error:
        kind === 'parent'
          ? 'Ajouter un parent suppose de gérer ce parent — cela sort de ta branche.'
          : denied,
    }
  }

  const payload: RelationshipInsert =
    type === 'spouse'
      ? {
          person_id: subjectId,
          related_person_id: otherId,
          type,
          marriage_date: marriageDate,
        }
      : { person_id: parentId, related_person_id: childId, type }

  const supabase = await createClient()
  const { error } = await supabase.from('relationships').insert(payload)

  if (error) {
    if (error.code === '23505') return { error: 'Ce lien existe déjà.' }
    return { error: error.message }
  }

  revalidatePath('/arbre')
  revalidatePath(`/personne/${subjectId}`)
  revalidatePath(`/personne/${otherId}`)
  return { success: 'Lien ajouté.' }
}

export async function removeRelationship(formData: FormData) {
  const relationshipId = String(formData.get('relationship_id') ?? '')
  const subjectId = String(formData.get('subject_id') ?? '')
  if (!relationshipId) return

  const supabase = await createClient()
  // La policy DELETE (can_manage_person(person_id)) fait foi ; on n'ajoute pas
  // de second contrôle applicatif qui pourrait diverger.
  await supabase.from('relationships').delete().eq('id', relationshipId)

  revalidatePath('/arbre')
  if (subjectId) revalidatePath(`/personne/${subjectId}`)
}

/**
 * Upload d'une photo. Le chemin `<person_id>/<fichier>` est imposé par la
 * policy Storage (spec §6) : c'est lui qui porte le contrôle d'accès.
 */
export async function uploadPhoto(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const personId = text(formData, 'person_id')
  if (!personId) return { error: 'Fiche introuvable.' }

  const file = formData.get('photo')
  if (!(file instanceof File) || file.size === 0) return { error: 'Choisis une image.' }
  if (file.size > MAX_PHOTO_BYTES) return { error: 'Image trop lourde (5 Mo maximum).' }
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return { error: 'Format accepté : JPEG, PNG, WebP ou AVIF.' }
  }

  const denied = await assertCanManage(personId)
  if (denied) return { error: denied }

  const supabase = await createClient()
  const extension = file.type.split('/')[1].replace('jpeg', 'jpg')
  const path = `${personId}/photo-${Date.now()}.${extension}`

  const { error: uploadError } = await supabase.storage
    .from('person-photos')
    .upload(path, file, { contentType: file.type, upsert: true })

  if (uploadError) return { error: `Upload impossible : ${uploadError.message}` }

  const {
    data: { publicUrl },
  } = supabase.storage.from('person-photos').getPublicUrl(path)

  const { error } = await supabase
    .from('persons')
    .update({ photo_url: publicUrl })
    .eq('id', personId)

  if (error) return { error: error.message }

  revalidatePath('/arbre')
  revalidatePath(`/personne/${personId}`)
  return { success: 'Photo mise à jour.' }
}

export async function removePhoto(formData: FormData) {
  const personId = String(formData.get('person_id') ?? '')
  if (!personId) return

  const denied = await assertCanManage(personId)
  if (denied) return

  const supabase = await createClient()
  const { data: files } = await supabase.storage.from('person-photos').list(personId)
  if (files?.length) {
    await supabase.storage
      .from('person-photos')
      .remove(files.map((f) => `${personId}/${f.name}`))
  }
  await supabase.from('persons').update({ photo_url: null }).eq('id', personId)

  revalidatePath('/arbre')
  revalidatePath(`/personne/${personId}`)
}
