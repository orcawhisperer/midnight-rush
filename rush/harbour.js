import { camera, draw } from './engine.js'
import { smooth, cruiseSpeed } from './course.js'
import { coast } from './world.js'
import { pose } from './boats.js'
import { fx, extra } from './fx.js'
import { icon } from '../src/icons.ts'

// The finish is immutable. Only this scenery pass keeps moving while the
// player inspects the score, saves a card or opens a challenge.
export function harbour(run, ctx, soundtrack, muted, toggleMute) {
  const controls = document.getElementById('ambient')
  const motion = document.getElementById('motion')
  const sound = document.getElementById('finish-sound')
  const from = camera.clone()
  const cruise = {
    ...run,
    course: { ...run.course, traffic: [] },
    jet: 0,
    bank: 0,
    vx: 0,
    hit: 0,
    slam: 0,
    x: 0,
    trick: null,
  }
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  let elapsed = paused ? 1.05 : 0
  let frame, last
  function paint() {
    const s = elapsed
    const blend = smooth(0, 1.05, s)
    cruise.t = run.t + s
    cruise.countdown = run.countdown + s
    cruise.d = run.d + cruiseSpeed * s
    cruise.v = cruiseSpeed
    cruise.x = 1.32 * Math.sin(s * 0.57) * blend
    cruise.vx = 0.75 * Math.cos(s * 0.57) * blend
    cruise.bank = 0.045 * Math.cos(s * 0.57) * blend
    coast(cruise.d)
    const { boat, yaw, active } = pose(cruise, null)
    fx(cruise, boat, active)

    // Track the local tangent and orbit between both stern quarters.
    const tall = camera.aspect < 1
    const radius = (tall ? 12.8 : 10.8) + Math.cos(s * 0.37) * 0.74
    const swing = (tall ? 0.47 : 0.76) * Math.sin(s * 0.24 + 0.98)
    const angle = yaw + swing
    const height = (tall ? 3.15 : 3.36) + Math.sin(s * 0.45) * 0.52
    const fov = tall ? 69 : 54
    const half = Math.tan((fov * Math.PI) / 360)
    const pitch = Math.atan((tall ? 0.09 : 0.18) * half) - Math.atan2(height - 0.72, radius)
    camera.position
      .set(boat.position.x - Math.sin(angle) * radius, height, -cruise.d + Math.cos(angle) * radius)
      .lerp(from.position, 1 - blend)
    camera.rotation.set(pitch, -angle + swing * (tall ? 0.066 : 0.128), 0, 'YXZ')
    camera.quaternion.slerp(from.quaternion, 1 - blend)
    camera.fov = from.fov + (fov - from.fov) * blend
    camera.updateProjectionMatrix()
    draw(cruise, boat.position.x, -cruise.d, yaw, extra)
  }
  function tick(now) {
    if (now - last >= 1000 / 30 - 1) {
      elapsed += Math.min(0.12, (now - last) / 1000)
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  function label(button, name, description) {
    button.innerHTML = icon(name)
    button.title = description
    button.setAttribute('aria-label', description)
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = performance.now()
    if (!paused && !document.hidden) frame = requestAnimationFrame(tick)
    label(motion, paused ? 'play' : 'pause', paused ? 'Play background' : 'Pause background')
    label(sound, muted ? 'muted' : 'sound', muted ? 'Enable sound' : 'Mute sound')
    if (volume)
      volume.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.21, ctx.currentTime, 0.12)
  }
  // Leave the race mix and its timed effects behind. The music bed can
  // loop quietly for as long as the results are open.
  const song = ctx?.createBufferSource()
  const volume = ctx?.createGain()
  if (song) {
    volume.gain.value = 0
    song.buffer = soundtrack
    song.loop = true
    song.loopStart = 35
    song.loopEnd = 95
    song.connect(volume).connect(ctx.destination)
    song.start(0, song.loopStart)
  }
  controls.hidden = false
  sound.hidden = !song
  sound.onclick = toggleMute
  motion.onclick = () => {
    paused = !paused
    sync()
  }
  document.addEventListener('visibilitychange', sync)
  paint()
  sync()
  return {
    paint,
    mute(value) {
      muted = value
      sync()
    },
    stop() {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', sync)
      controls.hidden = true
      motion.onclick = sound.onclick = null
      if (song) {
        volume.gain.setTargetAtTime(0, ctx.currentTime, 0.016)
        song.stop(ctx.currentTime + 0.1)
      }
    },
  }
}
