import QRCode from 'qrcode'
import { challengePrefix, formatPoints, type Challenge } from './challenge.ts'
import { icon } from './icons.ts'
import { savePlayer } from './portable.ts'

export function reefName(c: Challenge['calendar']) {
  return c.demo ? 'Demo reef' : '@' + c.name
}

export function dates(c: Challenge['calendar']) {
  const format = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return format.format(new Date(c.days[0].date)) + ' – ' + format.format(new Date(c.days.at(-1)!.date))
}

export function shareURL(token: string) {
  const here = new URL(location.href)
  const file = here.protocol === 'file:'
  const local = file || ['127.0.0.1', 'localhost', '[::1]', '0.0.0.0'].includes(here.hostname)
  const publicOrigin = import.meta.env.VITE_CHALLENGE_ORIGIN
  const url = local && publicOrigin ? new URL(publicOrigin) : here
  url.search = ''
  url.hash = challengePrefix + token
  const offline = file && url === here
  return { url: offline ? url.hash : url.href, local: url === here && local, offline }
}

// Only user actions may open a share destination. Fall back to a selected
// read-only URL if a browser or permission setting blocks clipboard writing.
export function shareControls(challenge: Challenge, token: string) {
  const { score, calendar } = challenge
  const { url, local, offline } = shareURL(token)
  const mode = challenge.vehicle === 'boat' ? 'speedboat race' : 'dive'
  const text =
    'I scored ' +
    formatPoints(score) +
    ' in a Git Dive ' +
    mode +
    ' through ' +
    (calendar.demo ? 'the demo year' : reefName(calendar) + '’s GitHub year') +
    '. Can you beat me?'
  const wrapper = document.createElement('div')
  wrapper.className = 'share-controls'
  wrapper.innerHTML = `
    <input id="link-text" readonly aria-label="Challenge link" spellcheck="false"/>
    <button id="copy-link" class="primary cut">${icon('link')}Copy link</button>
    <div class="share-list">
      <button id="native-share">${icon('share')}Share…</button>
      <button id="qr-toggle" aria-expanded="false">${icon('qr')}QR code</button>
      <a id="whatsapp" target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a id="post-x" target="_blank" rel="noopener noreferrer">Post on X</a>
      <a id="mail">Email</a>
    </div>
    <canvas id="qr" aria-label="Challenge QR code" hidden></canvas>
    <button id="save-player" class="text-button">Save playable file</button>
    <p id="share-status" role="status"></p>
    <p class="disclosure">${local ? 'Local game. Send the playable file, or paste the link into Challenges on another copy of Git Dive. ' : ''}Anyone with the link can see this score and the 365 daily counts.</p>
  `
  const get = <T extends HTMLElement = HTMLElement>(id: string) => wrapper.querySelector<T>('#' + id)!
  const field = get<HTMLInputElement>('link-text')
  const status = get('share-status')
  if (offline) {
    get('copy-link').innerHTML = icon('link') + 'Copy code'
    wrapper.querySelector<HTMLElement>('.share-list')!.hidden = true
  }
  get('save-player').hidden = location.protocol === 'file:'
  get<HTMLButtonElement>('save-player').onclick = async () => {
    const save = get<HTMLButtonElement>('save-player')
    save.disabled = true
    status.textContent = 'Packing the game…'
    try {
      await savePlayer(token)
      status.textContent = 'Send the HTML file. Open it in a desktop browser to play.'
    } catch {
      status.textContent = 'Couldn’t save the file. Try copying the link.'
    } finally {
      save.disabled = false
    }
  }
  field.value = url
  field.onclick = () => field.select()
  get('copy-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url)
      status.textContent = 'Challenge link copied!'
    } catch {
      field.focus()
      field.select()
      status.textContent = 'Link selected. Use Copy on your device.'
    }
  }
  const native = get('native-share')
  native.hidden = typeof navigator.share !== 'function'
  native.onclick = async () => {
    try {
      await navigator.share({ title: 'Git Dive challenge', text, url })
      status.textContent = 'Challenge shared!'
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        status.textContent = 'Sharing unavailable. Copy the link instead.'
    }
  }
  const full = encodeURIComponent(text + '\n' + url)
  get<HTMLAnchorElement>('whatsapp').href = 'https://wa.me/?text=' + full
  get<HTMLAnchorElement>('post-x').href =
    'https://twitter.com/intent/tweet?text=' +
    encodeURIComponent(text) +
    '&url=' +
    encodeURIComponent(url)
  get<HTMLAnchorElement>('mail').href = 'mailto:?subject=Git%20Dive%20challenge&body=' + full
  const qr = get<HTMLCanvasElement>('qr')
  const toggle = get('qr-toggle')
  toggle.onclick = async () => {
    try {
      if (qr.hidden)
        await QRCode.toCanvas(qr, url, {
          margin: 4,
          errorCorrectionLevel: 'L',
          scale: 5,
          color: { dark: '#021537' },
        })
      qr.hidden = !qr.hidden
      toggle.setAttribute('aria-expanded', String(!qr.hidden))
      if (!qr.hidden) qr.scrollIntoView({ block: 'nearest' })
    } catch {
      status.textContent = 'QR code unavailable. Copy the link instead.'
    }
  }
  return wrapper
}
