import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/mockserver': 'http://127.0.0.1:8000'
    }
  },
  optimizeDeps: {
    include: [
      'codemirror',
      '@codemirror/state',
      '@codemirror/view',
      '@codemirror/lang-json',
      '@codemirror/theme-one-dark',
      '@codemirror/commands',
      '@codemirror/language',
      '@codemirror/autocomplete',
      '@codemirror/search',
      '@codemirror/lint',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'codemirror': [
            'codemirror',
            '@codemirror/lang-json',
            '@codemirror/theme-one-dark',
            '@codemirror/state',
            '@codemirror/view',
            '@codemirror/commands',
            '@codemirror/language',
            '@codemirror/autocomplete',
            '@codemirror/search',
            '@codemirror/lint',
          ],
          'vendor': [
            'react',
            'react-dom',
            'react-router-dom',
            'axios',
            'lucide-react',
          ],
        },
      },
    },
  },
})
