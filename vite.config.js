import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Serves /api/admin from api/admin.js during `npm run dev`, the same function
// Vercel deploys, so local and production behave the same.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      for (const [k, v] of Object.entries(env)) if (process.env[k] === undefined) process.env[k] = v
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/admin')) return next()
        try {
          const mod = await server.ssrLoadModule('/api/admin.js')
          await mod.default(req, res)
        } catch (e) {
          next(e)
        }
      })
    },
  }
}

// Port 5174 so it can run next to the main Catalog Calculator app (5173).
export default defineConfig(({ mode }) => ({
  plugins: [react(), localApi(loadEnv(mode, process.cwd(), ''))],
  server: { port: 5174, strictPort: true },
}))
