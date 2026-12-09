import jsPDF from 'jspdf'

/**
 * Papel em branco do desenho (ver components/drawing-paper.tsx): os riscos ficam
 * em coordenadas NORMALIZADAS (0..1) e a espessura como fração da largura da
 * folha, então o mesmo risco sai igual na tela, ao girar o aparelho e no PDF.
 */
export type PaperStroke = {
  id: string
  color: string
  /** Espessura como fração da largura da folha. */
  width: number
  isHighlighter: boolean
  points: [number, number][]
}

export const PAPER_LOGO_SRC = '/images/reobote-papel.png'
export const PAPER_ADDRESS = 'Rua Marco Túlio Murano Garcia, 81 - Chácara Cachoeira, Campo Grande - MS, 79040-045'
export const PAPER_INSTAGRAM = 'reoboteconsorcios'

const PIN_PATH = 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'
const INSTA_PATH =
  'M12 2.16c3.2 0 3.58.02 4.85.07 3.25.15 4.77 1.7 4.92 4.92.05 1.27.07 1.65.07 4.85s-.02 3.58-.07 4.85c-.15 3.23-1.67 4.77-4.92 4.92-1.27.05-1.65.07-4.85.07s-3.58-.02-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.18 15.58 2.16 15.2 2.16 12s.02-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.18 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95C23.73 2.7 21.3.27 16.95.07 15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 12 18.16 6.16 6.16 0 0 0 12 5.84Zm0 10.16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.84a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z'

export { PIN_PATH, INSTA_PATH }

/** Unidade de medida da folha (1% do lado maior): logo, rodapé e ícones escalam juntos. */
export function paperUnit(width: number, height: number): number {
  return Math.max(8, Math.max(width, height) / 100)
}

export function paintPaperStroke(ctx: CanvasRenderingContext2D, s: PaperStroke, w: number, h: number) {
  const pts = s.points
  if (!pts.length) return
  ctx.save()
  ctx.globalAlpha = s.isHighlighter ? 0.38 : 1
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineWidth = s.width * w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (pts.length === 1) {
    ctx.beginPath()
    ctx.arc(pts[0][0] * w, pts[0][1] * h, ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Curvas pelos pontos médios: traço suave mesmo com poucos pontos.
    ctx.beginPath()
    ctx.moveTo(pts[0][0] * w, pts[0][1] * h)
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2
      const my = (pts[i][1] + pts[i + 1][1]) / 2
      ctx.quadraticCurveTo(pts[i][0] * w, pts[i][1] * h, mx * w, my * h)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last[0] * w, last[1] * h)
    ctx.stroke()
  }
  ctx.restore()
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Desenha o papel inteiro (fundo, logo, rodapé e riscos) num canvas de W×H. */
function drawPaper(ctx: CanvasRenderingContext2D, W: number, H: number, logo: HTMLImageElement | null, strokes: PaperStroke[]) {
  const u = Math.max(W, H) / 100
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  if (logo) {
    const lh = u * 4.6
    const lw = (lh * logo.naturalWidth) / logo.naturalHeight
    ctx.drawImage(logo, u * 3.2, u * 2.6, lw, lh)
  }

  // Rodapé: linha cinza e, abaixo, endereço e Instagram com ícones. Se não
  // couberem lado a lado (tela estreita), o Instagram desce para a linha de baixo.
  const icon = u * 1.4
  const gapIcon = u * 0.6
  const gapItems = u * 3
  ctx.font = `${u * 1.05}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`
  ctx.textBaseline = 'middle'
  const addressW = icon + gapIcon + ctx.measureText(PAPER_ADDRESS).width
  const instaW = icon + gapIcon + ctx.measureText(PAPER_INSTAGRAM).width
  const left = u * 3.2
  const fits = left + addressW + gapItems + instaW <= W - u * 3.2
  const rows = fits ? 1 : 2
  const rowGap = u * 0.6
  const boxH = u * 0.14 + u * 1.1 + rows * icon + (rows - 1) * rowGap
  const lineTop = H - u * 1.6 - boxH
  ctx.fillStyle = '#d1d5db'
  ctx.fillRect(left, lineTop, W - u * 6.4, u * 0.14)

  const drawItem = (kind: 'pin' | 'insta', text: string, x: number, cy: number) => {
    ctx.save()
    ctx.translate(x, cy - icon / 2)
    ctx.scale(icon / 24, icon / 24)
    if (kind === 'pin') {
      ctx.strokeStyle = '#00aeee'
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke(new Path2D(PIN_PATH))
      ctx.beginPath()
      ctx.arc(12, 10, 3, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#00aeee'
      ctx.fill(new Path2D(INSTA_PATH))
    }
    ctx.restore()
    ctx.fillStyle = '#4b5563'
    ctx.fillText(text, x + icon + gapIcon, cy)
  }
  const row1 = lineTop + u * 0.14 + u * 1.1 + icon / 2
  drawItem('pin', PAPER_ADDRESS, left, row1)
  if (fits) drawItem('insta', PAPER_INSTAGRAM, left + addressW + gapItems, row1)
  else drawItem('insta', PAPER_INSTAGRAM, left, row1 + icon + rowGap)

  for (const s of strokes) paintPaperStroke(ctx, s, W, H)
}

/** Gera o PDF do papel (uma página, na proporção da tela) e baixa. */
export async function downloadPaperPdf(strokes: PaperStroke[], viewport: { width: number; height: number }) {
  const longSide = 2480
  const scale = longSide / Math.max(viewport.width, viewport.height)
  const W = Math.round(viewport.width * scale)
  const H = Math.round(viewport.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas indisponível')
  const logo = await loadImage(PAPER_LOGO_SRC)
  drawPaper(ctx, W, H, logo, strokes)

  const pt = 842 / Math.max(W, H)
  const pdf = new jsPDF({ orientation: W >= H ? 'landscape' : 'portrait', unit: 'pt', format: [W * pt, H * pt] })
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W * pt, H * pt)

  const d = new Date()
  const stamp = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
  pdf.save(`Apresentação Reobote Consórcios ${stamp}.pdf`)
}
