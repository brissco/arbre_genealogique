import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionContext } from '@/lib/permissions'
import { fullName } from '@/lib/format'
import { PersonForm, type AttachMode } from '@/components/person/PersonForm'
import { Alert, Card, SectionTitle } from '@/components/ui/primitives'

export const metadata = { title: 'Nouvelle personne — Arbre généalogique' }

const MODES: AttachMode[] = ['child', 'parent', 'spouse']

const INTRO: Record<AttachMode, (name: string) => string> = {
  child: (name) => `La nouvelle fiche sera enregistrée comme enfant de ${name}.`,
  parent: (name) => `La nouvelle fiche sera enregistrée comme parent de ${name}.`,
  spouse: (name) => `La nouvelle fiche sera enregistrée comme conjoint de ${name}.`,
}

export default async function NouvellePersonnePage({
  searchParams,
}: PageProps<'/personne/nouveau'>) {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  const params = await searchParams
  const rawAttachTo = params?.attachTo
  const rawAs = params?.as
  const attachTo = typeof rawAttachTo === 'string' ? rawAttachTo : undefined
  const attachAs =
    typeof rawAs === 'string' && MODES.includes(rawAs as AttachMode)
      ? (rawAs as AttachMode)
      : 'child'

  let anchor = null
  if (attachTo) {
    const supabase = await createClient()
    const { data } = await supabase
      .from('persons')
      .select('*')
      .eq('id', attachTo)
      .maybeSingle()
    anchor = data
  }

  const canAttach = attachTo ? session.manageableIds.has(attachTo) : false

  // Sans point d'ancrage, la fiche serait orpheline : réservé au super admin,
  // seul à pouvoir ensuite la gérer (son périmètre couvre tout l'arbre).
  const canCreateOrphan = session.isSuperAdmin

  // Ajouter un parent crée une fiche AU-DESSUS de l'ancre : la policy exige
  // can_manage_person(nouveau parent), or une fiche neuve n'est dans le
  // périmètre de personne — sauf pour le super admin. On le dit avant que le
  // formulaire soit rempli, plutôt que d'échouer à l'envoi.
  const canAttachAsParent = session.isSuperAdmin

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-sm text-ink-faint">
        <Link href={attachTo ? `/personne/${attachTo}` : '/arbre'} className="hover:text-ink">
          ← Retour
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-ink">Nouvelle personne</h1>
        {anchor ? (
          <p className="mt-1 text-sm text-ink-faint">
            {INTRO[attachAs](fullName(anchor))}
          </p>
        ) : (
          <p className="mt-1 text-sm text-ink-faint">
            Fiche racine, sans rattachement — les générations suivantes s&apos;y
            accrocheront.
          </p>
        )}
      </div>

      {attachTo && !anchor ? (
        <Alert tone="error">
          La personne de référence est introuvable. Reviens à l&apos;arbre et
          recommence depuis sa fiche.
        </Alert>
      ) : attachTo && !canAttach ? (
        <Alert tone="error">
          Tu ne gères pas la branche de {anchor ? fullName(anchor) : 'cette personne'} :
          tu ne peux pas y rattacher de nouvelle fiche.
        </Alert>
      ) : attachTo && attachAs === 'parent' && !canAttachAsParent ? (
        <Alert tone="error">
          Ajouter un parent remonte d&apos;une génération, au-dessus de ta branche —
          le périmètre d&apos;un délégué ne peut que descendre. Demande à un super
          admin de créer cette fiche.
        </Alert>
      ) : !attachTo && !canCreateOrphan ? (
        <Alert tone="error">
          Une fiche doit être rattachée à quelqu&apos;un de ta branche. Passe par
          le bouton « Ajouter un enfant » depuis une fiche que tu gères.
        </Alert>
      ) : (
        <section>
          <SectionTitle>Informations</SectionTitle>
          <Card>
            <PersonForm attachTo={attachTo} attachAs={attachAs} />
          </Card>
        </section>
      )}
    </div>
  )
}
