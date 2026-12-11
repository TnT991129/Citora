import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  root: '/home/user/Citora',
  base: './',
  plugins: [react()],
  resolve: { alias: [{ find: /^(\.\.?\/)+(lib\/)?supabase$/, replacement: '/home/user/Citora/src/preview-supabase.ts' }] },
  build: { target: 'es2019', outDir: '/tmp/claude-0/s/921718232991/scratchpad/preview-dist', emptyOutDir: true, rollupOptions: { input: '/home/user/Citora/preview.html' } },
})
