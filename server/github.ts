import type { IncomingMessage, ServerResponse } from 'node:http'
import { username, type Day } from '../src/calendar.ts'

// GitHub renders the cells in weekday order. Tooltips supply exact counts,
// including thousands separators, and the cells supply relative intensity.
export function readCalendar(html: string): Day[] {
  const counts = new Map<string, number>()
  for (const [, id, count] of html.matchAll(
    /<tool-tip\b[^>]*\bfor="(contribution-day-[^"]+)"[^>]*>\s*(No|[\d,]+) contribution/gi,
  )) {
    counts.set(id, count === 'No' ? 0 : Number(count.replaceAll(',', '')))
  }
  const result = new Map<string, Day>()
  for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/gi)) {
    const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(cell)?.[1]
    const level = /data-level="([0-4])"/.exec(cell)?.[1]
    const id = /\bid="([^"]+)"/.exec(cell)?.[1]
    const count = counts.get(id ?? '')
    if (date && level !== undefined && count !== undefined && Number.isFinite(count)) {
      result.set(date, { date, level: Number(level), count })
    }
  }
  return Array.from(result.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-365)
}

const cache = new Map<string, { body: string; until: number }>()
export async function github(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== '/api/calendar') return next()
  const result = await calendarResponse(url, req.method)
  res.statusCode = result.status
  res.setHeader('Content-Type', 'application/json')
  res.end(await result.text())
}

export async function calendarResponse(url: URL, method: string | undefined) {
  const fail = (status: number, error: string) => Response.json({ error }, { status })
  const success = (body: string) =>
    new Response(body, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
    })
  const name = username(url.searchParams.get('user') ?? '').toLowerCase()
  if (method !== 'GET' || !name) return fail(400, 'Enter a GitHub username.')
  const year = url.searchParams.get('year')
  if (year !== null && year !== '2026') return fail(400, 'Only the 2026 season is available.')
  const key = name + (year ? ':2026' : '')
  const cached = cache.get(key)
  if (cached && cached.until > Date.now()) return success(cached.body)
  try {
    const response = await fetch(
      'https://github.com/users/' +
        name +
        '/contributions' +
        (year ? '?from=2026-01-01&to=2026-12-31' : ''),
      {
        headers: { 'Accept-Language': 'en-US', 'User-Agent': 'Git-Dive' },
        signal: AbortSignal.timeout(8500),
      },
    )
    if (response.status === 404) return fail(404, 'No GitHub profile found. Check the username.')
    if (!response.ok) return fail(503, 'GitHub is busy. Try again or play the demo.')
    const days = readCalendar(await response.text())
    if (
      days.length !== 365 ||
      (year &&
        days.some(
          (day, i) => day.date !== new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
        ))
    )
      return fail(502, 'Calendar unavailable. Try another profile or the demo.')
    const body = JSON.stringify(days)
    if (cache.size >= 100) cache.delete(cache.keys().next().value!)
    cache.set(key, { body, until: Date.now() + 15 * 60000 })
    return success(body)
  } catch {
    return fail(503, 'Couldn’t reach GitHub. Try again or play the demo.')
  }
}
