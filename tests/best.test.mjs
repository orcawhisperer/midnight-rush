import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fastest, saveFinish } from '../rush/best.js'
import { makeCourse, practice, route, Run } from '../rush/course.js'
import { pack } from '../rush/replay.js'

function memory() {
  const store = new Map()
  return {
    read: (key, fallback) => store.get(key) ?? fallback,
    write: (key, value) => !!store.set(key, value),
  }
}

const fast = new Run(route)
while (fast.endTime === null) fast.step({ boost: true })
const high = practice(route)
const fastToken = await pack(fast)
const highToken = await pack(high)

test('fastest ghost is independent of score, recency and the 50-run limit', async () => {
  const storage = memory()
  assert.ok(high.score > fast.score && high.endTime > fast.endTime)
  assert.equal(await fastest(route, storage), null)
  const save = (r, t) => saveFinish(r, t, 'Demo year', storage)
  assert.ok((await save(high, highToken)).record)
  assert.ok((await save(fast, fastToken)).record)
  assert.equal((await save(high, highToken)).record, false)
  assert.equal((await save(fast, fastToken)).record, false)
  storage.write('runs', [])
  const best = await fastest(route, storage)
  assert.equal(best.personal, true)
  assert.equal(best.token, fastToken)
})

test('legacy log migration verifies dates, activity and timing from actual inputs', async () => {
  const storage = memory()
  storage.write(
    'runs',
    ['damaged', highToken, fastToken].map((token) => ({ id: route.id, token })),
  )
  assert.equal((await fastest(route, storage)).token, fastToken)
  const calendar = structuredClone(route.calendar)
  calendar.days[110].count++
  assert.equal(await fastest({ ...makeCourse(calendar), id: route.id }, storage), null)
  assert.equal(
    await fastest({ ...route, calendar: { ...route.calendar, demo: false } }, storage),
    null,
  )
  storage.write('best.' + route.id, 'broken')
  assert.equal((await fastest(route, storage)).token, fastToken)
})
