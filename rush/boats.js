import { Vector3, ShaderMaterial } from 'three'
import { Batch, scene, shade } from './engine.js'
import { bend, slope, rival, smooth } from './course.js'
const white = 0xfff6e6,
  shadow = 0x100f26,
  black = 0x15162b,
  carbon = 0x363950,
  steel = 0x7c95b1
function racer(paint, pin, light) {
  const b = new Batch()
  // Tunnel hull, raised sponsons, steps, keel and strakes. Local +Z points aft.
  const sections = [
    [-4.2, 0.125, 1.18],
    [-2.95, 0.91, 1.02],
    [-1.3, 1.46, 0.96],
    [0.42, 1.65, 0.95],
    [2.46, 1.76, 0.84],
    [2.83, 1.64, 0.78],
  ]
  for (const side of [-1, 1]) {
    const rib = ([z, w, h]) => [
      [0, h + 0.02, z],
      [side * w * 0.57, h, z],
      [side * w * 0.66, h + 0.075, z],
      [side * w * 0.74, h + 0.12, z],
      [side * w * 0.87, h + 0.105, z],
      [side * w * 0.96, h, z],
      [side * w, h - 0.12, z],
      [side * w, h - 0.27, z],
      [side * w * 0.92, h - 0.43, z],
      [side * w * 0.84, 0.04, z],
      [side * w * 0.64, -0.01, z],
      [side * w * 0.47, 0.33, z],
      [0, 0.25, z],
    ]
    for (let j = 0; j < sections.length - 1; j++) {
      const a = rib(sections[j]),
        d = rib(sections[j + 1])
      const panels = [
        white,
        paint,
        white,
        pin,
        paint,
        paint,
        white,
        paint,
        carbon,
        black,
        shadow,
        carbon,
      ]
      for (let k = 0; k < a.length - 1; k++) {
        b.quad(a[k], a[k + 1], d[k + 1], d[k], panels[k], k < 8 ? 0.8 : 0.4)
        if (j === sections.length - 2)
          b.tri(d[k], d[k + 1], [side * 0.86, 0.51, 2.83], k < 6 ? paint : black, 0.77)
      }
    }
    // Red running lights and twin recessed exhausts with a machined collar.
    b.box(side * 1.3, 0.53, 2.81, 0.61, 0.24, 0.17, black, 0.56)
    b.box(side * 1.3, 0.59, 2.92, 0.52, 0.106, 0.06, 0xff1d48, 1.5)
    for (const [z, r, c, h] of [
      [2.91, 0.39, shadow, 0.25],
      [3, 0.354, steel, 0.5],
      [3.14, 0.309, carbon, 0.48],
      [3.18, 0.264, white, 0.91],
      [3.2, 0.218, shadow, 0.24],
      [3.21, 0.17, light, 1.44],
      [3.23, 0.089, white, 1.5],
    ]) {
      let p = (i) => [
        side * 0.8 + Math.cos((i * Math.PI) / 6) * r,
        0.43 + Math.sin((i * Math.PI) / 6) * r,
        z,
      ]
      b.beam([side * 0.8, 0.43, 2.81], [side * 0.8, 0.43, z], r, c, h, r, 12)
      for (let j = 0; j < 12; j++) b.tri([side * 0.8, 0.43, z], p(j), p(j + 1), c, h)
    }
    b.box(side * 0.98, 1.04, 1.81, 0.27, 0.075, 1.27, shadow, 0.67)
    for (let j = 0; j < 6; j++)
      b.box(side * 0.98, 1.11, 1.24 + j * 0.21, 0.295, 0.045, 0.071, steel, 0.76)
    // Glass hatch with colored frame.
    const arc = ([z, w, h]) => [
      [0, h, z],
      [w * 0.76 * side, h - 0.047, z],
      [w * side, 1.06, z],
      [w * side * 0.99, 0.98, z],
    ]
    const roof = [
      [-2.08, 0.56, 1.11],
      [-1.25, 0.78, 1.57],
      [-0.75, 0.85, 1.78],
      [0.07, 0.85, 1.78],
      [0.84, 0.78, 1.28],
      [1.18, 0.71, 1.01],
    ]
    for (let i = 0; i < roof.length - 1; i++) {
      const a = arc(roof[i]),
        d = arc(roof[i + 1])
      b.quad(a[0], a[1], d[1], d[0], [0x58e3ee, 0xb8faff, 0x053558, 0x135884, 0x051a39][i], 0.8)
      b.quad(a[1], a[2], d[2], d[1], i === 2 ? 0x2389aa : 0x102446, 0.78)
      b.quad(a[2], a[3], d[3], d[2], paint, 0.88)
      b.beam(a[1], d[1], 0.056, paint, 0.9, 0.056, 4)
    }
    b.beam([side * 0.6, 1.725, 0.07], [side * 0.72, 1.04, 0.63], 0.072, white, 0.82)
    b.box(side * 1.22, 0.96, 2.09, 0.08, 0.41, 0.47, black, 0.45)
    b.quad(
      [side * 1.38, 1.26, 1.78],
      [side * 1.38, 1.34, 2.41],
      [side * 1.38, 1.57, 2.47],
      [side * 1.38, 1.5, 1.96],
      pin,
      1.0,
    )
    b.quad(
      [side * 0.34, 1, 1.08],
      [side * 0.43, 1, 1.08],
      [side * 0.43, 0.868, 2.7],
      [side * 0.34, 0.868, 2.7],
      paint,
      1,
    )
  }
  // Carry the livery under both sponsons so it reads during a flip.
  for (const side of [-1, 1]) {
    for (let i = 0; i < sections.length - 1; i++) {
      const p = (j, f) => [sections[j][1] * side * f, -0.024, sections[j][0]]
      for (const [a, d, color] of [
        [0.64, 0.7, white],
        [0.7, 0.84, paint],
      ]) {
        b.quad(p(i, a), p(i, d), p(i + 1, d), p(i + 1, a), color, 0.84)
      }
    }
  }
  b.box(0, 1.27, 2.15, 2.8, 0.09, 0.41, paint, 0.92)
  b.box(0, 1.348, 2.26, 2.78, 0.028, 0.15, white, 1)
  b.box(0, 0.44, 2.92, 0.79, 0.25, 0.182, shadow, 0.48)
  b.box(0, 0.52, 3.025, 0.68, 0.063, 0.036, light, 1.47)
  b.box(0, 0.966, 1.61, 0.58, 0.06, 0.82, carbon, 0.74)
  for (let i = 0; i < 5; i++) b.box(0, 1.01, 1.27 + i * 0.17, 0.58, 0.08, 0.071, shadow, 0.75)
  const m = b.mesh()
  scene.add(m)
  return m
}
const boat = racer(0xff231a, 0xffb311, 0x16ffff)
boat.pivot = new Vector3(0, 0.76, -0.22)
const rivals = [racer(0x30ff8e, 0x11c8eb, 0xff568b), racer(0xd329ff, 0x642bff, 0x45eaff)]
const ghost = racer(0x62fffc, 0xd6ffff, 0x73ffff)
ghost.pivot = boat.pivot
ghost.material = new ShaderMaterial({
  vertexShader: boat.material.vertexShader,
  fragmentShader: boat.material.fragmentShader,
  side: boat.material.side,
  forceSinglePass: true,
})
ghost.material.uniforms = { ...boat.material.uniforms, visibility: { value: 1 } }
ghost.material.transparent = true
ghost.material.depthWrite = false
ghost.material.fragmentShader =
  'uniform float visibility;\n' +
  ghost.material.fragmentShader.replace(
    'vec4(c,1.)',
    'vec4(mix(c,vec3(.15,1.,1.),.68),visibility*(.47 + .11*sin(gl_FragCoord.y*1.1)))',
  )
