import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'ENABLE_DEV_API_PROXY')
  const backend = 'http://localhost:8080'
  const proxy = env.ENABLE_DEV_API_PROXY === 'true' ? {
    '^/api(?:/|[?]|$)': backend,
    '^/uploads(?:/|[?]|$)': backend,
  } : undefined

  return {
    plugins: [react()],
    server: {
      allowedHosts: [
        'implement-tableware-staunch.ngrok-free.dev',
      ],
      proxy,
    },
  }
})
