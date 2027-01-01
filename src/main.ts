import { api, base, shareBase } from './hosting.ts'
import { rushInvite } from './invitations.ts'
import './style.css'
import { bundledToken } from './portable.ts'
import {
  challengePrefix,
  challengeFromText,
  packChallenge,
  unpackChallenge,
  compareScore,
  formatPoints,
  type Challenge,
  type Vehicle,
} from './challenge.ts'
import { dates, reefName, shareControls } from './share.ts'
import { drawTitle } from './title.ts'
import { icon, paintIcons } from './icons.ts'
import { menuSea } from './sea.ts'
import {
  demoCalendar,
  formatDay,
  username,
  calendarStats,
  gridPosition,
  type Calendar,
} from './calendar.ts'
import { Dive, WIDTH, ZONES, ZONE_TIME, BOSS_HP } from './dive.ts'
import { render, drawChart, view } from './render.ts'
import { Race, SECTORS } from './race.ts'
import { surface } from './surface.ts'
import { Sound } from './sound.ts'
import { savePostcard } from './postcard.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('sea')
const ctx = canvas.getContext('2d')!
const chart = $<HTMLCanvasElement>('chart')
const dialog = $<HTMLDialogElement>('dialog')
const panel = $('panel')
const user = $<HTMLInputElement>('user')
const start = $<HTMLButtonElement>('start')
const sound = new Sound()
const sub = new Image()
sub.src = import.meta.env.BASE_URL + 'art/skipper.png'
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const touch = matchMedia('(pointer:coarse)')
drawTitle($('title'))
paintIcons()
if (bundledToken) {
  const rush = $<HTMLAnchorElement>('rush')
  if (shareBase) rush.href = shareBase
  else rush.hidden = true
}

function resize() {
  canvas.width = canvas.clientWidth
  canvas.height = canvas.clientHeight
  needsPaint = true
}
let needsPaint = true
sub.onload = () => {
  needsPaint = true
}
reduced.onchange = () => {
  needsPaint = true
}
resize()
new ResizeObserver(resize).observe(canvas)

type Run = Dive | Race
let dive: Run | undefined
let vehicle: Vehicle = 'sub'
function choose(kind: Vehicle) {
  vehicle = kind
  needsPaint = true
  const boat = kind === 'boat'
  $('app').classList.toggle('racing', boat)
  $('sub').setAttribute('aria-pressed', String(!boat))
  $('boat').setAttribute('aria-pressed', String(boat))
  document.querySelector('.tagline')!.textContent = boat
    ? 'Race through your GitHub contributions'
    : 'Blast through your GitHub contributions'
  $('hearts').hidden = boat
  $('speed').hidden = !boat
  $('dash').firstElementChild!.innerHTML = icon(boat ? 'jump' : 'dash')
  $('pulse').firstElementChild!.innerHTML = icon(boat ? 'dash' : 'sonar')
  $('dash').setAttribute('aria-label', boat ? 'Jump' : 'Dash')
  $('dash').title = boat ? 'Jump (Shift)' : 'Dash (Shift)'
  if (!request) loading(false)
}
function syncVehicle(kind: Vehicle) {
  const url = new URL(location.href)
  if (kind === 'boat') url.searchParams.set('mode', 'boat')
  else url.searchParams.delete('mode')
  if (!bundledToken && url.href !== location.href) history.replaceState(null, '', url)
  choose(kind)
}
function selectVehicle(kind: Vehicle) {
  sound.unlock()
  sound.play('tap')
  syncVehicle(kind)
}
$('boat').onclick = () => selectVehicle('boat')
$('sub').onclick = () => selectVehicle('sub')
let target: number | null = null
let setting = false
let currentPanel = ''
let last = 0
let pointerX: number | undefined
let pointerY: number | undefined
const keys = new Set<string>()
function resetControls() {
  pointerY = undefined
  pointerX = undefined
  keys.clear()
}
function tool(id: string, glyph: string, label: string) {
  const button = $(id)
  button.innerHTML = icon(glyph)
  button.setAttribute('aria-label', label)
  button.title = label
}
function updateSound() {
  tool('sound', sound.active ? 'sound' : 'muted', sound.active ? 'Mute sound' : 'Turn sound on')
}
updateSound()
$('sound').onclick = () => {
  sound.set(!sound.active, dive?.time)
  updateSound()
  if (dive) canvas.focus()
}
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
  if (dive) canvas.focus()
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  tool('full', full ? 'shrink' : 'expand', full ? 'Exit fullscreen' : 'Enter fullscreen')
}

