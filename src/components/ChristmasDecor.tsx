import type { CSSProperties } from 'react'

// Adornos del tema «Navidad»: Papá Noel en su trineo, bolas colgando, nieve, luces, acebo y el aviso de
// bastón de caramelo. El logo y la foto del negocio no se tocan. Todo es dibujo (sin imágenes que
// descargar) y no se puede tocar. Con «reducir movimiento», quieto.

/** Cada copo: izquierda %, tamaño px, segundos en caer, retraso y altura si está quieto % */
const FLAKES: [number, number, number, number, number][] = [
  [4, 5, 13, 0, 30], [11, 3, 17, 6, 62], [18, 4, 12, 3, 18], [26, 3, 15, 9, 74], [33, 3, 18, 2, 42], [40, 5, 14, 7, 24], [47, 3, 16, 11, 84],
  [54, 4, 13, 5, 36], [61, 3, 15, 1, 66], [68, 3, 18, 8, 12], [75, 5, 12, 4, 52], [82, 3, 14, 10, 78], [89, 4, 15, 2, 34], [96, 3, 16, 7, 58],
]

/** Nieve que cae: sobre su caja o, con "page", sobre toda la pantalla */
export function Snow({ page }: { page?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none inset-0 overflow-hidden ${page ? 'fixed z-20' : 'absolute'}`}>
      {FLAKES.map(([left, size, dur, delay, still]) => (
        <span key={left} className="xmas-flake" style={{ left: `${left}%`, '--size': `${size}px`, '--still': `${still}%`, animationDuration: `${dur}s`, animationDelay: `-${delay}s` } as CSSProperties} />
      ))}
    </div>
  )
}

const RED = '#c8102e'
const GOLD = '#d9a62e'
const GREEN = '#1b7a43'
/** Cada bola: izquierda % en móvil y en pantallas anchas, largo del hilo, radio y color */
const BAUBLES: [number, number, number, number, string][] = [
  [9, 4, 42, 15, RED], [17, 13.5, 76, 12, GOLD], [28, 24.5, 25, 10, GREEN], [79.5, 76, 92, 12, GOLD], [92.5, 88, 60, 15, RED],
]

function Baubles({ scale }: { scale: number }) {
  return BAUBLES.map(([left, wide, len, r, color], i) => {
    const h = len + r * 2 + 5
    return (
      <svg key={left} viewBox={`0 0 ${r * 2} ${h}`} className="xmas-bauble" style={{ '--x': `${left}%`, '--x-wide': `${wide}%`, width: r * 2 * scale, height: h * scale, marginLeft: -r * scale, animationDelay: `${i * -1.3}s` } as CSSProperties}>
        <path d={`M${r} 0V${len}`} stroke={GOLD} strokeWidth="1.2" />
        <rect x={r - 3} y={len} width="6" height="5" rx="1.2" fill={GOLD} />
        <circle cx={r} cy={len + 4 + r} r={r} fill={color} />
        {color === RED && <path d={`M${r * 0.25} ${len + 4 + r * 1.05}Q${r} ${len + 4 + r * 1.45} ${r * 1.75} ${len + 4 + r * 1.05}`} fill="none" stroke={GOLD} strokeWidth="1.4" />}
        <circle cx={r * 0.62} cy={len + 4 + r * 0.6} r={r * 0.2} fill="#fff" opacity="0.75" />
      </svg>
    )
  })
}

const BULBS = [RED, '#f0b93a', '#23894e', '#ffffff', '#3b82d6']

/** Tira de luces de lado a lado: se repite a lo ancho para que no se estire */
function Lights({ bottom }: { bottom: number }) {
  return (
    <svg className="absolute inset-x-0 h-5 w-full" style={{ bottom }}>
      <defs>
        <pattern id="xmas-lights" width="190" height="20" patternUnits="userSpaceOnUse">
          <path d="M0 6Q47.5 18 95 6T190 6" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1" />
          {BULBS.map((c, i) => (
            <g key={c} className="xmas-bulb" style={{ animationDelay: `${i * -0.6}s` }}>
              <circle cx={19 + i * 38} cy={i % 2 ? 7 : 12} r="6.5" fill={c} opacity="0.25" />
              <circle cx={19 + i * 38} cy={i % 2 ? 7 : 12} r="3.4" fill={c} />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="20" fill="url(#xmas-lights)" />
    </svg>
  )
}

function Reindeer({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M6 20C8 14 20 14 27 15L33 8C34 6 36 5 39 6L45 9.5 43.5 11.5 38.5 12.5 33.5 20C31 24 26 25 20 24 14 25 8 25 6 20ZM7 18L2 14 5.5 20Z" fill="currentColor" />
      <path d="M36 6C35 3 32 2 32-3M34.5 2.5L30 1M38 6C38 2 40.5 0 41-4M39.3 1L43.5 0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path className="xmas-leg" style={{ transformOrigin: '29px 21px' }} d="M29 21L36 26 42 24" />
        <path className="xmas-leg xmas-leg-b" style={{ transformOrigin: '26px 22px' }} d="M26 22L30 30 35 32" />
        <path className="xmas-leg xmas-leg-b" style={{ transformOrigin: '10px 21px' }} d="M10 21L6 28 0 30" />
        <path className="xmas-leg" style={{ transformOrigin: '13px 22px' }} d="M13 22L11 30 5 34" />
      </g>
    </g>
  )
}

/** Papá Noel con el trineo y dos renos: cruza la portada cada 16 segundos, por detrás de los textos */
function Sleigh({ top, width }: { top: number; width: number }) {
  return (
    <div className="xmas-sleigh" style={{ top }}>
      <svg viewBox="0 -6 200 64" className="xmas-sleigh-in" style={{ width }}>
        <path d="M57 19Q95 27 127 19M57 21Q110 30 166 14" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.8" />
        {/* Saco, Papá Noel y trineo */}
        <path d="M12 22C8 10 16 6 19 5L17 1H25L23 5C30 7 33 14 31 24Z" fill="currentColor" />
        <path d="M29 34C27 22 32 15 41 15 50 15 53 24 52 34Z" fill="currentColor" />
        <circle cx="42" cy="11" r="5.6" fill="currentColor" />
        <path d="M36.5 9.5C36 2 30-1 25.5 1.5 30 2.5 31 5 31 8L36 11 47.5 8.5C46 2 39-1 33 0Z" fill="currentColor" />
        <circle cx="25.5" cy="2.5" r="2.4" fill="currentColor" />
        <path d="M45 21L57 20" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M4 17C1 17 1 21 4 22 5 35 8 44 20 44H52C63 44 70 36 68 24 67 19 60 20 61 25 61 30 57 31 50 31H30C18 31 16 22 13 18 11 15 7 15 4 17Z" fill="currentColor" />
        <path d="M6 51H62C71 51 74 45 70 41M20 44V51M50 44V51" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <Reindeer x={104} y={8} />
        <Reindeer x={148} y={2} />
      </svg>
    </div>
  )
}

/** Adornos de la portada. "size": la web, la vista previa del panel o la muestra pequeña de la tienda */
export function ChristmasDecor({ size = 'page' }: { size?: 'page' | 'preview' | 'swatch' }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {size !== 'swatch' && <Sleigh top={size === 'page' ? 96 : 44} width={size === 'page' ? 168 : 120} />}
      <Baubles scale={size === 'page' ? 1 : size === 'preview' ? 0.7 : 0.42} />
      {size !== 'page' && <Snow />}
      <Lights bottom={size === 'page' ? 46 : size === 'preview' ? 14 : 2} />
      {size !== 'swatch' && (
        <svg className="absolute inset-x-0 -bottom-px h-4 w-full" viewBox="0 0 400 16" preserveAspectRatio="none">
          <path className="xmas-ground" d="M0 9Q50 1 110 7T220 6T320 8T400 5V16H0Z" />
        </svg>
      )}
    </div>
  )
}

/** Ramita de acebo en el borde de una tarjeta (su caja tiene que ser "relative") */
export function Holly({ side }: { side: 'left' | 'right' }) {
  return (
    <svg aria-hidden viewBox="0 0 40 22" className={`pointer-events-none absolute -top-1.5 z-10 h-5 w-9 ${side === 'left' ? 'left-4' : 'right-4'}`}>
      <path d="M20 9C16 9 15 4 11 5 9 2 5 3 1 2 3 5 1 8 4 10 8 9 10 13 13 11 16 13 19 12 20 9Z" fill="#1b6b3a" />
      <path d="M20 9C24 9 25 4 29 5 31 2 35 3 39 2 37 5 39 8 36 10 32 9 30 13 27 11 24 13 21 12 20 9Z" fill="#14532d" />
      <g fill={RED}><circle cx="16.5" cy="12" r="3.6" /><circle cx="23.5" cy="12" r="3.6" /><circle cx="20" cy="17" r="3.6" /></g>
      <g fill="#fff" opacity="0.7"><circle cx="15.5" cy="11" r="0.9" /><circle cx="22.5" cy="11" r="0.9" /><circle cx="19" cy="16" r="0.9" /></g>
    </svg>
  )
}

/** Borde de bastón de caramelo (su caja tiene que ser "relative") */
export function CandyBorder() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      <rect width="100%" height="100%" rx="16" fill="none" stroke="#fff" strokeWidth="4" />
      <rect width="100%" height="100%" rx="16" fill="none" stroke={RED} strokeWidth="4" strokeDasharray="14 9" />
    </svg>
  )
}