ghost.renderOrder = 3
function place(boat, run) {
  const { x, d, y, t, bank, vx } = run
  const yaw = Math.atan(slope(d) + (vx / Math.max(40, run.v)) * 0.68)
  boat.position.set(bend(d) + x, y + 0.03 + Math.sin(t * 26) * 0.023, -d)
  const pitch = run.pitch + 0.021 + Math.cos(t * 18) * 0.014 + run.jet * 0.025
  const flip = run.trick?.type === 'flip' ? run.trick.angle : 0
  const roll = run.trick?.type === 'roll' ? run.trick.angle : 0
  boat.rotation.set(pitch + flip, -yaw, -bank - roll, 'YXZ')
  return yaw
}
export function pose(run, opponent) {
  const yaw = place(boat, run)
  ghost.visible =
    !!opponent &&
    opponent.d > run.d - 5 &&
    opponent.d < run.d + 240 &&
    !opponent.endTime &&
    !run.endTime
  if (ghost.visible) {
    place(ghost, opponent)
    const separation = Math.hypot(
      opponent.x - run.x,
      opponent.y - run.y,
      (opponent.d - run.d) * 0.32,
    )
    ghost.material.uniforms.visibility.value =
      smooth(0.2, 3.2, separation) * smooth(-5, -2, opponent.d - run.d)
  }
  const {
    d,
    t,
    course: { traffic },
  } = run
  const active = []
  for (const m of rivals) m.visible = false
  for (const [i, r] of traffic.entries()) {
    const p = rival(r, t),
      z = p.d - d
    if (z < -7 || z > 127) continue
    const m = rivals[i % 2]
    m.visible = true
    m.position.set(bend(p.d) + p.x, 0.015, -p.d)
    m.rotation.set(0.034, -Math.atan(slope(p.d)), Math.sin(t * 6 + i) * 0.08, 'YXZ')
    active.push(m)
  }
  return { boat, yaw, active }
}
