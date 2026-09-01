'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import type { TreeNode } from '@/lib/tree'
import { fullName, lifespan } from '@/lib/format'
import { CARD_H, CARD_W, layoutForest, type LayoutCard } from '@/lib/tree-layout'
import { PersonAvatar } from '@/components/tree/PersonNode'
import { cn } from '@/components/ui/primitives'

const MIN_SCALE = 0.15
const MAX_SCALE = 2
const PADDING = 48

type Props = {
  forest: TreeNode[]
  manageable: Set<string>
  currentPersonId: string | null
  collapsed: Set<string>
  onToggle: (id: string) => void
}

export function TreeCanvas({
  forest,
  manageable,
  currentPersonId,
  collapsed,
  onToggle,
}: Props) {
  const viewport = useRef<HTMLDivElement>(null)
  const [transform, setTransform] = useState({ x: PADDING, y: PADDING, scale: 1 })
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null)
  const [dragging, setDragging] = useState(false)

  const layout = useMemo(() => layoutForest(forest, collapsed), [forest, collapsed])

  const fit = useCallback(() => {
    const element = viewport.current
    if (!element || layout.width === 0) return
    const scale = Math.min(
      1,
      Math.max(
        MIN_SCALE,
        Math.min(
          (element.clientWidth - PADDING * 2) / layout.width,
          (element.clientHeight - PADDING * 2) / layout.height
        )
      )
    )
    setTransform({
      x: (element.clientWidth - layout.width * scale) / 2,
      y: PADDING,
      scale,
    })
  }, [layout.width, layout.height])

  // Cadrage initial, et à chaque fois que la forme de l'arbre change.
  useEffect(() => {
    fit()
  }, [fit])

  const zoomBy = (factor: number) => {
    const element = viewport.current
    if (!element) return
    setTransform((previous) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, previous.scale * factor))
      const ratio = scale / previous.scale
      // On zoome sur le centre du cadre pour ne pas perdre son repère.
      const cx = element.clientWidth / 2
      const cy = element.clientHeight / 2
      return {
        scale,
        x: cx - (cx - previous.x) * ratio,
        y: cy - (cy - previous.y) * ratio,
      }
    })
  }

  const onWheel = (event: React.WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return // molette seule = défilement de page
    event.preventDefault()
    const element = viewport.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    setTransform((previous) => {
      const scale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, previous.scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1))
      )
      const ratio = scale / previous.scale
      return {
        scale,
        x: px - (px - previous.x) * ratio,
        y: py - (py - previous.y) * ratio,
      }
    })
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('a, button')) return // laisser passer les clics sur les cartes
    drag.current = { x: event.clientX, y: event.clientY, tx: transform.x, ty: transform.y }
    setDragging(true)
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: React.PointerEvent) => {
    const start = drag.current
    if (!start) return
    setTransform((previous) => ({
      ...previous,
      x: start.tx + (event.clientX - start.x),
      y: start.ty + (event.clientY - start.y),
    }))
  }

  const endDrag = () => {
    drag.current = null
    setDragging(false)
  }

  return (
    <div className="relative">
      <div className="no-print absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-line bg-white/90 p-1 backdrop-blur">
        <CanvasButton onClick={() => zoomBy(1 / 1.25)} label="Dézoomer">
          −
        </CanvasButton>
        <span className="w-12 text-center text-xs tabular-nums text-ink-faint">
          {Math.round(transform.scale * 100)}%
        </span>
        <CanvasButton onClick={() => zoomBy(1.25)} label="Zoomer">
          +
        </CanvasButton>
        <button
          type="button"
          onClick={fit}
          className="ml-1 rounded-md px-2 py-1 text-xs font-medium text-ink-soft hover:bg-parchment-deep hover:text-ink"
        >
          Ajuster
        </button>
      </div>

      <div
        ref={viewport}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cn(
          'relative h-[70vh] min-h-96 touch-none overflow-hidden rounded-xl border border-line bg-white',
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
        style={{
          backgroundImage:
            'radial-gradient(circle, var(--color-line) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            width: layout.width,
            height: layout.height,
          }}
        >
          <svg
            width={layout.width}
            height={layout.height}
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            aria-hidden
          >
            {layout.edges.map((d, index) => (
              <path
                key={index}
                d={d}
                fill="none"
                stroke="var(--color-line)"
                strokeWidth={2}
                strokeLinecap="round"
              />
            ))}
          </svg>

          {layout.cards.map((card) => (
            <CanvasCard
              key={`${card.person.id}-${card.isSpouse ? 'c' : 'p'}`}
              card={card}
              canEdit={manageable.has(card.person.id)}
              isSelf={card.person.id === currentPersonId}
            />
          ))}

          {layout.units
            .filter((unit) => unit.hasChildren)
            .map((unit) => (
              <button
                key={unit.person.id}
                type="button"
                onClick={() => onToggle(unit.person.id)}
                aria-label={
                  unit.hiddenCount > 0 ? 'Déplier la branche' : 'Replier la branche'
                }
                title={
                  unit.hiddenCount > 0
                    ? `${unit.hiddenCount} personne${unit.hiddenCount > 1 ? 's' : ''} masquée${unit.hiddenCount > 1 ? 's' : ''}`
                    : 'Replier la branche'
                }
                className="no-print absolute flex h-6 items-center justify-center rounded-full border border-line bg-white px-2 text-xs font-medium text-ink-soft shadow-sm hover:border-bark hover:text-bark"
                style={{
                  left: unit.x + unit.width / 2 - (unit.hiddenCount > 0 ? 20 : 12),
                  top: unit.y + CARD_H - 10,
                  minWidth: 24,
                }}
              >
                {unit.hiddenCount > 0 ? `+${unit.hiddenCount}` : '−'}
              </button>
            ))}
        </div>
      </div>

      <p className="no-print mt-2 text-xs text-ink-faint">
        Glisse pour déplacer, <kbd className="font-sans">Ctrl</kbd> + molette pour
        zoomer. Le bouton sous une carte replie sa descendance.
      </p>
    </div>
  )
}

function CanvasButton({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-md text-sm text-ink-soft hover:bg-parchment-deep hover:text-ink"
    >
      {children}
    </button>
  )
}

function CanvasCard({
  card,
  canEdit,
  isSelf,
}: {
  card: LayoutCard
  canEdit: boolean
  isSelf: boolean
}) {
  const { person } = card
  const years = lifespan(person)

  return (
    <Link
      href={`/personne/${person.id}`}
      className={cn(
        'absolute flex flex-col items-center rounded-xl border bg-white px-2 py-3 text-center transition-colors hover:border-bark',
        canEdit ? 'border-leaf/40' : 'border-line',
        isSelf && 'ring-2 ring-bark/40'
      )}
      style={{ left: card.x, top: card.y, width: CARD_W, height: CARD_H }}
    >
      <PersonAvatar person={person} size={64} />

      <span className="mt-2 line-clamp-3 text-xs font-medium leading-tight text-ink">
        {fullName(person)}
      </span>
      <span className="mt-auto text-[11px] text-ink-faint">
        {person.is_deceased ? '† ' : ''}
        {years ?? '—'}
      </span>
    </Link>
  )
}
