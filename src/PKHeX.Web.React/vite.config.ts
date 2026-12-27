import { join, resolve } from 'node:path'
import { defaultClientConditions, defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkhexEngine from '@pkhex-everywhere/engine/vite'

const host = resolve(import.meta.dirname, '../PKHeX.Everywhere.Engine.Host/bin')
const debugFramework = join(host, 'Debug/net10.0/wwwroot/_framework')
const publishedFramework = join(host, 'Release/net10.0/publish/wwwroot/_framework')
const sdk = resolve(import.meta.dirname, '../PKHeX.Everywhere.Engine.Sdk/packages')

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    pkhexEngine({ frameworkDir: command === 'serve' ? debugFramework : publishedFramework }),
  ],
  resolve: {
    preserveSymlinks: true,
    conditions: ['source', ...defaultClientConditions],
    alias: [
      { find: /^@pkhex-everywhere\/engine$/, replacement: join(sdk, 'engine/src/index.ts') },
      { find: /^@pkhex-everywhere\/engine\/internal$/, replacement: join(sdk, 'engine/src/internal.ts') },
      { find: /^@pkhex-everywhere\/react$/, replacement: join(sdk, 'react/src/index.ts') },
    ],
  },
  optimizeDeps: { exclude: ['@pkhex-everywhere/engine', '@pkhex-everywhere/react'], include: ['crypto-js'] },
  server: { port: 5173, strictPort: true, fs: { allow: [import.meta.dirname, sdk] } },
}))
