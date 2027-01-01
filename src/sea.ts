import { randomStream } from './calendar.ts'

type Brush = CanvasRenderingContext2D

// Compact pixel maps for the small creatures. Cache on their own pixel grid.
export function bitmap(rows: string[], palette: Record<string, string>) {
  const tile = document.createElement('canvas')
  tile.width = Math.max(...rows.map((row) => row.length))
  tile.height = rows.length
  const ctx = tile.getContext('2d')!
  rows.forEach((line, y) =>
    [...line].forEach((color, x) => {
      if (!palette[color]) return
      ctx.fillStyle = palette[color]
      ctx.fillRect(x, y, 1, 1)
    })
  )
  return tile
}

const bell = bitmap(
  [
    '.........hhhhhhhh.........',
    '.......hhwwwwwwwwhh.......',
    '.....hhwwwwwwwwwwwwhh.....',
    '....hwwwwwppppppppppwh....',
    '...hwwwppppppppppppppph...',
    '..hwwwpppppppppppppwwpph..',
    '..hwwpppppppppppppppwpph..',
    '.hwwpppppppppppppppppppph.',
    '.hwppppppppppppppppppppph.',
    'hwppppppppppppppppppppppph',
    'hpppppprrpppppppprrpppppph',
    'hppppppnnppppppppnnpppppph',
    'hppppppnnppppppppnnpppppph',
    'hpppccppppppnnppppppccppph',
    'hcccccccccccccccccccccccch',
    'hccclllcccccllccccclllccch',
    '.hhhggghhhhgggghhhhggghhh.',
    '....gggggggggggggggggg....',
    '......gggggggggggggg......',
  ],
  {
    h: '#ffb9ff',
    w: '#fff0ff',
    p: '#fe8fcd',
    r: '#883c90',
    n: '#412055',
    c: '#f15da7',
    l: '#ffbcf4',
    g: '#a336a4',
  }
)
const fish = bitmap(
  [
    '.......ooo......',
    '.....ooyyyo.....',
    '...bbwwboob.....',
    '..oyybwwboob...o',
    '.oyyybwwboywb.oo',
    'oynoybwwboowboyo',
    'oyooobwwboowb.ro',
    '.oooobwwboob...r',
    '..orrbwwbro.....',
    '....rrrrro......',
    '......rrr.......',
  ],
  { o: '#ff9934', y: '#ffde68', w: '#fff7d9', r: '#ff5b2a', b: '#743a54', n: '#131444' }
)
const bubbleTile = bitmap(
  [
    '...hhh...',
    '..h...h..',
    '.hw....h.',
    'hw......h',
    'h.......h',
    'h.......h',
    '.h....wh.',
    '..h..hh..',
    '...hhh...',
  ],
  { h: '#6cdeff', w: '#ecfbff' }
)

function jelly(ctx: Brush, x: number, y: number, scale: number, t: number) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(scale, scale)
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 21)
  halo.addColorStop(0, '#ee6aff77')
  halo.addColorStop(1, '#ee6aff00')
  ctx.fillStyle = halo
  ctx.fillRect(-22, -22, 44, 44)
  const phase = t * 2
  for (let i = -2; i <= 2; i++) {
    const length = 13 - Math.abs(i) * 2 + Math.round(Math.cos(i * 3 + phase))
    for (let j = 0; j < length; j++) {
      const dx = i * 4 + Math.round(1.5 * Math.sin(j * 0.52 + phase + i) + j * 0.15)
      ctx.fillStyle = j < 2 ? '#c34daa' : i % 2 ? '#fd78cb' : '#ffaff1'
      ctx.fillRect(dx - 1, 8 + j, 2, 1.2)
    }
  }
  ctx.drawImage(bell, -13, -10)
  ctx.restore()
}

const random = randomStream(54)
const bubbles = Array.from({ length: 45 }, () => ({
  x: random(),
  y: random(),
  v: 0.016 + random() * 0.018,
  r: random() ** 2,
  f: random() * 5,
}))

export function motes(ctx: Brush, w: number, h: number, t: number, scroll = 0) {
  const unit = h / 700
  for (const p of bubbles) {
    const x =
      (((p.x * w + Math.sin(t * 0.7 + p.f) * 10 * unit - scroll * (0.04 + p.r * 0.25)) % w) + w) % w
    const y = (1 - ((p.y + t * p.v) % 1)) * h
    const d = Math.round((3 + p.r * 9) * unit)
    ctx.globalAlpha = 0.22 + p.r * 0.48
    if (p.r > 0.26) ctx.drawImage(bubbleTile, Math.round(x), Math.round(y), d, d)
    else {
      ctx.fillStyle = '#cdefff'
      ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(2 * unit), Math.ceil(2 * unit))
    }
  }
  ctx.globalAlpha = 1
}

export function wake(ctx: Brush, x: number, y: number, width: number, t: number) {
  for (let i = 0; i < 10; i++) {
    const age = (i / 10 + t * 0.44) % 1
    const px = x - width * age * 0.9
    const py = y + width * (Math.sin(i * 71) * age * 0.22 - age ** 2 * 0.46)
    const d = Math.max(3, Math.round(width * (0.026 + 0.045 * Math.abs(Math.sin(i * 9)))))
    ctx.globalAlpha = Math.min(1, 2 * (1 - age)) * 0.86
    ctx.drawImage(bubbleTile, Math.round(px), Math.round(py), d, d)
  }
  ctx.globalAlpha = 1
}

export function menuSea(ctx: Brush, t: number, sub: HTMLImageElement) {
  const { width: w, height: h } = ctx.canvas
  const narrow = w / h <= 1
  const s = Math.min(w / 1400, h / 820)
  ctx.clearRect(0, 0, w, h)
  ctx.imageSmoothingEnabled = false
  motes(ctx, w, h, t)
  const subW = narrow ? Math.min(w * 0.27, h * 0.166) : 248 * s
  const x = narrow ? w * 0.29 : w * 0.19 + Math.sin(t * 0.5) * 6
  const y = (narrow ? 0.205 : 0.495) * h + Math.sin(t * 1.45) * subW * 0.04
  wake(ctx, x - subW * 0.432, y + subW * 0.11, subW, t)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (sub.naturalWidth) ctx.drawImage(sub, x - subW * 0.47, y - subW * 0.294, subW, subW * 0.588)
  ctx.imageSmoothingEnabled = false
  const jx = narrow ? w * 0.75 : w * 0.822
  const jy = (narrow ? 0.176 : 0.41) * h
  const js = narrow ? subW / 51 : s * 4.1
  jelly(ctx, jx + Math.sin(t * 0.52) * js * 3, jy + Math.cos(t * 1.65) * js * 2, js, t)
  jelly(
    ctx,
    jx - js * 24 + Math.cos(t * 0.6) * js * 2,
    jy + js * (narrow ? 16 : 21) + Math.sin(t * 1.5) * js * 2,
    js * 0.6,
    t + 2
  )
  if (!narrow) {
    for (const [ox, oy, scale] of [
      [0.28, 0.7, 3.2],
      [0.32, 0.75, 2.1],
      [0.33, 0.67, 1.7],
    ]) {
      const d = scale * s
      const shift = w / h < 1.4 || h < 550 ? -0.046 : 0
      ctx.drawImage(
        fish,
        Math.round(w * (ox + shift) + 12 * s * Math.sin(t * 0.75 + scale)),
        Math.round(h * oy + 5 * s * Math.sin(t * 1.6 + scale)),
        d * 16,
        d * 11
      )
    }
  }
}
