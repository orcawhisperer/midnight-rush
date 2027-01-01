import { readFile } from 'node:fs/promises'
import { build } from 'vite'
const html = await readFile('dist/client/index.html', 'utf8')
const classic = await readFile('dist/client/classic.html', 'utf8')
await build({
  configFile: false,
  publicDir: false,
  define: { GAME_HTML: JSON.stringify(html), CLASSIC_HTML: JSON.stringify(classic) },
  build: {
    outDir: 'dist/server',
    target: 'es2022',
    lib: { entry: 'server/worker.ts', fileName: () => 'index.js', formats: ['es'] },
  },
})
