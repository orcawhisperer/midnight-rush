import { prefix } from './replay.js'
import { api, base, pages } from '../src/hosting.ts'

const ids = new Map()
const writing = new Map()
const pattern = /^[A-Za-z0-9_-]{12}$/
export const shortPath = /^\/r\/([A-Za-z0-9_-]{12})\/?$/
export const shortHash = /^#r=([A-Za-z0-9_-]{12})$/
const offline = location.protocol === 'file:'
export class LinkError extends Error {}

export function fullLink(token) {
  const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname)
  const origin = (local ? import.meta.env.VITE_CHALLENGE_ORIGIN : null) || location.origin
  return (origin === 'null' ? '' : new URL(origin).origin + base) + prefix + token
}
export function knownLink(token) {
  if (offline) return fullLink(token)
  if (ids.has(token)) return location.origin + base + (pages ? '#r=' : 'r/') + ids.get(token)
}

// Only explicit sharing actions reach here. Collapse simultaneous requests and
// keep the original portable replay available if the service is unavailable.
export async function shareLink(token) {
  const known = knownLink(token)
  if (known) return known
  if (!writing.has(token)) {
    writing.set(
      token,
      publish(token).finally(() => writing.delete(token)),
    )
  }
  return writing.get(token)
}
async function publish(token) {
  try {
    const res = await fetch(api + 'replays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: token,
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) throw Error()
    const { id } = await res.json()
    if (typeof id !== 'string' || !pattern.test(id)) throw Error()
    ids.set(token, id)
    return knownLink(token)
  } catch {
    return fullLink(token)
  }
}

// Resolve only a code against this game's own store, never a user-supplied host.
export async function resolveLink(input) {
  const link = input.trim()
  if (link.includes(prefix) || link.startsWith('1.')) return link
  const url = new URL(link, location.href)
  const id = pattern.test(link)
    ? link
    : (shortHash.exec(url.hash)?.[1] ?? shortPath.exec(url.pathname)?.[1])
  if (!id) throw Error('Invalid link')
  if (offline) throw new LinkError('Open the short link in your browser while online.')
  let res
  try {
    res = await fetch(api + 'replays/' + id, { signal: AbortSignal.timeout(8000) })
    if (!res.ok && res.status !== 404) throw Error()
  } catch {
    throw new LinkError('Could not reach the race. Check your connection and try again.')
  }
  if (res.status === 404)
    throw new LinkError('This race was not found. Check the link or ask for a new one.')
  const { token } = await res.json()
  ids.set(token, id)
  return token
}
