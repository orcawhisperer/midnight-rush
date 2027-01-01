import { mkdir, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { racePath, replayResponse, type ReplayStore } from './replays.ts'

const root = 'node_modules/.cache/git-dive/'
const local: ReplayStore = {
  async get(key) {
    try {
      const value = await readFile(root + key, 'utf8')
      return { text: async () => value }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw e
    }
  },
  async put(key, value) {
    await mkdir(root + 'races', { recursive: true })
    try {
      await writeFile(root + key, value, { flag: 'wx' })
      return true
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'EEXIST') return null
      throw e
    }
  },
}

export async function localReplays(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (racePath.test(url.pathname)) req.url = '/index.html'
  if (url.pathname === '/classic' || url.pathname === '/classic/')
    req.url = '/classic.html' + url.search
  if (!url.pathname.startsWith('/api/replays')) return next()
  const init: RequestInit & { duplex: 'half' } = {
    method: req.method,
    duplex: 'half',
    headers: new Headers(req.headers as Record<string, string>),
    body: req.method === 'POST' ? (Readable.toWeb(req) as ReadableStream<Uint8Array>) : undefined,
  }
  const response = await replayResponse(new Request(url, init), local)
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  res.end(await response.text())
}
