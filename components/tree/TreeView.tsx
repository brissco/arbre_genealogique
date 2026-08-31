'use client'

import { useMemo, useState } from 'react'
import type { Person, Relationship } from '@/lib/database.types'
import { buildForest, buildGraph, countNodes, type TreeNode } from '@/lib/tree'
import { fullName } from '@/lib/format'
import { PersonCard } from '@/components/tree/PersonNode'
import { Badge, EmptyState, Input } from '@/components/ui/primitives'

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

  const manageable = useMemo(() => new Set(manageableIds), [manageableIds])
  const graph = useMemo(() => buildGraph(persons, relationships), [persons, relationships])
  const forest = useMemo(() => buildForest(graph, rootIds), [graph, rootIds])

  const normalizedQuery = query.trim().toLowerCase()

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
      </div>

      {matches && matches.size === 0 ? (
        <EmptyState title="Aucune personne ne correspond à cette recherche." />
      ) : (
        <ul className="space-y-6">
          {forest.map((node) => (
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
    </div>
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
