import './style.css'
import { SoundRig, music } from './audio.js'

import { hud, fitHUD, fonts } from './hud.js'
import { camera, resize, draw } from './engine.js'
import {
  Run,
  bend,
  smooth,
  makeCourse,
  selectRoute,
  route,
  outro,
  practice,
  rampGuide,
} from './course.js'
import { pose } from './boats.js'
import { coast } from './world.js'
import { fx, extra } from './fx.js'
import { harbour } from './harbour.js'
function render(r, menu = false) {
  const { x, d, y, t, bank, jet, slam, hit } = r
  coast(d)
  const { boat, yaw, active } = pose(r, menu ? null : ghost)
  fx(r, boat, active)
  const h = 3.64 + Math.sin(t * 9) * 0.035 + slam * 0.2 + hit * Math.sin(t * 45) * 0.115
  const stunt = r.trick
    ? smooth(r.trick.start, r.trick.start + 0.47, t) *
      smooth(r.trick.end + 0.13, r.trick.end - 0.37, t)
    : 0
  const swing = r.trick?.type === 'flip' ? -2.85 * stunt : 0
  const back = 9.75 + jet * 0.62 + y * 0.29 + 1.23 * stunt
  const look = 15 + jet * 3
  const aspect = camera.aspect
  const behind = back + Math.max(0, 1.25 - aspect) * 3
  camera.fov = 59 + jet * 6 + Math.max(0, 1.15 - aspect) * 23
  camera.updateProjectionMatrix()
  // Sample either side of a bend to damp changes of heading while keeping
  // steering immediate. This camera has no state to jump on resume or replay.
  const path = (z) => (bend(z - 14) + 2 * bend(z) + bend(z + 14)) * 0.25
  camera.position.set(path(d - behind) + x * 0.97 - r.vx * 0.058 + swing, h + y * 0.86, -d + behind)
  const lift = 1.64 * smooth(-0.25, 0.64, r.countdown)
  camera.lookAt(
    path(d + look) + x * 0.86 - (swing * look) / behind,
    1.02 + lift + y * 0.64,
    -d - look,
  )
  if (menu) {
    const narrow = aspect < 1
    camera.position.set(bend(d - 9.6) + x - 3.15, 3.74, -d + 9.6)
    camera.lookAt(bend(d + 11) + x + 3, narrow ? 0.52 : -0.82, -d - 11)
    camera.fov = narrow ? 76 : 58
    camera.updateProjectionMatrix()
  } else camera.rotateZ(-bank * 0.15)
  if (!menu) hud(r, ghost, invite, watch)
  draw(r, boat.position.x, -d, yaw, extra)
}

import { username } from '../src/calendar.ts'
import { paintIcons } from '../src/icons.ts'
import { pack, openReplay, prefix } from './replay.js'
import { fastest, recent, saveFinish } from './best.js'
import { LinkError, resolveLink } from './links.js'
import { shortPath, shortHash } from '../src/invitations.ts'
import { api, base } from '../src/hosting.ts'
import { $, profile, fmt, modal, calendarView, summary, storage, sharing } from './views.js'

let status = 'menu',
  run,
  ghost,
  invite,
  watch = false,
  ctx,
  buffer,
  rig,
  background,
  animation,
  startTime,
  since,
  mute = storage.read('mute', false),
  scale = 1,
  slow = 0,
  still,
  loadId = 0
const input = { assist: true },
  keys = new Set()
const offline = location.protocol === 'file:'
const demo = route
const panel = $('modal')
const exit = '<button class="text-button" id="exit">Main menu</button>'
const button = (id, label, primary = false) =>
  '<button id="' + id + '" class="' + (primary ? 'primary' : '') + '">' + label + '</button>'
