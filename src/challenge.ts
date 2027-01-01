import { username, type Calendar } from './calendar.ts'

export type Vehicle = 'boat' | 'sub'
export type Challenge = { calendar: Calendar; score: number; vehicle: Vehicle }
export const challengePrefix = '#challenge='
const dayMs = 86400000
const maxCount = 1_000_000
const maxScore = 100_000

// Keep the snapshot in the URL fragment. No server lookup or current-day
// calendar can change the encounter. This is a friendly, unverified score.
// A small checksum catches cut-off links and accidental changes in transit.
function check(text: string) {
  let sum = 1,
    total = 0
  for (const c of text) {
    sum = (sum + c.charCodeAt(0)) % 65521
    total = (total + sum) % 65521
  }
  return (total * 65536 + sum).toString(36)
}

function valid(value: number, max: number) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max
}

function iso(ms: number) {
  return new Date(ms).toISOString().slice(0, 10)
}

// Most counts + levels fit in a single byte. High-count days use up to
// four bytes. Packing the exact level avoids re-calculating GitHub's colors.
export function packChallenge({ calendar, score, vehicle }: Challenge): string {
  const { days, name, demo } = calendar
  if (!valid(score, maxScore) || days.length !== 365 || (!demo && (!name || username(name) !== name)))
    throw Error('Invalid challenge')
  const start = Date.parse(days[0].date)
  if (!valid(start / dayMs, 100000)) throw Error('Invalid date')
  const bytes: number[] = []
  for (const [i, d] of days.entries()) {
    if (d.date !== iso(start + i * dayMs) || !valid(d.count, maxCount) || !valid(d.level, 4))
      throw Error('Invalid calendar')
    let n = d.count * 5 + d.level
    while (n >= 128) {
      bytes.push((n % 128) + 128)
      n = Math.floor(n / 128)
    }
    bytes.push(n)
  }
  const data = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  const payload = [vehicle === 'boat' ? '1b' : '1', demo ? '_' : name, score, start / dayMs, data].join(
    '.'
  )
  return payload + '.' + check(payload)
}

export function unpackChallenge(token: string): Challenge | null {
  if (typeof token !== 'string' || token.length > 2100) return null
  const fields = token.split('.')
  if (fields.length !== 6) return null
  const [version, handle, points, epoch, data, checksum] = fields
  const demo = handle === '_'
  const score = Number(points),
    first = Number(epoch)
  if (
    (version !== '1' && version !== '1b') ||
    !handle ||
    (!demo && username(handle) !== handle) ||
    !valid(score, maxScore) ||
    !valid(first, 100000) ||
    !/^\d+$/.test(epoch) ||
    !/^\d+$/.test(points) ||
    !/^[A-Za-z0-9_-]+$/.test(data) ||
    check(fields.slice(0, 5).join('.')) !== checksum
  )
    return null
  try {
    const bytes = atob(data.replaceAll('-', '+').replaceAll('_', '/'))
    let offset = 0
    const days = []
    for (let i = 0; i < 365; i++) {
      let n = 0,
        shift = 0
      while (true) {
        if (offset >= bytes.length || shift > 21) return null
        const byte = bytes.charCodeAt(offset++)
        n += (byte % 128) * 2 ** shift
        if (byte < 128) break
        shift += 7
      }
      const count = Math.floor(n / 5)
      if (!valid(count, maxCount)) return null
      days.push({ date: iso((first + i) * dayMs), count, level: n % 5 })
    }
    if (offset !== bytes.length) return null
    return {
      score,
      vehicle: version === '1b' ? 'boat' : 'sub',
      calendar: { demo, name: demo ? 'Demo reef' : handle, days },
    }
  } catch {
    return null
  }
}

export function challengeFromText(text: string) {
  const input = text.trim()
  const start = input.lastIndexOf(challengePrefix)
  return unpackChallenge(start < 0 ? input : input.slice(start + challengePrefix.length))
}

export function compareScore(actual: number, target: number) {
  if (actual > target)
    return {
      heading: 'Challenge won!',
      detail: 'You beat the target by ' + formatPoints(actual - target),
    }
  if (actual === target) return { heading: 'It’s a tie!', detail: 'One more point wins the challenge.' }
  return {
    heading: 'Try again!',
    detail: 'You needed ' + formatPoints(target + 1 - actual) + ' to win.',
  }
}
export function formatPoints(n: number) {
  return n.toLocaleString('en-US') + (n === 1 ? ' point' : ' points')
}
