import { bitmap, motes, wake } from './sea.ts'
import { gridPosition, randomStream, type Calendar } from './calendar.ts'
import { DAY, HEIGHT, WIDTH, PILOT, RADIUS, BOSS_HP, type Dive } from './dive.ts'

type Brush = CanvasRenderingContext2D
const ruins = new Image()
ruins.src = import.meta.env.BASE_URL + 'art/ruins.png'
const bossArt = new Image()
bossArt.src = import.meta.env.BASE_URL + 'art/kraken.png'

const pearl = [
  '....aaa....',
  '..aabccaa..',
  '.abbccccda.',
  '.abwbbccda.',
  'abwwbbccdda',
  'abbbbcccdda',
  'acccccdddde',
  '.acccdddee.',
  '.addddddee.',
  '..eeeeeee..',
  '....eee....',
]
const silver = bitmap(pearl, {
  a: '#ccfdff',
  b: '#f3ffff',
  c: '#bdf3ff',
  d: '#91b5ff',
  e: '#6661fc',
  w: '#fff',
})
const gold = bitmap(pearl, {
  a: '#fff3a6',
  b: '#fffb98',
  c: '#ffe243',
  d: '#ffa022',
  e: '#dc6119',
  w: '#fff',
})
const mine = bitmap(
  [
    '.........nnn.........',
    '.........nhn.........',
    '..nn.....nhn.....nn..',
    '..nhn..nnnnnnn..nhn..',
    '...nhnnbbhhbbbnnhn...',
    '....nbbbbbbccccc n...',
    '....nbbhhcccccccn....',
    '...nbbhhccnnnccccn...',
    '...nbhcccndrrnccsn...',
    'nnnnbcccnrwwrrncsnnnn',
    'nhhnccccnrwrrrnssnhhn',
    'nnnnccccndrrrdnssnnnn',
    '...ncccs sndddnsssn...',
    '...ncccsssnnnssssn...',
    '....nccsssssssssn....',
    '....nnsssssssssnn....',
    '...nhnnsssssssnnhn...',
    '..nhn..nnnnnnn..nhn..',
    '..nn.....nhn.....nn..',
    '.........nhn.........',
    '.........nnn.........',
  ].map((row) => row.replace(' ', '')),
  {
    n: '#150f34',
    s: '#262248',
    h: '#9394c9',
    c: '#403b66',
    b: '#605c86',
    r: '#ff314e',
    d: '#ab134a',
    w: '#fff8ca',
  }
)

const palettes = [
  ['#081338', '#111d50', '#182968', '#223c83', '#205296', '#277eb1', '#52bdd0'],
  ['#081338', '#102058', '#0e3075', '#10488b', '#126e9b', '#199eb8', '#64e1d0'],
  ['#081338', '#161a56', '#173476', '#184c8c', '#0a79a1', '#15bfb6', '#72f7d4'],
  ['#081338', '#171a55', '#1e2d80', '#194e99', '#118cac', '#2ad2b1', '#84ffd0'],
  ['#081338', '#171a56', '#262e8f', '#2559ac', '#168fbb', '#3bdfb2', '#b4ff9d'],
]
const corals = [
  ['#8f165f', '#e23a6d', '#ff757a', '#ffc09d'],
  ['#512796', '#9642cc', '#e881ff', '#ffb7ff'],
  ['#006798', '#00a0a6', '#26edcc', '#99ffac'],
  ['#ab3268', '#ef6056', '#ff9362', '#ffecae'],
]
function coral(seed: number) {
  const rng = randomStream(seed)
  const tile = document.createElement('canvas')
  tile.width = 37
  tile.height = 32
  const c = tile.getContext('2d')!
  const palette = corals[seed % 4]
  function branch(x: number, y: number, side: number, len: number, depth: number) {
    for (let i = 0; i < len; i++) {
      if (rng() < 0.7) x += side
      if (i > len / 2 || rng() < 0.6) y--
      const w = depth + 1
      c.fillStyle = palette[0]
      c.fillRect(x, y, w, 3)
      c.fillStyle = palette[1]
      c.fillRect(x, y, w, 2)
      c.fillStyle = palette[2]
      c.fillRect(x, y, Math.max(1, depth), 1)
      if (depth > 1 && i === Math.floor(len / 2))
        branch(x, y, -side, Math.floor(3 + rng() * 6), depth - 1)
    }
    if (depth > 0) {
      branch(x, y, rng() < 0.5 ? 0 : side, Math.floor(3 + rng() * 4), depth - 1)
      branch(x, y, -side, Math.floor(2 + rng() * 3), depth - 1)
    } else {
      c.fillStyle = palette[3]
      c.fillRect(x, y, 2, 2)
    }
  }
  branch(16, 31, -1, 11, 3)
  branch(17, 31, 1, 13, 3)
  branch(17, 25, rng() < 0.5 ? 1 : -1, 8, 2)
  return tile
}

