import { randomStream } from './calendar.ts'
import type { Race } from './race.ts'
import { bitmap } from './sea.ts'

const screen = document.createElement('canvas')
const c = screen.getContext('2d')!
const ink = '#171642'
const white = '#ffffef'
const mint = '#82fffc'
const round = Math.round
const tau = 2 * Math.PI

function box(x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(round(x), round(y), round(w), round(h))
}
function oval(x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(round(x), round(y), w, h, 0, 0, tau)
  c.fill()
}
function poly(color: string, ...points: number[]) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(round(points[i]), round(points[i + 1]))
  c.closePath()
  c.fill()
}

// A tiny twin-engine racer with the submarine skipper back at the wheel.
const boat = bitmap(
  [
    '..................nnnnnn..................',
    '................nnwwwwwwnn................',
    '..............nnwwwwwwwwwwnn..............',
    '.............nwwwwwrrrwwwwwwn.............',
    '...........nnwwwrrrrrrrrrrwwwnn...........',
    '..........nwwrrrnnnnnnnnnnrrrwwn..........',
    '.........nwrnnnnaaaawwwaaannnnrwn.........',
    '........nwrnaaawwwaaawwawaaaaaanrwn.......',
    '.......nwrnabbbnnabbbbbbannbbbaanrwn......',
    '......nwrnabbbnwnnbbbbbnnwnbbbaanrwn......',
    '.....nwwrnaabnwwwwnnnnnwwwwnbaaanrwwn.....',
    '.....nwrrnbbbnwppwwwwwwwppwnbbbnrrwn.....',
    '....nwwronbbnwwwwwwwwwwwwwwwnbbnorwwn....',
    '....nwroonnnwwwwwwwwwwwwwwwwwnnnoorwn....',
    '...nwrrorrnnwwwwwwwwwwwwwwwwwnnrrorrwn...',
    '...nwrrnnnnnngggggggggggggggnnnnnnrrwn...',
    '..nwwrnbbbbbnnnnnrrrrrrrnnnnnbbbbbnrwwn..',
    '..nwrrnbbaabbnnrrrryyyyrrrnnbbaabbnrrwn..',
    '.nwwrrobbbbbbnnnnnnnnnnnnnnnbbbbbborrwwn.',
    '.nwworronnnnnwwwwwwwwwwwwwwwnnnnnorrowwn.',
    '.nrrorrrwwwwwwwwwrrrrrrrrwwwwwwwwwrrrorrn.',
    'nwwwrrrrwwwwwwwwrryyyyyyrrwwwwwwwwrrrrwwwn',
    'nwwwrrrrrrrrrrrrooyyyyyyoorrrrrrrrrrrrwwwn',
    'ngwwwwwrrrrrrrrrrrrrrrrrrrrrrrrrrrrwwwwwgn',
    'nnggwwwwwnnnnnnnnwwwwwwwwnnnnnnnnwwwwwggnn',
    '.nrrggggnwwwwwwwwnggggggnwwwwwwwwnggggrrn.',
    '.nnoorrnnggggggggnrrrrrrnggggggggnnrroonn.',
    '..nnnnnnbbbbbbbbbnnnnnnnnbbbbbbbbbnnnnnn..',
    '...naaanbnnnnnnnbnaaaaaanbnnnnnnnbnaaan...',
    '....nnnnbnaaaaanbnnnnnnnnbnaaaaanbnnnn....',
    '........nnwwwwwnn........nnwwwwwnn........',
    '.........nnnnnn..........nnnnnn...........',
  ],
  {
    n: ink,
    w: white,
    g: '#9ebdeb',
    r: '#fa273c',
    o: '#ff7023',
    y: '#ffe343',
    a: '#53f8ff',
    b: '#23509b',
    p: '#fc91b0',
  }
)

