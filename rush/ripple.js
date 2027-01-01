import * as T from 'three'
import { smooth, stride } from './course.js'
import { weekSlice } from './timeline.js'

// One transparent instanced pass. The seven tiles sit just under the
// path markings, never above a boat, ramp or buoy. Only nearby rows draw.
export function waterCalendar() {
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const maxRows = 4
  const rows = new T.InstancedBufferAttribute(new Float32Array(7 * maxRows * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const cells = new T.InstancedBufferAttribute(new Float32Array(7 * maxRows * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geometry.setAttribute('row', rows)
  geometry.setAttribute('cell', cells)
  const player = { value: new T.Vector3() }
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { player },
    vertexShader: `
      attribute vec4 row;
      attribute vec3 cell;
      uniform vec3 player;
      varying vec2 tile;
      varying vec3 emitted;
      void main(){
        float gap=row.y-player.y;
        float x=cell.x*3.28;
        float travel=abs(row.x + x - player.x);
        // A wide wave rolls over each row as the bow reaches its date.
        float pulse=1.-smoothstep(.8,6.9,abs(gap-4.+travel*.49));
        float alpha = (1.-smoothstep(10.,30.,abs(gap))) * player.z * row.w;
        float level=cell.y;
        vec3 hue=level>0.?mix(vec3(.01,.48,.26),vec3(.33,1.,.54),level):vec3(.11,.24,.39);
        emitted=hue*alpha*(.17+.34*pulse+cell.z*(.22+.32*pulse));
        tile=position.xy;
        float dz=position.y*2.25;
        vec3 world=vec3(row.x+x+position.x*1.47+row.z*dz,.015,-row.y-dz);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec2 tile;varying vec3 emitted;
      void main(){
        vec2 q=abs(tile)-vec2(.81,.85);
        float edge=length(max(q,0.))+min(max(q.x,q.y),0.);
        float mask=1.-smoothstep(.085,.155,edge);
        gl_FragColor=vec4(emitted*mask*(.59+.41*smoothstep(.015,.088,edge)),1.);
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  let previous, first, bands
  function update(run) {
    mesh.visible = !run.endTime
    if (!mesh.visible) return
    const c = run.course
    if (c !== previous) {
      previous = c
      first = null
      bands = c.cells.map((day) => {
        const d = day.d
        const nearRamp = c.ramps.some((r) => d > r.end - 75 && d < r.end + 6)
        return {
          x: c.curve(d),
          d,
          angle: c.curve(d + 0.5) - c.curve(d - 0.5),
          fade: nearRamp ? 0.23 : 1,
          days: weekSlice(c, day.column),
          index: day.i,
        }
      })
    }
    player.value.set(c.curve(run.d) + run.x, run.d, 1 - 0.38 * smooth(0, 6, run.y))
    const begin = Math.floor((run.d - bands[0].d) / stride) - 1
    if (first === begin) return
    first = begin
    let n = 0
    for (let i = begin; i < begin + maxRows; i++) {
      const band = bands[i]
      if (!band) continue
      for (const day of band.days) {
        if (!day) continue
        rows.setXYZW(n, band.x, band.d, band.angle, band.fade)
        cells.setXYZ(n, day.row - 3, day.level * 0.25, Number(day.i === band.index))
        n++
      }
    }
    geometry.instanceCount = n
    rows.needsUpdate = cells.needsUpdate = true
  }
  return { mesh, update }
}