type Log = {
  vehicle?: Vehicle
  token?: string
  name: string
  demo: boolean
  points: number
  when: string
  days: number
  win: boolean
}
const historyKey = 'git-dive:log:v1'
function readLog(): Log[] {
  try {
    const entries = JSON.parse(localStorage.getItem(historyKey) ?? '[]')
    return Array.isArray(entries)
      ? entries.filter((e) => e && (e.demo || username(e.name)) && Number.isFinite(e.points))
      : []
  } catch {
    return []
  }
}
const log = readLog()
function record(game: Run, token: string) {
  const entry = {
    token,
    vehicle,
    name: game.calendar.name,
    demo: game.calendar.demo,
    points: game.score,
    when: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    days: game.dayIndex + 1,
    win: game.status === 'won',
  }
  log.unshift(entry)
  log.splice(50)
  try {
    localStorage.setItem(historyKey, JSON.stringify(log))
  } catch {
    /* Session-only when storage is blocked. */
  }
}
function openPanel(id: string, title: string, body: string, closable = false) {
  if (request) loading(false)
  resetControls()
  currentPanel = id
  panel.dataset.page = id
  panel.innerHTML =
    (closable ? '<button id="close" data-icon="close" aria-label="Close"></button>' : '') +
    '<h2 id="heading">' +
    title +
    '</h2>' +
    body
  paintIcons(panel)
  if (closable) $('close').onclick = closePanel
  if (!dialog.open) dialog.showModal()
  else panel.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  dialog.scrollTop = 0
}
function closePanel() {
  if (currentPanel === 'pause' && dive) sound.resume()
  currentPanel = ''
  dialog.close()
  last = performance.now()
  if (dive) canvas.focus({ preventScroll: true })
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (currentPanel === 'share') $('back').click()
  else if (currentPanel === 'result' || currentPanel === 'offer') home()
  else closePanel()
})
dialog.onclick = (e) => {
  if (e.target === dialog && ['log', 'help', 'challenges'].includes(currentPanel)) closePanel()
}