const plants = Array.from({ length: 16 }, (_, i) => coral((i + 14) * 197))
function rock(level: number, seed: number) {
  const rng = randomStream(seed * 1293)
  const tile = document.createElement('canvas')
  tile.width = 14
  tile.height = 96
  const c = tile.getContext('2d')!
  const palette = palettes[level]
  for (let y = 0; y < 96; y++) {
    const shade = y < 8 ? 3 : y < 17 ? 2 : y < 34 ? 1 : 0
    c.fillStyle = palette[shade]
    c.fillRect(0, y, 14, 1)
  }
  for (let i = 0; i < 74; i++) {
    const x = Math.floor(rng() * 13),
      y = Math.floor(rng() ** 2 * 80)
    const w = Math.floor(2 + rng() * 6),
      h = Math.floor(2 + rng() * 6)
    const shade = y < 9 ? 3 : y < 18 ? 2 : y < 37 ? 1 : 0
    c.fillStyle = palette[Math.max(0, shade - 1)]
    c.fillRect(x, y, w, h)
    c.fillStyle = palette[shade + 1]
    c.fillRect(x, y, w - 1, 1)
  }
  for (let x = 0; x < 14; x++) {
    const y = Math.round(rng() * 3)
    c.fillStyle = palette[4]
    c.fillRect(x, 0, 1, y + 3)
    c.fillStyle = palette[5]
    c.fillRect(x, 0, 1, y + 1)
    c.fillStyle = palette[6]
    c.fillRect(x, 0, 1, rng() < 0.6 ? 1 : 2)
  }
  return tile
}
const rocks = palettes.map((_, level) => Array.from({ length: 7 }, (_, i) => rock(level, i + 1)))

export function drawChart(chart: HTMLCanvasElement, calendar: Calendar, index: number) {
  const ctx = chart.getContext('2d')!
  ctx.clearRect(0, 0, chart.width, chart.height)
  const first = gridPosition(calendar, 0).row
  calendar.days.forEach((d, i) => {
    const k = i + first
    ctx.fillStyle = ['#234574', '#107a89', '#13afa4', '#35deaa', '#acffa7'][d.level]
    ctx.fillRect(Math.floor(k / 7) * 5, 1 + (k % 7) * 5, 4, 4)
  })
  if (index >= 0) {
    const { column, row } = gridPosition(calendar, index)
    ctx.fillStyle = '#ffed54'
    ctx.fillRect(column * 5, 0, 4, 37)
    ctx.fillStyle = '#fff'
    ctx.fillRect(column * 5 - 1, 1 + row * 5, 6, 4)
  }
}

