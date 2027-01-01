// The Pages project hosts static files. The original deployment still runs
// the calendar reader and the shared, immutable replay store for both sites.
export const pages = import.meta.env.MODE === 'pages'
export const base = import.meta.env.BASE_URL
export const api = pages ? 'https://git-dive-arcade.autumnalfly4096.chatgpt.site/api/' : '/api/'

// Keep the project path on static hosts, including links shared from a
// downloaded player with a configured public destination.
export const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0', ''].includes(location.hostname)
const hosted = local && import.meta.env.VITE_CHALLENGE_ORIGIN
export const shareBase = hosted
  ? new URL(hosted.replace(/\/?$/, '/')).href
  : location.protocol === 'file:'
    ? ''
    : new URL(base, location.origin).href
