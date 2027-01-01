import * as T from 'three'
import { bend, night, route, smooth, stride, mark } from './course.js'
import { makeFinale } from './finale.js'
const canvas = document.getElementById('view')
if (
  !canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: location.search.includes('capture'),
  })
)
  document.getElementById('error').hidden = false
export const renderer = new T.WebGLRenderer({
  canvas,
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: location.search.includes('capture'),
})
renderer.autoClear = false
const full = new T.WebGLRenderTarget(800, 450)
const glow = new T.WebGLRenderTarget(240, 135, { depthBuffer: false })
const mirror = new T.WebGLRenderTarget(480, 270, { depthBuffer: true })
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.18, 760)
const uniforms = {
  rendered: { value: full.texture },
  blur: { value: glow.texture },
  delta: { value: new T.Vector2() },
  time: { value: 0 },
  countdown: { value: -99 },
  dark: { value: 0 },
  flip: { value: 1 },
  inside: { value: 0 },
  calendarPosition: { value: -20 },
  charge: { value: new T.Vector3() },
  shine: { value: 0 },
  sun: { value: new T.Vector3() },
  eye: { value: new T.Vector3() },
  reflection: { value: mirror.texture },
  look: { value: new T.Matrix3() },
  fov: { value: new T.Vector2() },
  wake: { value: new T.Vector4() },
  hull: { value: new T.Vector3() },
}
const celebration = makeFinale({ time: uniforms.countdown, flip: uniforms.flip })
scene.add(celebration)
export function resize(w, h) {
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  full.setSize(w, h)
  glow.setSize(Math.floor(w / 5), Math.floor(h / 5))
  uniforms.delta.value.set(1 / w, 1 / h)
  mirror.setSize(Math.ceil(w * 0.42), Math.ceil(h * 0.42))
}
const haze = `
uniform float dark,flip,time,inside,shine,calendarPosition;
uniform vec3 sun,eye;
vec3 mist(){return mix(vec3(.56,.59,.77),vec3(.10,.18,.39),dark);}
`
// All scenery uses authored sRGB ramps. Bright strips keep their own color after dusk.
const paint = new T.ShaderMaterial({
  uniforms,
  side: T.DoubleSide,
  vertexShader:
    haze +
    `
 attribute vec4 tint;
 attribute vec2 retract;
 uniform vec4 wake;
 varying vec4 vColor;
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   // Retract a passed marker in the gap between the boat and chase camera.
   if(retract.y>0.)world.xy=mix(world.xy,retract,smoothstep(-.45,3.95,world.z-wake.y));
   vColor=tint;
   if(tint.a<0.) {
     float offset=abs(calendarPosition+tint.a+1.);
     float head=1.-smoothstep(.4,.76,offset);
     vColor=vec4(mix(tint.rgb,vec3(1.,.92,.4),head),1.03+head*.21);
   }
   gl_Position=projectionMatrix*viewMatrix*vec4(world.x,world.y*flip,world.z,1.);
 }`,
  fragmentShader:
    haze +
    `
 varying vec3 world;
 varying vec4 vColor;
 void main(){
   vec3 c=vColor.rgb;
   float lum=vColor.a;
   vec3 V=world-eye;
   float dist=length(V);
   float rim=pow(max(0.,dot(normalize(V),sun)),7.)*(1.-dark);
   vec3 ambient=mix(vec3(1.,.86,.83),vec3(.28,.27,.59),dark);
   c=mix(c*ambient+vec3(.018,.008,.048),c,clamp(lum,0.,1.));
   if(lum>1.)c*=lum;
   float fog=1.-exp(-dist*(.0032+.0013*dark));
   fog*=1.-.28*clamp(lum,0.,1.);
   c=mix(c,mist()+vec3(.24,.13,.02)*rim,fog);
   gl_FragColor=vec4(c,1.);
 }`,
})
const rgb = new Map()
function color(n) {
  if (!rgb.has(n)) rgb.set(n, [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255])
  return rgb.get(n)
}
export class Batch {
  constructor(curve = false) {
    this.p = []
    this.c = []
    this.markers = []
    this.curve = curve
    this.offsets = new Map()
  }
  point(x, y, z) {
    if (!this.curve) return [x, y, z]
    // Adjacent tiles and triangles share their longitudinal coordinates.
    if (!this.offsets.has(z)) this.offsets.set(z, bend(z))
    return [x + this.offsets.get(z), y, -z]
  }
  marker(x, y, d, draw) {
    const first = this.p.length / 3
    draw()
    this.markers.push({ first, end: this.p.length / 3, x: x + bend(d), y })
  }
  tri(a, b, c, col, lit = 0) {
    const C = color(col)
    for (const v of [a, b, c]) {
      this.p.push(...this.point(...v))
      this.c.push(...C, lit)
    }
  }
  quad(a, b, c, d, col, lit = 0) {
    this.tri(a, b, c, col, lit)
    this.tri(a, c, d, col, lit)
  }
  box(x, y, z, w, h, l, col, lit = 0) {
    const a = x - w / 2,
      b = x + w / 2,
      f = z - l / 2,
      k = z + l / 2,
      t = y + h
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], col, lit)
    this.quad([a, y, k], [b, y, k], [b, t, k], [a, t, k], col, lit)
    const side = lit >= 1 ? col : shade(col, 0.72)
    for (const u of [a, b]) this.quad([u, y, f], [u, y, k], [u, t, k], [u, t, f], side, lit)
    this.quad([a, t, f], [b, t, f], [b, t, k], [a, t, k], lit >= 1 ? col : shade(col, 1.23), lit)
    if (y > 0) this.quad([a, y, f], [b, y, f], [b, y, k], [a, y, k], side, lit)
  }
  beam(a, b, r, col, lit = 0, r2 = r, n = 6) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b)
    const D = B.clone().sub(A).normalize()
    const X = D.clone()
      .cross(Math.abs(D.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize()
    const Y = D.clone().cross(X)
    const p = (center, r, i) =>
      center
        .clone()
        .addScaledVector(X, r * Math.cos((i * 2 * Math.PI) / n))
        .addScaledVector(Y, r * Math.sin((i * 2 * Math.PI) / n))
        .toArray()
    for (let i = 0; i < n; i++)
      this.quad(
        p(A, r, i),
        p(A, r, i + 1),
        p(B, r2, i + 1),
        p(B, r2, i),
        lit >= 1 ? col : shade(col, 0.86 + 0.16 * Math.sin((i * 5) / n)),
        lit,
      )
  }
  mesh() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('tint', new T.Float32BufferAttribute(this.c, 4))
    const retract = new Float32Array((this.p.length / 3) * 2)
    for (const { first, end, x, y } of this.markers)
      for (let v = first; v < end; v++) {
        retract[v * 2] = x
        retract[v * 2 + 1] = y
      }
    geo.setAttribute('retract', new T.BufferAttribute(retract, 2))
    return new T.Mesh(geo, paint)
  }
}
export function shade(col, f) {
  const a = color(col).map((v) => Math.min(255, Math.round(v * 255 * f)))
  return a[0] * 65536 + a[1] * 256 + a[2]
}
const farScene = new T.Scene()
function backdrop(fragmentShader) {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 coord; void main(){coord=position.xy;gl_Position=vec4(coord,0.,1.);}`,
      fragmentShader:
        haze +
        `
 varying vec2 coord;uniform mat3 look;uniform vec2 fov;
 vec3 ray(){return normalize(look*vec3(coord*fov,-1.));}
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 ` +
        fragmentShader,
    }),
  )
  m.frustumCulled = false
  return m
}
const sky = backdrop(`
 void main(){
   vec3 dir=ray();dir.y*=flip;
   float y=max(0.,dir.y),r=length(dir-sun);
   vec3 horizon=mix(vec3(1.,.63,.32),vec3(.76,.36,.62),smoothstep(.02,.26,y));
   vec3 day=mix(horizon,vec3(.15,.19,.54),smoothstep(.18,.62,y));
   day=mix(day,vec3(.04,.07,.34),smoothstep(.56,1.,y));
   day+=vec3(.75,.43,.13)*exp(-r*7.);
   vec3 disc=mix(vec3(1.,.36,.12),vec3(1.,1.,.81),smoothstep(.014,.248,y));
   float band=step(.29,fract(y*58.)) + step(.115,y);
   day=mix(day,disc,(1.-smoothstep(.121,.124,r))*min(1.,band));
   vec2 uv=dir.xy/max(.1,-dir.z);
   float haze=smoothstep(.6,.92,sin(uv.y*103.+sin(uv.x*4.+time*.12))*.5+.5);
   day+=vec3(.14,.09,.01)*haze*smoothstep(.24,.0,abs(y-.18))*smoothstep(.15,.54,r);
   vec3 n=mix(vec3(.15,.11,.41),vec3(.014,.018,.09),smoothstep(0.,.48,y));
   vec2 star=uv*170.;float st=hash(floor(star));
   n+=step(.979,st)*smoothstep(.3,.02,length(fract(star)-.5))*(.66+.31*sin(time*4.+st*191.));
   gl_FragColor=vec4(mix(day,n,dark),1.);
 }`)
farScene.add(sky)
const lake = new T.Scene()
const sea = backdrop(`
 uniform sampler2D reflection;uniform vec4 wake;uniform vec3 charge;
 void main(){
   vec3 D=ray();if(D.y>=-.0001)discard;
   float d=-eye.y/D.y;
   if(d>640.)discard;
   vec3 wp=eye+D*d;
   vec2 p=wp.xz;
   float a=sin(p.y*4.72+time*2.7+sin(p.x*1.67+time)*1.08);
   float b=sin(p.x*2.55+sin(p.y*3.4+time)*1.68+time*2.);
   float c=sin(p.y*11.2+p.x*1.95-time*4.);
   float wave=.51*a+.28*b+.21*c;
   vec2 jitter=vec2(.006*b,.038*wave+.007*sin(p.x*9.+p.y*3.))*(.32+.68*smoothstep(95.,6.,d));
   vec2 uv=clamp(coord*.5+.5+jitter*(1.-.38*shine),.002,.998);
   vec3 image=texture2D(reflection,uv).rgb;
   vec3 deep=mix(vec3(.016,.19,.27),vec3(.014,.086,.135),dark);
   vec3 water=mix(deep,image*vec3(.86,.8,.98),clamp(.8+ D.y*.95,.17,.78));
   float glitter=pow(max(0.,dot(reflect(D,normalize(vec3(b*.074,1.,wave*.21))),sun)),196.);
   water+=vec3(1.,.64,.22)*glitter*(1.-dark)*(1.-.62*shine);
   water+=vec3(.018,.19,.22)*smoothstep(.74,.96,wave)*smoothstep(65.,8.,d);
   vec2 diff=p-wake.xy;
   float across=dot(diff,vec2(cos(wake.z),sin(wake.z)));
   float behind=dot(diff,vec2(-sin(wake.z),cos(wake.z)));
   float foam=abs(abs(across)-1.18-max(0.,behind)*.415-.28*a);
   float jets=abs(abs(across)-.81-.16*b);
   float f=smoothstep(1.45,.0,foam)+.6*smoothstep(.76,.0,jets)*step(2.8,behind);
   vec3 froth=mix(vec3(.61,.87,.95),vec3(.31,1.,.66),charge.y);
   froth+=vec3(.25,.15,.03)*charge.x;
   water=mix(water,froth+vec3(.27,.18,.11)*(hash(floor(wp.xz*21.))*2.-1.),min(1.,f*smoothstep(-.8,2.65,behind)*wake.w));
   float splash=1.-smoothstep(.07,.18,abs(length(vec2(across*.13,behind*.17))-charge.z));
   water+=vec3(.38,.92,.88)*splash*(1.-charge.z)*charge.z*2.6;
   water*=1.-.59*smoothstep(1.,.44,length(vec2(across*.48,behind*.28)));
   gl_FragColor=vec4(water,1.);
 }`)
lake.add(sea)
export function draw(run, ox, oz, yaw, extra) {
  const u = uniforms,
    t = run.t
  u.calendarPosition.value = (run.d - mark(0)) / stride
  u.charge.value.set(
    smooth(0.39, 0, t - run.lastPickup),
    smooth(0.96, 0.1, t - run.lastChain),
    smooth(0, 0.39, t - run.lastLanding),
  )
  u.time.value = t
  u.countdown.value = run.countdown
  celebration.visible = run.countdown >= -0.62
  const { tunnel } = route
  u.dark.value = night(run.d)
  u.inside.value =
    smooth(tunnel[0] - 12, tunnel[0], run.d) * smooth(tunnel[1] + 6, tunnel[1] - 3, run.d)
  u.shine.value = run.jet
  u.sun.value.set(0.31, 0.168, -1).normalize()
  u.wake.value.set(ox, oz, yaw, smooth(2, 0, run.y))
  camera.updateMatrixWorld()
  u.hull.value.set(ox, run.y + 0.7, oz).project(camera)
  u.look.value.setFromMatrix4(camera.matrixWorld)
  u.eye.value.copy(camera.position)
  const a = Math.tan((camera.fov * Math.PI) / 360)
  u.fov.value.set(a * camera.aspect, a)
  renderer.setRenderTarget(mirror)
  renderer.clear()
  u.flip.value = -1
  renderer.render(farScene, camera)
  renderer.render(scene, camera)
  u.flip.value = 1
  renderer.setRenderTarget(full)
  renderer.clear()
  renderer.render(farScene, camera)
  renderer.render(lake, camera)
  renderer.render(scene, camera)
  renderer.render(extra, camera)
  renderer.setRenderTarget(glow)
  renderer.render(glowScene, camera)
  renderer.setRenderTarget(null)
  renderer.render(post, camera)
}
const glowScene = new T.Scene(),
  post = new T.Scene()
glowScene.add(
  backdrop(`
 uniform sampler2D rendered;
 uniform vec2 delta;
 void main(){
   vec3 result=vec3(0.);
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec3 c=texture2D(rendered,.5*coord+.5+vec2(i,j)*delta*1.75).rgb;
     result+=c*smoothstep(.66,1.,max(c.r,max(c.g,c.b)));
   }
   gl_FragColor=vec4(result/9.,1.);
 }`),
)
post.add(
  backdrop(`
 uniform sampler2D rendered,blur;uniform float countdown;
 uniform vec3 hull;
 uniform vec2 delta;
 void main(){
   vec2 uv=coord*.5+.5;
   float dist=length(coord);
   vec3 c=texture2D(rendered,uv).rgb;
   float edge=smoothstep(.38,1.12,abs(coord.x)+.12*abs(coord.y));
   // Keep the player in focus even when the bow swings wide on a phone.
   edge*=smoothstep(.21,.34,length((coord-hull.xy)*fov));
   vec2 vel=edge*(coord-vec2(0.,.12))*(.012+shine*.029);
   vel *= 1. - .88 * smoothstep(-.1,.37,countdown);
   for(int i=1;i<6;i++) c+=texture2D(rendered,uv-vel*float(i)*.18).rgb;
   c*=1./6.;
   vec3 halo=vec3(0.);
   for(int i=0;i<12;i++){
     float a=float(i)*2.4;
     vec2 off=vec2(cos(a),sin(a))*delta*(3.+float(i)*1.93);
     halo+=texture2D(blur,uv+off).rgb;
   }
   c+=halo*(.018+dark*.018)*(1.-shine*(.32-.16*edge));
   c*=1.-.20*smoothstep(.82,1.4,dist);
   gl_FragColor=vec4(c,1.);
 }`),
)