const actions = (...items) => '<div class="actions">' + items.join('') + '</div>'
function reset() {
  keys.clear()
  finger = -1
  Object.assign(input, { direction: 0, target: null, boost: false, trick: null, tapEnd: 0 })
}
function fit() {
  const size = Math.min(1.5, devicePixelRatio, 1600 / Math.max(innerWidth, innerHeight))
  const f = size * scale
  resize(Math.ceil(innerWidth * f), Math.ceil(innerHeight * f))
  fitHUD(Math.ceil(innerWidth * size), Math.ceil(innerHeight * size))
}
function report(message = '') {
  $('feedback').hidden = !message
  $('feedback').textContent = message
}
function release() {
  cancelAnimationFrame(animation)
  $('victory').hidden = true
  $('share-result').onclick = null
  $('retry').onclick = null
  background?.stop()
  background = null
  document.body.classList.remove('finished')
  if (rig) rig.stop()
  rig = null
  if (ctx?.state === 'suspended') ctx.resume()
  reset()
  document.body.classList.remove('running')
  $('pause').hidden = $('nitro').hidden = $('stunts').hidden = true
}
function menu(clear = true) {
  loadId++
  release()
  status = 'menu'
  ghost = invite = run = still = null
  watch = false
  panel.close()
  if (clear && !offline && (location.hash || shortPath.test(location.pathname)))
    history.replaceState(null, '', base + location.search)
  $('launch').hidden = false
  $('start').disabled = false
  $('start').textContent = 'Race my year'
  report()
  selectRoute(demo)
  scale = 1
  fit()
  render(new Run(demo).advance(0.4), true)
}
function help() {
  modal(
    'How to race',
    `
 <ul><li><b>Steer</b> with A/D, left and right, or drag. Throttle is automatic. Use Space or tap NITRO. Quiet days refill it faster.</li>
 <li><b>Trace your year.</b> Each node on the water marks one day. The seven squares show that week. Towers rise with daily counts, and each gate shows a month’s total.</li>
 <li><b>Collect rings.</b> Gold is worth 60. Follow the purple branch to green streak rings for 90 points and a boost. Four clean actions raise the multiplier, up to 4×. Miss a ring or crash and it resets.</li>
 <li><b>Follow the gold guides.</b> When the ramp indicator turns green, release the steering to help center the boat. Hold a direction to override.</li>
 <li><b>Jump</b> off a ramp. Choose W or Up to flip, S or Down to roll, or tap a trick. A landing earns 320 extra. Your busiest day gets a bigger ramp and 650 trick points.</li>
 <li><b>Skim red buoys</b> for 80 points. Dodge rivals. Finish faster for 100 points per second under 105 seconds.</li>
 <li><b>Race your best.</b> Your fastest finish on each course returns as a cyan ghost in this browser. Friend challenges use their ghost and compete on points.</li>
 <li><b>Share race</b> during the victory cruise to save your ghost online and get a challenge link.</li>
 <li><b>Pause</b> with P or Esc to inspect each date. Press M for sound.</li></ul>
 <p class="note">Based on daily contributions visible on a public GitHub profile, including any shared anonymous activity. The game never reads repository contents.</p>
 ` + actions(button('okay', 'Got it', true)),
  )
  $('okay').onclick = () => panel.close()
}
function challenge() {
  modal(
    'Ghost racing',
    `<p>Race your GitHub year, then challenge a friend to beat your score on the same course.</p>
 ${actions(button('create', 'Start a challenge', true), button('practice', 'Try demo ghost'))}
 <p>Already have a race?</p>
 <form id="join-form"><input id="invite" required maxlength="5600" placeholder="Paste a link or 12-character code" aria-label="Challenge link">
 ${actions(button('join', 'Join race'))}</form><p id="join-error" role="alert"></p>` + exit,
  )
  $('practice').onclick = () => loadRace('#practice')
  $('create').onclick = () => {
    menu()
    if (offline) start(demo)
    else $('user').focus()
  }
  $('exit').onclick = () => menu()
  $('join-form').onsubmit = (e) => {
    e.preventDefault()
    const link = $('invite').value.trim()
    if (link.includes('#challenge=') && !offline)
      location.href =
        base + 'classic.html#challenge=' + encodeURIComponent(link.split('#challenge=').at(-1))
    else loadRace(link)
  }
}
function raceLog() {
  const entries = recent(storage)
  modal(
    'Race log',
    entries
      .map((e, i) => '<button class="entry" data-run="' + i + '"><span></span><b></b></button>')
      .join('') +
      '<p class="note">' +
      (entries.length
        ? 'Open a race to relive the finish. Your last 50 runs stay here. Choosing Share saves that replay online.'
        : 'Finish a race to save your first ghost on this device.') +
      '</p>' +
      exit,
  )
  document.querySelectorAll('.entry').forEach((el, i) => {
    const entry = entries[i]
    el.children[0].textContent = entry.name + ' · ' + entry.id
    el.children[1].textContent =
      (Number.isFinite(entry.endTime) ? entry.endTime.toFixed(2) + 's · ' : '') +
      fmt(entry.score) +
      ' pts'
    el.onclick = () => loadRace(entry.token, 'results')
  })
  $('exit').onclick = () => menu()
}
function showCourse(course, data = null, source = 'profile', best = null) {
  invite = data
  const title = data
    ? source === 'practice'
      ? 'Demo ghost'
      : source === 'log'
        ? 'Your ghost'
        : 'Beat the ghost'
    : 'Your 2026 course'
  const label = profile(course) + '   /   ' + course.id
  const target = data
    ? '<p class="hero-score">' +
      fmt(data.result.score) +
      ' PTS</p><p>' +
      data.result.endTime.toFixed(2) +
      's · ' +
      data.result.landed +
      ' tricks · ' +
      data.result.bonus +
      ' near misses</p>'
    : best
      ? '<p class="target" id="best-time">Fastest ghost · ' +
        best.result.endTime.toFixed(2) +
        's</p>'
      : ''
  const race = () => start(course, data ?? best)
  const again = () => showCourse(course, data, source)
  modal(
    title,
    '<div class="course-data">' +
      summary(course) +
      '</div><div class="course-choices">' +
      target +
      '<p class="note">' +
      (course.calendar.demo
        ? 'Fictional demo calendar. '
        : 'Jan 1 – Dec 31 · Public GitHub contributions. ') +
      (data
        ? 'Beat the cyan ghost’s score on this exact course.'
        : 'Follow the purple paths to boost rings. Aim between the gold rails for jumps.') +
      '</p>' +
      actions(
        button('accept', data ? 'Race ghost' : best ? 'Race my best' : 'Start race', true),
        ...(data ? [button('watch', 'Watch replay'), button('share', 'Share')] : []),
      ) +
      '<p class="note">' +
      (matchMedia('(pointer: coarse)').matches
        ? 'Drag to steer · Tap Nitro to boost · Tap Flip or Roll at ramps'
        : 'Steer with A/D or drag · Space for nitro · W / S for tricks') +
      '</p>' +
      exit +
      '</div>',
    label,
  )
  calendarView(course)
  $('accept').onclick = race
  if (data) {
    $('watch').onclick = () => start(course, data, 'watch')
    $('share').onclick = () => sharing(data.result, data.token, again)
  }
  $('exit').onclick = () => menu()
}
async function loadRace(link, source) {
  const id = ++loadId
  const loading = !link.startsWith('1.') && !link.includes(prefix)
  if (loading) {
    if ($('join-error') && panel.open) $('join-error').textContent = 'Loading ghost…'
    else report('Loading ghost…')
  }
  try {
    if (link.trim().endsWith('#practice')) {
      link = await pack(practice(demo))
      source = 'practice'
    }
    const data = await openReplay(await resolveLink(link))
    if (id !== loadId) return
    report()
    if (source === 'results') return start(data.course, data, 'results')
    showCourse(data.course, data, source)
  } catch (error) {
    if (id !== loadId) return
    report()
    const message = error instanceof LinkError ? error.message : 'Invalid or incomplete race link.'
    if ($('join-error') && panel.open) $('join-error').textContent = message
    else {
      modal('Link unavailable', '<p id="link-error"></p>' + exit)
      $('link-error').textContent = message
      $('exit').onclick = () => menu()
    }
  }
}
async function lookup(e) {
  e.preventDefault()
  const name = username($('user').value).toLowerCase()
  if (!name) {
    report('Enter a valid GitHub username or profile URL.')
    $('user').focus()
    return
  }
  const id = ++loadId
  report()
  $('start').disabled = true
  $('start').textContent = 'Loading…'
  try {
    const res = await fetch(api + 'calendar?year=2026&user=' + encodeURIComponent(name), {
      signal: AbortSignal.timeout(14000),
    })
    const days = await res.json()
    if (id !== loadId) return
    if (!res.ok) {
      report(days.error)
      return
    }
    const c = makeCourse({ days, name, demo: false })
    $('user').value = name
    const best = await fastest(c, storage)
    if (id === loadId) showCourse(c, null, 'profile', best)
  } catch {
    if (loadId === id) report('Couldn’t load the full 2026 calendar. Try again or play the demo.')
  } finally {
    if (loadId === id) {
      $('start').disabled = false
      $('start').textContent = 'Race my year'
    }
  }
}
function pause() {
  if (status === 'pause') {
    panel.close()
    status = 'run'
    if (!ctx) startTime += now() - pauseAt
    ctx?.resume()
    since = now()
    updateClock()
  } else if (status === 'run') {
    status = 'pause'
    pauseAt = now()
    ctx?.suspend()
    cancelAnimationFrame(animation)
    reset()
    $('stunts').hidden = true
    modal(
      'Race paused',
      '<div class="course-data">' +
        summary(run.course, run.cell.i) +
        '</div><div class="course-choices">' +
        actions(button('resume', 'Resume', true), button('restart', 'Restart')) +
        exit +
        '</div>',
      profile(run.course) + ' / ' + run.course.id,
    )
    calendarView(run.course)
    $('resume').onclick = pause
    $('restart').onclick = () => start(run.course, invite, watch ? 'watch' : 'race')
    $('exit').onclick = () => menu()
  }
}
function soundButton() {
  background?.mute(mute)
  $('sound').classList.toggle('muted', mute)
  $('sound').setAttribute('aria-label', mute ? 'Enable sound' : 'Mute sound')
  if (rig) rig.output.gain.setTargetAtTime(mute ? 0 : 1, ctx.currentTime, 0.012)
}
function toggleMute() {
  mute = !mute
  storage.write('mute', mute)
  soundButton()
}
let pauseAt
function now() {
  return ctx ? ctx.currentTime : performance.now() / 1000
}
async function start(course, data = null, mode = 'race') {
  if (status === 'loading') return
  const id = ++loadId
  const restore = mode === 'results'
  release()
  panel.close()
  status = 'loading'
  invite = restore ? null : data
  watch = mode === 'watch'
  still = null
  selectRoute(course)
  run = restore ? data.result : new Run(course, watch ? data.tape : null)
  ghost = null
  const personal = !data && mode === 'race' ? fastest(course, storage) : null
  $('launch').hidden = true
  scale = 0.96
  fit()
  if (restore) {
    // Recreate the photo from the recorded inputs without adding a new log entry.
    render(new Run(course, data.tape).advance(run.endTime + 0.84))
    captureFinish()
  }
  render(run)
  $('loading').hidden = restore
  try {
    ctx ??= new AudioContext()
    await ctx.resume()
    buffer ??= await music(ctx)
    if (personal) invite = await personal
    if (id !== loadId) return
    startTime = ctx.currentTime + 0.1
    if (!restore) rig = new SoundRig(ctx, buffer, startTime)
    $('sound').disabled = false
    $('sound').title = 'Sound (M)'
    soundButton()
  } catch {
    if (personal) invite = await personal
    if (id !== loadId) return
    if (ctx) ctx.close().catch(() => {})
    ctx = null
    rig = null
    startTime = now()
    $('sound').disabled = true
    $('sound').title = 'Audio unavailable'
    $('sound').classList.add('muted')
  }
  $('loading').hidden = true
  if (restore) return finishRun(data.token)
  ghost = !watch && invite ? new Run(course, invite.tape) : null
  $('pause').title = invite?.personal
    ? 'Pause · Best ghost ' + invite.result.endTime.toFixed(2) + 's'
    : 'Pause (P)'
  $('pause').hidden = false
  $('nitro').hidden = watch
  document.body.classList.add('running')
  status = 'run'
  slow = 0
  since = now()
  updateClock()
}
function updateClock() {
  if (status !== 'run') return
  const clock = now(),
    t = Math.max(0, clock - startTime)
  run.advance(t, input)
  ghost?.advance(t)
  rig?.update(run)
  const gap = clock - since
  since = clock
  if (gap > 0.033 && t > 0.3) slow++
  else slow = Math.max(0, slow - 1)
  if (slow >= 6 && scale > 0.48) {
    scale = Math.max(0.48, scale * 0.79)
    slow = 0
    fit()
  }
  $('stunts').hidden = watch || !(run.canTrick || rampGuide(run))
  if (!$('stunts').hidden)
    for (const type of ['flip', 'roll'])
      $(type).classList.toggle('chosen', (input.trick ?? run.queued) === type)
  render(run)
  if (run.endTime !== null) {
    $('nitro').hidden = true
    $('victory').hidden = false
  }
  if (!still && run.countdown > 0.82) captureFinish()
  if (run.endTime !== null && run.countdown >= outro) {
    finishRun()
    return
  }
  animation = requestAnimationFrame(updateClock)
}
function captureFinish() {
  still = document.createElement('canvas')
  still.width = $('view').width
  still.height = $('view').height
  still.getContext('2d').drawImage($('view'), 0, 0)
}
async function finishRun(previousToken) {
  release()
  status = 'result'
  if (scale < 0.78) {
    scale = 0.78
    fit()
  }
  document.body.classList.add('finished')
  background = harbour(run, ctx, buffer, mute, toggleMute)
  if (watch) previousToken = invite.token
  const id = ++loadId
  const token = previousToken ?? (await pack(run))
  if (id !== loadId) return
  const c = run.course
  let saved = true
  let timeLabel = run.endTime.toFixed(2) + 's'
  if (!previousToken) {
    const best = await saveFinish(run, token, profile(c), storage)
    if (id !== loadId) return
    saved = best.saved
    if (saved && best.record) timeLabel += best.previous ? ' · New best' : ' · Personal best'
    else if (best.previous && saved)
      timeLabel +=
        best.previous === run.endTime
          ? ' · Matched best'
          : ' · +' + (run.endTime - best.previous).toFixed(2) + 's'
  }
  const opponent = !watch && !invite?.personal ? invite : null
  $('points').textContent = fmt(run.score) + ' PTS'
  $('race-time').textContent = timeLabel
  $('race-time').hidden = !!opponent
  const retry = () => start(c, opponent)
  $('retry').onclick = retry
  $('share-label').textContent = opponent ? 'Share rematch' : 'Share race'
  $('victory').hidden = false
  $('share-result').onclick = () => {
    sharing(run, token, () => panel.close(), still, {
      opponent,
      saved,
      replay: retry,
      ghost: () => loadRace(token, 'log'),
      exit: () => menu(),
    })
  }
}
$('home').onclick = () => menu()
$('pause').onclick = pause
$('sound').onclick = toggleMute
$('profile').onsubmit = lookup
$('demo').onclick = () => start(demo)
$('log').onclick = raceLog
$('challenge').onclick = challenge
$('help').onclick = help
panel.oncancel = (e) => {
  e.preventDefault()
  if (status === 'pause') pause()
  else if ($('back')) $('back').click()
  else menu()
}
window.addEventListener('hashchange', () => {
  menu(false)
  if (
    location.hash.startsWith(prefix) ||
    location.hash === '#practice' ||
    shortHash.test(location.hash)
  )
    loadRace(location.hash)
})
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input:not([type=range])')) return
  if (e.code === 'KeyM' && !e.repeat) toggleMute()
  if (status === 'result' && !panel.open && !e.repeat) {
    if (e.code === 'Escape') menu()
    if (e.code === 'KeyP') $('motion').click()
  }
  if (!['run', 'pause'].includes(status)) return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!e.repeat) pause()
    return
  }
  if (status === 'pause' || watch) return
  if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(e.code)) {
    e.preventDefault()
    if (!e.repeat && (run.canTrick || rampGuide(run)))
      input.trick = ['ArrowUp', 'KeyW'].includes(e.code) ? 'flip' : 'roll'
  }
  if (e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) input.boost = true
  }
  if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    keys.add(e.code)
    steer()
  }
})
function steer() {
  input.target = null
  input.tapEnd = 0
  input.direction =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) -
    Number(keys.has('KeyA') || keys.has('ArrowLeft'))
}
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.code)) steer()
})
let finger = -1
const point = (e) => {
  input.target = (e.clientX / innerWidth - 0.5) * 25
}
window.addEventListener('pointerdown', (e) => {
  if (status !== 'run' || watch || e.target.closest('button')) return
  finger = e.pointerId
  input.tapEnd = 0
  input.pressed = run.t
  point(e)
})
window.addEventListener('pointermove', (e) => {
  if (e.pointerId === finger) point(e)
})
$('nitro').onpointerdown = (e) => {
  e.preventDefault()
  input.boost = true
}
for (const type of ['flip', 'roll']) {
  $(type).onpointerdown = (event) => {
    event.preventDefault()
    if (status === 'run' && (run.canTrick || rampGuide(run))) input.trick = type
  }
}
for (const event of ['pointercancel', 'pointerup']) {
  window.addEventListener(event, (e) => {
    if (e.pointerId === finger) {
      finger = -1
      if (event === 'pointerup' && status === 'run' && run.t - input.pressed < 0.1)
        input.tapEnd = input.pressed + 0.14
      else input.target = null
    }
  })
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && status === 'run') pause()
})
window.addEventListener('resize', () => {
  fit()
  if (background) background.paint()
  else if (status === 'menu') render(new Run(demo).advance(0.4), true)
  else if (run) render(run)
})
paintIcons()
if (offline) {
  $('profile').hidden = $('classic').hidden = true
}
await fonts()
soundButton()
menu(false)
const initial = location.hash || document.documentElement.dataset.race
if (
  initial &&
  (offline || initial === '#practice' || initial.startsWith(prefix) || shortHash.test(initial))
)
  loadRace(initial)
else if (!offline && shortPath.test(location.pathname)) loadRace(location.pathname)
