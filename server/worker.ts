import { calendarResponse } from './github.ts'
import { pagesOrigin, racePath, replayResponse, type ReplayStore } from './replays.ts'

declare const CLASSIC_HTML: string
declare const GAME_HTML: string
type Bindings = {
  ASSETS?: { fetch: (request: Request) => Promise<Response> }
  REPLAYS?: ReplayStore
}
export default {
  async fetch(request: Request, env: Bindings) {
    const url = new URL(request.url)
    if (url.pathname === '/api/calendar' || url.pathname.startsWith('/api/replays')) {
      const allowed = request.headers.get('Origin') === pagesOrigin
      if (request.method === 'OPTIONS') {
        if (!allowed) return new Response(null, { status: 403 })
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': pagesOrigin,
            'Access-Control-Allow-Methods': 'GET, POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '3600',
            Vary: 'Origin',
          },
        })
      }
      const result =
        url.pathname === '/api/calendar'
          ? await calendarResponse(url, request.method)
          : await replayResponse(request, env.REPLAYS)
      result.headers.append('Vary', 'Origin')
      if (allowed) result.headers.set('Access-Control-Allow-Origin', pagesOrigin)
      return result
    }
    if (
      url.pathname === '/' ||
      racePath.test(url.pathname) ||
      url.pathname === '/index.html' ||
      url.pathname === '/classic' ||
      url.pathname === '/classic.html'
    ) {
      return new Response(url.pathname.startsWith('/classic') ? CLASSIC_HTML : GAME_HTML, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }
    if (env.ASSETS) return env.ASSETS.fetch(request)
    return new Response('Not found', { status: 404 })
  },
}
