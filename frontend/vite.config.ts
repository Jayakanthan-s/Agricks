import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: [
      'recharts',
      'xlsx',
      'jspdf',
      'html2canvas',
      'lucide-react',
      '@tanstack/react-query',
      'axios',
      'react-router-dom',
      'react-hook-form'
    ]
  }
})
