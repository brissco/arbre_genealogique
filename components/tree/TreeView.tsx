'use client'

import { useMemo, useState } from 'react'
import type { Person, Relationship } from '@/lib/database.types'
import { buildForest, buildGraph, countNodes, type TreeNode } from '@/lib/tree'
import { fullName } from '@/lib/format'
import { pruneForest } from '@/lib/tree-layout'
import { PersonCard } from '@/components/tree/PersonNode'
import { TreeCanvas } from '@/components/tree/TreeCanvas'
import { Badge, EmptyState, Input, cn } from '@/components/ui/primitives'

type Props = {
  persons: Person[]
  relationships: Relationship[]
  manageableIds: string[]
  currentPersonId: string | null
  /** Limite l'affichage à une branche (page « ma branche »). */
  rootIds?: string[]
}

export function TreeView({
  persons,
  relationships,
  manageableIds,
  currentPersonId,
  rootIds,
}: Props) {
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'arbre' | 'liste'>('arbre')

  const manageable = useMemo(() => new Set(manageableIds), [manageableIds])
  const graph = useMemo(() => buildGraph(persons, relationships), [persons, relationships])
  const forest = useMemo(() => buildForest(graph, rootIds), [graph, rootIds])

  const normalizedQuery = query.trim().toLowerCase()

  /**
   * Personnes sans aucun lien : ni parent, ni enfant, ni conjoint.
   * On les sort de la forêt pour ne pas les noyer parmi les vraies racines —
   * ce sont des fiches en attente de rattachement, pas des ancêtres.
   */
  const isolatedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const person of persons) {
      const linked =
        (graph.parentsOf.get(person.id)?.length ?? 0) > 0 ||
        (graph.childrenOf.get(person.id)?.length ?? 0) > 0 ||
        (graph.spousesOf.get(person.id)?.length ?? 0) > 0
      if (!linked) ids.add(person.id)
    }
    return ids
  }, [persons, graph])

  /** Ids à garder visibles : les correspondances et tous leurs ancêtres. */
  const matches = useMemo(() => {
    if (!normalizedQuery) return null
    const keep = new Set<string>()

    const walk = (node: TreeNode, ancestors: string[]): boolean => {
      const names = [node.person, ...node.spouses].map((p) =>
        `${fullName(p)} ${p.maiden_name ?? ''}`.toLowerCase()
      )
      const self = names.some((name) => name.includes(normalizedQuery))
      let childMatched = false
      for (const child of node.children) {
        if (walk(child, [...ancestors, node.person.id])) childMatched = true
      }
      if (self || childMatched) {
        keep.add(node.person.id)
        ancestors.forEach((id) => keep.add(id))
        return true
      }
      return false
    }

    forest.forEach((node) => walk(node, []))
    return keep
  }, [forest, normalizedQuery])

  const toggle = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const total = countNodes(forest)
  const rootNodes = forest.filter((node) => !isolatedIds.has(node.person.id))

  const isolated = persons
    .filter((person) => isolatedIds.has(person.id))
    .filter(
      (person) =>
        !normalizedQuery ||
        `${fullName(person)} ${person.maiden_name ?? ''}`
          .toLowerCase()
          .includes(normalizedQuery)
    )
    .sort((a, b) => fullName(a).localeCompare(fullName(b), 'fr'))

  const visibleForest = pruneForest(rootNodes, matches)

  if (total === 0) {
    return (
      <EmptyState title="L'arbre est encore vide.">
        Commence par créer la personne la plus ancienne que tu connais, puis
        ajoute ses enfants depuis sa fiche.
      </EmptyState>
    )
  }

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filtrer par nom…"
          className="max-w-xs"
          aria-label="Filtrer l'arbre par nom"
        />
        <span className="text-xs text-ink-faint">
          {total} personne{total > 1 ? 's' : ''} · {manageable.size} modifiable
          {manageable.size > 1 ? 's' : ''}
        </span>
        {collapsed.size > 0 ? (
          <button
            type="button"
            onClick={() => setCollapsed(new Set())}
            className="text-xs font-medium text-bark underline"
          >
            Tout déplier
          </button>
        ) : null}

        <div className="ml-auto flex rounded-lg border border-line bg-white p-0.5">
          <ViewTab active={view === 'arbre'} onClick={() => setView('arbre')}>
            Arbre
          </ViewTab>
          <ViewTab active={view === 'liste'} onClick={() => setView('liste')}>
            Liste
          </ViewTab>
        </div>
      </div>

      {matches && matches.size === 0 && isolated.length === 0 ? (
        <EmptyState title="Aucune personne ne correspond à cette recherche." />
      ) : view === 'arbre' ? (
        <TreeCanvas
          forest={visibleForest}
          manageable={manageable}
          currentPersonId={currentPersonId}
          collapsed={collapsed}
          onToggle={toggle}
        />
      ) : (
        <ul className="space-y-6">
          {rootNodes.map((node) => (
            <Branch
              key={node.person.id}
              node={node}
              manageable={manageable}
              currentPersonId={currentPersonId}
              collapsed={collapsed}
              onToggle={toggle}
              visible={matches}
            />
          ))}
        </ul>
      )}

      {isolated.length > 0 ? (
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Pas encore reliées ({isolated.length})
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-faint">
            Ces fiches existent mais n&apos;ont aucun lien de famille. Ouvre-en une
            et utilise « Relier à une personne déjà dans l&apos;arbre » pour lui
            donner sa place.
          </p>
          <ul className="flex flex-wrap gap-2">
            {isolated.map((person) => (
              <li key={person.id}>
                <PersonCard
                  person={person}
                  canEdit={manageable.has(person.id)}
                  isSelf={person.id === currentPersonId}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function ViewTab({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-md px-3 py-1 text-xs font-medium transition-colors',
        active ? 'bg-bark text-parchment' : 'text-ink-soft hover:bg-parchment-deep'
      )}
    >
      {children}
    </button>
  )
}

function Branch({
  node,
  manageable,
  currentPersonId,
  collapsed,
  onToggle,
  visible,
}: {
  node: TreeNode
  manageable: Set<string>
  currentPersonId: string | null
  collapsed: Set<string>
  onToggle: (id: string) => void
  visible: Set<string> | null
}) {
  if (visible && !visible.has(node.person.id)) return null

  const isCollapsed = collapsed.has(node.person.id)
  const children = node.children.filter((child) => !visible || visible.has(child.person.id))
  const hasChildren = children.length > 0

  return (
    <li className="relative">
      <div className="flex flex-wrap items-center gap-2">
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.person.id)}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Déplier la branche' : 'Replier la branche'}
            className="no-print flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-white text-xs text-ink-soft hover:border-bark hover:text-bark"
          >
            {isCollapsed ? '+' : '−'}
          </button>
        ) : (
          <span className="h-6 w-6 shrink-0" aria-hidden />
        )}

        <PersonCard
          person={node.person}
          canEdit={manageable.has(node.person.id)}
          isSelf={node.person.id === currentPersonId}
        />

        {node.spouses.map((spouse) => (
          <div key={spouse.id} className="flex items-center gap-2">
            <span className="text-xs text-ink-faint" aria-label="marié·e à">
              ⚭
            </span>
            <PersonCard
              person={spouse}
              canEdit={manageable.has(spouse.id)}
              isSelf={spouse.id === currentPersonId}
              compact
            />
          </div>
        ))}

        {node.spousesElsewhere.length > 0 ? (
          <Badge>
            ⚭ {node.spousesElsewhere.map((spouse) => fullName(spouse)).join(', ')}
          </Badge>
        ) : null}

        {hasChildren && isCollapsed ? (
          <span className="text-xs text-ink-faint">
            {children.length} branche{children.length > 1 ? 's' : ''} repliée
            {children.length > 1 ? 's' : ''}
          </span>
        ) : null}
      </div>

      {hasChildren && !isCollapsed ? (
        <ul className="ml-3 mt-3 space-y-3 border-l border-line pl-6">
          {children.map((child) => (
            <Branch
              key={child.person.id}
              node={child}
              manageable={manageable}
              currentPersonId={currentPersonId}
              collapsed={collapsed}
              onToggle={onToggle}
              visible={visible}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}