function water(ctx: Brush, w: number, dive: Dive) {
  const period = Math.ceil(HEIGHT * 2.5)
  const offset = dive.scroll * 0.19
  if (ruins.naturalWidth) {
    for (let i = Math.floor(offset / period); i <= (offset + w) / period; i++) {
      ctx.save()
      ctx.translate(Math.floor(i * period - offset), 0)
      if (i % 2) {
        ctx.translate(period, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(ruins, 0, 0, period, HEIGHT)
      ctx.restore()
    }
  } else {
    ctx.fillStyle = '#053477'
    ctx.fillRect(0, 0, w, HEIGHT)
  }
  const tint = ['#008cff', '#009678', '#4726c5', '#9c233c', '#36063f'][dive.zone]
  ctx.globalAlpha = dive.zone === 0 ? 0.16 : 0.64
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, HEIGHT)
  ctx.globalAlpha = 1
  const shift = (dive.scroll * 0.35) % 1200
  for (let i = -1; i <= Math.ceil(w / 1200); i++) {
    ctx.drawImage(scenery[dive.zone], Math.round(i * 1200 - shift), 0, 1200, HEIGHT)
  }
  motes(ctx, w, HEIGHT, dive.time, dive.scroll)
}

function terrain(
  ctx: Brush,
  dive: Dive,
  xOf: (x: number) => number,
  dx: number,
  size: number,
  w: number
) {
  const left = Math.floor(-xOf(0) / dx) - 1
  const end = left + Math.ceil(w / dx) + 4
  const top = (i: number) => (dive.fighting ? 548 : (dive.floor[i] ?? 529))
  for (let i = left; i < end; i++) {
    if ((i * 29) % 5 === 0 || i % 7 === 2) {
      const scale = (size * ((Math.abs(i * 73) % 60) + 55)) / 100
      const tile = plants[Math.abs(i * 37) % plants.length]
      const x = xOf(i * DAY)
      ctx.drawImage(tile, x - 49 * scale, top(i) - 82 * scale, 100 * scale, 88 * scale)
    }
  }
  for (let i = left; i < end; i++) {
    const x = Math.round(xOf(i * DAY) - dx * 0.5)
    const y = top(i)
    const level = dive.calendar.days[i]?.level ?? 0
    ctx.drawImage(rocks[level][Math.abs(i) % 7], x, y, Math.ceil(dx) + 1, 288)
    const edge = x + Math.floor(dx * 0.5)
    if (i % 3 !== 0) {
      const f = 0.32 * size
      const plant = plants[Math.abs(i * 17) % 16]
      ctx.drawImage(plant, edge - 48 * f, y + 16 - 74 * f, 96 * f, 80 * f)
    }
  }
}

function glow(ctx: Brush, x: number, y: number, r: number, color: string) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
  halo.addColorStop(0, color + '95')
  halo.addColorStop(1, color + '00')
  ctx.fillStyle = halo
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// One repeating mid-ground per zone, drawn once on a 3px pixel grid.
const scenery = Array.from({ length: 5 }, (_, z) => {
  const tile = document.createElement('canvas')
  tile.width = 400
  tile.height = 200
  const c = tile.getContext('2d')!
  const random = randomStream(349 + z)
  const haze = c.createLinearGradient(0, 0, 0, 200)
  const light = ['#35cbff', '#0aface', '#d99eff', '#ff5b42', '#ff288c'][z]
  haze.addColorStop(0, light + '61')
  haze.addColorStop(0.34, '#04285a22')
  haze.addColorStop(0.77, '#080a42a3')
  haze.addColorStop(1, light + '5e')
  c.fillStyle = haze
  c.fillRect(0, 0, 400, 200)
  for (let k = 0; k < 12; k++) {
    const x = Math.floor(random() * 400)
    c.fillStyle = light + '0f'
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + 12, 0)
    c.lineTo(x - 38, 110)
    c.lineTo(x - 61, 110)
    c.fill()
  }
  for (let j = 0; j < 72; j++) {
    const x = Math.floor(random() * 400),
      h = Math.round(34 + random() * 75)
    c.fillStyle = '#090f4655'
    if (z === 1) {
      for (let y = 0; y < h; y++) {
        const offset = Math.round(Math.sin(y * 0.09 + x) * 5)
        c.fillStyle = '#01465e78'
        c.fillRect(x + offset, 199 - y, 2, 1)
        if (y % 7 === 3) {
          c.fillStyle = '#089b9080'
          c.fillRect(x + offset, 197 - y, y % 2 ? 5 : -5, 2)
        }
      }
    } else if (z >= 2) {
      for (let y = 0; y < h; y++) {
        const dx = Math.round((y / h) * ((x % 9) - 4) * 3)
        const width = Math.max(1, Math.round(Math.min(1, (h - y) / 14) * 9))
        c.fillStyle = z === 2 ? '#15114aba' : '#1c103fdd'
        c.fillRect(x + dx, 199 - y, width, 1)
        c.fillStyle = light + (y > h - 15 ? '60' : '1c')
        c.fillRect(x + dx, 199 - y, Math.ceil(width * 0.4), 1)
      }
      if (z === 3) {
        c.fillStyle = '#ff754aaa'
        c.fillRect(x, 200 - h, 1, Math.round(random() * 24))
      }
    } else {
      c.fillStyle = '#07266866'
      c.fillRect(x, 200 - Math.round(h * 0.55), 12, h)
    }
  }
  return tile
})

