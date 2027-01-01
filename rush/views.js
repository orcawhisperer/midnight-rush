import QRCode from 'qrcode'
import { icon } from '../src/icons.ts'
import { gridPosition, formatDay } from '../src/calendar.ts'
import { shareLink } from './links.js'
import { months } from './course.js'
import { base } from '../src/hosting.ts'
export const $ = (id) => document.getElementById(id)
export const profile = (c) => (c.calendar.demo ? 'Demo year' : '@' + c.calendar.name)
export const fmt = (value) => value.toLocaleString('en-US')
export function modal(heading, body, tag = 'Git Dive  /  Midnight Rush') {
  $('panel').innerHTML =
    '<div class="eyebrow">' + tag + '</div><h2 id="heading">' + heading + '</h2>' + body
  const m = $('modal')
  if (!m.open) m.showModal()
  m.scrollTop = 0
  ;(m.querySelector('button.primary:enabled') || m.querySelector('button:enabled'))?.focus({
    preventScroll: true,
  })
}
export function stats(items) {
  return (
    '<div class="stats">' +
    items.map(([n, label]) => '<div><b>' + n + '</b>' + label + '</div>').join('') +
    '</div>'
  )
}
export function summary(c, day) {
  const { total, active, longest, peak } = c.stats
  return (
    stats([
      [fmt(total), 'Contributions'],
      [active, 'Active days'],
      [longest + 'd', 'Best streak'],
    ]) +
    '<canvas id="heat" width="795" height="105" aria-label="Daily contribution calendar"></canvas>' +
    '<input type="range" min="0" max="364" value="' +
    (day ?? Math.max(c.peak, 0)) +
    '" id="scrub" aria-label="Explore 2026 dates"><p id="dayInfo"></p>' +
    '<p class="note">' +
    c.ramps.length +
    ' ramps · ' +
    c.rings.length +
    ' rings · ' +
    (total
      ? 'Peak on ' + formatDay(peak) + ' · ' + months[c.bestMonth] + ' gold district'
      : 'Quiet year · Open water course') +
    '</p>'
  )
}
const hues = ['#383453', '#146445', '#1f9760', '#36cf79', '#98ff91']
function paintGrid(ctx, c, x, y, size, selected = -1) {
  c.cells.forEach((cell, i) => {
    const { column, row } = gridPosition(c.calendar, i)
    const xx = x + column * size,
      yy = y + row * size
    ctx.fillStyle = hues[cell.level]
    ctx.fillRect(xx + 1, yy + 1, size - 2, size - 2)
    if (i === selected || i === c.peak) {
      ctx.lineWidth = 2
      ctx.strokeStyle = i === selected ? 'white' : '#ffe957'
      ctx.strokeRect(xx + 1, yy + 1, size - 2, size - 2)
    }
  })
}
export function calendarView(c) {
  const canvas = $('heat'),
    slider = $('scrub')
  slider.oninput = () => {
    const n = +slider.value,
      day = c.cells[n]
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    paintGrid(ctx, c, 0, 0, 15, n)
    $('dayInfo').textContent =
      formatDay(day) +
      ', 2026  ·  ' +
      fmt(day.count) +
      ' contribution' +
      (day.count === 1 ? '' : 's') +
      (n === c.peak
        ? '  ·  Peak jump'
        : c.ramps.some((r) => r.day.i === n)
          ? '  ·  Ramp'
          : day.streak >= 3
            ? '  ·  ' + day.streak + ' day streak'
            : '')
  }
  const pick = (e) => {
    const b = canvas.getBoundingClientRect()
    slider.value =
      Math.floor(((e.clientX - b.left) * 53) / b.width) * 7 +
      Math.floor(((e.clientY - b.top) * 7) / b.height) -
      gridPosition(c.calendar, 0).row
    slider.oninput()
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pick(e)
  }
  canvas.onpointermove = (e) => {
    if (e.buttons) pick(e)
  }
  slider.oninput()
}
export const storage = {
  read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem('rush.' + key)) ?? fallback
    } catch {
      return fallback
    }
  },
  write(key, value) {
    try {
      localStorage.setItem('rush.' + key, JSON.stringify(value))
      return true
    } catch {
      return false
    }
  },
}
function save(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
async function qr(canvas, url) {
  await QRCode.toCanvas(canvas, url, {
    margin: 4,
    scale: 5,
    errorCorrectionLevel: url.length < 160 ? 'Q' : 'L',
    color: { dark: '#11072c' },
  })
}
async function postcard(run, url, still) {
  const c = run.course
  const card = document.createElement('canvas')
  card.width = 1440
  card.height = 900
  const p = card.getContext('2d'),
    sky = p.createLinearGradient(0, 0, 0, 900)
  sky.addColorStop(0, '#290e67')
  sky.addColorStop(0.42, '#f02d80')
  sky.addColorStop(0.59, '#29105e')
  sky.addColorStop(1, '#080521')
  p.fillStyle = sky
  p.fillRect(0, 0, 1440, 900)
  if (still) {
    const scale = Math.max(1440 / still.width, 900 / still.height)
    p.drawImage(
      still,
      (1440 - scale * still.width) / 2,
      (900 - scale * still.height) / 2,
      still.width * scale,
      still.height * scale,
    )
  } else {
    p.fillStyle = '#ffdc49'
    p.beginPath()
    p.arc(960, 320, 210, 0, Math.PI * 2)
    p.fill()
    for (let i = 0; i < 53; i++) {
      p.fillStyle = i % 2 ? '#190945' : '#361866'
      p.fillRect(i * 28, 440 - 240 * c.weeks[i].heat, 27, 400)
    }
  }
  const fade = p.createLinearGradient(0, 0, 1090, 0)
  fade.addColorStop(0, '#10092ef9')
  fade.addColorStop(1, '#0e082303')
  p.fillStyle = fade
  p.fillRect(0, 0, 1440, 900)
  p.fillStyle = '#0b0629ed'
  p.fillRect(0, 565, 1440, 335)
  const write = (msg, x, y, size, color = 'white', label = false) => {
    p.fillStyle = color
    p.font = label ? '700 ' + size + 'px Barlow' : 'italic 900 ' + size + 'px "Barlow Condensed"'
    p.fillText(msg, x, y, 945)
  }
  write('GIT DIVE    /    2026    /    ' + c.id, 63, 79, 28, '#7efffa', true)
  write('MIDNIGHT RUSH', 54, 208, 131, '#ffe652')
  write(profile(c), 65, 277, 44, 'white', true)
  write(fmt(run.score) + ' PTS', 53, 441, 151)
  write(
    run.endTime.toFixed(2) +
      ' s    /    ' +
      run.landed +
      ' TRICKS    /    ' +
      run.bonus +
      ' NEAR MISSES',
    65,
    508,
    31,
    '#92ffff',
    true,
  )
  write(
    fmt(c.stats.total) +
      ' contributions    ·    ' +
      c.stats.active +
      ' days    ·    ' +
      c.stats.longest +
      ' day streak',
    62,
    638,
    32,
    'white',
    true,
  )
  paintGrid(p, c, 63, 682, 18)
  write('BEAT MY GHOST', 63, 864, 42, '#ffe652')
  const code = document.createElement('canvas')
  await qr(code, url)
  p.fillStyle = 'white'
  p.fillRect(1041, 531, 346, 346)
  p.imageSmoothingEnabled = false
  p.drawImage(code, 1041, 531, 346, 346)
  const out = await new Promise((resolve) => card.toBlob(resolve))
  if (!out) throw Error()
  save(out, 'midnight-rush-' + c.id + '.png')
}
const networks = `<div class="share-list" role="group" aria-label="Share challenge">
  <a id="whatsapp">WhatsApp</a><a id="post-x">X</a><a id="telegram">Telegram</a>
  <a id="linkedin">LinkedIn</a><a id="mail">Email</a></div>`
function finishDetails(run, options) {
  const count = (n, noun) => fmt(n) + ' ' + noun + (n === 1 ? '' : 's')
  const year = run.course.stats
  const target = options.opponent?.result.score
  const diff = run.score - target
  const verdict =
    diff > 0
      ? 'Ghost beaten by ' + fmt(diff)
      : diff === 0
        ? 'Tie'
        : fmt(1 - diff) + ' more points to win'
  return (
    (target !== undefined
      ? '<p class="target">Target ' + fmt(target) + ' · ' + verdict + '</p>'
      : '') +
    stats([
      [run.endTime.toFixed(2) + 's', 'Finish'],
      [run.landed, 'Tricks'],
      [run.bonus, 'Near misses'],
    ]) +
    '<p class="race-detail">' +
    [count(run.jump, 'jump'), count(run.coins, 'ring'), count(run.impacts, 'impact')].join(' · ') +
    '</p><p class="race-detail">' +
    count(year.total, 'contribution') +
    ' · ' +
    count(year.active, 'day') +
    ' active · ' +
    year.longest +
    '-day streak</p>'
  )
}

export async function sharing(run, token, back, still, finish) {
  modal(
    finish ? fmt(run.score) + ' PTS' : 'Race my ghost',
    `
  <button id="back" aria-label="Back" title="Back">${icon('close')}</button>
  ${finish ? finishDetails(run, finish) : '<p>' + fmt(run.score) + ' points to beat</p>'}
  <p class="invite-line">Challenge a friend to race this ghost.</p>
  <input id="link-text" readonly placeholder="Preparing link…" aria-label="Challenge link">
  <div class="actions"><button class="primary" id="copy-link" disabled>${icon('link')}Copy link</button><button id="native-share" disabled>${icon('share')}Share…</button><button id="qr-toggle" disabled>${icon('qr')}QR code</button></div>
  <canvas id="qr" hidden aria-label="Scan to race"></canvas>
  ${networks}
  <button class="text-button" id="card" disabled>Save scorecard PNG</button>
  <button class="text-button" id="save-player">Save playable file</button>
  <p id="share-status" role="status"></p>
  <p class="note">Short links save a replay online. Anyone with the link can see the profile, daily counts, score and controls.</p>
  ${finish ? '<div class="race-links"><button class="text-button" id="again">Race again</button><button class="text-button" id="self">Race my ghost</button><button class="text-button" id="exit">Main menu</button></div>' : ''}`,
    profile(run.course) + ' / ' + run.course.id,
  )
  $('back').onclick = back
  if (finish) {
    $('again').onclick = finish.replay
    $('self').onclick = finish.ghost
    $('exit').onclick = finish.exit
  }
  $('native-share').hidden = typeof navigator.share !== 'function'
  $('save-player').hidden = location.protocol === 'file:'
  const notice = $('share-status')
  const field = $('link-text')
  const pending = shareLink(token)
  const text =
    'Can you beat ' +
    fmt(run.score) +
    ' points in Midnight Rush? Race the ghost on ' +
    (run.course.calendar.demo ? 'the demo course' : profile(run.course) + '’s 2026 GitHub course') +
    '.'
  $('save-player').onclick = async () => {
    notice.textContent = 'Packing the game…'
    try {
      const response = await fetch(base + 'rush-player.txt')
      const raw = await response.text()
      if (!response.ok || !raw.includes('data-race="RUSH_SNAPSHOT"')) throw Error()
      save(
        new Blob([raw.replace('data-race="RUSH_SNAPSHOT"', 'data-race="' + token + '"')], {
          type: 'text/html',
        }),
        'midnight-rush-' + run.course.id + '.html',
      )
      notice.textContent = 'Open the file in a WebGL 2 browser to play offline.'
    } catch {
      notice.textContent = 'Unable to download. Try Copy link.'
    }
  }
  const url = await pending
  if (!field.isConnected || !$('modal').open) return
  if (url.includes('#race=') && location.protocol !== 'file:')
    notice.textContent = 'Short links unavailable. This full link still works.'
  if (finish && !finish.saved)
    notice.textContent += ' Local storage full. Copy this link to keep the run.'
  for (const id of ['copy-link', 'card', 'qr-toggle', 'native-share']) $(id).disabled = false
  const body = encodeURIComponent(text + '\n' + url)
  $('copy-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url)
      notice.textContent = 'Challenge link copied!'
    } catch {
      if (!notice.isConnected) return
      $('link-text').focus()
      $('link-text').select()
      $('share-status').textContent = 'Link selected. Use Copy on your device.'
    }
  }
  const link = encodeURIComponent(url),
    msg = encodeURIComponent(text)
  for (const [id, href] of Object.entries({
    whatsapp: 'https://wa.me/?text=' + body,
    'post-x': 'https://twitter.com/intent/tweet?text=' + msg + '&url=' + link,
    mail: 'mailto:?subject=Midnight%20Rush%20challenge&body=' + body,
    telegram: 'https://t.me/share/url?url=' + link + '&text=' + msg,
    linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + link,
  })) {
    const a = $(id)
    a.href = href
    a.rel = 'noopener noreferrer'
    a.target = '_blank'
  }
  $('card').onclick = async () => {
    try {
      await postcard(run, url, still)
      notice.textContent = 'Scorecard saved.'
    } catch {
      notice.textContent = 'Could not save the scorecard. Try copying the link.'
    }
  }
  field.value = url
  field.onclick = () => field.select()
  $('native-share').onclick = async () => {
    try {
      await navigator.share({ title: 'Midnight Rush', text, url })
    } catch (e) {
      if (e.name !== 'AbortError') notice.textContent = 'Try Copy link instead.'
    }
  }
  $('qr-toggle').onclick = async () => {
    const el = $('qr')
    try {
      if (el.hidden) await qr(el, url)
      el.hidden = !el.hidden
      if (!el.hidden) el.scrollIntoView({ block: 'nearest' })
    } catch {
      notice.textContent = 'QR unavailable. Try Copy link.'
    }
  }
}
