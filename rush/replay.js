import { packChallenge, unpackChallenge } from '../src/challenge.ts'
import { makeCourse, Run } from './course.js'

export const prefix = '#race='
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const decode = (str) =>
  Uint8Array.from(atob(str.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
async function transform(bytes, zip) {
  const codec = zip ? new CompressionStream('deflate') : new DecompressionStream('deflate')
  const reader = new Blob([bytes]).stream().pipeThrough(codec).getReader()
  const out = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (out.length + value.length > 4400) {
      await reader.cancel()
      throw Error('Oversized replay')
    }
    out.push(...value)
  }
  return new Uint8Array(out)
}
// A replay is the full dated calendar followed by the actual input bytes.
// The score is computed from the run, never accepted from a share URL.
export async function pack(run) {
  if (run.endTime === null) throw Error('Unfinished race')
  const data = packChallenge({ calendar: run.course.calendar, score: 0, vehicle: 'boat' })
  const raw = new Uint8Array([...new TextEncoder().encode(data), 0, ...run.record])
  return '1.' + encode(await transform(raw, true))
}
export async function openReplay(link) {
  const token = link.trim().split(prefix).at(-1)
  if (!/^1\.[A-Za-z0-9_-]{8,5400}$/.test(token)) throw Error('Invalid link')
  const bytes = await transform(decode(token.slice(2)), false)
  const sep = bytes.indexOf(0)
  if (sep <= 0) throw Error('Missing calendar')
  const data = unpackChallenge(new TextDecoder().decode(bytes.slice(0, sep)))
  if (!data || data.vehicle !== 'boat' || data.score !== 0) throw Error('Invalid snapshot')
  const course = makeCourse(data.calendar)
  const tape = bytes.slice(sep + 1)
  const result = new Run(course, tape).advance(130)
  if (!result.endTime || result.record.length !== tape.length) throw Error('Incomplete race')
  return { course, tape, result, token }
}