$('help').onclick = () => {
  sound.unlock()
  sound.play('tap')
  openPanel(
    'help',
    'How to play',
    vehicle === 'boat'
      ? `
    <p>Race through 365 days. Finish fast for a time bonus.</p>
    <div class="instructions">
      <p><span data-icon="boat"></span><span><b>Steer with A and D, arrow keys or a drag.</b> Line up with gold rings. Each five in a row boosts your multiplier, up to 4×.</span></p>
      <p><span data-icon="jump"></span><span><b>Shift jumps.</b> Clear red buoys or jump just before a white crest for extra points. Each active week makes a wave on its busiest day.</span></p>
      <p><span data-icon="dash"></span><span><b>Space boosts.</b> Smash through buoys for 2.5 seconds. Rings and quiet days refill your boost.</span></p>
      <p><span data-icon="pause"></span><span><b>P or Esc pauses.</b> Inspect any day on the calendar.</span></p>
    </div>
    <button class="primary cut" id="ok">Got it</button>
    `
      : `
    <p>Fight through four reefs and defeat the Kraken. Your sub fires forward automatically.</p>
    <div class="instructions">
      <p><span data-icon="gamepad"></span><span><b>Line up your shots.</b> Move with WASD, arrow keys or a drag. Chain hits and pearls for up to 4× points.</span></p>
      <p><span data-icon="dash"></span><span><b>Dash with Shift</b> to smash through mines and drones. Grab lightning cells for repairs and triple fire.</span></p>
      <p><span data-icon="sonar"></span><span><b>Space fires sonar.</b> Clear nearby threats or interrupt the Kraken’s laser. Quiet days recharge sonar faster.</span></p>
      <p><span data-icon="pause"></span><span><b>Pause with P or Esc</b> to inspect your contribution calendar. Each column of rock represents a day.</span></p>
    </div>
    <button class="primary cut" id="ok">Got it</button>
  `,
    true
  )
  $('ok').onclick = closePanel
}
$('log').onclick = () => showLog()
function showLog(shareOnly = false) {
  sound.unlock()
  sound.play('tap')
  openPanel(
    'log',
    shareOnly ? 'Share a score' : 'Dive log',
    log.length
      ? '<p>Recent runs on this device</p><div id="entries"></div>'
      : '<div class="empty"><span data-icon="trophy"></span><p>No runs yet. Complete a run to log your score here.</p><button class="primary cut" id="try">Play demo</button></div>',
    true
  )
  if (!log.length) {
    $('try').onclick = demo
    return
  }
  for (const entry of log) {
    if (shareOnly && !entry.token) continue
    const row = document.createElement('div')
    const name = document.createElement('b')
    name.textContent = entry.demo ? 'Demo reef' : '@' + entry.name
    const note = document.createElement('small')
    note.textContent =
      entry.when +
      (entry.vehicle === 'boat' ? ' · Race · ' : ' · Dive · ') +
      (entry.win ? 'Completed' : 'Day ' + entry.days)
    const points = document.createElement('strong')
    points.textContent = entry.points + ' pts'
    row.append(name, note, points)
    const token = entry.token
    if (token && unpackChallenge(token)) {
      const btn = document.createElement('button')
      btn.className = 'log-share'
      btn.innerHTML = icon('share') + ' Share'
      btn.setAttribute('aria-label', 'Share ' + entry.name + ' score of ' + entry.points)
      btn.onclick = () => showShare(token, () => showLog(shareOnly))
      row.append(btn)
    }
    $('entries').appendChild(row)
  }
}

function pause() {
  if (!dive || currentPanel) return
  sound.pause()
  sound.play('tap')
  const game = dive
  const c = game.calendar
  const stats = calendarStats(c.days)
  openPanel(
    'pause',
    game instanceof Race ? 'Race paused' : 'Dive paused',
    `
    <p id="pause-details"></p>
    <div id="explorer">
      <p id="source"></p>
      <canvas id="history" width="265" height="37" aria-hidden="true"></canvas>
      <input type="range" min="0" max="364" id="scrub" aria-label="Inspect a day"/>
      <output id="inspected" for="scrub"></output>
      <p>${stats.total.toLocaleString()} contributions · ${stats.active} active days<br>Longest streak of ${stats.longest} days</p>
    </div>
    <button class="primary cut" id="resume"><span data-icon="play"></span>Resume</button>
    <div class="actions"><button id="again">${game instanceof Race ? 'Restart race' : 'Restart dive'}</button><button id="quit">Main menu</button></div>
  `
  )
  $('pause-details').textContent =
    label(c) + ' · ' + (game instanceof Race ? SECTORS : ZONES)[game.zone] + ' · ' + game.score + ' pts'
  $('source').textContent = c.demo
    ? 'Demo · Simulated contributions'
    : 'GitHub profile contributions · 365 days'
  const history = $<HTMLCanvasElement>('history')
  const scrub = $<HTMLInputElement>('scrub')
  function inspect(index: number) {
    if (index < 0 || index >= 365) return
    const day = c.days[index]
    scrub.value = String(index)
    const description =
      formatDay(day) +
      ', ' +
      day.date.slice(0, 4) +
      ' · ' +
      day.count +
      ' contribution' +
      (day.count === 1 ? '' : 's')
    $('inspected').textContent = description
    scrub.setAttribute('aria-valuetext', description)
    drawChart(history, c, index)
  }
  inspect(game.dayIndex)
  scrub.oninput = () => inspect(Number(scrub.value))
  history.onpointermove = history.onpointerdown = (e) => {
    const column = Math.floor((e.offsetX / history.clientWidth) * 53)
    const row = Math.min(6, Math.floor((e.offsetY / history.clientHeight) * 7))
    inspect(column * 7 + row - gridPosition(c, 0).row)
  }
  $('resume').onclick = closePanel
  $('again').onclick = () => begin(dive!.calendar)
  $('quit').onclick = home
}
$('pause').onclick = pause
function label(c: Calendar) {
  return c.demo ? c.name : '@' + c.name
}

