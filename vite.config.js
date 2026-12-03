import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Two builds from one source:
//   vite build             one self-contained page for the claude.ai artifact
//   vite build --mode web  the family web app on Vercel, talking to Supabase
function webHead() {
  return {
    name: 'web-head',
    transformIndexHtml(html) {
      return html.replace('</head>', [
        '<link rel="manifest" href="/manifest.webmanifest">',
        '<meta name="theme-color" content="#9b59b6">',
        '<meta name="robots" content="noindex, nofollow">',
        '<meta name="mobile-web-app-capable" content="yes">',
        '<link rel="icon" type="image/png" href="/icon-192.png">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '</head>',
      ].join('\n'))
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), viteSingleFile(), mode === 'web' ? webHead() : null].filter(Boolean),
  base: mode === 'web' ? '/' : './',
  publicDir: mode === 'web' ? 'public' : false,
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 2000 },
}))
