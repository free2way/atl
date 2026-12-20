import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { courseRoute, sessionRoute } from './server/routes.ts'

function localApi(env: NodeJS.ProcessEnv): Plugin {
  const mount: NonNullable<Plugin['configureServer']> = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
      const handler = url.pathname === '/api/session' ? sessionRoute : url.pathname === '/api/course' ? courseRoute : null
      if (!handler) return next()
      try {
        const method = req.method ?? 'GET'
        const chunks: Buffer[] = []
        let size = 0
        for await (const chunk of req as AsyncIterable<Buffer>) {
          size += chunk.length
          if (size > 4096) {
            res.writeHead(413).end()
            return
          }
          chunks.push(chunk)
        }
        const headers = new Headers()
        for (const [name, value] of Object.entries(req.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
        }
        const body = method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks).toString('utf8')
        const response = await handler(new Request(url, { method, headers, body }), env)
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      } catch (error) {
        console.error('ATL API request failed', error)
        res.writeHead(500, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{"error":"服务暂时不可用。"}')
      }
    })
  }
  return { name: 'atl-local-api', configureServer: mount, configurePreviewServer: mount }
}

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), localApi(loadEnv(mode, process.cwd(), 'ATL_'))],
}))
