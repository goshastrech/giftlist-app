import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // На GitHub Pages сайт живёт в подпапке /<имя-репозитория>/ (задаётся при сборке)
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
})
