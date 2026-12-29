// Traduce los códigos de error de la base de datos a mensajes claros (en el idioma de la visita: ver i18n.ts)
import { t } from './i18n'
const MESSAGES: Record<string, string> = {
  NEGOCIO_NO_EXISTE: 'Este negocio no existe.',
  NEGOCIO_INACTIVO: 'Este negocio no está recibiendo reservas en este momento.',
  NOMBRE_INVALIDO: 'Escribe tu nombre (al menos 2 letras).',
  TELEFONO_INVALIDO: 'Escribe un teléfono válido (al menos 8 dígitos).',
  RESERVA_CADUCADA: 'Se acabó el tiempo para pagar y el hueco se liberó. No se te cobró nada: vuelve a elegir la hora.',
  FALTA_CORREO: 'Escribe tu correo: este negocio te manda por correo la confirmación de tu cita.',
  CORREO_INVALIDO: 'Revisa tu correo: parece que no está bien escrito.',
  SERVICIOS_INVALIDOS: 'Algún servicio ya no está disponible. Vuelve a elegirlos.',
  FALTA_SERVICIO_PRINCIPAL: 'Elige al menos un servicio principal: los complementos se añaden a un servicio.',
  TURNO_INVALIDO: 'Ese turno ya no está disponible. Elige otro.',
  AUSENCIA_INVALIDA: 'Revisa los días y las horas de la ausencia.',
  AUSENCIA_NO_EXISTE: 'Esa ausencia ya no existe. Actualiza la página.',
  DEMASIADAS_AUSENCIAS: 'Hay demasiadas ausencias apuntadas. Quita alguna antes.',
  TURNO_OCUPADO: 'Ese horario se acaba de ocupar. Elige otro.',
  LIMITE_CITAS: 'Ya tienes varias citas pendientes con este teléfono. Si necesitas otra, escribe al negocio por WhatsApp.',
  LIMITE_DIARIO: 'Ya reservaste varias veces hoy con este teléfono. Si necesitas otra cita, escribe al negocio por WhatsApp.',
  CITA_NO_EXISTE: 'No encontramos esta cita.',
  CITA_NO_MODIFICABLE: 'Esta cita ya no se puede modificar.',
  FUERA_DE_PLAZO: 'Ya no se puede cambiar ni cancelar desde aquí. Escribe al negocio por WhatsApp.',
  LIMITE_CAMBIOS: 'Esta cita ya llegó al máximo de cambios que permite el negocio. Para otro cambio, escribe al negocio por WhatsApp.',
  SIN_SESION: 'Tu sesión expiró. Vuelve a entrar.',
  YA_TIENE_NEGOCIO: 'Esta cuenta ya tiene un negocio creado.',
  ENLACE_NO_DISPONIBLE: 'Ese enlace ya está en uso o no es válido. Prueba otro.',
  WHATSAPP_NO_CUBANO: 'Ese WhatsApp no es de Cuba. Los negocios de fuera de Cuba usan la versión internacional de Citora: escríbenos y te ayudamos.',
  MERCADO_INVALIDO: 'Versión de Citora no válida.',
  INVITADO_A_SI_MISMO: 'Un negocio no puede invitarse a sí mismo.',
  INVITACION_YA_PREMIADA: 'Este negocio ya ganó su mes gratis con otra invitación: no se puede cambiar.',
  INVITACION_EN_CIRCULO: 'Ese negocio vino invitado por este (directa o indirectamente): no puede ser quien lo invitó.',
  ENLACE_INVALIDO: 'El enlace solo puede tener letras minúsculas, números y guiones (3 a 40 caracteres).',
  SIN_NEGOCIO: 'Todavía no has creado tu negocio.',
  NEGOCIO_ACTIVO: 'Este negocio está en prueba o pagando. Inhabilítalo primero si quieres eliminarlo.',
  NO_AUTORIZADO: 'No tienes permiso para hacer esto.',
  PLAN_INVALIDO: 'Plan no válido.',
  MESES_INVALIDOS: 'Número de meses no válido.',
  DIAS_INVALIDOS: 'Número de días no válido.',
  IMPORTE_INVALIDO: 'Importe no válido.',
  PAGO_NO_CONFIGURADO: 'El pago en línea aún no está activado. Inténtalo más tarde.',
  PAGO_NO_DISPONIBLE: 'No se pudo cargar PayPal. Revisa tu conexión y vuelve a intentarlo.',
  PAGO_FALLIDO: 'No se pudo completar el pago. No se te cobró nada: inténtalo de nuevo.',
  CODIGO_INCORRECTO: 'El código no coincide con el de tu negocio. Escríbelo tal como aparece arriba.',
  PAGO_NO_COMPLETADO: 'PayPal no confirmó el cobro. Si se te descontó el dinero, escríbenos.',
  PEDIDO_NO_EXISTE: 'Ese pago ya no existe. Vuelve a intentarlo.',
  PAGO_NO_EXISTE: 'Ese pago ya no existe. Actualiza la página.',
  NO_DISPONIBLE: 'Tu plan actual no incluye esta función.',
  OPINION_NO_PERMITIDA: 'Podrás dejar tu opinión cuando hayas ido a tu cita.',
  OPINION_FUERA_DE_PLAZO: 'Ya pasó el plazo para opinar sobre esta cita.',
  VALORACION_INVALIDA: 'Elige de 1 a 5 estrellas.',
  RANGO_INVALIDO: 'Rango de fechas no válido.',
  CUPON_INVALIDO: 'Ese código de descuento no existe o ya no está activo.',
  FIDELIDAD_APAGADA: 'Enciende antes las tarjetas de fidelidad.',
  SIN_TARJETA: 'Este cliente no tiene tarjeta. Dásela primero.',
  CLIENTE_NO_EXISTE: 'Ese cliente todavía no tiene ninguna cita.',
  SIN_SELLOS: 'No le quedan sellos suficientes para quitar.',
  SIN_PREMIO: 'Aún no ha llenado su tarjeta.',
  PREMIO_YA_USADO: 'En esta cita ya se usó un premio.',
  CITA_YA_COBRADA: 'Esta cita ya está cobrada, así que su precio no se puede cambiar.',
  CUPON_VENCIDO: 'Ese código de descuento ya venció.',
  CUPON_AGOTADO: 'Ese código de descuento ya se usó todas las veces permitidas.',
  PROFESIONAL_INVALIDO: 'Ese profesional no es de tu negocio.',
  LIMITE_ESPERA: 'Ya estás en la lista de espera de varios días. Espera a que el negocio te escriba.',
  ZONA_INVALIDA: 'Esa zona horaria no existe.',
  ENCUESTA_INVALIDA: 'Revisa la encuesta: necesita un título y de 1 a 10 preguntas de al menos 3 letras.',
  ENCUESTA_SIN_DESTINO: 'Elige al menos un negocio para la encuesta.',
  ENCUESTA_CERRADA:'Esta encuesta ya está cerrada. ¡Gracias de todos modos!',
  RESPUESTA_INVALIDA: 'Responde las preguntas de estrellas y de Sí/No.',
  FALTA_OPCION: 'Elige una opción del servicio.',
  DEMASIADAS_FOTOS: 'Cada servicio puede tener hasta 6 fotos.',
  OPCIONES_INVALIDAS: 'Revisa las opciones: pon de 2 a 12, cada una con su nombre y su precio.',
  SIN_PLAN_EQUIPO: 'Este negocio no tiene ahora el plan Equipo, así que este enlace no funciona. Cuando lo vuelva a activar, podrás usarlo otra vez.',
  ENLACE_CADUCADO: 'Este enlace ya no vale. Pídele al dueño del negocio que te mande uno nuevo.',
  SERVICIO_COMPARTIDO: 'Este servicio lo hacen también otras personas del equipo: solo lo puede cambiar el dueño del negocio.',
  SIN_SERVICIOS_PROPIOS: 'Ahora haces todos los servicios del negocio. Para tener los tuyos, el dueño tiene que elegir cuáles haces en Equipo.',
  DATOS_INVALIDOS: 'Revisa los datos: nombre, precio y duración (de 5 minutos a 10 horas).',
  CITAS_SE_SOLAPAN: 'Al pasar a esa zona, dos citas de este negocio se pisarían. Muévelas antes o cambia la zona sin mantener la hora de las citas.',
}

