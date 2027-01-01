import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/barlow/latin-700.css'
import { smooth, rng, months, start, tricks, rampGuide } from './course.js'
const canvas = document.getElementById('hud'),
  c = canvas.getContext('2d')
const rand = rng(847)
const streaks = Array.from({ length: 48 }, () => [rand() * 2 * Math.PI, rand(), rand()])
const ink = '#0b0827',
  aqua = '#50fffc',
  gold = '#ffe557',
  pink = '#ff328a'
export async function fonts() {
  await Promise.all([
    document.fonts.load('italic 900 42px "Barlow Condensed"'),
    document.fonts.load('700 20px Barlow'),
  ])
}
export function fitHUD(w, h) {
  canvas.width = w
  canvas.height = h
}
function text(str, x, y, size, col = '#fff', align = 'left', block = false) {
  c.font = block ? '700 ' + size + 'px Barlow' : 'italic 900 ' + size + 'px "Barlow Condensed"'
  c.textAlign = align
  c.lineJoin = 'round'
  c.strokeStyle = '#090524b3'
  c.lineWidth = Math.max(2, size * 0.065)
  c.strokeText(str, x, y + size * 0.035)
  c.fillStyle = col
  c.fillText(str, x, y)
}
function stripe(x, y, w, h, col, slant = 7) {
  c.fillStyle = col
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + w, y)
  c.lineTo(x + w - slant, y + h)
  c.lineTo(x - slant, y + h)
  c.fill()
}
// The calendar never changes during the race. Paint its 365 squares once.
const map = document.createElement('canvas')
const pitch = 7
map.width = pitch * 53
map.height = pitch * 7
let mapped
function drawMap(course, x, y) {
  if (mapped !== course) {
    const ctx = map.getContext('2d')
    ctx.clearRect(0, 0, map.width, map.height)
    for (const day of course.cells) {
      ctx.fillStyle = ['#233348', '#087746', '#13a85a', '#34d36b', '#9dfc8b'][day.level]
      ctx.fillRect(day.column * pitch, day.row * pitch, pitch - 1, pitch - 1)
    }
    mapped = course
  }
  c.drawImage(map, x, y)
}

