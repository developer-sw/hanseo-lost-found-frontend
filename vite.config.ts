import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['ENABLE_DEV_API_PROXY', 'DEV_API_PROXY_TARGET'])
  let proxy
  if (env.ENABLE_DEV_API_PROXY === 'true') {
    const backend = new URL(env.DEV_API_PROXY_TARGET?.trim() || 'http://localhost:8080')
    if (!['http:', 'https:'].includes(backend.protocol) || backend.username || backend.password
      || backend.pathname !== '/' || backend.search || backend.hash) {
      throw new Error('DEV_API_PROXY_TARGET에는 HTTP 또는 HTTPS 출처만 지정해 주세요.')
    }
    const upstream = {
      target: backend.origin,
      changeOrigin: true,
      headers: backend.protocol === 'https:' && backend.hostname.endsWith('.ngrok-free.dev')
        ? { 'ngrok-skip-browser-warning': 'true' } : undefined,
    }
    proxy = { '^/api(?:/|[?]|$)': upstream, '^/uploads(?:/|[?]|$)': upstream }
  }

  return {
    plugins: [react()],
    preview: { proxy: {} },
    server: {
      allowedHosts: [
        'implement-tableware-staunch.ngrok-free.dev',
      ],
      proxy,
    },
  }
})
