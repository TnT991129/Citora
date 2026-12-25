// Crea el proyecto de Android a partir de app.json. Uso: node generar.mjs <carpeta de salida>
// Necesita @bubblewrap/core (lo instala .github/workflows/android.yml).
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(join(process.cwd(), 'x.js'))
const { ConsoleLog, TwaGenerator, TwaManifest } = require('@bubblewrap/core')
const app = JSON.parse(readFileSync(new URL('./app.json', import.meta.url), 'utf8'))
const manifest = new TwaManifest(app)
const error = manifest.validate()
if (error) throw new Error(error)
await new TwaGenerator().createTwaProject(process.argv[2], manifest, new ConsoleLog('citora'))
