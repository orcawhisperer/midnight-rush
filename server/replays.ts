import { openReplay } from '../rush/replay.js'

// The bucket holds immutable replay files. There is no public file listing,
// and clients can neither choose an object name nor supply a destination URL.
export type ReplayStore = {
  get(key: string): Promise<{ text(): Promise<string> } | null>
  put(
    key: string,
    value: string,
    options: { onlyIf: { etagDoesNotMatch: string } },
  ): Promise<unknown>
}
const path = '/api/replays'
export const pagesOrigin = 'https://orcawhisperer.github.io'
const maxSize = 5402
export const racePath = /^\/r\/([A-Za-z0-9_-]{12})\/?$/

async function tokenFrom(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let token = ''
  let size = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) return token
    size += chunk.value.length
    if (size > maxSize) {
      await reader.cancel()
      return ''
    }
    token += decoder.decode(chunk.value)
  }
}

async function replayId(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return btoa(String.fromCharCode(...new Uint8Array(digest, 0, 9)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
}

export async function replayResponse(request: Request, store?: ReplayStore): Promise<Response> {
  const url = new URL(request.url)
  const error = (status: number) =>
    Response.json(
      { error: 'Replay unavailable' },
      {
        status,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  if (!store) return error(503)
  try {
    if (request.method === 'GET') {
      const id = /^\/api\/replays\/([A-Za-z0-9_-]{12})$/.exec(url.pathname)?.[1]
      if (!id) return error(404)
      const file = await store.get('races/' + id)
      if (!file) return error(404)
      return Response.json(
        { token: await file.text() },
        {
          headers: { 'Cache-Control': 'private, max-age=86400, immutable' },
        },
      )
    }
    if (url.pathname !== path || request.method !== 'POST') return error(405)
    if (request.headers.get('content-type') !== 'application/octet-stream') return error(415)
    if (
      request.headers.get('sec-fetch-site') === 'cross-site' &&
      request.headers.get('origin') !== pagesOrigin
    )
      return error(403)
    if (Number(request.headers.get('content-length')) > maxSize) return error(413)
    const token = await tokenFrom(request)
    if (!/^1\.[A-Za-z0-9_-]{8,5400}$/.test(token)) return error(400)
    const id = await replayId(token)
    const key = 'races/' + id
    const existing = await store.get(key)
    if (existing) return (await existing.text()) === token ? Response.json({ id }) : error(409)
    // Reconstruct the race with the very same bounded decoder as the game.
    try {
      await openReplay(token)
    } catch {
      return error(400)
    }
    const written = await store.put(key, token, { onlyIf: { etagDoesNotMatch: '*' } })
    if (!written && (await (await store.get(key))?.text()) !== token) return error(409)
    return Response.json({ id }, { status: 201 })
  } catch {
    return error(503)
  }
}
