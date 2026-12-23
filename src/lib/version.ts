// Versión de Citora y lo nuevo en ella. Al publicar una versión nueva: cambiar APP_VERSION (y la de
// package.json) y escribir sus novedades aquí. A cada dueño se le muestran una sola vez al entrar a
// su panel (ver components/WhatsNew.tsx).
export const APP_VERSION: string = '1.8.0'

export interface ReleaseSection {
  icon: string
  title: string
  points: string[]
}

export const RELEASE_NOTES: ReleaseSection[] = [
  {
    icon: 'star',
    title: 'Tarjetas de fidelidad',
    points: [
      'Cada visita es un sello, y se ponen solos. Al llenar la tarjeta, tu cliente gana el premio que tú elijas.',
      'Tú decides para quién: todos tus clientes o solo los que elijas.',
      'Úsalo desde la ficha de su cita: si el premio es un descuento, el precio baja solo.',
      'Tus clientes ven su tarjeta en la página de su cita. Está en Atraer → Tarjetas de fidelidad.',
    ],
  },
  {
    icon: 'home',
    title: 'Tu panel, más ordenado',
    points: [
      'Todo está en pocas secciones: Agenda, Clientes, Dinero, Mi página, Atraer y Equipo.',
      'El Calendario te enseña la semana o el mes entero, con las citas y lo que suman.',
      'Elige el color de fondo de tu panel, oscuro o claro.',
    ],
  },
  {
    icon: 'palette',
    title: 'Tienda de temas',
    points: [
      'Diez diseños listos para tu página: míralos con tu negocio y ponlos con un toque. Son gratis.',
      'Tus textos, tus fotos y tus redes no se tocan, y si no te convence lo puedes deshacer.',
      'Está en Mi página → Tienda de temas.',
    ],
  },
  {
    icon: 'calendar',
    title: 'Citas fijas',
    points: [
      '¿Un cliente viene siempre el mismo día? Al apuntar su cita, elige cada semana o cada 15 días y las siguientes se crean solas.',
      'La paras cuando quieras desde cualquiera de sus citas.',
    ],
  },
  {
    icon: 'clock',
    title: 'Tiempo de limpieza entre citas',
    points: [
      'Pon en cada servicio los minutos que necesitas para limpiar o preparar. Nadie puede reservar en ese rato y el cliente no lo ve.',
    ],
  },
  {
    icon: 'users',
    title: 'Precio y comisión de cada profesional',
    points: [
      'Crea los servicios de cada persona desde su ficha, en Equipo.',
      'Si alguien de tu equipo cobra distinto, ponle su precio: el cliente lo ve al reservar.',
      'Pon su % de comisión y en Estadísticas verás lo que facturó, a cuántos atendió, quién no vino y cuánto pagarle.',
    ],
  },
  {
    icon: 'gift',
    title: 'Cumpleaños de tus clientes',
    points: [
      'Apunta la fecha en la ficha del cliente y ese día te avisamos para que le felicites por WhatsApp, con un descuento si quieres.',
    ],
  },
  {
    icon: 'whatsapp',
    title: 'Tus recordatorios, con tus palabras',
    points: [
      'Cambia el texto del recordatorio de WhatsApp. Los datos de la cita se ponen solos.',
    ],
  },
]

export const RELEASE_TIP = 'Empieza por la tarjeta de fidelidad: decide cuántas visitas y qué premio, y enciéndela. Los sellos se ponen solos con cada cita.'
