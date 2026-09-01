import type { Person } from '@/lib/database.types'
import { countNodes, type TreeNode } from '@/lib/tree'

/**
 * Mise en page d'un arbre de descendance « à l'ancienne » : une génération par
 * ligne, les conjoints côte à côte, un trait qui descend du couple vers une
 * barre horizontale d'où partent les enfants.
 *
 * Algorithme en deux passes (dit « par blocs ») :
 *   1. measure — chaque sous-arbre calcule sa largeur : le maximum entre sa
 *      propre carte (personne + conjoints) et la somme de ses enfants.
 *   2. place — chaque sous-arbre reçoit sa bande horizontale et s'y centre.
 *
 * Plus large qu'un Reingold-Tilford optimal, mais sans passe de recalage : pas
 * de chevauchement possible, et le résultat reste lisible à l'échelle d'une
 * famille (quelques centaines de personnes).
 */

export const CARD_W = 132
export const CARD_H = 150
export const SPOUSE_GAP = 14
export const SIBLING_GAP = 26
export const ROW_GAP = 88
export const ROOT_GAP = 72
export const ROW_H = CARD_H + ROW_GAP
/** Hauteur à laquelle se branche le trait de mariage, au niveau des visages. */
const COUPLE_LINE_Y = 44

export type LayoutCard = {
  person: Person
  x: number
  y: number
  /** Carte du conjoint rattaché, par opposition à la personne porteuse. */
  isSpouse: boolean
}

export type LayoutUnit = {
  /** Personne porteuse du nœud — celle qui relie à la génération suivante. */
  person: Person
  x: number
  y: number
  width: number
  /** Nombre de cartes masquées — descendants ET leurs conjoints — si replié. */
  hiddenCount: number
  hasChildren: boolean
}

export type TreeLayout = {
  cards: LayoutCard[]
  units: LayoutUnit[]
  /** Tracés SVG des liens, prêts pour l'attribut `d`. */
  edges: string[]
  width: number
  height: number
}

type Measured = {
  node: TreeNode
  cards: Person[]
  unitWidth: number
  subtreeWidth: number
  children: Measured[]
  collapsed: boolean
}

function unitWidthOf(cardCount: number) {
  return cardCount * CARD_W + (cardCount - 1) * SPOUSE_GAP
}

function measure(node: TreeNode, collapsed: Set<string>): Measured {
  const cards = [node.person, ...node.spouses]
  const unitWidth = unitWidthOf(cards.length)
  const isCollapsed = collapsed.has(node.person.id)

  const children = isCollapsed ? [] : node.children.map((child) => measure(child, collapsed))
  const childrenWidth =
    children.length === 0
      ? 0
      : children.reduce((total, child) => total + child.subtreeWidth, 0) +
        (children.length - 1) * SIBLING_GAP

  return {
    node,
    cards,
    unitWidth,
    subtreeWidth: Math.max(unitWidth, childrenWidth),
    children,
    collapsed: isCollapsed,
  }
}

function place(
  measured: Measured,
  left: number,
  depth: number,
  out: { cards: LayoutCard[]; units: LayoutUnit[]; edges: string[] }
) {
  const y = depth * ROW_H
  const x = left + (measured.subtreeWidth - measured.unitWidth) / 2

  measured.cards.forEach((person, index) => {
    out.cards.push({
      person,
      x: x + index * (CARD_W + SPOUSE_GAP),
      y,
      isSpouse: index > 0,
    })
  })

  out.units.push({
    person: measured.node.person,
    x,
    y,
    width: measured.unitWidth,
    // countNodes compte chaque descendant AVEC ses conjoints : c'est bien le
    // nombre de cartes qui disparaissent à l'écran.
    hiddenCount: measured.collapsed ? countNodes(measured.node.children) : 0,
    hasChildren: measured.node.children.length > 0,
  })

  // Trait de mariage : un segment entre chaque paire de cartes voisines.
  for (let index = 0; index < measured.cards.length - 1; index += 1) {
    const from = x + index * (CARD_W + SPOUSE_GAP) + CARD_W
    const to = from + SPOUSE_GAP
    out.edges.push(`M ${from} ${y + COUPLE_LINE_Y} H ${to}`)
  }

  if (measured.children.length === 0) return

  const childrenWidth =
    measured.children.reduce((total, child) => total + child.subtreeWidth, 0) +
    (measured.children.length - 1) * SIBLING_GAP

  let cursor = left + (measured.subtreeWidth - childrenWidth) / 2
  const childAnchors: number[] = []

  for (const child of measured.children) {
    place(child, cursor, depth + 1, out)
    // L'enfant se raccroche par SA carte, jamais par celle de son conjoint.
    const childX = cursor + (child.subtreeWidth - child.unitWidth) / 2
    childAnchors.push(childX + CARD_W / 2)
    cursor += child.subtreeWidth + SIBLING_GAP
  }

  const originX = x + measured.unitWidth / 2
  const originY = y + CARD_H
  const busY = y + CARD_H + ROW_GAP / 2
  const childTop = (depth + 1) * ROW_H

  out.edges.push(`M ${originX} ${originY} V ${busY}`)

  const first = Math.min(...childAnchors, originX)
  const last = Math.max(...childAnchors, originX)
  if (last - first > 0.5) out.edges.push(`M ${first} ${busY} H ${last}`)

  for (const anchor of childAnchors) {
    out.edges.push(`M ${anchor} ${busY} V ${childTop}`)
  }
}

export function layoutForest(
  forest: TreeNode[],
  collapsed: Set<string> = new Set()
): TreeLayout {
  const out = { cards: [] as LayoutCard[], units: [] as LayoutUnit[], edges: [] as string[] }

  let cursor = 0
  let depth = 0
  for (const root of forest) {
    const measured = measure(root, collapsed)
    place(measured, cursor, 0, out)
    cursor += measured.subtreeWidth + ROOT_GAP
    depth = Math.max(depth, deepest(measured))
  }

  return {
    ...out,
    width: Math.max(0, cursor - ROOT_GAP),
    height: (depth + 1) * ROW_H - ROW_GAP,
  }
}

function deepest(measured: Measured): number {
  if (measured.children.length === 0) return 0
  return 1 + Math.max(...measured.children.map(deepest))
}

/** Ne conserve que les nœuds visibles, en gardant la structure parent-enfant. */
export function pruneForest(forest: TreeNode[], visible: Set<string> | null): TreeNode[] {
  if (!visible) return forest

  const keep = (node: TreeNode): TreeNode | null => {
    if (!visible.has(node.person.id)) return null
    const children = node.children
      .map(keep)
      .filter((child): child is TreeNode => child !== null)
    return { ...node, children }
  }

  return forest.map(keep).filter((node): node is TreeNode => node !== null)
}
