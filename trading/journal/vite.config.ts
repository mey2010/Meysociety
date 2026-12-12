import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: funciona en GitHub Pages (subcarpeta) y en cualquier otro hosting estático
export default defineConfig({
  base: './',
  plugins: [react()],
  // versión visible en la app (fecha y hora de compilación, UTC) para saber qué versión se está usando
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
})