function finish(game: Run) {
  sound.pause()
  const token = packChallenge({ calendar: game.calendar, score: game.score, vehicle })
  record(game, token)
  results(game, token)
}

function results(game: Run, token: string) {
  const boat = game instanceof Race
  const retry = !boat && game.fighting && game.status !== 'won'
  const outcome = target === null ? null : compareScore(game.score, target)
  const win = game.status === 'won'
  const c = game.calendar
  const { peak } = calendarStats(c.days)
  openPanel(
    'result',
    outcome?.heading ?? (boat ? 'Finish line!' : win ? 'Kraken defeated!' : 'Out of hearts!'),
    `
    <p id="result-name"></p>
    ${outcome ? '<p id="verdict"></p>' : ''}
    <div class="summary">
      <div><strong>${game.score}</strong>Points</div>
      <div><strong>${boat ? game.rings : game.pearls}</strong>${boat ? 'Rings' : 'Pearls'}</div>
      <div><strong>${boat ? game.jumps : game.kills}</strong>${boat ? 'Wave jumps' : 'Drones'}</div>
    </div>
    <canvas width="265" height="37" id="result-chart"></canvas>
    <p id="highlight"></p>
    <button id="share-result" class="primary cut"><span data-icon="challenge"></span>${outcome && game.score > target! ? 'Challenge back' : 'Challenge a friend'}</button>
    <button id="again" class="text-button"><span data-icon="play"></span>${retry ? 'Retry Kraken' : outcome ? 'Try challenge again' : boat ? 'Race again' : 'Dive again'}</button>
    <div class="actions"><button id="save">Save postcard</button><button id="quit">Main menu</button></div>
  `
  )
  $('share-result').onclick = () => showShare(token, () => results(game, token))
  if (outcome && target !== null)
    $('verdict').textContent = 'Target ' + target.toLocaleString('en-US') + ' · ' + outcome.detail
  $('result-name').textContent =
    label(c) +
    ' · ' +
    (boat
      ? game.time.toFixed(2) + ' s · +' + game.bonus + ' time bonus'
      : win
        ? 'Best chain of ' + game.bestChain
        : game.fighting
          ? 'Reached the Kraken'
          : 'Reached ' + formatDay(game.day))
  drawChart($('result-chart'), c, game.dayIndex)
  $('highlight').textContent = peak.count
    ? 'Busiest day · ' +
      formatDay(peak) +
      ' · ' +
      peak.count.toLocaleString() +
      ' contribution' +
      (peak.count === 1 ? '' : 's')
    : 'A quiet year · No public contributions'
  $('again').onclick = () => begin(c, retry ? game : undefined)
  $('save').onclick = async () => {
    try {
      await savePostcard(game, $('title'), sub)
    } catch {
      $('highlight').textContent = 'Couldn’t save the image. Try again.'
    }
  }
  $('quit').onclick = home
}

