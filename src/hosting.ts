// The Pages project hosts static files. The original deployment still runs
// the calendar reader and the shared, immutable replay store for both sites.
export const pages = import.meta.env.MODE === 'pages'
export const base = import.meta.env.BASE_URL
export const api = pages ? 'https://git-dive-arcade.autumnalfly4096.chatgpt.site/api/' : '/api/'
