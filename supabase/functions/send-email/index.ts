// Edge Function: manda al cliente el correo de su cita (confirmación al reservar y recordatorio la
// víspera). La llama la base de datos (ver _notify_email en supabase/schema.sql) solo en negocios de
// la versión internacional con Pro o Equipo, y solo si el cliente dejó su correo al reservar.
// Los correos salen con Resend desde avisos@citora-app.com (dominio verificado en Resend).
//
// Variables de entorno necesarias (supabase secrets set ...):
//   RESEND_API_KEY       - clave de Resend (resend.com → API Keys)
//   PUSH_SHARED_SECRET   - la misma que usa notify-push (platform_settings.push_shared_secret)
//   EMAIL_FROM           - opcional; por defecto avisos@citora-app.com
//   SITE_URL             - opcional; por defecto https://citora-app.com
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya los pone Supabase automáticamente.
// Se despliega con --no-verify-jwt: la base de datos llama sin sesión, con la clave compartida.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const FROM = Deno.env.get('EMAIL_FROM') || 'avisos@citora-app.com'
const SITE = (Deno.env.get('SITE_URL') || 'https://citora-app.com').replace(/\/$/, '')

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Nombre del negocio apto para el remitente ("Nombre <correo>"): sin comillas ni símbolos raros */
const senderName = (s: string) => s.replace(/["<>\\\r\n]/g, '').trim().slice(0, 60) || 'Citora'

function emailHtml(o: {
  en: boolean
  color: string
  business: string
  logo: string | null
  title: string
  intro: string
  when: string
  services: string[]
  total: string | null
  address: string | null
  link: string
  whatsapp: string | null
  footer: string
}) {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#64748b;font-size:14px;width:110px;vertical-align:top">${esc(label)}</td><td style="padding:6px 0;color:#0f172a;font-size:15px">${value}</td></tr>`
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${o.color};padding:20px 24px;color:#ffffff;font-size:18px;font-weight:700">
${o.logo ? `<img src="${esc(o.logo)}" alt="" width="40" height="40" style="border-radius:10px;vertical-align:middle;margin-right:10px;background:#fff">` : ''}${esc(o.business)}
</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 8px;font-size:20px;color:#0f172a">${esc(o.title)}</h1>
<p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.5">${esc(o.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;margin-bottom:20px">
${row(o.en ? 'When' : 'Cuándo', `<b>${esc(o.when)}</b>`)}
${row(o.en ? 'Services' : 'Servicios', o.services.map(esc).join('<br>'))}
${o.total ? row('Total', esc(o.total)) : ''}
${o.address ? row(o.en ? 'Address' : 'Dirección', esc(o.address)) : ''}
</table>
<a href="${esc(o.link)}" style="display:inline-block;background:${o.color};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:999px;font-size:15px">${o.en ? 'View, change or cancel' : 'Ver, cambiar o cancelar'}</a>
${o.whatsapp ? `<p style="margin:16px 0 0;color:#334155;font-size:14px">${o.en ? 'Questions? Message us on' : '¿Dudas? Escríbenos por'} <a href="https://wa.me/${esc(o.whatsapp)}" style="color:${o.color}">WhatsApp</a>.</p>` : ''}
</td></tr>
<tr><td style="padding:14px 24px;background:#f8fafc;color:#94a3b8;font-size:12px;line-height:1.5">${esc(o.footer)}</td></tr>
</table></td></tr></table></body></html>`
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const secret = req.headers.get('x-push-secret') || ''
  if (!secret || secret !== Deno.env.get('PUSH_SHARED_SECRET')) return new Response('No autorizado', { status: 401 })
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return new Response('Falta RESEND_API_KEY', { status: 500 })

  let payload: { appointment_id?: string; kind?: string }
  try {
    payload = await req.json()
  } catch {
    return new Response('JSON inválido', { status: 400 })
  }
  const kind = payload.kind === 'recordatorio' ? 'recordatorio' : payload.kind === 'confirmacion' ? 'confirmacion' : null
  if (!payload.appointment_id || !kind) return new Response('Faltan datos', { status: 400 })

  const { data: a, error } = await supabase
    .from('appointments')
    .select('id, token, starts_at, status, total, customer_name, customer_email, business_id, appointment_services(name)')
    .eq('id', payload.appointment_id)
    .maybeSingle()
  if (error) return new Response(error.message, { status: 500 })
  if (!a || !a.customer_email || !['pendiente', 'confirmada'].includes(a.status)) {
    return new Response('ok (nada que mandar)', { status: 200 })
  }
  const { data: b, error: be } = await supabase
    .from('businesses')
    .select('name, slug, lang, timezone, address, whatsapp, color_primary, logo_url, currency, hide_brand, market')
    .eq('id', a.business_id)
    .single()
  if (be || !b) return new Response(be?.message || 'Sin negocio', { status: 500 })
  if (b.market !== 'int') return new Response('ok (solo internacional)', { status: 200 })

  const en = b.lang === 'en'
  const when = new Intl.DateTimeFormat(en ? 'en-US' : 'es-ES', {
    timeZone: b.timezone, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(new Date(a.starts_at))
  const total = Number(a.total) > 0
    ? new Intl.NumberFormat(en ? 'en-US' : 'es-ES', { maximumFractionDigits: 2 }).format(Number(a.total)) + ' ' + b.currency
    : null
  const services = ((a.appointment_services as { name: string }[] | null) ?? []).map((s) => s.name)
  const first = String(a.customer_name).trim().split(/\s+/)[0]
  const color = /^#[0-9a-fA-F]{6}$/.test(b.color_primary || '') ? b.color_primary : '#0f172a'
  const whatsapp = (b.whatsapp || '').replace(/\D/g, '') || null
  const link = `${SITE}/${b.slug}/client/cita/${a.token}`

  const reminder = kind === 'recordatorio'
  const subject = reminder
    ? (en ? `Reminder: your appointment tomorrow at ${b.name}` : `Recordatorio: tu cita de mañana en ${b.name}`)
    : (en ? `Your appointment at ${b.name}` : `Tu cita en ${b.name}`)
  const title = reminder
    ? (en ? `See you tomorrow, ${first}` : `Te esperamos mañana, ${first}`)
    : (en ? `Thanks for booking, ${first}` : `Gracias por reservar, ${first}`)
  const intro = reminder
    ? (en ? 'This is a reminder of your appointment. If you can’t make it, please cancel or change it so someone else can use the spot.'
          : 'Te recordamos tu cita. Si no puedes venir, cancélala o cámbiala para que otra persona pueda usar el hueco.')
    : (en ? 'We received your booking. Here are the details:' : 'Recibimos tu reserva. Estos son los datos:')
  const footer = (en
    ? `You're receiving this email because you booked an appointment at ${b.name}.`
    : `Recibes este correo porque reservaste una cita en ${b.name}.`) +
    (b.hide_brand ? '' : (en ? ' Bookings by Citora.' : ' Reservas con Citora.'))

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${senderName(b.name)} <${FROM}>`,
      to: [a.customer_email],
      subject,
      html: emailHtml({ en, color, business: b.name, logo: b.logo_url, title, intro, when, services, total, address: b.address, link, whatsapp, footer }),
      // Si el cliente responde, que no se pierda en un buzón sin leer: mejor el WhatsApp del negocio (va en el texto)
      headers: { 'X-Entity-Ref-ID': `${a.id}-${kind}` },
    }),
  })
  if (!res.ok) return new Response(`Resend ${res.status}: ${await res.text()}`, { status: 502 })
  return new Response('ok', { status: 200 })
})