let request: AbortController | undefined
function loading(active: boolean) {
  start.disabled = active
  $('start-label').textContent = active
    ? 'Loading year…'
    : setting
      ? 'Set my score'
      : vehicle === 'boat'
        ? 'Start Race'
        : 'Start Dive'
  if (!active) {
    request?.abort()
    request = undefined
  }
}
function error(message: string) {
  $('error').textContent = message
  $('error').hidden = !message
  user.setAttribute('aria-invalid', String(!!message))
}
user.oninput = () => {
  error('')
  loading(false)
}
$('profile').onsubmit = async (event) => {
  event.preventDefault()
  if (request) return
  const name = username(user.value)
  if (!name) {
    user.focus()
    error(user.value.trim() ? 'Enter a valid GitHub username.' : 'Enter a username or play the demo.')
    return
  }
  if (bundledToken) {
    error(
      'This file plays saved challenges and the demo. Open the hosted game to load a new GitHub profile.'
    )
    return
  }
  sound.unlock()
  user.blur()
  error('')
  loading(true)
  const controller = (request = new AbortController())
  try {
    const response = await fetch(api + 'calendar?user=' + encodeURIComponent(name), {
      signal: controller.signal,
    })
    const days = await response.json()
    if (controller.signal.aborted) return
    if (!response.ok) {
      error(days.error)
      return
    }
    if (!Array.isArray(days) || days.length !== 365) throw Error()
    packChallenge({ calendar: { name, days, demo: false }, score: 0, vehicle })
    user.value = name
    begin({ name, days, demo: false })
  } catch {
    if (!controller.signal.aborted) error('Couldn’t load the calendar. Try again or play the demo.')
  } finally {
    if (request === controller) loading(false)
  }
}
function demo() {
  begin(demoCalendar())
}
$('demo').onclick = demo

