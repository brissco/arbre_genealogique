import type { Person, Relationship } from '@/lib/database.types'

export type FamilyGraph = {
  persons: Person[]
  byId: Map<string, Person>
  /** parentId -> enfants */
  childrenOf: Map<string, string[]>
  /** enfantId -> parents */
  parentsOf: Map<string, string[]>
  /** relation `spouse` traitée comme symétrique en lecture */
  spousesOf: Map<string, string[]>
  marriageDates: Map<string, string | null>
}

export type TreeNode = {
  person: Person
  /** Conjoints affichés dans la même carte (ceux sans ascendance connue). */
  spouses: Person[]
  /** Conjoints qui ont leur propre place dans l'arbre : simple renvoi. */
  spousesElsewhere: Person[]
  children: TreeNode[]
  depth: number
}

function push(map: Map<string, string[]>, key: string, value: string) {
  const existing = map.get(key)
  if (existing) {
    if (!existing.includes(value)) existing.push(value)
  } else {
    map.set(key, [value])
  }
}

function coupleKey(a: string, b: string) {
  return [a, b].sort().join(':')
}

export function buildGraph(persons: Person[], relationships: Relationship[]): FamilyGraph {
  const byId = new Map(persons.map((p) => [p.id, p]))
  const childrenOf = new Map<string, string[]>()
  const parentsOf = new Map<string, string[]>()
  const spousesOf = new Map<string, string[]>()
  const marriageDates = new Map<string, string | null>()

  for (const rel of relationships) {
    if (!byId.has(rel.person_id) || !byId.has(rel.related_person_id)) continue
    if (rel.type === 'parent') {
      push(childrenOf, rel.person_id, rel.related_person_id)
      push(parentsOf, rel.related_person_id, rel.person_id)
    } else {
      push(spousesOf, rel.person_id, rel.related_person_id)
      push(spousesOf, rel.related_person_id, rel.person_id)
      marriageDates.set(coupleKey(rel.person_id, rel.related_person_id), rel.marriage_date)
    }
  }

  return { persons, byId, childrenOf, parentsOf, spousesOf, marriageDates }
}

export function marriageDateBetween(
  graph: FamilyGraph,
  a: string,
  b: string
): string | null {
  return graph.marriageDates.get(coupleKey(a, b)) ?? null
}

function byBirth(graph: FamilyGraph) {
  return (a: string, b: string) => {
    const pa = graph.byId.get(a)
    const pb = graph.byId.get(b)
    const da = pa?.birth_date ?? ''
    const db = pb?.birth_date ?? ''
    if (da && db && da !== db) return da < db ? -1 : 1
    if (da && !db) return -1
    if (!da && db) return 1
    return (pa?.first_name ?? '').localeCompare(pb?.first_name ?? '', 'fr')
  }
}

/**
 * Transforme le graphe en forêt affichable.
 *
 * Un conjoint est fusionné dans la carte de son époux/épouse seulement s'il
 * n'a pas d'ascendance connue dans l'arbre (cas de la personne « entrée » dans
 * la famille par mariage). Sinon il garde sa propre place dans sa lignée et on
 * se contente d'un renvoi, pour ne jamais détacher une branche entière.
 */
export function buildForest(graph: FamilyGraph, rootIds?: string[]): TreeNode[] {
  const visited = new Set<string>()
  const sorter = byBirth(graph)

  const hasParents = (id: string) => (graph.parentsOf.get(id)?.length ?? 0) > 0

  function build(id: string, depth: number): TreeNode | null {
    if (visited.has(id)) return null
    const person = graph.byId.get(id)
    if (!person) return null
    visited.add(id)

    const spouses: Person[] = []
    const spousesElsewhere: Person[] = []
    for (const spouseId of (graph.spousesOf.get(id) ?? []).slice().sort(sorter)) {
      const spouse = graph.byId.get(spouseId)
      if (!spouse) continue
      if (!visited.has(spouseId) && !hasParents(spouseId)) {
        visited.add(spouseId)
        spouses.push(spouse)
      } else {
        spousesElsewhere.push(spouse)
      }
    }

    // Les enfants du couple = enfants de la personne + enfants de ses conjoints fusionnés
    const childIds = new Set<string>(graph.childrenOf.get(id) ?? [])
    for (const spouse of spouses) {
      for (const childId of graph.childrenOf.get(spouse.id) ?? []) childIds.add(childId)
    }

    const children: TreeNode[] = []
    for (const childId of [...childIds].sort(sorter)) {
      const child = build(childId, depth + 1)
      if (child) children.push(child)
    }

    return { person, spouses, spousesElsewhere, children, depth }
  }

  const roots =
    rootIds ??
    graph.persons
      .filter((p) => !hasParents(p.id))
      .map((p) => p.id)
      .sort(sorter)

  const forest: TreeNode[] = []
  for (const rootId of roots) {
    const node = build(rootId, 0)
    if (node) forest.push(node)
  }

  // Filet de sécurité : personnes non atteintes (données cycliques, ou racine
  // filtrée) — on les rattache à la racine plutôt que de les faire disparaître.
  for (const person of graph.persons) {
    if (visited.has(person.id)) continue
    const node = build(person.id, 0)
    if (node) forest.push(node)
  }

  return forest
}

export function countNodes(nodes: TreeNode[]): number {
  return nodes.reduce(
    (total, node) => total + 1 + node.spouses.length + countNodes(node.children),
    0
  )
}

/** Ancêtres directs, du plus proche au plus lointain (pour un fil d'Ariane). */
export function ancestryPath(graph: FamilyGraph, personId: string): Person[] {
  const path: Person[] = []
  const seen = new Set<string>([personId])
  let current = personId

  for (;;) {
    const parents = graph.parentsOf.get(current)
    if (!parents || parents.length === 0) break
    const parentId = parents.find((id) => !seen.has(id))
    if (!parentId) break
    const parent = graph.byId.get(parentId)
    if (!parent) break
    path.push(parent)
    seen.add(parentId)
    current = parentId
  }

  return path
}