function palm(x: number, y: number, h: number, side: number) {
  const dark = '#141852'
  const tip = x + side * h * 0.26
  for (let i = 0; i <= h; i++) {
    const f = i / h
    const dx = x + side * h * (0.07 * f + 0.19 * f * f)
    box(dx - h * 0.043, y - i, h * (0.1 - f * 0.046), 2, dark)
  }
  oval(tip, y - h, h * 0.064, h * 0.063, dark)
  for (let i = 0; i < 8; i++) {
    const sign = i % 2 === 0 ? -1 : 1
    const length = (0.6 - 0.032 * i) * h * sign
    const top = y - h
    const lift = h * (0.31 - 0.062 * i)
    const edge = top + h * (0.102 * i - 0.155)
    poly(
      dark,
      tip,
      top,
      tip + length * 0.44,
      top - lift,
      tip + length * 0.8,
      top - lift + h * 0.06,
      tip + length,
      edge,
      tip + length * 0.53,
      top - lift + h * 0.19,
      tip + length * 0.47,
      top - lift + h * 0.08,
      tip + length * 0.44,
      top - lift + h * 0.21
    )
  }
}
function sky(w: number, y: number, sun: number, t: number) {
  const rand = randomStream(832)
  const gradient = c.createLinearGradient(0, 0, 0, y)
  gradient.addColorStop(0, '#2444b5')
  gradient.addColorStop(0.4, '#8750ce')
  gradient.addColorStop(0.69, '#f66199')
  gradient.addColorStop(1, '#ffb44c')
  c.fillStyle = gradient
  c.fillRect(0, 0, w, y)
  for (let i = 0; i < 72; i++) {
    const x = rand() * w,
      sy = rand() * y * 0.72
    box(x, sy, 1, 1, Math.sin(t + x) > 0.3 ? '#fff5f8' : '#ffb5de')
  }
  const r = Math.min(y * 0.39, w * 0.147)
  const glow = c.createRadialGradient(sun, y - r * 0.4, 1, sun, y - r * 0.4, r * 2.6)
  glow.addColorStop(0, '#fffa69')
  glow.addColorStop(0.45, '#ff9339b2')
  glow.addColorStop(1, '#ff508500')
  c.fillStyle = glow
  c.fillRect(0, 0, w, y)
  for (let i = -round(r); i < r * 0.73; i++) {
    if (i > 0 && i % 6 === 0) continue
    const dx = Math.sqrt(Math.max(0, r * r - i * i))
    box(sun - dx, y - r * 0.73 + i, dx * 2, 1, i > 0 ? '#ffeb69' : '#fffac0')
  }
  for (let i = 0; i < 32; i++) {
    const x = ((rand() * (w + 120) + t * 1.5) % (w + 120)) - 60
    const cy = y * (0.26 + rand() * 0.67)
    const length = w * (0.012 + rand() * 0.087)
    box(x, cy, length, 1, cy > y * 0.6 ? '#ffb082' : '#ef7fc4')
    if (i % 3 === 0) box(x + length * 0.3, cy - 2, length * 0.5, 2, '#ed74b8')
  }
  for (const side of [-1, 1]) {
    const edge = side === 1 ? 0 : w
    for (let layer = 0; layer < 2; layer++) {
      const span = w * (0.44 - layer * 0.12)
      const shade = layer ? '#40357e' : '#a84b9b'
      for (let i = 0; i < span; i += 2) {
        const ht =
          (1 - i / span) *
          y *
          (0.24 + 0.12 * Math.sin(i * 0.046 + side * layer) + Math.sin(i * 0.14) * 0.04 + rand() * 0.05)
        box(edge + side * i, y, 2, -ht, shade)
      }
    }
    const width = Math.min(w * 0.29, y * 0.98)
    poly(
      ink,
      edge,
      y,
      edge,
      y - y * 0.27,
      edge + side * width * 0.55,
      y - y * 0.11,
      edge + side * width,
      y
    )
    for (let i = 0; i < 14; i++) {
      const p = rand() * 0.85
      oval(edge + side * p * width, y - (1 - p) * y * 0.18, y * 0.075, y * 0.065, ink)
    }
    palm(edge + side * width * 0.16, y - y * 0.17, y * (side === 1 ? 0.52 : 0.42), side)
    palm(edge + side * width * 0.49, y - y * 0.09, y * 0.29, side)
    palm(edge + side * width * 0.71, y - y * 0.04, y * 0.18, -side)
  }
  for (let i = 0; i < 4; i++) {
    const x = w * 0.42 + i * 8 + Math.sin(t * 0.26) * 9,
      yy = y * 0.66 - Math.sin(i) * 6
    const wing = 1.7 * Math.cos(t * 4 + i)
    poly(ink, x - 4, yy - wing, x, yy, x + 4, yy - wing, x, yy + 1.6)
  }
}
function buoy(x: number, y: number, s: number) {
  oval(x, y, s * 1.3, s * 0.25, ink)
  box(x - s * 0.12, y - s * 2.3, s * 0.24, s * 1.8, ink)
  oval(x, y - s * 2.3, s * 0.32, s * 0.32, '#ff3555')
  poly(ink, x - s, y, x - s * 0.5, y - s * 1.65, x + s * 0.5, y - s * 1.65, x + s, y)
  poly(
    '#fe194e',
    x - s * 0.87,
    y - s * 0.1,
    x - s * 0.39,
    y - s * 1.54,
    x + s * 0.39,
    y - s * 1.54,
    x + s * 0.87,
    y - s * 0.1
  )
  box(x - s * 0.63, y - s * 0.91, s * 1.26, s * 0.36, white)
  box(x - s, y - s * 0.25, 2 * s, s * 0.21, '#a41146')
  box(x - s * 0.87, y, s * 1.6, 1, mint)
}
function ring(x: number, y: number, r: number, t: number) {
  oval(x, y, r * 0.85, r * 0.12, '#174ea0')
  const cy = y - r * 1.18
  c.beginPath()
  c.arc(x, cy, r, 0, tau)
  for (const [color, percent] of [
    [ink, 0.32],
    ['#ff8b18', 0.245],
    ['#ffea3e', 0.16],
  ] as const) {
    c.lineWidth = Math.max(0.8, r * percent)
    c.strokeStyle = color
    c.stroke()
  }
  const a = t * 2 + y
  box(x + Math.cos(a) * r - r * 0.1, cy + Math.sin(a) * r - r * 0.1, r * 0.2, r * 0.2, white)
  poly('#fffa9e', x - r * 0.27, cy, x, cy - r * 0.4, x + r * 0.27, cy, x, cy + r * 0.4)
}

