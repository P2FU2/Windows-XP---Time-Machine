import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { audioProxyPlugin } from './server/audio-proxy.ts'
import { browseProxyPlugin } from './server/browse-proxy.ts'
import { downloadProxyPlugin } from './server/download-proxy.ts'
import { mediaProxyPlugin } from './server/media-proxy.ts'
import { reactOsProxyPlugin } from './server/reactos-proxy.ts'
import { mailProxyPlugin } from './server/mail-proxy.ts'
import { tourContentPlugin } from './server/tour-content.ts'
import { gexWineStaticPlugin } from './server/gex-wine-static.ts'

export default defineConfig({
  server: {
    host: true,
  },
  preview: {
    host: true,
  },
  plugins: [
    react(),
    gexWineStaticPlugin(),
    browseProxyPlugin(),
    audioProxyPlugin(),
    mediaProxyPlugin(),
    downloadProxyPlugin(),
    reactOsProxyPlugin(),
    mailProxyPlugin(),
    tourContentPlugin(),
    {
      name: 'itm-cross-origin-isolation',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
          res.setHeader('Cross-Origin-Resource-Policy', req.url?.startsWith('/itm-browse') ? 'cross-origin' : 'same-origin')
          next()
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
          res.setHeader('Cross-Origin-Resource-Policy', req.url?.startsWith('/itm-browse') ? 'cross-origin' : 'same-origin')
          next()
        })
      },
    },
    {
      name: 'itm-emulation-cors',
      configureServer(server) {
        const handle = (req: { url?: string; method?: string; headers: { origin?: string } }, res: { setHeader: (name: string, value: string) => void; statusCode: number; end: () => void }, next: () => void) => {
          if (req.url?.startsWith('/emulation/')) {
            const origin = typeof req.headers.origin === 'string' && req.headers.origin ? req.headers.origin : '*'
            res.setHeader('Access-Control-Allow-Origin', origin)
            if (origin !== '*') res.setHeader('Access-Control-Allow-Credentials', 'true')
            res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS')
            res.setHeader('Vary', 'Origin')
            if ((req.method || 'GET').toUpperCase() === 'OPTIONS') {
              res.statusCode = 204
              res.end()
              return
            }
          }
          next()
        }
        server.middlewares.use(handle)
        return () => {
          server.middlewares.use(handle)
        }
      },
    },
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: false,
  },
})
