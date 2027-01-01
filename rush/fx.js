import * as T from 'three'
import { rng, smooth, bend, finish } from './course.js'
import { waterCalendar } from './ripple.js'
export const extra = new T.Scene()
const surface = waterCalendar()
extra.add(surface.mesh)
const random = rng(10203)
const points = Array.from({ length: 485 }, () => [random(), random(), random(), random()])
const MAX = 18000
const position = new Float32Array(MAX * 3),
  colors = new Float32Array(MAX * 4)
const geo = new T.BufferGeometry()
geo.setAttribute('position', new T.BufferAttribute(position, 3).setUsage(T.DynamicDrawUsage))
geo.setAttribute('rgba', new T.BufferAttribute(colors, 4).setUsage(T.DynamicDrawUsage))
const splash = new T.Mesh(
  geo,
  new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader:
      'attribute vec4 rgba; varying vec4 c;void main(){c=rgba; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;}',
  }),
)
splash.frustumCulled = false
extra.add(splash)
let n = 0
function dot(x, y, z, r, g, b, a) {
  position[n * 3] = x
  position[n * 3 + 1] = y
  position[n * 3 + 2] = z
  colors[n * 4] = r
  colors[n * 4 + 1] = g
  colors[n * 4 + 2] = b
  colors[n * 4 + 3] = a
  n++
}
function foam(boat, t, rate, strength, steer, jet) {
  const yaw = -boat.rotation.y,
    dx = Math.cos(yaw),
    dz = Math.sin(yaw)
  const origin = boat.position
  for (let j = 0; j < rate; j++) {
    const [p, q, s, h] = points[j],
      k = j % 2 ? 1 : -1
    const life = (p + t * (2.68 + q * 0.93)) % 1
    const z = life * 9 + s * 2.1 - 0.52
    const x = k * (1.25 + q * 0.48 + life * (2.5 + 3.1 * s)) - steer * life * 0.12
    const X = origin.x + dx * x - dz * z,
      Z = origin.z + dz * x + dx * z
    const y = 0.12 + life * (1 - life) * (1 + q * 4.9) * strength + h * 0.28
    const w = (0.019 + s * s * 0.112) * strength,
      L = w * (1.66 + h * 5.66),
      alpha = (0.88 - 0.2 * jet) * (1 - life) * strength
    dot(X, y + w, Z, 0.94, 1, 1, alpha)
    dot(X + dx * k * w * 1.8, y - w, Z + dz * k * w * 1.8, 0.72, 0.97, 1, alpha * 0.89)
    dot(
      X + dx * k * 0.6 * L - dz * L,
      y + w * (2 - life * 7),
      Z + dx * L + dz * k * 0.6 * L,
      0.18,
      0.68,
      1,
      0,
    )
  }
  if (jet > 0)
    for (let side of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const x = 0.8 * side + (i - 6) * 0.03
        const X = origin.x + dx * x - dz * 3.245,
          Z = origin.z + dz * x + dx * 3.245
        const y = origin.y + 0.43 + x * Math.sin(boat.rotation.z) - 3.24 * Math.sin(boat.rotation.x)
        const L = (3.3 + 1.6 * Math.sin(i * 412 + t * 56)) * jet
        dot(X, y - 0.08, Z, 0.07, 0.94, 1, 0.79)
        dot(X + 0.084 * dx, y + 0.09, Z + 0.084 * dz, 0.65, 1, 1, 0.92)
        dot(X + side * 0.23 - dz * L, y - 0.1, Z + dx * L, 0.03, 0.4, 1, 0)
      }
    }
}
const sparks = points.slice(0, 76).map(([p, q, r, h]) => {
  const angle = p * Math.PI * 2
  const radius = Math.sqrt(1 - (q * 2 - 1) ** 2)
  return [Math.cos(angle) * radius, Math.sin(angle) * radius, 2 * q - 1, r, h]
})
function fireworks(run) {
  if (run.d < run.course.tunnel[1] || run.d > finish - 330) return
  const spacing = 197
  const first = Math.floor(run.d / spacing)
  for (let i = first; i <= first + 1; i++) {
    const age = (run.d - i * spacing) / 64
    if (age < -0.68 || age > 1.7) continue
    const distance = i * spacing + 130
    const x = i % 2 ? 23 : -22,
      y = 24 + (i % 5),
      col = i % 3
    const X = bend(distance) + x
    const [r, g, b] = [
      [1, 0.26, 0.56],
      [0.33, 0.91, 1],
      [1, 0.78, 0.27],
    ][col]
    if (age < 0) {
      const height = y * (1 + age / 0.68)
      dot(X - 0.15, height, -distance, 1, 1, 0.85, 1)
      dot(X + 0.15, height, -distance, 1, 1, 0.85, 1)
      dot(X, height - 8, -distance, r, g, b, 0)
      continue
    }
    for (let [a, c, d, f, h] of sparks) {
      const rad = 18 + f * 8
      function p(t, dir, w, l) {
        const R = rad * (1 - Math.exp(-t * 1.63))
        dot(
          X + R * a + dir * w * c,
          y + R * c - 5 * t * t - dir * w * a,
          -distance + d * R,
          r + l,
          g + l,
          b + l,
          dir ? smooth(1.63, 0.41, t) : 0.02,
        )
      }
      const w = (0.056 + 0.15 * h) * smooth(1.52, 0.52, age)
      p(age, -1, w, 0.46)
      p(age, 1, w, 0.46)
      p(Math.max(0, age - 0.48), 0, w, 0)
      if (h > 0.31) {
        p(age, -1, w * 1.76, 0.64)
        p(age, 1, w * 1.76, 0.64)
        p(Math.max(0, age - 0.058), 0, w, 0.62)
      }
    }
  }
}
export function fx(r, boat, active) {
  n = 0
  surface.update(r)
  const strength = smooth(1.6, 0, r.y) * (1 + 1.16 * r.slam + 0.5 * r.hit) * smooth(2, 31, r.v)
  if (strength > 0.02) foam(boat, r.t, 380, strength, r.vx, r.jet)
  for (const m of active) foam(m, r.t, 195, 1, 0, 0.43)
  fireworks(r)
  geo.setDrawRange(0, n)
  for (const a of Object.values(geo.attributes)) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, n * a.itemSize)
    a.needsUpdate = true
  }
}
