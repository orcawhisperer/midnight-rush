import { defineConfig } from 'vite'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { github } from './server/github.ts'
import { localReplays } from './server/localReplays.ts'
import { buildRush, buildPlayer } from './server/portable.ts'

export default defineConfig({
  preview: { port: 5173 },
  build: {
    outDir: 'dist/client',
    target: 'es2022',
    rolldownOptions: { input: ['index.html', 'classic.html'] },
  },
  plugins: [
    {
      name: 'git-dive',
      configureServer(server) {
        server.middlewares.use(localReplays)
        server.middlewares.use(github)
        server.middlewares.use('/rush-player.txt', async (_req, res, next) => {
          try {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end(await buildRush())
          } catch (error) {
            next(error)
          }
        })
        server.middlewares.use('/challenge-player.txt', async (_req, res, next) => {
          try {
            const template = await buildPlayer()
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end(template)
          } catch (error) {
            next(error)
          }
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use(localReplays)
        server.middlewares.use(github)
      },
      async writeBundle(options) {
        if (!options.dir) return
        const dir = options.dir
        await writeFile(dir + '/rush-player.txt', await buildRush())
        await writeFile(dir + '/challenge-player.txt', await buildPlayer())
        // Static Pages has no app router to serve a trailing slash bookmark.
        if (this.environment.config.mode === 'pages') {
          await mkdir(dir + '/classic', { recursive: true })
          await copyFile(dir + '/classic.html', dir + '/classic/index.html')
        }
      },
    },
  ],
})