function playing(active: boolean) {
  needsPaint = true
  $('home').hidden = active
  $('game-menus').hidden = active
  $('hud').hidden = !active
  $('pause').hidden = !active
  $('app').classList.toggle('playing', active)
}
function home() {
  sound.pause()
  setMode('solo')
  if (location.hash.startsWith(challengePrefix))
    history.replaceState(null, '', location.pathname + location.search)
  dive = undefined
  closePanel()
  playing(false)
  resetControls()
  sound.play('tap')
}
function begin(c: Calendar, retry?: Dive) {
  error('')
  loading(false)
  resetControls()
  dive =
    vehicle === 'boat' ? new Race(c, (cue) => sound.play(cue)) : new Dive(c, (cue) => sound.play(cue))
  if (retry && dive instanceof Dive) {
    dive.time = ZONE_TIME * 4
    dive.scroll = retry.scroll
    dive.score = retry.score
    dive.pearls = retry.pearls
    dive.kills = retry.kills
    dive.bestChain = retry.bestChain
    dive.nextShot = dive.time + 0.15
  }
  playing(true)
  canvas.tabIndex = -1
  currentPanel = ''
  closePanel()
  sound.start(dive.time)
  sound.play('start')
  $('name').textContent = label(c)
  $('hint').innerHTML =
    dive instanceof Race
      ? touch.matches || canvas.width < 800
        ? 'Drag to steer · Catch gold rings'
        : '<b>A / D</b> Steer · Catch gold rings'
      : touch.matches || canvas.width < 800
        ? 'Drag to aim · Your sub fires automatically'
        : '<b>WASD</b> Move · Auto-fire is on'
  currentDay = -1
  updateHUD(dive)
}
let currentDay = -1
function updateHUD(game: Run) {
  if (currentDay !== game.dayIndex) {
    currentDay = game.dayIndex
    const day = game.day
    $('day').textContent =
      formatDay(day) + ' · ' + day.count + ' contribution' + (day.count === 1 ? '' : 's')
    drawChart(chart, game.calendar, currentDay)
  }
  if ($('points').textContent !== String(game.score)) $('points').textContent = String(game.score)
  const small = touch.matches || canvas.width < 800
  const action = game instanceof Race ? 'Boost' : 'Sonar'
  const value =
    game.charge >= 1 ? (small ? action : 'Space · ' + action) : Math.floor(game.charge * 100) + '%'
  if ($('charge').textContent !== value) {
    $('charge').textContent = value
    $('pulse').classList.toggle('ready', game.charge === 1)
    $('pulse').setAttribute('aria-label', game.charge === 1 ? action : action + ' charging ' + value)
  }
  $('hint').hidden = game.time > 5
  const show = (id: string, value: string) => {
    if ($(id).textContent !== value) $(id).textContent = value
  }
  if (target !== null) {
    const gap = game.score - target
    show('target-text', 'Beat ' + target.toLocaleString('en-US'))
    show(
      'difference',
      gap > 0
        ? '+' + gap.toLocaleString('en-US') + ' ahead'
        : gap === 0
          ? 'Tied'
          : (1 - gap).toLocaleString('en-US') + ' to win'
    )
    $('challenge-hud').classList.toggle('ahead', gap > 0)
  } else if (setting) {
    show('target-text', 'Set a score')
    show('difference', '')
    $('challenge-hud').classList.remove('ahead')
  }
  if (game instanceof Race) {
    show('speed', game.knots + ' kn')
    show('zone', game.zone + 1 + ' / 4   ' + SECTORS[game.zone])
    show('dash-label', game.cooldown ? game.cooldown.toFixed(1) + 's' : small ? 'Jump' : 'Shift · Jump')
    $('dash').classList.toggle('ready', !game.cooldown)
    show(
      'combo',
      game.boost
        ? 'Boost ' + game.boost.toFixed(1) + 's'
        : game.chain >= 2
          ? game.chain + ' rings  ×' + game.multiplier
          : ''
    )
    $('banner').hidden = game.noticeTime <= 0
    $('banner').style.opacity = String(Math.min(1, game.noticeTime * 6))
    show('banner', game.notice)
    $('boss-health').hidden = true
    $('journey').hidden = false
    sound.engine(game.knots, game.air > 0)
    return
  }
  if ($('hearts').dataset.lives !== String(game.lives)) {
    $('hearts').dataset.lives = String(game.lives)
    $('hearts').innerHTML = Array.from(
      { length: 4 },
      (_, i) =>
        '<span class="' + (i < game.lives ? '' : 'empty-heart') + '">' + icon('heart') + '</span>'
    ).join('')
    $('hearts').setAttribute('aria-label', game.lives + ' hearts left')
  }
  const elapsed = game.time - game.zone * ZONE_TIME
  const zone = ZONES[game.zone]
  show('zone', game.fighting ? 'Boss battle' : game.zone + 1 + ' / 4   ' + zone)
  show(
    'combo',
    game.boost
      ? 'Overdrive ' + game.boost.toFixed(1) + 's'
      : game.chain >= 3
        ? game.chain + ' chain  ×' + game.multiplier
        : ''
  )
  show('dash-label', game.cooldown ? game.cooldown.toFixed(1) + 's' : small ? 'Dash' : 'Shift · Dash')
  $('dash').classList.toggle('ready', !game.cooldown)
  $('boss-health').hidden = !game.fighting
  if (game.fighting) $('hp').style.width = (game.boss.hp / BOSS_HP) * 100 + '%'
  $('journey').hidden = game.fighting
  $('banner').hidden = !game.defeatedAt && (elapsed > 1.75 || game.zone === 0)
  show(
    'banner',
    game.defeatedAt ? 'Kraken defeated!  +500' : game.fighting ? 'Aim for the glowing core!' : zone
  )
  $('banner').style.opacity = game.defeatedAt
    ? '1'
    : String(Math.min(1, Math.max(0, (1.75 - elapsed) * 3)))
}

