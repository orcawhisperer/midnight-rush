import { openReplay } from './replay.js'

// Use the short ID as an index only. A name change or even one different
// calendar cell must never put a ghost on the wrong water.
async function candidate(course, token) {
  if (typeof token !== 'string') return null
  try {
    const replay = await openReplay(token)
    const a = course.calendar
    const b = replay.course.calendar
    if (
      a.demo !== b.demo ||
      a.name.toLowerCase() !== b.name.toLowerCase() ||
      a.days.some(({ count, level }, i) => count !== b.days[i].count || level !== b.days[i].level)
    )
      return null
    return { ...replay, personal: true }
  } catch {
    return null
  }
}

export function recent(storage) {
  const runs = storage.read('runs', [])
  return Array.isArray(runs) ? runs.slice(0, 50).filter((r) => typeof r?.token === 'string') : []
}

// Keep a separate record so a fast time survives the 50-entry log rolling over.
// Older logs contain scores only. Replay matching runs once to recover times.
export async function fastest(course, storage) {
  const key = 'best.' + course.id
  const existing = await candidate(course, storage.read(key, null))
  if (existing) return existing
  let best = null
  for (const entry of recent(storage)) {
    if (entry.id !== course.id) continue
    const data = await candidate(course, entry.token)
    if (data && (!best || data.result.endTime < best.result.endTime)) best = data
  }
  if (best) storage.write(key, best.token)
  return best
}

export async function saveFinish(run, token, name, storage) {
  const { course, endTime, score } = run
  const prior = await fastest(course, storage)
  const previous = prior?.result.endTime
  const record = previous === undefined || endTime < previous
  const kept = !record || storage.write('best.' + course.id, token)
  const entry = { name, id: course.id, score, endTime, token }
  const logged = storage.write('runs', [entry, ...recent(storage)].slice(0, 50))
  return { saved: logged && kept, previous, record }
}