// Primero los códigos más largos: OPINION_FUERA_DE_PLAZO contiene FUERA_DE_PLAZO y no deben confundirse
const CODES = Object.keys(MESSAGES).sort((a, b) => b.length - a.length)

export function errorMessage(err: unknown): string {
  const raw =
    typeof err === 'string'
      ? err
      : (err as { message?: string })?.message || (err as { error_description?: string })?.error_description || ''
  for (const code of CODES) {
    if (raw.includes(code)) return t(MESSAGES[code])
  }
  if (/Invalid login credentials/i.test(raw)) return t('Correo o contraseña incorrectos.')
  if (/User already registered/i.test(raw)) return t('Ya existe una cuenta con ese correo. Entra con tu contraseña.')
  if (/Email not confirmed/i.test(raw)) return t('Confirma tu correo antes de entrar (revisa tu bandeja de entrada).')
  if (/Password should be at least/i.test(raw)) return t('La contraseña debe tener al menos 6 caracteres.')
  if (/JWT expired|PGRST303/i.test(raw)) return t('Tu sesión caducó y no se pudo renovar. Revisa tu conexión y que la hora del móvil esté en automático, y vuelve a intentarlo.')
  if (/rate limit/i.test(raw)) return t('Demasiados intentos. Espera unos minutos y vuelve a probar.')
  if (/schema cache|column .* does not exist|Could not find the/i.test(raw)) {
    return 'La base de datos no está actualizada: hay que volver a ejecutar supabase/schema.sql en Supabase.'
  }
  if (/Failed to fetch|NetworkError|network/i.test(raw)) return t('Sin conexión. Revisa tus datos o el wifi y vuelve a intentarlo.')
  if (/exclusion constraint/i.test(raw)) return t('A esa hora ya no queda sitio libre. Elige otra hora o mueve otra cita.')
  if (/duplicate key|unique/i.test(raw)) return t('Ese dato ya existe.')
  return raw || t('Algo salió mal. Inténtalo de nuevo.')
}