function jump() {
  if (dive instanceof Race) dive.jump()
  else dive?.dash()
}
function boost() {
  if (dive instanceof Race) dive.turbo()
  else dive?.pulse()
}
$('dash').onclick = () => {
  jump()
  canvas.focus({ preventScroll: true })
}
$('pulse').onclick = () => {
  boost()
  canvas.focus({ preventScroll: true })
}
function aim(e: PointerEvent) {
  if (dive instanceof Race) {
    pointerX = (e.clientX / canvas.clientWidth - 0.5) / 0.39
    return
  }
  const { offset, scale } = view(canvas.clientWidth, canvas.clientHeight)
  pointerX = (e.clientX / canvas.clientWidth) * WIDTH
  pointerY = (e.clientY - offset) / scale
}
canvas.onpointerdown = (e) => {
  if (!dive || currentPanel) return
  canvas.setPointerCapture(e.pointerId)
  aim(e)
}
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) aim(e)
}
document.addEventListener('keydown', (e) => {
  if (!dive) return
  if (currentPanel) {
    if (e.code === 'KeyP' && currentPanel === 'pause' && !e.repeat) closePanel()
    return
  }
  if (
    ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)
  ) {
    e.preventDefault()
    keys.add(e.code)
    pointerY = undefined
    pointerX = undefined
  }
  if (e.repeat) return
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') jump()
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    boost()
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    pause()
  }
})
document.addEventListener('keyup', (e) => {
  keys.delete(e.code)
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})

let lastMenuFrame = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  const elapsed = Math.min(0.1, (now - last) / 1000)
  last = now
  if (currentPanel && !needsPaint) return
  if (dive) {
    if (!currentPanel) {
      const direction =
        Number(keys.has('ArrowDown') || keys.has('KeyS')) -
        Number(keys.has('ArrowUp') || keys.has('KeyW'))
      const horizontal =
        Number(keys.has('ArrowRight') || keys.has('KeyD')) -
        Number(keys.has('ArrowLeft') || keys.has('KeyA'))
      const steps = Math.ceil(elapsed * 120)
      for (let i = 0; i < steps; i++)
        if (dive instanceof Race) dive.advance(elapsed / steps, { horizontal, targetX: pointerX })
        else
          dive.advance(elapsed / steps, { direction, horizontal, targetX: pointerX, target: pointerY })
      updateHUD(dive)
      if (dive.status !== 'playing') finish(dive)
    }
    if (dive instanceof Race) surface(ctx, dive.time, dive, reduced.matches)
    else render(ctx, dive, sub, reduced.matches)
  } else {
    if (!needsPaint && (reduced.matches || now - lastMenuFrame < 1000 / 30)) return
    lastMenuFrame = now
    if (vehicle === 'boat') surface(ctx, reduced.matches ? 0 : now / 1000, undefined, reduced.matches)
    else menuSea(ctx, reduced.matches ? 0 : now / 1000, sub)
  }
  needsPaint = false
}
requestAnimationFrame(frame)

function showShare(token: string, back: () => void) {
  const challenge = unpackChallenge(token)
  if (!challenge) return
  const { calendar, score } = challenge
  openPanel(
    'share',
    'Challenge a friend',
    `
    <div class="target-card">
      <span id="share-name"></span>
      <strong>${formatPoints(score)}</strong>
      <small>${dates(calendar)}</small>
    </div>
    <div id="share-options"></div>
    <button id="back" class="text-button">Back</button>
  `
  )
  $('share-name').textContent =
    reefName(calendar) + (challenge.vehicle === 'boat' ? ' · Speedboat' : ' · Submarine')
  $('share-options').append(shareControls(challenge, token))
  $('back').onclick = back
}

