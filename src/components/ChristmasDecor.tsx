import type { CSSProperties } from 'react'

// Adornos del tema «Navidad»: guirnalda con luces, nieve que cae y nieve en el suelo de la portada.
// Todo es dibujo (sin imágenes que descargar) y no se puede tocar. Con «reducir movimiento», quieto.

const BULBS = ['#fde047', '#4ade80', '#fff7ed', '#60a5fa', '#fb923c']
/** Cada copo: izquierda %, tamaño px, segundos en caer, retraso y altura si está quieto % */
const FLAKES: [number, number, number, number, number][] = [
  [4, 5, 11, 0, 30], [11, 3, 14, 6, 62], [18, 6, 10, 3, 18], [26, 4, 13, 9, 74], [33, 3, 15, 2, 42], [40, 5, 12, 7, 24], [47, 3, 14, 11, 84],
  [54, 6, 11, 5, 36], [61, 4, 13, 1, 66], [68, 3, 15, 8, 20], [75, 5, 10, 4, 52], [82, 4, 12, 10, 78], [89, 6, 13, 2, 34], [96, 3, 14, 7, 58],
]

export function ChristmasDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {FLAKES.map(([left, size, dur, delay, still]) => (
        <span key={left} className="xmas-flake" style={{ left: `${left}%`, width: size, height: size, '--still': `${still}%`, animationDuration: `${dur}s`, animationDelay: `-${delay}s` } as CSSProperties} />
      ))}
      {/* Guirnalda: se repite a lo ancho para que las luces no se estiren */}
      <svg className="absolute inset-x-0 top-0 h-9 w-full">
        <defs>
          <pattern id="xmas-garland" width="150" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 3Q75 27 150 3" fill="none" stroke="#14532d" strokeWidth="5" strokeLinecap="round" />
            <path d="M0 3Q75 27 150 3" fill="none" stroke="#22a35a" strokeWidth="5" strokeDasharray="1.5 3" />
            {BULBS.map((c, i) => {
              const u = (i + 0.5) / BULBS.length
              const y = 3 + 48 * u * (1 - u)
              return (
                <g key={c} className="xmas-bulb" style={{ animationDelay: `${i * -0.7}s` }}>
                  <circle cx={150 * u} cy={y + 8} r="8" fill={c} opacity="0.22" />
                  <rect x={150 * u - 1.8} y={y + 1} width="3.6" height="3.5" rx="1" fill="#052e16" />
                  <ellipse cx={150 * u} cy={y + 8.5} rx="3.3" ry="4.6" fill={c} />
                </g>
              )
            })}
          </pattern>
        </defs>
        <rect width="100%" height="36" fill="url(#xmas-garland)" />
      </svg>
      <svg className="absolute inset-x-0 bottom-0 h-6 w-full" viewBox="0 0 400 24" preserveAspectRatio="none">
        <path d="M0 14Q50 2 110 12T220 10T320 13T400 8V24H0Z" fill="#fff" opacity="0.45" />
        <path d="M0 19Q70 9 140 17T270 16T400 15V24H0Z" fill="#fff" opacity="0.92" />
      </svg>
    </div>
  )
}

/** Gorro sobre el logo (su caja tiene que ser "relative") */
export function ChristmasHat({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 64 48" className="pointer-events-none absolute z-10" style={{ width: size * 0.72, right: size * -0.2, top: size * -0.26, transform: 'rotate(16deg)' }}>
      <path d="M9 36C12 14 28 3 43 6c10 2 15 11 15 20l-6 1c-1-5-3-7-6-8 3 5 5 11 5 17Z" fill="#dc2626" />
      <path d="M43 6c10 2 15 11 15 20l-6 1c-1-5-3-7-6-8-2-4-5-8-9-10Z" fill="#991b1b" opacity="0.55" />
      <rect x="3" y="33" width="54" height="12" rx="6" fill="#fff" />
      <circle cx="55.5" cy="28" r="6" fill="#fff" />
    </svg>
  )
}
