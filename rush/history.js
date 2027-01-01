import * as T from 'three'
import { route, bend, dayAt, finish, months, start, stride, smooth } from './course.js'
import { shade } from './engine.js'
import { streakPath } from './timeline.js'

const graphite = 0x0a1428,
  mint = 0x61ff9b,
  lilac = 0xaf8aff,
  pearl = 0xc2fff6
const levels = [0x273950, 0x099048, 0x19c659, 0x45e671, 0x9bff73]
const labels = new Map()
let current, branchPoints
const monthName =
  'January February March April May June July August September October November December'.split(' ')

function branch(g, x, y, size, color) {
  g.save()
  g.translate(x, y)
  g.scale(size / 100, size / 100)
  g.lineWidth = 8
  g.strokeStyle = color
  g.beginPath()
  g.moveTo(24, 30)
  g.lineTo(24, 72)
  g.moveTo(25, 62)
  g.bezierCurveTo(40, 38, 78, 65, 78, 32)
  g.stroke()
  for (const [a, b] of [
    [24, 17],
    [24, 83],
    [78, 19],
  ]) {
    g.beginPath()
    g.arc(a, b, 11, 0, Math.PI * 2)
    g.stroke()
  }
  g.restore()
}
function banner(sheet, key, w, h, x, y, d, draw) {
  const { uniforms } = sheet.material
  if (!labels.has(key)) {
    const tex = document.createElement('canvas')
    tex.width = 1024
    tex.height = Math.round((1024 * h) / w)
    const g = tex.getContext('2d')
    draw(g, tex.width, tex.height)
    const map = new T.CanvasTexture(tex)
    map.anisotropy = 4
    const mat = new T.ShaderMaterial({
      uniforms: {
        atlas: { value: map },
        flip: uniforms.flip,
        eye: uniforms.eye,
        dark: uniforms.dark,
      },
      vertexShader: `varying vec2 st;uniform float flip;varying float fade;uniform vec3 eye;
      void main(){
        st=uv;vec4 wp=modelMatrix*vec4(position,1.);
        fade=smoothstep(40.,190.,length(wp.xyz-eye));
        wp.y*=flip;gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
      fragmentShader: `varying vec2 st;uniform sampler2D atlas; varying float fade;uniform float dark;
      void main(){vec4 col=texture2D(atlas,st); if(col.a<.4)discard;
        gl_FragColor=vec4(mix(col.rgb,mix(vec3(.43,.52,.66),vec3(.12,.18,.38),dark),fade*.83),1.);
      }`,
      side: T.DoubleSide,
    })
    labels.set(key, mat)
  }
  const plane = new T.Mesh(new T.PlaneGeometry(w, h), labels.get(key))
  plane.position.set(bend(d) + x, y, -d)
  sheet.add(plane)
}

// The margin of the channel follows the same day spacing as the simulation.
// The row of blocks is shorter in quiet weeks and rises around the annual peak.
function buildings(b, day, side) {
  const d = day.d,
    power = day.power,
    color = levels[day.level]
  const h = 2.15 + 28 * power
  const x = side * 27.5
  const base = power ? 0x12233c : 0x18233c
  b.box(x, 0, d, 10, h, 12.9, base, 0.58)
  b.box(x, h, d, 10, 0.4, 12.9, color, 1)
  b.box(x, h + 0.35, d, 9.3, 0.14, 12.1, power ? mint : 0x546588, 1)
  const hue = [0x4386f8, 0x8250cd, 0x499ce3, 0x558eff, 0x8e6ddd, 0x548fca, 0x52daca][day.i % 7]
  b.box(side * 22.36, 0.6, d - 6.42, 0.23, h - 0.1, 0.18, hue, 1.18)
  if (day.count) {
    b.box(x, h + 1, d, 7.2, day.power * 4, 6.7, 0x19223a, 0.83)
    b.box(x, h + day.power * 4 + 1, d, 7.24, 0.22, 6.73, color, 1.23)
    if (day.level > 1) {
      b.box(x, h, d, 0.11, 6, 0.11, hue, 1.31)
      b.box(x, h + 5.91, d, 0.37, 0.47, 0.38, pearl, 1.37)
    }
  }
  const rowCount = Math.floor((h - 0.5) / 2.3)
  for (let row = 0; row < rowCount; row++) {
    for (let col = 0; col < 4; col++) {
      const f = d - 6.69
      const y = 0.88 + row * 2.3
      const xx = x - 4.2 + col * 2.18
      const c = shade(color, row === rowCount - 1 ? 1.48 : 0.58 + 0.35 * (row / rowCount))
      b.quad([xx, y, f], [xx + 1.79, y, f], [xx + 1.79, y + 1.82, f], [xx, y + 1.82, f], c, 1)
    }
    b.quad(
      [side * 22.32, 0.75 + row * 2.3, d - 6.44],
      [side * 22.32, 0.75 + row * 2.3, d + 6.44],
      [side * 22.32, 1.03 + row * 2.3, d + 6.44],
      [side * 22.32, 1.03 + row * 2.3, d - 6.44],
      hue,
      0.92,
    )
  }
  // The distant terraces pick up intensity from the seven days around this one.
  for (let j = 0; j < 2; j++) {
    const tx = side * (43 + 29 * j)
    const tall = 7 + day.heat * (j ? 68 : 24) + day.power * (j ? 16 : 8)
    const tint = j ? 0x172743 : 0x13223a
    b.box(tx, -1, d, 16, tall, 13.6, tint, 0.46)
    b.box(tx, tall - 1, d, 16, 0.46, 13.6, day.count ? color : 0x334966, 0.98)
    if (day.count && !j)
      for (let n = 0; n < 3; n++)
        b.box(
          tx - 5 + n * 4.9,
          tall * 0.5,
          d - 6.88,
          0.26,
          tall * 0.5,
          0.15,
          shade(color, 0.61),
          0.9,
        )
  }
}

// A seven-row window on the actual calendar. Each new panel advances
// to a different set of weeks. Partial weeks at year boundaries stay empty.
function calendarBank(b, d, side, week, enclosed) {
  const colCount = 14
  const pitch = enclosed ? 1.31 : 1.73
  const height = pitch * 7
  const first = Math.max(0, Math.min(53 - colCount, week - 5))
  const origin = side * (enclosed ? 14.65 : 20.7)
  const y0 = enclosed ? 1.25 : 1.65
  const point = (s, y, dz = 0) => [
    origin + side * (dz - (enclosed ? 0 : 0.25) * s),
    y,
    d + s * 0.96,
  ]
  const quad = (a, y, w, h, c, lum, offset = 0) =>
    b.quad(
      point(a, y, offset),
      point(a + w, y, offset),
      point(a + w, y + h, offset),
      point(a, y + h, offset),
      c,
      lum,
    )
  const base = first * 7 - route.offset
  const trim = side === -1 ? 0x26c994 : 0x6781ff
  for (let col = 0; col < colCount; col++) {
    const s = (side === -1 ? col : colCount - 1 - col) * pitch
    quad(s, y0 - 0.55, pitch, height + 0.85, graphite, 0.95, 0.15)
    quad(s, y0 + height + 0.22, pitch, 0.09, trim, 0.98, 0.12)
    quad(s, y0 - 0.49, pitch, 0.095, trim, 0.91, 0.12)
    for (let row = 0; row < 7; row++) {
      const dayId = base + col * 7 + row
      const cell = route.cells[dayId]
      if (!cell) continue
      const y = y0 + (6 - row) * pitch
      const level = cell.level
      const c = levels[level]
      const w = pitch * 0.824
      const u = s + pitch * 0.088
      quad(u, y, w, w, c, -dayId - 1, -0.08)
      quad(u, y + w - 0.08, w, 0.084, shade(c, 1.48), 1.04, -0.08)
      if (level > 0) quad(u, y, w, 0.105, shade(c, 0.63), 1, -0.08)
    }
  }
}
function node(b, x, d, r, outer, inner, y = 0.12) {
  const p = (n, radius) => [
    x + radius * Math.cos((n * Math.PI) / 12),
    y,
    d + radius * Math.sin((n * Math.PI) / 12),
  ]
  for (let j = 0; j < 24; j++) {
    b.quad(p(j, r), p(j + 1, r), p(j + 1, r * 0.67), p(j, r * 0.67), outer, 1.05)
    b.tri([x, y, d], p(j, r * 0.67), p(j + 1, r * 0.67), inner, 0.95)
  }
}
function track(b, day) {
  const d = day.d
  const line = (x0, x1, a, z, c, w) => {
    const n = 5
    for (let j = 0; j < n; j++) {
      const p = (k, s) => [
        x0 + (x1 - x0) * smooth(0, n, k) + w * s,
        c === lilac ? 0.093 : 0.07,
        a + ((z - a) * k) / n,
      ]
      b.quad(p(j, -1), p(j, 1), p(j + 1, 1), p(j + 1, -1), c, 1)
    }
  }
  // This is a visual git graph. Each node marks one day, and each
  // purple path groups a streak of consecutive active dates.
  const c = day.count ? 0x69ffac : 0x7f98b6
  line(0, 0, d - 7.5, d + 7.5, c, 0.145)
  node(b, 0, d, day.count ? 1.11 : 0.71, c, day.count ? 0x07372c : 0x101e37)
  const x = branchPoints.get(day.i)
  const prev = branchPoints.get(day.i - 1)
  if (x !== undefined && prev !== undefined && (x || prev))
    line(prev, x, d - stride, d, lilac, 0.116)
  if (x && Math.abs(x) > 1.65) node(b, x, d, 0.63, lilac, 0x312552, 0.135)
}

// A week boundary is a branch marker, distinct from the yellow jump guides.
function weekBeacon(b, side, d) {
  const x = side * 15.65
  const color = 0xaa8ef2
  b.box(x, 0.15, d, 3.4, 2.2, 2.25, 0x1a2e4b, 0.92)
  b.box(x, 2.3, d, 3.55, 0.18, 2.33, color, 1)
  b.box(x, 2.48, d, 0.56, 1.5, 0.73, graphite, 0.82)
  b.box(x, 3.35, d, 4.55, 5.45, 0.64, graphite, 1)
  b.box(x, 3.36, d, 4.56, 0.12, 0.71, color, 1.25)
  const edge = (a, z, r) =>
    b.beam([a[0] + x, a[1], d - 0.46], [z[0] + x, z[1], d - 0.46], r, color, 1.22, r, 5)
  edge([-1, 5], [-1, 7], 0.157)
  const points = [
    [-1, 5.48],
    [-0.74, 5.9],
    [-0.34, 6.08],
    [0.4, 6.08],
    [0.82, 6.33],
    [1, 6.9],
  ]
  for (let i = 1; i < points.length; i++) edge(points[i - 1], points[i], 0.157)
  for (const [cx, cy] of [
    [-1, 4.68],
    [1, 7.38],
    [-1, 7.38],
  ]) {
    const p = (n, r) => [
      x + cx + Math.cos((n * Math.PI) / 8) * r,
      cy + Math.sin((n * Math.PI) / 8) * r,
      d - 0.49,
    ]
    for (let i = 0; i < 16; i++)
      b.quad(p(i, 0.6), p(i + 1, 0.6), p(i + 1, 0.29), p(i, 0.29), color, 1.27)
  }
}

export function banks(b, from, to) {
  if (current !== route) {
    for (const mat of labels.values()) {
      mat.uniforms.atlas.value.dispose()
      mat.dispose()
    }
    labels.clear()
    branchPoints = streakPath(route)
    current = route
  }
  const { tunnel } = route
  for (const side of [-1, 1]) {
    for (let d = from; d < to; d += 4) {
      const enclosed = d >= tunnel[0] && d < tunnel[1]
      b.box(side * 27, -0.7, d, 27, 1.02, 4.03, graphite, 0.76)
      b.box(side * 13.38, 0.1, d, 0.36, 0.12, 4.02, side === -1 ? 0x38bc8c : 0x4397b5, 1)
      if (d % 12 === 0) b.box(side * 13.4, 0.28, d, 0.39, 0.19, 2.7, pearl, 1.16)
      if (enclosed) {
        b.box(side * 16.35, 0, d, 2, 14, 4.02, 0x0a0c22, 0.78)
        if (side === 1) b.box(0, 13, d, 34, 1.2, 4.02, 0x101228, 0.85)
        if (d % 16 === 0) {
          b.box(side * 14.33, 0.4, d, 0.44, 12.6, 0.39, lilac, 1.13)
          b.box(side * 7.2, 12.65, d, 14.46, 0.33, 0.42, lilac, 1.13)
        }
      }
    }
    // An angled run of calendar tiles at water level.
    for (let d = from; d < to; d++) {
      if (d >= finish - 40) continue
      if ((d + (side === 1 ? 42 : 0)) % 84 !== 0) continue
      const cell = route.cells[dayAt(d)]
      if (route.peak >= 0 && Math.abs(route.cells[route.peak].d - d - 11) < 25) continue
      calendarBank(b, d, side, cell.column, d > tunnel[0] && d < tunnel[1])
    }
  }
  if (from < start) {
    if (from === 48) weekBeacon(b, -1, 87)
    const begin = from - 2
    for (let d = begin; d < Math.min(start, to - 2); d += 3) {
      const z = Math.min(d + 3, start, to - 2)
      b.quad([-0.13, 0.064, d], [0.13, 0.064, d], [0.13, 0.064, z], [-0.13, 0.064, z], mint, 0.98)
      if ((d + 2) % 24 === 0) node(b, 0, d, 1.05, mint, 0x10313e)
    }
  }
  for (const day of route.cells) {
    if (day.d < from || day.d >= to) continue
    for (const side of [-1, 1]) {
      if (day.d < tunnel[0] || day.d > tunnel[1]) buildings(b, day, side)
      const c = levels[day.level]
      b.box(side * 13.81, 0.39, day.d, 0.89, 1.23, 13.45, day.count ? c : 0x1a2f46, 1)
      b.box(side * 13.78, 1.65, day.d, 0.85, 0.13, 13.4, day.count ? mint : 0x476177, 1)
    }
    if (
      Math.abs(day.i - route.peak) > 1 &&
      day.row === 0 &&
      !route.ramps.some((r) => Math.abs(r.end - day.d) < 79) &&
      (day.d < tunnel[0] || day.d > tunnel[1]) &&
      !route.cells.some((c) => c.date.endsWith('-01') && Math.abs(c.d - day.d) < 35)
    )
      weekBeacon(b, day.column % 2 ? 1 : -1, day.d)
    track(b, day)
  }
}

function monthSign(g, w, h, month) {
  const total = route.monthly[month]
  const accent = route.bestMonth === month ? '#ffe14b' : '#74ff9f'
  g.fillStyle = '#081427'
  g.fillRect(0, 0, w, h)
  g.fillStyle = accent
  g.fillRect(0, 0, w, 6)
  g.fillRect(0, h - 6, w, 6)
  branch(g, 28, 32, 114, accent)
  g.font = 'italic 900 114px "Barlow Condensed"'
  g.fillStyle = '#f1fff8'
  g.fillText(monthName[month].toUpperCase(), 173, 126, 460)
  g.fillStyle = accent
  g.textAlign = 'right'
  g.font = 'italic 900 87px "Barlow Condensed"'
  g.fillText(total.toLocaleString('en-US'), 980, 96)
  g.font = '700 36px Barlow'
  g.fillStyle = '#b1cfdb'
  g.fillText('CONTRIBUTIONS', 980, 139)
}

export function bridges(b, from, to) {
  const arches = []
  for (const day of route.cells) {
    if (!day.date.endsWith('-01')) continue
    const d = day.d - stride / 2
    if (d < from || d >= to) continue
    const h = route.ramps.some((r) => d - r.end > -12 && d - r.end < 160)
      ? 17
      : d > route.tunnel[0] && d < route.tunnel[1]
        ? 8
        : 9.2
    const color = day.month === route.bestMonth ? 0xffbd24 : mint
    for (const side of [-1, 1]) {
      b.box(side * 13, 0, d, 1.6, h + 4, 1.45, 0x111b35, 0.86)
      b.box(side * 12.32, 0.2, d - 0.78, 0.22, h + 3.8, 0.17, color, 1.25)
      b.beam([side * 13, h - 2, d], [side * 9, h + 1, d], 0.59, 0x273a59, 0.89)
      b.beam([side * 13, h - 2, d - 0.66], [side * 9, h + 1, d - 0.66], 0.12, color, 1.04)
    }
    b.box(0, h, d, 29, 4.6, 1.62, graphite, 1)
    arches.push((mesh) =>
      banner(mesh, 'month' + day.month, 26, 4.6, 0, h + 2.3, d - 0.9, (...args) =>
        monthSign(...args, day.month),
      ),
    )
  }
  const peak = route.cells[route.peak]
  if (peak && peak.d >= from && peak.d < to) {
    for (const side of [-1, 1]) {
      const x = side * 16.3
      const d = peak.d
      b.box(x, 0.2, d, 1.14, 13, 1.2, 0x173243, 0.86)
      b.box(x, 1, d - 0.71, 0.34, 11.8, 0.33, 0xffe34d, 1.2)
      b.box(x, 6.64, d, 7.53, 6.52, 0.95, graphite, 0.96)
      arches.push((mesh) =>
        banner(mesh, 'peak', 7.33, 6.33, x, 9.9, d - 0.99, (g, w, h) => {
          g.fillStyle = '#0d1529'
          g.fillRect(0, 0, w, h)
          g.strokeStyle = '#ffe240'
          g.lineWidth = 24
          g.strokeRect(0, 0, w, h)
          g.textAlign = 'center'
          g.fillStyle = '#ffe240'
          g.font = 'italic 900 220px "Barlow Condensed"'
          g.fillText(months[peak.month] + ' ' + peak.date.slice(-2), w / 2, 242)
          g.fillStyle = '#fff'
          g.font = 'italic 900 438px "Barlow Condensed"'
          g.fillText(peak.count.toLocaleString('en-US'), w / 2, 628, w - 125)
          g.fillStyle = '#73ffac'
          g.font = '700 98px Barlow'
          g.fillText('CONTRIBUTIONS', w / 2, 781, w - 111)
        }),
      )
    }
  }
  return (mesh) => arches.forEach((fn) => fn(mesh))
}
