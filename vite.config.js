import { defineConfig, loadEnv } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiKey = env.VITE_ANTHROPIC_KEY || ''

  return {
    plugins: [react()],
    // The Expo app in mobile/ has its own test setup.
    test: { exclude: [...configDefaults.exclude, 'mobile/**'] },
    server: {
      proxy: {
        '/api/ai': {
          target: 'https://api.anthropic.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/ai/, ''),
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
        },
        // Dev only: talks to Anthropic directly. Production goes through api/chat.js,
        // which checks the Firebase token. Strip that token so Anthropic never sees it.
        '/api/chat': {
          target: 'https://api.anthropic.com',
          changeOrigin: true,
          rewrite: () => '/v1/messages',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('authorization'))
          },
        },
      },
    },
  }
})
