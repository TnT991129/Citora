// Versión de Citora y lo nuevo en ella. Al publicar una versión nueva: cambiar APP_VERSION (y la de
// package.json) y escribir sus novedades aquí. A cada dueño se le muestran una sola vez al entrar a
// su panel (ver components/WhatsNew.tsx).
export const APP_VERSION: string = '1.6.0'

export interface ReleaseSection {
  icon: string
  title: string
  points: string[]
}

export const RELEASE_NOTES: ReleaseSection[] = [
  {
    icon: 'chart',
    title: 'Gracias a tus respuestas en las encuestas',
    points: [
      'Nos pedisteis más control del dinero del negocio, así que hemos mejorado las estadísticas para que lleves un conteo más fiable de lo que entra, lo que sale y lo que ganas.',
      'Estadísticas y Gastos están ahora en Mi negocio → Tu dinero, junto a todo lo nuevo. Así «Más» queda más ordenado.',
    ],
  },
  {
    icon: 'receipt',
    title: 'Apunta lo que cobras en cada cita',
    points: [
      'Al marcar una cita como completada, apunta cuánto te pagó, si fue en efectivo o por transferencia y la propina.',
      'Si te pagó menos, Citora apunta lo que te debe: lo ves en la cita y en Estadísticas → «Te deben».',
      'La propina se cuenta aparte: no se suma a tu ganancia.',
    ],
  },
  {
    icon: 'cash',
    title: 'Caja del día',
    points: [
      'Lo que entró cada día, separado en efectivo y transferencia, con los gastos del día y el balance.',
      'Mándate el resumen por WhatsApp con un toque para cerrar la caja.',
    ],
  },
  {
    icon: 'plus',
    title: 'Ingresos extra y gastos fijos',
    points: [
      'Ingresos extra: apunta lo que ganas sin cita, como productos que vendes o trabajos de paso. Se suman a tus ingresos.',
      'Gastos fijos: alquiler, luz, salarios… Ponlos una vez y se apuntan solos cada mes el día que tocan.',
    ],
  },
  {
    icon: 'store',
    title: 'Inversiones',
    points: [
      'Apunta tus compras grandes (un sillón, una secadora, la reforma del local) y mira cuánto llevas recuperado y cuánto te falta.',
    ],
  },
  {
    icon: 'chart',
    title: 'Estadísticas más completas',
    points: [
      'Ponte una meta del mes y mira lo que llevas, lo que te falta y cuánto necesitas al día.',
      'Compara tus ingresos, gastos, ganancia y citas con el periodo anterior.',
      'Mira cómo te pagaron (efectivo, transferencia…) y de dónde vienen tus ingresos extra.',
    ],
  },
  {
    icon: 'download',
    title: 'Tu dinero en Excel',
    points: [
      'En Más → Respaldo puedes descargar un archivo con todo tu dinero: cobros, ingresos extra, gastos e inversiones.',
    ],
  },
]

export const RELEASE_TIP = 'Empieza por lo más fácil: al terminar cada cita, apunta cómo te pagó. Al final del día, abre la Caja del día y verás si te cuadra el dinero.'
