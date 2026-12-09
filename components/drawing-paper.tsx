'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import {
  PAPER_ADDRESS,
  PAPER_INSTAGRAM,
  PAPER_LOGO_SRC,
  INSTA_PATH,
  paintPaperStroke,
  paperUnit,
  type PaperStroke,
} from '@/lib/paper-render'

type Props = {
  open: boolean
  strokes: PaperStroke[]
  onChange: (update: (prev: PaperStroke[]) => PaperStroke[]) => void
  color: string
  /** Espessura em px (a mesma escolha da barra de ferramentas). */
  width: number
  isHighlighter: boolean
  eraser: boolean
}

const ERASER_RADIUS_PX = 16

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/**
 * Folha de papel em branco por cima do simulador, para o consultor escrever à
 * mão (caneta, dedo ou mouse): logo da Reobote pequena no alto à esquerda, linha
 * cinza e, abaixo dela, endereço e Instagram. Entra e sai deslizando como uma
 * folha. Os riscos são do pai (`strokes`) para sobreviverem ao fechar o papel.
 */
export function DrawingPaper({ open, strokes, onChange, color, width, isHighlighter, eraser }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef<PaperStroke | null>(null)
  const modeRef = useRef<'draw' | 'erase'>('draw')
  const pointerRef = useRef<number | null>(null)
  const [size, setSize] = useState({ w: 1280, h: 720 })
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduceMotion(mq.matches)
    return () => window.removeEventListener('resize', update)
  }, [])

  const redraw = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const bw = Math.round(size.w * dpr)
    const bh = Math.round(size.h * dpr)
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    ctx.clearRect(0, 0, bw, bh)
    for (const s of strokes) paintPaperStroke(ctx, s, bw, bh)
    if (drawingRef.current) paintPaperStroke(ctx, drawingRef.current, bw, bh)
  }

  useEffect(() => {
    redraw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes, size])

  const toPoint = (e: React.PointerEvent): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    ]
  }

  // Borracha: apaga o risco INTEIRO tocado (mesmo comportamento da apresentação).
  const eraseAt = (pt: [number, number]) => {
    const px = pt[0] * size.w
    const py = pt[1] * size.h
    onChange((prev) =>
      prev.filter((s) => {
        const reach = ERASER_RADIUS_PX + (s.width * size.w) / 2
        for (let j = 0; j < s.points.length; j++) {
          const a = s.points[j]
          const b = s.points[Math.min(j + 1, s.points.length - 1)]
          if (distToSegment(px, py, a[0] * size.w, a[1] * size.h, b[0] * size.w, b[1] * size.h) <= reach) return false
        }
        return true
      }),
    )
  }

  // Botão direito do mouse, botão lateral da caneta ou ponta-borracha: apagam.
  const isEraseGesture = (e: React.PointerEvent) =>
    eraser || e.button === 2 || (e.buttons & 2) !== 0 || (e.pointerType === 'pen' && ((e.buttons & 32) !== 0 || e.button === 5))

  const onDown = (e: React.PointerEvent) => {
    if (!open || pointerRef.current !== null) return
    pointerRef.current = e.pointerId
    try {
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    } catch {
      /* navegador antigo */
    }
    e.preventDefault()
    const pt = toPoint(e)
    if (isEraseGesture(e)) {
      modeRef.current = 'erase'
      eraseAt(pt)
      return
    }
    modeRef.current = 'draw'
    drawingRef.current = {
      id: crypto.randomUUID(),
      color,
      width: (isHighlighter ? 24 : width) / size.w,
      isHighlighter,
      points: [pt],
    }
    redraw()
  }

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerRef.current) return
    e.preventDefault()
    const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? []
    const list = events.length ? events : [e.nativeEvent as PointerEvent]
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    for (const ev of list) {
      const pt: [number, number] = [
        Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
        Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)),
      ]
      if (modeRef.current === 'erase') {
        eraseAt(pt)
      } else if (drawingRef.current) {
        const last = drawingRef.current.points[drawingRef.current.points.length - 1]
        const dx = (pt[0] - last[0]) * size.w
        const dy = (pt[1] - last[1]) * size.h
        if (dx * dx + dy * dy >= 1) drawingRef.current.points.push(pt)
      }
    }
    if (modeRef.current === 'draw') redraw()
  }

  const onUp = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerRef.current) return
    pointerRef.current = null
    const finished = drawingRef.current
    drawingRef.current = null
    if (finished) onChange((prev) => [...prev, finished])
  }

  const u = paperUnit(size.w, size.h)

  return (
    <div
      aria-hidden={!open}
      className="fixed inset-0 z-[200] overflow-hidden bg-white text-gray-600"
      style={{
        // Fechado: a folha fica abaixo da tela, levemente torta. Aberto: sobe, passa
        // um tantinho do ponto e assenta. Saindo, desliza para baixo mais rápido.
        transform: open || reduceMotion ? 'none' : 'translateY(104%) rotate(2.2deg)',
        transformOrigin: '50% 100%',
        opacity: reduceMotion && !open ? 0 : 1,
        visibility: open ? 'visible' : 'hidden',
        boxShadow: '0 -1.2em 3em rgba(0,0,0,0.45)',
        pointerEvents: open ? 'auto' : 'none',
        transition: reduceMotion
          ? `opacity 0.2s ease, visibility 0s linear ${open ? '0s' : '0.2s'}`
          : open
            ? 'transform 0.62s cubic-bezier(0.2, 0.95, 0.3, 1.06), visibility 0s'
            : 'transform 0.42s cubic-bezier(0.55, 0, 0.75, 0.4), visibility 0s linear 0.42s',
        willChange: 'transform',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PAPER_LOGO_SRC}
        alt="Reobote Consórcios"
        draggable={false}
        className="absolute block w-auto select-none"
        style={{ left: u * 3.2, top: u * 2.6, height: u * 4.6 }}
      />

      <div
        className="absolute flex flex-wrap items-center"
        style={{
          left: u * 3.2,
          right: u * 3.2,
          bottom: u * 1.6,
          paddingTop: u * 1.1,
          borderTop: `${Math.max(1, u * 0.14)}px solid #d1d5db`,
          columnGap: u * 3,
          rowGap: u * 0.6,
          fontSize: u * 1.05,
          lineHeight: 1.3,
        }}
      >
        <span className="inline-flex items-center" style={{ gap: u * 0.6 }}>
          <MapPin style={{ width: u * 1.4, height: u * 1.4, color: '#00aeee' }} strokeWidth={2} />
          {PAPER_ADDRESS}
        </span>
        <span className="inline-flex items-center" style={{ gap: u * 0.6 }}>
          <svg viewBox="0 0 24 24" fill="#00aeee" style={{ width: u * 1.4, height: u * 1.4 }}>
            <path d={INSTA_PATH} />
          </svg>
          {PAPER_INSTAGRAM}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full touch-none"
        style={{ cursor: eraser ? 'cell' : 'crosshair' }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
    </div>
  )
}