// Perspective maps each calendar day to a strip of water. The boat's shadow
// and objects at the same distance share the same waterline, even in flight.
export function surface(ctx: CanvasRenderingContext2D, time: number, race?: Race, reduced = false) {
  const { width, height } = ctx.canvas
  const unit = Math.max(1, Math.min(width / 224, height / 166, Math.max(width / 525, height / 312)))
  const w = round(width / unit),
    h = round(height / unit)
  if (screen.width !== w || screen.height !== h) {
    screen.width = w
    screen.height = h
  }
  const portrait = w < h
  const horizon = round(h * (race ? (portrait ? 0.409 : 0.352) : 0.54))
  const waterline = h * (portrait ? 0.76 : 0.79)
  const size = Math.min(h * 0.226, w * 0.224)
  const sun = w * (race ? 0.5 : portrait ? 0.7 : 0.756)
  const position = race?.position ?? time * 3.4
  const mid = w * 0.5 - (race?.x ?? 0) * w * 0.065
  const project = (d: number) => 1 / (1 + d * 0.145)
  const lane = (x: number, z: number) => mid + (w * 0.39 * x + w * 0.5 - mid) * z
  const depth = (z: number) => horizon + (waterline - horizon) * z
  sky(w, horizon, sun, time)
  const water = c.createLinearGradient(0, horizon, 0, h)
  water.addColorStop(0, '#fc94aa')
  water.addColorStop(0.055, '#7657ed')
  water.addColorStop(0.19, '#166bea')
  water.addColorStop(0.54, '#038cd8')
  water.addColorStop(1, '#003c99')
  c.fillStyle = water
  c.fillRect(0, horizon, w, h - horizon)
  const rand = randomStream(975)
  for (let i = 0; i < 740; i++) {
    const z = project(((rand() * 64 - (position % 64) + 64) % 64) - 2.45)
    const left = lane((rand() - 0.5) * 6, z)
    const y = depth(z)
    const glint = Math.abs(left - sun) < w * 0.041 + rand() * w * z * 0.11
    const width = (3 + rand() * 26) * z + 1
    if (left < -50 || left > w) continue
    const color = glint
      ? i % 3
        ? '#ffd27b'
        : '#fff3ae'
      : i % 4 === 0
        ? '#28f3ff'
        : i % 3
          ? '#004fa7'
          : '#6eaeff'
    box(left, y, width, Math.max(1, z * 2), color)
  }
  if (race) {
    for (let i = 40; i >= -2; i--) {
      const d = Math.floor(position) + i
      const z = project(d - position)
      const y = depth(z)
      if (d >= 365) continue
      const level = race.calendar.days[d]?.level ?? 0
      for (const side of [-1, 1]) {
        const x = lane(1.28 * side, z)
        box(x - 3 * z, y, 6 * z, 2 * z, mint)
        box(
          x - 2 * z,
          y,
          4 * z,
          -(5 + level * 3) * z,
          ['#547eca', '#58f0a7', '#20d988', '#0ac477', '#04945d'][level]
        )
        if (d % 7 === 0) box(x - 2 * z, y - (6 + level * 3) * z, 4 * z, 2 * z, white)
      }
    }
    const end = project(365 - position)
    if (365 - position < 39) {
      for (let i = -12; i < 12; i++)
        for (let row = 0; row < 2; row++)
          box(
            lane(i * 0.11, end),
            depth(end) + row * 5 * end,
            w * 0.044 * end + 1,
            6 * end,
            (row + i) % 2 ? ink : white
          )
    }
    for (let i = race.gates.length - 1; i >= 0; i--) {
      const gate = race.gates[i]
      const d = gate.day - position
      if (d > 39 || d < -2 || gate.done) continue
      const z = project(d),
        x = lane(gate.x, z),
        y = depth(z)
      if (gate.type === 'wave') {
        const rise = (0.018 + 0.05 * gate.power) * h * z
        const step = Math.max(1, round(6 * z))
        for (let u = -w * z * 0.51; u < w * z * 0.51; u += step) {
          const a = rise * (0.45 + 0.28 * Math.sin(u * 0.14 + time * 3) + 0.26 * Math.cos(u * 0.079))
          box(mid + u, y - a, step, a + 2, '#14c7e8')
          box(mid + u, y - a, step, 2 + z * 2, mint)
          if (rand() > 0.4) box(mid + u, y - a - 2 * z, step, 2 * z, white)
        }
      } else if (gate.type === 'buoy') buoy(x, y, size * z * 0.27)
      else ring(x, y, size * z * 0.56, time)
    }
  }
  const x = race ? lane(race.x, 1) : w * (portrait ? 0.5 : 0.18)
  const y = race ? waterline : h * (portrait ? 0.97 : 0.805)
  const lift = race?.lift ?? 0
  const jet = race?.boost
  const turn = (race?.vx ?? 0) / 2.8
  const scale = race ? size : portrait ? size * 0.95 : size * 1.19
  const wake = scale * (jet ? 2.25 : 1.52)
  const bob = reduced ? 0 : Math.sin(time * 10) * 1.25
  oval(x, y, scale * 0.59, scale * 0.09, '#133782')
  for (const s of [-1, 1]) {
    const root = x + s * scale * 0.21
    const tail = root + scale * (s * 0.51 - turn * 0.9)
    if (!lift) {
      poly(
        '#51e5fb',
        root,
        y - scale * 0.23,
        tail + s * scale * 0.34,
        y + wake,
        tail - s * scale * 0.36,
        y + wake
      )
      poly(
        white,
        root,
        y - scale * 0.2,
        tail + s * scale * 0.18,
        y + wake,
        tail - s * scale * 0.16,
        y + wake
      )
    }
    for (let j = 0; j < (lift ? 22 : 124); j++) {
      const a = (rand() + position * 0.174) % 1
      const u = root + s * (a * rand() * 0.85 + rand() * 0.22) * scale - turn * a * scale * 0.68
      const v = y + a * wake - rand() * scale * 0.42
      box(u, v, rand() * 4 + 1, rand() * 5 + 1, j % 3 ? white : mint)
    }
  }
  if (jet && !reduced) {
    for (let j = 0; j < 29; j++) {
      const dx = rand() * w - w * 0.5,
        z = (time * 2.5 + rand()) % 1
      poly(
        '#a9ffffbb',
        w * 0.5 + dx * z * 2,
        depth(z),
        w * 0.5 + dx * z * 2.4,
        depth(z * 1.2),
        w * 0.5 + dx * z * 2 + 1,
        depth(z)
      )
    }
  }
  c.save()
  c.translate(round(x), round(y - lift * h * 0.17 + bob))
  c.rotate(turn * 0.15)
  c.transform(1, 0, -turn * 0.19, 1, 0, 0)
  if (race?.hit && !reduced) c.globalAlpha = 0.73
  c.imageSmoothingEnabled = false
  c.drawImage(boat, -scale * 0.5, -scale * 0.77, scale, 0.77 * scale)
  if (jet)
    for (const s of [-1, 1]) {
      const nozzle = scale * 0.19 * s
      poly(
        '#ff6b15',
        nozzle - scale * 0.088,
        -2,
        nozzle + scale * 0.088,
        -2,
        nozzle,
        scale * (0.52 + rand() * 0.36)
      )
      poly('#fff278', nozzle - scale * 0.066, -2, nozzle + scale * 0.066, -2, nozzle, scale * 0.44)
    }
  c.restore()
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(screen, 0, 0, width, height)
  ctx.restore()
}
