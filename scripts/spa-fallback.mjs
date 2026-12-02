// GitHub Pages no sabe que /barberia-leo es una página de la app.
// Copiamos index.html como 404.html para que cualquier enlace abra la app.
// La versión de Cuba (/cu/) tiene además su propia portada de verdad (cu/index.html), para que sus
// enlaces para compartir (/cu/?c=...) respondan bien y no con "404" (ver src/lib/start.ts). La de
// /int/ se queda para los enlaces de antes de que la internacional pasara a la raíz (llevan solos a ella).
import { copyFileSync, mkdirSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
mkdirSync('dist/int', { recursive: true })
copyFileSync('dist/index.html', 'dist/int/index.html')
mkdirSync('dist/cu', { recursive: true })
copyFileSync('dist/index.html', 'dist/cu/index.html')
console.log('404.html, cu/index.html e int/index.html creados')
