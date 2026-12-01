import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Production builds are served from GitHub Pages at /animal-world/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/animal-world/' : '/',
  plugins: [react()],
}))
