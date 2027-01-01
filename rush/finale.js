import * as T from 'three'
import { rng } from './course.js'

// A pair of gold shells on the downbeat, then a fan of alternating colours.
// Times are shared with Web Audio. Positions frame the title even if the
// driver reached midnight on a different bend of the canal.
const gold = [1, 0.52, 0.09]
const pink = [1, 0.068, 0.34]
const ice = [0.08, 0.71, 1]
export const finale = [
  // delay, horizontal position, height from top, radius, colour
  [0, -0.3, 0.235, 0.225, gold],
  [0, 0.3, 0.235, 0.225, gold],
  [0.44, -0.406, 0.305, 0.14, pink],
  [0.55, 0.406, 0.315, 0.14, ice],
  [0.88, 0.185, 0.092, 0.13, pink],
  [1.06, -0.18, 0.112, 0.14, ice],
  [1.45, -0.32, 0.255, 0.2, ice],
  [1.58, 0.325, 0.256, 0.2, pink],
  [1.99, -0.421, 0.134, 0.145, gold],
  [2.05, 0.421, 0.141, 0.145, gold],
  [2.36, -0.247, 0.218, 0.22, gold],
  [2.36, 0.247, 0.218, 0.22, gold],
]
// Each star trails a short train of incandescent particles. Its velocity
// decays with drag and the trail sags with gravity as the embers fade.
export function makeFinale({ time, flip }) {
  const random = rng(2027)
  const velocity = [],
    cue = [],
    glow = [],
    trail = []
  for (const [delay, x, y, r, c] of finale) {
    const count = r > 0.17 ? 157 : 90
    const seed = random() * 6.28
    for (let i = 0; i < count; i++) {
      const angle = 2.399963 * i + seed
      const z = ((i + 0.5) / count) * 2 - 1
      const speed = Math.sqrt(1 - z * z) * (0.84 + random() * 0.24)
      const tint = random() ** 3 * 0.7
      const phase = random()
      for (let j = 0; j <= 16; j++) {
        velocity.push(Math.cos(angle) * speed, Math.sin(angle) * speed, z)
        cue.push(delay, x, y, r)
        glow.push(...c.map((v) => v + tint * (1 - v)))
        trail.push(j / 16, phase)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  for (const [key, list, size] of [
    ['position', velocity, 3],
    ['cue', cue, 4],
    ['tint', glow, 3],
    ['trail', trail, 2],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(list, size))
  const resolution = new T.Vector2()
  const show = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { time, flip, resolution: { value: resolution }, horizon: { value: 0.5 } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
      uniform vec2 resolution;
      uniform float time, flip, horizon;
      attribute vec4 cue;
      attribute vec3 tint;
      attribute vec2 trail;
      varying vec3 color;
      void main(){
        // Repeat individual launches, preserving the original midnight volley
        // and letting its trailing sparks fade across the next launch.
        float age = time - cue.x;
        float volley = max(0.,floor((age + .62) / 3.7));
        age -= volley * 3.7;
        gl_Position = vec4(2.,2.,0.,1.);
        gl_PointSize = 1.;
        color = vec3(0.);
        if(age < -.62 || age > 1.72) return;
        float aspect = resolution.x / resolution.y;
        float mobile = 1. - smoothstep(.78,1.36,aspect);
        float spread = min(1.,aspect*.82);
        vec2 center = vec2(cue.y*aspect, cue.z - mobile * .098);
        vec3 hue = tint;
        if (volley > 0.) {
          float phase = volley * 2.4 + cue.x * 4.7;
          float x = cue.y + .042 * sin(phase);
          center.x = x * aspect;
          center.y = mix(center.y, .025 + cue.z * .38, mobile);
          center.y += .037 * cos(phase);
          hue = mix(tint, tint.gbr, .35 + .35 * sin(phase));
        }
        center.y = max(.058, center.y);
        vec2 p;
        float size;
        if(age < 0.){
          // Only a handful of particles trace the rising rocket.
          if(trail.y > .065) return;
          float f = 1. + age / .62 - trail.x*.19;
          if(f < 0.)return;
          p = mix(vec2(center.x*.83,horizon),center,vec2(f,1.-pow(1.-f,1.8)));
          p.x+=position.x*.003;
          size = 4.5;
          color = mix(hue,vec3(1.),.5)*(1.-trail.x)*.44;
        }else{
          float t = age - .59 * trail.x * trail.x;
          if(t < 0.) return;
          float r = (1.-exp(-3.15*t)) * cue.w * spread;
          p = center + position.xy * r / (1.-position.z*r);
          p.y += (.050*t*t+.035*age*trail.x) * spread;
          float fade = 1.-smoothstep(.55+trail.y*.4,1.24+trail.y*.46,age);
          float twinkle = mix(1.,.75+.25*cos(t*36.+trail.y*47.),smoothstep(.36,.92,age));
          float core = 1.-smoothstep(.0,.19,trail.x);
          size = mix(7.2,12.4,core) * (.75+trail.y*.50);
          color = (hue+vec3(.06)*core) * fade * twinkle * (1.-.88*trail.x) * (1.1+.49*core);
        }
        gl_PointSize = max(1.6, size * resolution.y / 720. * mix(.23, 1.,spread));
        vec2 screen = vec2(p.x/aspect+.5,p.y);
        if(flip < 0.){
          // Reflect around the projected horizon in the water pass.
          screen.y = 2. * horizon - screen.y;
          color *= .72;
        }
        gl_Position = vec4(2.*screen.x-1.,1.-2.*screen.y,0.,1.);
      }
    `,
      fragmentShader: `
      varying vec3 color;
      void main(){
        vec2 v = gl_PointCoord*2.-1.;
        float d = dot(v,v);
        gl_FragColor=vec4(color * (exp(-d*17.)+.18*exp(-d*4.)),1.);
      }
    `,
    }),
  )
  show.frustumCulled = false
  show.renderOrder = 10
  show.onBeforeRender = (renderer, scene, camera) => {
    const target = renderer.getRenderTarget()
    resolution.set(target.width, target.height)
    const m = camera.matrixWorld.elements
    show.material.uniforms.horizon.value =
      0.5 - (0.5 * m[9] * camera.projectionMatrix.elements[5]) / m[5]
  }
  return show
}
