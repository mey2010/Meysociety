import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: funciona en GitHub Pages (subcarpeta) y en cualquier otro hosting estático
export default defineConfig({
  base: './',
  plugins: [react()],
})
