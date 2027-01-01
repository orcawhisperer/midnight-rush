import { formatDay } from './calendar.ts'
import { Race } from './race.ts'
import { surface } from './surface.ts'
import type { Dive } from './dive.ts'
import { drawChart } from './render.ts'
import { menuSea } from './sea.ts'

export async function savePostcard(game: Dive | Race, title: HTMLCanvasElement, sub: HTMLImageElement) {
  const reef = new Image()
  reef.src = document.documentElement.dataset.invite
    ? getComputedStyle(document.getElementById('app')!).backgroundImage.slice(5, -2)
    : import.meta.env.BASE_URL + 'art/reef.png'
  await Promise.all([reef.decode(), sub.decode(), document.fonts.ready])
  const card = document.createElement('canvas')
  card.width = 1600
  card.height = 900
  const c = card.getContext('2d')!
  const sea = document.createElement('canvas')
  sea.width = card.width
  sea.height = card.height
  menuSea(sea.getContext('2d')!, 1.2, sub)
  c.drawImage(reef, 0, 0, card.width, card.height)
  c.drawImage(sea, 0, 0)
  if (game instanceof Race) {
    surface(c, 1.2)
    c.fillStyle = '#091553cc'
    c.fillRect(420, 235, 760, 510)
  }
  c.imageSmoothingEnabled = false
  c.drawImage(title, 800 - title.width * 2, 104, title.width * 4, title.height * 4)

  c.textAlign = 'center'
  function line(text: string, y: number, size: number, color: string, width = 598) {
    c.font = size + 'px "Jersey 10",monospace'
    c.fillStyle = '#041747'
    c.fillText(text, 800, y + Math.ceil(size / 14), width)
    c.fillStyle = color
    c.fillText(text, 800, y, width)
  }
  const { calendar, dayIndex, score, status } = game
  line(calendar.demo ? calendar.name : '@' + calendar.name, 317, 56, '#c3ffff', 796)
  line(score + ' pts', 432, 124, '#ffde46')
  line(
    game instanceof Race
      ? game.rings + ' rings  ·  ' + game.jumps + ' wave jumps'
      : game.pearls + ' pearls  ·  ' + (dayIndex + 1) + ' days explored',
    494,
    42,
    '#fff'
  )
  const grid = document.createElement('canvas')
  grid.width = 265
  grid.height = 37
  drawChart(grid, calendar, dayIndex)
  c.fillStyle = '#071e51'
  c.fillRect(520, 536, 560, 104)
  c.drawImage(grid, 535, 552, 530, 74)
  const stamp =
    game instanceof Race
      ? 'Speedboat  ·  ' + game.time.toFixed(2) + ' s'
      : status === 'won'
        ? 'Kraken defeated!'
        : 'Reached ' + formatDay(game.day)
  line(stamp, 706, 48, '#a6ffdf')
  const link = document.createElement('a')
  link.download = 'git-dive-' + (calendar.demo ? 'demo' : calendar.name) + '-' + score + '.png'
  link.href = card.toDataURL('image/png')
  link.click()
}
