import { prefix } from './replay.js'
import { api, base, pages, shareBase } from '../src/hosting.ts'
import { codePattern, rushInvite, shortHash } from '../src/invitations.ts'

const ids = new Map()
const writing = new Map()
const offline = location.protocol === 'file:'
export class LinkError extends Error {}

export function fullLink(token) {
  return shareBase + prefix + token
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
    if (typeof id !== 'string' || !codePattern.test(id)) throw Error()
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
  const id = shortHash.exec(rushInvite(link) ?? '')?.[1]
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