function guidance(r, guide, x, y) {
  const color = guide.aligned ? '#72ffbc' : gold
  const lane = guide.aligned ? 'LINED UP' : guide.shift > 0 ? 'RAMP RIGHT' : 'RAMP LEFT'
  const distance = Math.ceil(guide.distance / 5) * 5
  const dx = (n) => x + 11 * n
  stripe(x - 126, y - 25, 258, 50, '#070524e6', 10)
  text(lane, x - 109, y, 25, color)
  text(distance + ' M', x + 108, y, 21, 'white', 'right')
  c.fillStyle = '#574969'
  c.fillRect(dx(-10.4), y + 9, 229, 6)
  c.fillStyle = color
  c.fillRect(dx(r.next.x - 4.1), y + 9, 90, 6)
  c.fillStyle = ink
  c.fillRect(dx(guide.aim) - 5, y + 4, 10, 16)
  c.fillStyle = '#fff'
  c.fillRect(dx(guide.aim) - 3, y + 5, 6, 14)
}
export function hud(r, ghost, invite, watch) {
  const W = canvas.width,
    H = canvas.height,
    { t, jet } = r
  const portrait = W < H
  const s = portrait ? W / 490 : Math.min(W / 1200, H / 695)
  const w = W / s,
    h = H / s
  c.setTransform(s, 0, 0, s, 0, 0)
  c.clearRect(0, 0, w, h)
  const margin = portrait ? 22 : 31
  const vig = c.createLinearGradient(0, 0, 0, h)
  vig.addColorStop(0, '#09032b8c')
  vig.addColorStop(0.23, '#09032b00')
  vig.addColorStop(0.7, '#0a022600')
  vig.addColorStop(1, '#08032972')
  c.fillStyle = vig
  c.fillRect(0, 0, w, h)
  if (jet > 0.01) {
    c.save()
    c.translate(w * 0.5, h * 0.435)
    for (const [a, p, v] of streaks) {
      if (Math.abs(Math.cos(a)) < 0.64) continue
      const dx = Math.cos(a) * w * 0.7,
        dy = Math.sin(a) * h * 0.7
      const z = (p + t * (1.52 + v)) % 1
      const l = 0.49 + z * 0.47
      c.strokeStyle = v > 0.32 ? '#b4feff' : '#ff8bc3'
      c.globalAlpha = 0.46 * jet * z * v
      c.lineWidth = 0.6 + v
      c.beginPath()
      c.moveTo(dx * l, dy * l)
      c.lineTo(dx * (l + z * 0.22), dy * (l + z * 0.22))
      c.stroke()
    }
    c.restore()
  }
  if (r.hit > 0.02) {
    c.fillStyle = 'rgba(255,15,46,' + 0.21 * r.hit + ')'
    c.fillRect(0, 0, w, h)
  }
  if (r.endTime !== null) {
    const a = smooth(0, 0.38, r.countdown)
    c.fillStyle = 'rgba(255,245,218,' + (1 - a) * 0.83 + ')'
    c.fillRect(0, 0, w, h)
    return
  }
  const { cell, course } = r,
    center = w / 2
  const clock = Math.max(1, Math.ceil(-r.countdown))
  const sprint = clock <= 4
  const name = course.calendar.demo ? 'DEMO' : '@' + course.calendar.name
  text(r.score.toLocaleString('en-US'), margin, margin + 37, portrait ? 44 : 56, gold)
  text(
    'PTS    ×' + r.multiplier,
    margin,
    margin + 60,
    19,
    r.multiplier === 1 ? 'white' : '#80ffab',
    'left',
    true,
  )
  text(
    months[cell.month] + ' ' + cell.date.slice(-2),
    w - margin,
    margin + 34,
    portrait ? 39 : 46,
    'white',
    'right',
  )
  text(
    cell.count + ' CONTRIBUTION' + (cell.count === 1 ? '' : 'S'),
    w - margin,
    margin + 59,
    portrait ? 14 : 17,
    aqua,
    'right',
    true,
  )
  const width = map.width
  const x = Math.round((w - width) / 2)
  const sy = portrait ? margin + 74 : 18
  const top = sy + map.height - 12
  const now = x + cell.column * pitch
  const tag = name.length > 17 ? name.slice(0, 16) + '…' : name
  c.fillStyle = '#07101fd9'
  c.beginPath()
  c.roundRect(x - 11, sy - 8, width + 22, map.height + 39, 8)
  c.fill()
  c.fillStyle = '#6c88a3'
  c.fillRect(now - 1, sy - 2, pitch + 1, map.height + 2)
  drawMap(course, x, sy)
  if (ghost) {
    c.fillStyle = aqua
    c.fillRect(
      x + ghost.cell.column * pitch - 0.5,
      sy + ghost.cell.row * pitch - 0.5,
      pitch + 1,
      pitch + 1,
    )
  }
  const cx = now + 3
  const cy = sy + cell.row * pitch + 3
  c.strokeStyle = '#fff'
  c.fillStyle = gold
  c.lineWidth = 1.7
  c.fillRect(cx - 4, cy - 4, 8, 8)
  c.strokeRect(cx - 4, cy - 4, 8, 8)
  c.beginPath()
  c.moveTo(cx - 5, sy - 9)
  c.lineTo(cx + 5, sy - 9)
  c.lineTo(cx, sy - 3)
  c.fill()
  const cap = sy + pitch * 7 + 21
  c.font = '700 16px Barlow'
  c.textAlign = 'left'
  c.fillStyle = '#ccffe5'
  c.fillText(tag, x, cap, 142)
  c.textAlign = 'right'
  c.fillStyle = '#77ffa2'
  c.fillText(
    (r.d < start ? 0 : cell.seen).toLocaleString('en-US') +
      ' / ' +
      course.stats.total.toLocaleString('en-US'),
    x + width,
    cap,
    142,
  )
  if (clock <= 10)
    text('23:59:' + String(60 - clock).padStart(2, '0'), center, cap, 23, gold, 'center')
  else {
    c.fillStyle = '#92a7c3'
    c.textAlign = 'center'
    c.font = '700 14px Barlow'
    c.fillText(watch ? 'REPLAY' : '2026', center, cap)
  }
  if (ghost) {
    const diff = Math.round(r.d - ghost.d)
    const lead = ghost.endTime
      ? 'FINISHED'
      : diff === 0
        ? 'LEVEL'
        : Math.abs(diff) + ' M ' + (diff > 0 ? 'BEHIND' : 'AHEAD')
    const target = invite.result
    const gap = target.score - r.score
    text(
      invite.personal
        ? 'BEST  ' + target.endTime.toFixed(2) + 's   /   GHOST  ' + lead
        : 'GHOST  ' +
            lead +
            '   /   ' +
            (gap < 0 ? 'TARGET BEATEN' : 'BEAT ' + target.score.toLocaleString('en-US')),
      center,
      top + 65,
      portrait ? 22 : 26,
      aqua,
      'center',
    )
  }
  const peak = course.cells[course.peak]
  const guide = rampGuide(r)
  if (guide) guidance(r, guide, center, top + (ghost ? 105 : 78))
  else if (r.peakJump) {
    const y = top + (ghost ? 109 : 78)
    stripe(center - 157, y - 29, 318, 40, ink, 9)
    text(
      'PEAK DAY   /   ' +
        months[peak.month] +
        ' ' +
        peak.date.slice(-2) +
        '   /   ' +
        peak.count +
        ' CONTRIBUTIONS',
      center,
      y,
      22,
      gold,
      'center',
    )
  } else if (cell.streak >= 3 && !sprint && !ghost)
    text(cell.streak + ' DAY STREAK', center, top + 63, 23, '#80ffab', 'center')
  const y = h - margin
  const kmh = Math.round(r.v * 3.6)
  text(String(kmh), margin, y - 26, 85)
  text('KM/H', margin + 132, y - 27, 23, aqua)
  for (let i = 0; i < 18; i++)
    stripe(
      margin + 3 + i * 10.5,
      y - 13,
      8,
      12,
      i / 18 < r.v / 88 ? (i >= 14 ? pink : i > 10 ? gold : aqua) : '#17112dbb',
      3,
    )
  const nx = w - margin - 158
  const energy = 1 - r.ready / 5
  text(jet > 0.2 ? 'NITRO!' : 'NITRO', w - margin, y - 28, 31, jet > 0.2 ? gold : '#fff', 'right')
  for (let j = 0; j < 10; j++)
    stripe(
      nx + j * 16,
      y - 16,
      13,
      15,
      j / 10 < energy ? (jet > 0.08 ? gold : aqua) : '#150e30db',
      4,
    )
  let label = ''
  if (t < r.until) label = r.message
  else if (r.slam > 0.18) label = 'SPLASHDOWN'
  else if (r.air) label = 'AIR  +' + r.y.toFixed(1) + ' M'
  else if (r.hit) label = 'IMPACT'
  else if (jet > 0.65) label = 'OVERDRIVE'
  const landed = r.lastTrick && t - r.lastLanding < 0.78
  if (r.trick || (landed && !guide)) {
    const type = r.trick?.type ?? r.lastTrick
    const degrees = landed ? 360 : Math.round((r.trick.angle * 180) / Math.PI)
    c.save()
    c.translate(w / 2, portrait ? h * 0.825 : h - 50)
    c.rotate(-0.042)
    const pop = 1 + smooth(0.3, 0, t - r.lastLanding) * 0.15
    c.scale(pop, pop)
    stripe(-134, -32, 274, 47, ink, 12)
    stripe(-134, -32, 7, 47, landed ? gold : aqua, 12)
    stripe(143, -32, 7, 47, pink, 12)
    text(tricks[type].toUpperCase(), -116, 2, 31)
    text(degrees + '°', 113, 3, 34, landed ? gold : aqua, 'right')
    c.restore()
  } else if (label && !r.canTrick && !guide) {
    c.save()
    c.translate(w / 2, portrait ? h * 0.825 : h - 44)
    stripe(-118, -23, 248, 35, '#080928c9', 12)
    text(label, 0, 3, 25, jet > 0.65 ? gold : aqua, 'center')
    c.restore()
  }
  if (sprint && !guide && !r.peakJump) {
    c.globalAlpha = 0.84 + 0.16 * Math.cos(r.countdown * Math.PI * 2)
    text(String(clock), center, portrait ? 314 : ghost ? 218 : 201, 85, gold, 'center')
    c.globalAlpha = 1
  }
}
