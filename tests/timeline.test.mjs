import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoCalendar, gridPosition } from '../src/calendar.ts'
import { makeCourse, route } from '../rush/course.js'
import { streakPath, weekSlice } from '../rush/timeline.js'

test('the grid, water, gates and running total agree on all 365 days', () => {
  const c = route
  const weeks = Array.from({ length: 53 }, (_, column) => weekSlice(c, column))
  assert.deepEqual(weeks.flat().filter(Boolean), c.cells)
  assert.equal(weeks[0].filter(Boolean).length, 3)
  assert.equal(weeks.at(-1).filter(Boolean).length, 5)
  let total = 0
  const sums = Array(12).fill(0)
  for (const day of c.cells) {
    const { row, column } = gridPosition(c.calendar, day.i)
    assert.equal(day.row, row)
    assert.equal(day.column, column)
    assert.equal(weeks[column][row], day)
    sums[day.month] += c.calendar.days[day.i].count
    total += day.count
    assert.equal(day.seen, total)
  }
  assert.deepEqual(sums, c.monthly)
  assert.equal(total, c.stats.total)
})

test('every illuminated branch touches real streak rings and returns to the center', () => {
  const empty = demoCalendar()
  const full = demoCalendar()
  for (const day of empty.days) Object.assign(day, { level: 0, count: 0 })
  for (const day of full.days) Object.assign(day, { level: 4, count: 67 })
  assert.equal(streakPath(makeCourse(empty)).size, 0)
  for (const c of [route, makeCourse(full)]) {
    const path = streakPath(c)
    const rings = c.rings.filter((r) => r.chain)
    assert.ok(rings.length > 0)
    for (const r of rings) {
      assert.equal(path.get(r.day), r.x)
      assert.ok(c.cells[r.day].streak >= 3)
    }
    for (const [i, x] of path) {
      assert.ok(i >= 0 && i < 365 && Math.abs(x) <= 10.15)
      if (x) assert.ok(path.has(i - 1) && path.has(i + 1))
    }
    for (const ramp of c.ramps) {
      for (let i = ramp.day.i - 4; i <= ramp.day.i; i++) assert.ok(!path.get(i))
    }
  }
})