const piranha = [
  '............nnnn......',
  '.........nnnrrnn......',
  '.......nnrrrppnn......',
  '.....nnpppppppnn...nn.',
  '...nnnwwwhhpppnn..nrn.',
  '..nnhhhhpppppppn.nrrn.',
  '.nnpppppppnbbbbpnnrpn.',
  '.nnnnppppnbbhhbbnrppn.',
  'nrrrrnnnnbbhwbhbnbbbn.',
  'nnryyyynnbbwwbhbnrppn.',
  '.nnnnnnnnbbhhbbbnrrpn.',
  '..nwnwnnnnbbbbbnnnrrn.',
  '.nwnwnwpppnnnnn...nrn.',
  '..nnnpppppnnnn.....nn.',
  '.....nnnrrrpnn........',
  '........nnnnnn........',
]
const bot = bitmap(piranha, {
  n: '#180f3d',
  r: '#ff3466',
  p: '#ac46d6',
  b: '#4c3285',
  h: '#e492ff',
  w: '#fffde2',
  y: '#ffec70',
})
const armor = bitmap(piranha, {
  n: '#290d36',
  r: '#ff3721',
  p: '#ee7720',
  b: '#8e304c',
  h: '#ffcb34',
  w: '#ffffcf',
  y: '#fff384',
})
const cell = bitmap(
  [
    '.....cccc.....',
    '...ccwwwwcc...',
    '..cwtwwyyytc..',
    '.cwttwyyytttc.',
    '.ctttyyyttttc.',
    'cwttyyyttttttc',
    'cwtyyyyyyyyttc',
    'cttyyyyyyytttc',
    'cttttttyyttttc',
    '.cttttyyttttc.',
    '.cttttytttttc.',
    '..cttytttttc..',
    '...ccttttcc...',
    '.....cccc.....',
  ],
  { c: '#74ffe6', w: '#ffffff', t: '#0373a2', y: '#ffef5d' }
)

function drawBoss(ctx: Brush, d: Dive, sx: number, size: number) {
  const b = d.boss
  const x = b.x * sx,
    y = b.y
  const width = Math.min(278 * size, 335 * sx)
  const height = Math.min(276, Math.max(184, width))
  glow(ctx, x, y, width * 0.74, '#e30078')
  if (b.aimed) {
    ctx.save()
    const origin = x - width * 0.15
    const beam = b.beamY
    ctx.strokeStyle = '#ff536a'
    ctx.lineWidth = 3
    if (!b.fired) {
      ctx.setLineDash([10, 7])
      ctx.beginPath()
      ctx.moveTo(0, beam)
      ctx.lineTo(origin, beam)
      ctx.stroke()
      ctx.fillStyle = '#ff204c44'
      ctx.fillRect(0, beam - 27, origin, 54)
      ctx.fillStyle = '#fff8b3'
      ctx.textAlign = 'center'
      ctx.font = '24px "Jersey 10",monospace'
      ctx.fillText('DODGE!', origin * 0.55, beam - 12)
    } else {
      ctx.fillStyle = '#ff204e77'
      ctx.fillRect(0, beam - 29, origin, 58)
      ctx.fillStyle = '#ff703f'
      ctx.fillRect(0, beam - 17, origin, 34)
      ctx.fillStyle = '#ffffc8'
      ctx.fillRect(0, beam - 10, origin, 20)
    }
    ctx.restore()
    glow(ctx, origin, beam, 58, '#ff5353')
    ctx.fillStyle = '#fff4bb'
    ctx.fillRect(origin - 7, beam - 8, 14, 16)
  }
  if (bossArt.naturalWidth) {
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(bossArt, x - width * 0.47, y - height * 0.4, width, height)
    if (d.time < b.flash) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.32
      ctx.drawImage(bossArt, x - width * 0.47, y - height * 0.4, width, height)
    }
    ctx.restore()
  }
  glow(
    ctx,
    x - width * 0.026,
    y - height * 0.125,
    width * (0.15 + 0.022 * Math.cos(d.time * 9)),
    b.hp > BOSS_HP / 2 ? '#ffab16' : '#ff3630'
  )
}

