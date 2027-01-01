// Eleven-row block letters. Draw at 2x so the bevel can be half a block.
const glyphs = {
  G: [
    '011111110',
    '111111111',
    '111111111',
    '111000000',
    '111000000',
    '111011111',
    '111011111',
    '111000111',
    '111111111',
    '111111111',
    '011111110',
  ],
  I: ['11111', '11111', '01110', '01110', '01110', '01110', '01110', '01110', '01110', '11111', '11111'],
  T: [
    '111111111',
    '111111111',
    '111111111',
    '000111000',
    '000111000',
    '000111000',
    '000111000',
    '000111000',
    '000111000',
    '000111000',
    '000111000',
  ],
  D: [
    '111111100',
    '111111110',
    '111111111',
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '111111111',
    '111111110',
    '111111100',
  ],
  V: [
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '111000111',
    '011101110',
    '011111110',
    '001111100',
    '001111100',
  ],
  E: [
    '11111111',
    '11111111',
    '11111111',
    '11100000',
    '11111110',
    '11111110',
    '11111110',
    '11100000',
    '11111111',
    '11111111',
    '11111111',
  ],
}

export function drawTitle(canvas: HTMLCanvasElement) {
  const pixels: [number, number][] = []
  let x = 4
  for (const letter of 'GIT DIVE') {
    if (letter === ' ') {
      x += 6
      continue
    }
    const glyph = glyphs[letter as keyof typeof glyphs]
    glyph.forEach((row, j) =>
      [...row].forEach((bit, i) => {
        if (bit === '1') pixels.push([x + 2 * i, 4 + j * 2])
      })
    )
    x += glyph[0].length * 2 + 2
  }
  canvas.width = x + 2
  canvas.height = 36
  const ctx = canvas.getContext('2d')!
  function layer(color: string | CanvasGradient, depth: number, edge = 0) {
    ctx.fillStyle = color
    for (const [x, y] of pixels) {
      if (edge > 0) {
        ctx.fillRect(x - edge, y + depth - edge + 1, 2 + 2 * edge, 2 * edge)
        ctx.fillRect(x - edge + 1, y + depth - edge, 2 * edge, 2 + 2 * edge)
      } else ctx.fillRect(x, y + depth, 2, 2)
    }
  }
  function bands(colors: [number, string][]) {
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height)
    colors.forEach(([pos, color], i) => {
      g.addColorStop(pos / canvas.height, color)
      g.addColorStop((colors[i + 1]?.[0] ?? canvas.height) / canvas.height, color)
    })
    return g
  }
  layer('#063980', 6, 4)
  layer('#061948', 5, 4)
  layer('#061948', 0, 4)
  layer('#123a86', 3, 2)
  layer('#061948', 0, 2)
  layer('#147bc4', 4)
  layer('#1fb3e0', 3)
  layer('#75eeff', 2)
  layer(
    bands([
      [0, '#ffffff'],
      [15, '#ebfcff'],
      [19, '#d3f9ff'],
      [23, '#b0f8ff'],
    ]),
    0
  )
}
