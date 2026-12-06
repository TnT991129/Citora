// Icono del tipo de negocio (ver BUSINESS_TYPES en lib/templates.ts). Se usa cuando un servicio no tiene
// foto: así una barbería y un estudio de uñas no se ven iguales aunque el dueño aún no haya subido nada.
// Dibujados a mano, con el mismo trazo que el resto de iconos de la app.

const PATHS: Record<string, string> = {
  // Frasco de esmalte
  unas: 'M9.5 3h5v4h-5zM8 7h8l1 3v9a2 2 0 01-2 2H9a2 2 0 01-2-2v-9zM7 13h10',
  // Tijeras
  barberia: 'M6 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12',
  // Peine
  peluqueria: 'M3 8h18v4H3zM5 12v7M8 12v7M11 12v7M14 12v7M17 12v7M20 12v7',
  // Ojo con pestañas
  cejas: 'M2 13s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zM12 16a3 3 0 100-6 3 3 0 000 6zM6 6l1 2M12 4v2.5M18 6l-1 2',
  // Hoja
  spa: 'M12 21c-4-2-7-6-7-11 4 0 7 2 7 6 0-4 3-6 7-6 0 5-3 9-7 11zM12 21v-9',
  // Pintalabios
  maquillaje: 'M10 3h4l1 6H9zM8 9h8v12H8zM8 14h8',
  // Pluma
  tatuajes: 'M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.6 7.6M11 13a2 2 0 100-4 2 2 0 000 4z',
  // Estetoscopio
  consulta: 'M6 3v6a6 6 0 0012 0V3M5 3h2M17 3h2M12 15v1a4 4 0 008 0v-2M20 14a2 2 0 100-4 2 2 0 000 4z',
  // Destellos
  otro: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z',
}

export function TypeIcon({ kind, className = 'h-7 w-7' }: { kind?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[kind || ''] || PATHS.otro} />
    </svg>
  )
}