export function view(width: number, height: number) {
  const scale = Math.min(height / HEIGHT, width / 418)
  return { scale, offset: (height - scale * HEIGHT) * 0.5 }
}

export function render(ctx: Brush, dive: Dive, sub: HTMLImageElement, reduce: boolean) {
  const { width, height } = ctx.canvas
  const { scale, offset } = view(width, height)
  const w = width / scale
  const sx = w / WIDTH
  const size = Math.min(1.1, sx * 1.32)
  const t = dive.time
  const center = sx * dive.px
  const xOf = (x: number) => (PILOT + x - dive.scroll) * sx
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, offset)
  ctx.imageSmoothingEnabled = false
  if (offset) {
    ctx.fillStyle = ['#05255a', '#063e51', '#221351', '#4b163a', '#340f38'][dive.zone]
    ctx.fillRect(0, -offset / scale, w, HEIGHT + (2 * offset) / scale)
  }
  if (dive.shock > 0 && !reduce) {
    ctx.fillStyle = '#071b41'
    ctx.fillRect(0, 0, w, HEIGHT)
    ctx.translate(Math.cos(t * 138) * 28 * dive.shock, Math.sin(t * 113) * 18 * dive.shock)
  }
  water(ctx, w, dive)
  if (offset) {
    const fade = ctx.createLinearGradient(0, 0, 0, 112)
    fade.addColorStop(0, ['#05255a', '#063e51', '#221351', '#4b163a', '#340f38'][dive.zone])
    fade.addColorStop(1, '#06134d00')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, w, 112)
  }
  terrain(ctx, dive, xOf, DAY * sx, size, w)
  if (!dive.fighting)
    for (const item of dive.items) {
      const x = xOf(item.x)
      if (item.taken || x < -44 || x > w + 44) continue
      const y = item.y + (reduce ? 0 : Math.sin(item.x * 0.012 + t * 2.8) * 2)
      const isMine = item.kind === 'mine',
        isGold = item.kind === 'gold',
        isCell = item.kind === 'cell'
      const d = (isMine ? 47 : isGold ? 25 : isCell ? 48 : 18) * size
      const light = isMine ? '#ff274a' : isGold ? '#ffcf00' : isCell ? '#37ffb9' : '#80dfff'
      const s = reduce ? 0.55 : 0.5 + 0.5 * Math.cos(t * 4 + item.x)
      glow(ctx, x, y, d * (0.84 + 0.23 * s), light)
      ctx.drawImage(
        isMine ? mine : isCell ? cell : isGold ? gold : silver,
        Math.round(x - d / 2),
        Math.round(y - d / 2),
        d,
        d
      )
      if (isMine) glow(ctx, x, y, d * 0.36, '#ff2049')
      else if (isCell) {
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.font = '19px "Jersey 10",monospace'
        ctx.fillText('Overdrive', x, y - d * 0.7)
      } else if (s > 0.7) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(x + d * 0.38 - 1, y - d * 0.72, 2, d * 0.5)
        ctx.fillRect(x + d * 0.13, y - d * 0.47 - 1, d * 0.5, 2)
      }
    }
  for (const d of dive.drones) {
    if (!d.hp || d.x > 1010) continue
    const x = d.x * sx,
      y = d.y,
      r = (d.armored ? 40 : 31) * size
    glow(ctx, x, y, r * 1.64, d.armored ? '#ff8b1b' : '#ff1885')
    ctx.fillStyle = d.armored ? '#ffe34c' : '#ff6eaa'
    ctx.fillRect(x + r * 0.72, y - r * 0.08, r * (0.34 + 0.21 * Math.cos(t * 38)), r * 0.16)
    ctx.drawImage(d.armored ? armor : bot, x - r, y - r * 0.75, 2 * r, r * 1.5)
    if (d.flash > t) glow(ctx, x, y, r * 1.28, '#fff4d7')
    if (d.armored) {
      ctx.fillStyle = '#ffbd33'
      for (let i = 0; i < d.hp; i++) ctx.fillRect(x - r * 0.6 + i * r * 0.45, y - r * 0.86, r * 0.35, 3)
    }
  }
  if (dive.fighting) {
    ctx.save()
    if (dive.defeatedAt) ctx.globalAlpha = Math.max(0, 1 - (t - dive.defeatedAt) * 1.32)
    drawBoss(ctx, dive, sx, size)
    ctx.restore()
  }
  for (const shot of dive.shots) {
    const x = shot.x * sx,
      y = shot.y
    const hue = shot.enemy ? '#ff315c' : shot.boost ? '#fff02b' : '#3cfff5'
    glow(ctx, x, y, (shot.enemy ? 27 : 17) * size, hue)
    ctx.fillStyle = hue
    if (shot.enemy) {
      ctx.fillRect(x - 8 * size, y - 8 * size, 16 * size, 16 * size)
      ctx.fillStyle = '#fff397'
      ctx.fillRect(x - 4 * size, y - 4 * size, 8 * size, 8 * size)
    } else {
      ctx.fillRect(x - 24 * size, y - 2 * size, 25 * size, 4 * size)
      ctx.fillStyle = '#fff'
      ctx.fillRect(x - 10 * size, y - 3 * size, 12 * size, 6 * size)
    }
  }
  if (dive.wave) {
    const elapsed = t - dive.wave.time
    ctx.strokeStyle = '#6ffff9'
    ctx.fillStyle = '#7eeefc22'
    for (let i = 0; i < 2; i++) {
      const r = RADIUS * Math.min(1, elapsed / 0.37) * (1 - i * 0.2)
      ctx.globalAlpha = 1 - (elapsed / 0.59) ** 2
      ctx.lineWidth = i ? 2 : 4
      ctx.beginPath()
      ctx.ellipse(dive.wave.x * sx, dive.wave.y, r * sx, r, 0, 0, Math.PI * 2)
      ctx.stroke()
      if (!i) ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  const angle = reduce ? 0 : dive.vy * 0.00052
  const sw = 91 * size,
    y = dive.y - sw * 0.08
  wake(ctx, center - sw * 0.43, dive.y - sw * 0.4 * angle, sw, t * 2)
  if (dive.rush || dive.immune) {
    const color = dive.dashTime ? '#54fff6' : dive.boost ? '#ffdd31' : '#ff7e9c'
    glow(ctx, center, dive.y, sw * 0.97, color)
    ctx.strokeStyle = color
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(center, y, sw * 0.59, sw * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
    if (!reduce && dive.rush) {
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = color + '85'
        ctx.fillRect(w * (1 - ((t * 1.55 + i * 0.315) % 1)), ((i * 71) % 485) + 89, (18 + i) * size, 2)
      }
    }
  }
  ctx.save()
  ctx.translate(center, y)
  ctx.rotate(angle)
  if (dive.immune > 0) ctx.globalAlpha = reduce ? 0.78 : 0.72 + 0.26 * Math.cos(t * 18)
  ctx.imageSmoothingEnabled = true
  if (sub.naturalWidth) ctx.drawImage(sub, -sw * 0.52, -sw * 0.294, sw, sw * 0.588)
  ctx.restore()
  ctx.textAlign = 'center'
  for (const b of dive.bursts) {
    const age = (t - b.time) / 0.57
    const x = b.x * sx - age * 46 * size
    ctx.fillStyle = b.color
    ctx.globalAlpha = 1 - age * age
    if (b.big) glow(ctx, x, b.y, 65 * (1 - age) * size, b.color)
    if (!reduce) {
      for (let i = 0; i < (b.big ? 15 : 6); i++) {
        const a = i * 2.45
        const r = Math.sqrt(age) * (b.big ? 66 : 24) * size
        const s = b.big ? 7 : 3
        ctx.fillStyle = i % 3 ? b.color : '#ffffe4'
        ctx.fillRect(x + r * Math.cos(a), b.y + r * Math.sin(a), s * size, s * size)
      }
    }
    ctx.fillStyle = b.color
    ctx.font = (b.big ? 28 : 20) + 'px "Jersey 10",monospace'
    ctx.fillText(b.text, x + 6, b.y - 22 - age * 38)
  }
  if (dive.immune > 1.68 && !reduce) {
    ctx.globalAlpha = dive.immune - 1.68
    ctx.fillStyle = '#ff143a'
    ctx.fillRect(0, 0, w, HEIGHT)
  }
  ctx.restore()
}
