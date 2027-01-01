import { banks, bridges } from './history.js'
import { Batch, scene, shade } from './engine.js'
import { rng, route, finish, dayAt } from './course.js'
const ink = 0x101231,
  white = 0xfff1e1,
  pink = 0xff2591,
  aqua = 0x25faff,
  gold = 0xffbc24
let random
const choose = (arr) => arr[Math.floor(random() * arr.length)]
const neons = [aqua, pink, 0xff7746, 0xb261ff, 0x61fbd8]
const chunks = new Map()
let loaded
function palm(b, x, y, d, h) {
  const k = (x > 0 ? -1 : 1) * h * (random() * 0.24 + 0.025)
  const dark = choose([0x171043, 0x231243, 0x291849])
  const top = [x + k, y + h, d]
  b.beam([x, y, d], [x + k * 0.26, y + h * 0.62, d], 0.25, dark, 0, 0.17, 5)
  b.beam([x + k * 0.26, y + h * 0.62, d], top, 0.17, dark, 0, 0.13, 5)
  for (let j = 0; j < 11; j++) {
    const a = j * 2.4 + random() * 0.31,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const len = (0.42 + random() * 0.19) * h,
      rise = 0.22 + random() * 0.51
    function point(s, width) {
      return [
        x + k + dx * len * s - dz * width,
        y + h + len * s * (rise - s * 0.78) - Math.abs(width) * 0.55,
        d + dz * len * s + dx * width,
      ]
    }
    for (let side of [-1, 1]) {
      const color = side === 1 ? dark : shade(dark, 1.65)
      b.tri(top, point(0.43, 0.42 * side), point(0.49, 0), color)
      b.quad(
        point(0.49, 0),
        point(0.43, 0.42 * side),
        point(0.76, 0.28 * side),
        point(0.73, 0),
        color,
      )
      b.tri(point(0.71, 0), point(0.76, 0.28 * side), point(1.07, 0), color)
      b.tri(point(0.37, 0), point(0.68, 0.18 * side), point(0.78, 0.55 * side), color)
    }
  }
}
function hotel(b, x, y, d, w, h, l, side, front) {
  // Low harbour buildings beyond the line leave sky for the midnight show.
  if (d > finish - 37) h *= 0.38
  const neon = choose(neons)
  const color = choose([0x462863, 0x3b3379, 0x312858, 0x473466, 0x29336e, 0x533875])
  const decor = front && d < route.tunnel[0]
  const face = decor ? choose([0xffb4a0, 0xffdfba, 0xbfa1db, 0xff8dab]) : color
  const step = Math.max(2.85, h / 18)
  b.box(x, y, d, w, h, l, face)
  const left = x - w / 2,
    right = x + w / 2,
    f = d - l / 2 - 0.052,
    u = x - side * (w / 2 + 0.045)
  b.box(x, y + h, d, w * 0.7, 1 + random() * h * 0.13, l * 0.63, color)
  if (random() < 0.42) b.box(x, y + h, d, 0.19, 6, 0.19, neon, 1.08)
  for (let z = 2; z < h - 1.3; z += step) {
    const tint = decor ? 0x59336b : shade(color, 1.38)
    const height = step * 0.52
    b.quad(
      [left + 0.48, y + z, f],
      [right - 0.48, y + z, f],
      [right - 0.48, y + z + height, f],
      [left + 0.48, y + z + height, f],
      tint,
    )
    b.quad(
      [u, y + z, f + 0.48],
      [u, y + z, d + l / 2 - 0.48],
      [u, y + z + height, d + l / 2 - 0.48],
      [u, y + z + height, f + 0.48],
      tint,
    )
    if (decor) {
      b.box(x, y + z - 0.43, d, w + 0.84, 0.32, l + 0.84, white)
      b.box(x, y + z - 0.11, d, w + 0.89, 0.12, l + 0.89, neon, 1.3)
    } else {
      for (let j = 0; j < 5; j++) {
        const off = 0.9 + (j * (w - 1.6)) / 5,
          ww = (w - 2) / 7
        if (random() < 0.5) {
          const c = choose([neon, 0xffdea1, 0xb6cbff, 0x9b9bf5])
          b.quad(
            [left + off, y + z, f - 0.03],
            [left + off + ww, y + z, f - 0.03],
            [left + off + ww, y + z + height * 0.74, f - 0.03],
            [left + off, y + z + height * 0.74, f - 0.03],
            c,
            0.85,
          )
        }
        if (random() < 0.5) {
          const v = f + l * 0.06 + j * l * 0.18,
            L = l * 0.132,
            X = u - side * 0.03
          b.quad(
            [X, y + z, v],
            [X, y + z, v + L],
            [X, y + z + height * 0.75, v + L],
            [X, y + z + height * 0.75, v],
            choose([neon, 0xffcf99, 0x4a99ff]),
            0.82,
          )
        }
      }
    }
  }
  b.box(x, y + h - 0.64, d, w + 0.19, 0.34, l + 0.19, neon, 1.22)
  if (front || random() < 0.46) b.box(u, y + 0.2, f, 0.38, h, 0.35, neon, 1.4)
}
function gate(b, z, color, tall = 10.6, width = 12.6) {
  const shell = 0x252557
  for (let side of [-1, 1]) {
    const x = width * side
    b.box(x, -0.45, z, 1.4, tall - 2.3, 1.65, shell)
    b.box(x - side * 0.48, 0.24, z - 0.86, 0.26, tall - 3, 0.17, color, 1.35)
    b.box(x - side * 0.48, 0.24, z + 0.85, 0.28, tall - 3, 0.12, color, 1.4)
    b.beam([x, tall - 3, z], [x - side * 3.1, tall, z], 1.06, shell, 0, 1.06, 6)
    b.beam(
      [x - side * 0.48, tall - 3, z - 1.03],
      [x - side * 3.55, tall - 0.12, z - 1.03],
      0.15,
      color,
      1.42,
    )
    b.box(x - side * 0.83, 0.52, z, 0.53, 1.68, 2.16, ink)
    for (let i = 0; i < 3; i++)
      b.box(x - side * 0.9, 0.68 + i * 0.56, z, 0.58, 0.23, 2.21, white, 1.2)
  }
  b.box(0, tall - 0.46, z, 2 * width - 4.9, 1.5, 1.9, shell)
  b.box(0, tall - 0.39, z - 0.99, 2 * width - 6.45, 0.24, 0.22, color, 1.38)
  b.box(0, tall - 0.56, z, 2 * width - 5.2, 0.12, 1.97, color, 1.35)
  for (let j = -2; j <= 2; j++) b.box(j * 1.8, tall - 0.13, z - 1.01, 1.15, 0.65, 0.2, white, 1.48)
}
function buoy(b, x, d, c) {
  b.beam([x, -0.3, d], [x, 0.5, d], 1.08, 0x1a1742, 0, 0.84, 9)
  b.beam([x, 0.44, d], [x, 2.3, d], 0.76, c, 0.93, 0.41, 9)
  b.beam([x, 0.83, d], [x, 1.33, d], 0.74, white, 1.1, 0.64, 9)
  b.beam([x, 2.3, d], [x, 2.8, d], 0.41, ink, 0, 0.24)
  b.box(x, 2.77, d, 0.5, 0.35, 0.5, gold, 1.9)
}
function jumpRamp(b, x, end, big) {
  // Broken gold rails follow the channel and narrow into the edges of the ramp.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const d = end - 78 + i * 7.4
      const edge = x + side * (4.55 - i * 0.1)
      b.quad(
        [edge - 0.2, 0.09, d],
        [edge + 0.2, 0.09, d],
        [edge + 0.2, 0.09, d + 4.7],
        [edge - 0.2, 0.09, d + 4.7],
        gold,
        1.18,
      )
    }
  }
  const top = (d) => 0.03 + 2.7 * ((d - end + 19) / 19)
  function slab(a, z, l, r, c, light = 0, lift = 0) {
    b.quad(
      [x + l, top(a) + lift, a],
      [x + r, top(a) + lift, a],
      [x + r, top(z) + lift, z],
      [x + l, top(z) + lift, z],
      c,
      light,
    )
  }
  for (let d = end - 19; d < end; d++) {
    slab(d, d + 1, -4.12, 4.12, 0xe4570b, 0.6)
    slab(d, d + 1, -3.65, 3.65, 0x482057, 0, 0.03)
    for (const side of [-1, 1]) {
      slab(d, d + 1, side * 3.7, side * 4.02, gold, 1.38, 0.085)
      b.quad(
        [x + side * 4.12, -0.4, d],
        [x + side * 4.12, top(d), d],
        [x + side * 4.12, top(d + 1), d + 1],
        [x + side * 4.12, -0.4, d + 1],
        0xec2854,
      )
    }
  }
  for (let j = 0; j < 4; j++) {
    const d = end - 18 + j * 4
    for (let side of [-1, 1])
      b.quad(
        [x + side * 3.3, top(d) + 0.07, d],
        [x, top(d + 1.9) + 0.07, d + 1.9],
        [x, top(d + 3.23) + 0.07, d + 3.23],
        [x + side * 3.3, top(d + 1.33) + 0.07, d + 1.33],
        j === 3 ? white : gold,
        1.35,
      )
  }
  for (let side of [-1, 1]) {
    b.box(x + side * 4.35, 0, end, 0.25, 5, 0.25, ink)
    b.box(x + side * 4.35, 3.2, end, 0.33, 2, 0.33, 0x41faff, 1.4)
  }
  // Floating halo at the crest of the ballistic trajectory.
  b.marker(x, big ? 10.85 : 7.6, end + (big ? 52 : 38), () => {
    for (let i = 0; i < 40; i++) {
      const p = (n, r) => [
        x + Math.sin((n * Math.PI) / 20) * r,
        (big ? 10.85 : 7.6) + Math.cos((n * Math.PI) / 20) * r,
        end + (big ? 52 : 38),
      ]
      b.quad(p(i, 5), p(i + 1, 5), p(i + 1, 5.44), p(i, 5.44), i % 5 === 0 ? white : gold, 1.45)
      b.quad(p(i, 5.57), p(i + 1, 5.57), p(i + 1, 5.75), p(i, 5.75), pink, 1.3)
    }
  })
}
function build(start) {
  const { ramps, pylons } = route
  random = rng(route.seed + Math.imul(start, 47543))
  const b = new Batch(true)
  const end = start + 48
  // Let the skyline open up during quiet stretches, keeping occasional
  // silhouettes for speed cues even on calendars with no activity.
  for (const side of [-1, 1]) {
    const day = route.cells[dayAt(start + 24)]
    if (start < finish - 135 && start + 24 < route.tunnel[0] && (!day.count || start < 120)) {
      if ((start / 48) % 2 === 0 ? side === -1 : side === 1)
        palm(b, side * 17.8, 0.6, start + 26, 12 + random() * 4)
    }
    if (start >= finish - 48) {
      const col = side === -1 ? pink : aqua
      for (let d = start; d < end; d += 6) {
        b.box(side * 13.4, 0.52, d, 0.27, 0.18, 6, col, 1.23)
        b.box(side * 13.43, 1.13, d, 0.22, 0.18, 5.97, d % 12 ? white : 0xff4075, 0.86)
        b.box(side * 13.03, 0, d, 0.35, 1.89, 0.56, ink)
        b.box(side * 13.03, 1, d, 0.4, 0.74, 0.55, col, 1.27)
        if (d > finish + 202 && d % 48 === 0) palm(b, side * 16, 0.72, d, 8 + random() * 4)
      }
    }
  }
  if (start >= finish - 48) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++)
        hotel(
          b,
          side * (51 + random() * 22),
          0,
          start + 11 + i * 24,
          18,
          13 + random() * (start > finish + 190 ? 48 + 19 * Math.cos(start * 0.007) : 26),
          22,
          side,
          false,
        )
      hotel(b, side * (115 + random() * 26), 0, start, 30, 33 + random() * 93, 32, side, false)
    }
  }
  banks(b, start, end)
  const sign = bridges(b, start, end)
  for (const { d, x } of pylons)
    if (d >= start && d < end) b.marker(x, 0.22, d, () => buoy(b, x, d, 0xff3414))
  for (const r of ramps) if (r.end >= start && r.end < end) jumpRamp(b, r.x, r.end, r.big)

  for (const { d, x, chain } of route.rings) {
    if (d < start || d >= end) continue
    const col = chain ? 0x30ff99 : gold
    b.marker(x, 1.18, d, () => {
      for (let i = 0; i < 24; i++) {
        const pt = (i, r) => [
          x + Math.cos((i * Math.PI) / 12) * r,
          1.18 + Math.sin((i * Math.PI) / 12) * r,
          d,
        ]
        b.quad(pt(i, 1.4), pt(i + 1, 1.4), pt(i + 1, 1.83), pt(i, 1.83), i % 6 ? col : white, 1.52)
      }
    })
  }
  if (start <= finish && end > finish) {
    gate(b, finish, gold, 11.3)
    for (let j = 0; j < 22; j++)
      for (let y = 0; y < 2; y++)
        b.box(j - 10.5, 10.62 + y, finish - 1.36, 1, 1, 0.3, (j + y) % 2 ? ink : white, 1)
  }
  const mesh = b.mesh()
  sign(mesh)
  scene.add(mesh)
  chunks.set(start, mesh)
}
// Generate only the visible stretch. A chunk's seed is independent of frame rate.
export function coast(d) {
  for (const [z, mesh] of chunks) {
    if (loaded !== route || z < d - 96 || z > d + 505) {
      mesh.traverse((o) => o.geometry?.dispose())
      scene.remove(mesh)
      chunks.delete(z)
    }
  }
  loaded = route
  for (let z = Math.floor((d - 48) / 48) * 48; z < d + 475; z += 48) if (!chunks.has(z)) build(z)
}
