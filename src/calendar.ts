export type Day = { date: string; count: number; level: number }
export type Calendar = { name: string; days: Day[]; demo: boolean }

export function username(value: string) {
  const name = value
    .trim()
    .replace(/^@/, '')
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .replace(/\/$/, '')
  return /^(?!-)(?!.*--)[a-z\d-]{1,39}(?<!-)$/i.test(name) ? name : ''
}

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
export const formatDay = (day: Day) => shortDate.format(new Date(day.date))

export function demoCalendar(): Calendar {
  const random = randomStream(2026)
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10)
    const busy = Math.sin(i / 9) * 0.25 + 0.7
    const level = (i >= 210 && i < 225) || random() > busy ? 0 : 1 + Math.floor(random() * 4)
    return { date, level, count: level ? 1 + (level - 1) * 4 + Math.floor(random() * 4) : 0 }
  })
  return { name: 'Demo reef', demo: true, days }
}

// Keep the same weekday rows as GitHub when the first week is partial.
export function gridPosition(calendar: Calendar, index: number) {
  const cell = new Date(calendar.days[0].date).getUTCDay() + index
  return { column: Math.floor(cell / 7), row: cell % 7 }
}

export function calendarStats(days: Day[]) {
  let total = 0,
    active = 0,
    longest = 0,
    streak = 0
  let peak = days[0]
  for (const d of days) {
    total += d.count
    if (d.count) {
      active++
      longest = Math.max(++streak, longest)
    } else streak = 0
    if (d.count > peak.count) peak = d
  }
  return { total, active, longest, peak }
}