function showChallenges() {
  sound.unlock()
  sound.play('tap')
  const available = log.filter((e) => e.token && unpackChallenge(e.token)).length
  openPanel(
    'challenges',
    'Challenges',
    `
    <div class="target-card">
      <span class="swords" data-icon="challenge"></span>
      <strong>Set a score</strong>
      <p>Race or dive through your GitHub year, then send a friend the same course and a score to beat.</p>
    </div>
    <button id="set-score" class="primary cut">Start a challenge</button>
    ${available ? '<button class="text-button" id="saved-score">Share a saved score</button>' : ''}
    <form id="join-form">
      <label for="invite">Have a challenge link?</label>
      <div><input id="invite" placeholder="Paste link or code" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="5600" required><button>Join</button></div>
      <p id="join-error" role="alert"></p>
    </form>
  `,
    true
  )
  $('set-score').onclick = () => {
    closePanel()
    setMode('create')
    user.focus()
  }
  if (available) $('saved-score').onclick = () => showLog(true)
  $('join-form').onsubmit = (e) => {
    e.preventDefault()
    const value = $<HTMLInputElement>('invite').value
    const challenge = challengeFromText(value)
    if (!challenge) {
      const race = rushInvite(value)
      if (race && !bundledToken) {
        location.assign(base + race)
        return
      }
      $('join-error').textContent = 'That link is incomplete or unsupported.'
      return
    }
    history.replaceState(null, '', challengePrefix + packChallenge(challenge))
    offer(challenge)
  }
}
$('challenges').onclick = showChallenges

function setMode(mode: 'create' | 'join' | 'solo', challenge?: Challenge) {
  target = mode === 'join' && challenge ? challenge.score : null
  setting = mode === 'create'
  loading(false)
  $('setup').hidden = !setting
  $('challenge-hud').hidden = mode === 'solo'
}
$('cancel-setup').onclick = () => setMode('solo')

function offer(challenge: Challenge) {
  const { calendar, score } = challenge
  syncVehicle(challenge.vehicle)
  openPanel(
    'offer',
    'You’ve been challenged!',
    `
    <div class="target-card">
      <span id="reef"></span>
      <strong>Beat ${formatPoints(score)}</strong>
      <canvas id="challenge-chart" width="265" height="37"></canvas>
      <small>${dates(calendar)}</small>
    </div>
    ${
      challenge.vehicle === 'boat'
        ? `
    <p>Race the same 365 days and beat the target. Chain gold rings and finish fast for a time bonus.</p>
    <p id="quick-controls">${touch.matches ? 'Drag to steer. Tap Jump or Boost.' : 'Steer with A/D or arrows. Shift jumps. Space boosts.'} Jump off white crests for points. Dodge red buoys.</p>
    `
        : `<p>This dive replays a saved year. Score more than the target to win, even if you lose your last heart.</p>
    <p id="quick-controls">${touch.matches ? 'Drag to aim. Tap Dash or Sonar.' : 'Move with WASD or arrows. Shift dashes. Space fires sonar.'} Your sub fires automatically.</p>`
    }
    <button class="primary cut" id="accept"><span data-icon="play"></span>Accept challenge</button>
    <button class="text-button" id="decline">Main menu</button>
  `
  )
  $('reef').textContent =
    reefName(calendar) + (challenge.vehicle === 'boat' ? ' · Speedboat' : ' · Submarine')
  drawChart($('challenge-chart'), calendar, -1)
  $('accept').onclick = () => {
    setMode('join', challenge)
    begin(calendar)
  }
  $('decline').onclick = home
}

function readInvite() {
  if (!bundledToken && location.hash && rushInvite(location.hash)) {
    location.replace(base + location.hash)
    return
  }
  if (!location.hash.startsWith(challengePrefix)) {
    if (currentPanel === 'offer' || target !== null) home()
    return
  }
  sound.pause()
  dive = undefined
  playing(false)
  setMode('solo')
  const challenge = challengeFromText(location.hash)
  if (challenge) offer(challenge)
  else {
    openPanel(
      'offer',
      'Link unavailable',
      `
      <p>This challenge link is incomplete or uses an unsupported game version. Ask your friend for a fresh link.</p>
      <button class="primary cut" id="decline">Main menu</button>
    `
    )
    $('decline').onclick = home
  }
}
window.addEventListener('hashchange', readInvite)
choose(new URLSearchParams(location.search).get('mode') === 'boat' ? 'boat' : 'sub')
const bundledChallenge = bundledToken && unpackChallenge(bundledToken)
if (bundledChallenge && !location.hash) offer(bundledChallenge)
else readInvite()
