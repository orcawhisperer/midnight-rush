import { readFile } from 'node:fs/promises'
import { build } from 'vite'

// Build a single-file player from the same entry point and rules as the site.
// Leave a placeholder for the browser to fill locally with a validated invite.
export async function buildPlayer() {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      rolldownOptions: { input: 'classic.html' },
      write: false,
      assetsInlineLimit: 128000,
      modulePreload: false,
    },
  })
  if (Array.isArray(result) || !('output' in result)) throw Error('Expected one player bundle')
  const html = result.output.find((f) => f.fileName === 'classic.html')
  const css = result.output.find((f) => f.fileName.endsWith('.css'))
  const js = result.output.find((f) => f.type === 'chunk' && f.isEntry)
  if (html?.type !== 'asset' || css?.type !== 'asset' || js?.type !== 'chunk')
    throw Error('Incomplete player bundle')
  let script = js.code
  let styles = String(css.source)
  for (const path of [
    'art/reef.png',
    'art/ruins.png',
    'art/skipper.png',
    'art/kraken.png',
    'audio/rip-current.mp3',
  ]) {
    const bytes = await readFile('public/' + path)
    const src =
      'data:' +
      (path.endsWith('.png') ? 'image/png' : 'audio/mpeg') +
      ';base64,' +
      bytes.toString('base64')
    styles = styles.replaceAll('/' + path, src)
    // The postcard can reuse the background already embedded in the CSS.
    if (path !== 'art/reef.png') script = script.replaceAll('/' + path, src)
  }
  const credits = await Promise.all(
    ['jersey-10', 'space-grotesk', 'octicons', 'qrcode'].map((n) =>
      readFile('public/credits/' + n + '.txt', 'utf8'),
    ),
  )
  return String(html.source)
    .replace('<html lang="en"', '<html lang="en" data-invite="DIVE_TOKEN"')
    .replace(/<link\b[^>]*>/g, '')
    .replace(/<script\b[^>]*><\/script>/g, '')
    .replace('</head>', () => '<style>' + styles + '</style></head>')
    .replace(
      '</body>',
      () =>
        '<script type="module">' +
        script.replace(/<\/script/gi, '<\\/script') +
        '</script>\n<!-- ' +
        credits.join('\n').replaceAll('--', '—') +
        ' -->\n</body>',
    )
}

export async function buildRush() {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: { write: false, target: 'es2022', assetsInlineLimit: 6000000, modulePreload: false },
  })
  if (Array.isArray(result) || !('output' in result)) throw Error('Missing bundle')
  const html = result.output.find((f) => f.fileName === 'index.html')
  const css = result.output.find((f) => f.fileName.endsWith('.css'))
  const js = result.output.find((f) => f.type === 'chunk' && f.isEntry)
  if (
    html?.type !== 'asset' ||
    css?.type !== 'asset' ||
    js?.type !== 'chunk' ||
    !js.code.includes('data:audio/')
  )
    throw Error('Incomplete race bundle')
  const notices = await Promise.all(
    [
      'three',
      '@fontsource/barlow',
      '@fontsource/barlow-condensed',
      'qrcode',
      '@primer/octicons',
    ].map((p) =>
      readFile('node_modules/' + p + (p === 'qrcode' ? '/license' : '/LICENSE'), 'utf8'),
    ),
  )
  return String(html.source)
    .replace('<html lang="en"', '<html lang="en" data-race="RUSH_SNAPSHOT"')
    .replace(/<link\b[^>]*>/g, '')
    .replace(/<script\b[^>]*src=[^>]*><\/script>/g, '')
    .replace('</head>', () => '<style>' + css.source + '</style></head>')
    .replace(
      '</body>',
      () =>
        '<script type="module">' +
        js.code.replace(/<\/script/gi, '<\\/script') +
        '</script><!--' +
        notices.join('\n').replaceAll('--', '—') +
        '--></body>',
    )
}
