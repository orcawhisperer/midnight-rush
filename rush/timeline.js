// Every cross-section displays the seven dates in the current GitHub
// column. Missing weekdays in the first and last weeks have no tile.
export function weekSlice(course, column) {
  const first = column * 7 - course.offset
  return Array.from({ length: 7 }, (_, row) => course.cells[first + row] ?? null)
}

// Trace the purple route through the real green boost rings. Keep the
// approach to each ramp free of forks, including the last day of a streak.
export function streakPath(course) {
  const points = new Map()
  const rings = course.rings.filter((r) => r.chain)
  for (const [i, ring] of rings.entries()) {
    const { day, x } = ring
    const from = course.cells[day - 1]
    const to = course.cells[day + 1]
    const last = rings[i - 1]
    const join = last && last.day === day - 2 && course.cells[day].streak > 3
    if (join) {
      points.set(from.i, (last.x + x) * 0.5)
    } else if (from) points.set(from.i, 0)
    points.set(day, x)
    if (to) points.set(to.i, 0)
  }
  return points
}
