// Edge Function: el bot de Telegram que recuerda las citas (ver supabase/telegram.sql). La llaman:
//   - Telegram, cuando alguien escribe al bot: «/start <cita>» lo apunta y «/stop» lo quita.
//   - La base de datos: {kind:'remind', ids} cada hora con las citas que tocan, y {kind:'setup'} al pulsar
//     «Conectar» en /admin → Ajustes → Técnico (le dice a Telegram a qué dirección escribir).
//
// Variables de entorno necesarias (Supabase → Edge Functions → Secrets):
//   TELEGRAM_BOT_TOKEN   - la clave que da @BotFather al crear el bot
//   PUSH_SHARED_SECRET   - la misma que ya usa notify-push
//   SITE_URL             - opcional; por defecto https://citora-app.com
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya los pone Supabase automáticamente.
// Se despliega con --no-verify-jwt: Telegram y la base de datos llaman sin sesión, cada uno con su clave.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const BOT = Deno.env.get('TELEGRAM_BOT_TOKEN') || ''
const SECRET = Deno.env.get('PUSH_SHARED_SECRET') || ''
const SITE = (Deno.env.get('SITE_URL') || 'https://citora-app.com').replace(/\/$/, '')

/** Clave con la que Telegram demuestra que es él. Sale de la compartida: así no hay otra que guardar */
async function webhookSecret() {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`telegram:${SECRET}`))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

interface TgResult { ok: boolean; error_code?: number; description?: string; result?: { username?: string }; parameters?: { retry_after?: number } }

async function telegram(method: string, body: unknown): Promise<TgResult> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
    })
    return await res.json()
  } catch {
    return { ok: false, description: 'sin conexión con Telegram' } // sin el detalle: la dirección lleva la clave
  }
}

/** Texto normal, sin formato: así el nombre de un negocio nunca se interpreta como código */
const say = (chat_id: number, text: string, button?: { text: string; url: string }) =>
  telegram('sendMessage', {
    chat_id, text, link_preview_options: { is_disabled: true },
    ...(button && { reply_markup: { inline_keyboard: [[button]] } }),
  })

const forget = (chat: number) => supabase.from('telegram_links').delete().eq('chat_id', chat)

const FIELDS = 'id, token, starts_at, status, customer_name, appointment_services(name), businesses!inner(name, slug, lang, market, timezone, address)'

// deno-lint-ignore no-explicit-any
function describe(a: any) {
  const b = a.businesses
  const en = b.lang === 'en' && b.market === 'int'
  const when = new Intl.DateTimeFormat(en ? 'en-US' : 'es-ES', {
    timeZone: b.timezone, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(new Date(a.starts_at))
  const services = (a.appointment_services ?? []).map((s: { name: string }) => s.name).join(', ')
  return {
    en,
    first: String(a.customer_name).trim().split(/\s+/)[0],
    details: [b.name, `🗓 ${when}`, services && `✂️ ${services}`, b.address && `📍 ${b.address}`].filter(Boolean).join('\n'),
    button: {
      text: en ? 'View or change my appointment' : 'Ver o cambiar mi cita',
      url: `${SITE}${b.market === 'cu' ? '/cu' : ''}/${b.slug}/client/cita/${a.token}`,
    },
  }
}

const active = (a: { status: string; starts_at: string }) =>
  ['pendiente', 'confirmada'].includes(a.status) && new Date(a.starts_at).getTime() > Date.now()

/** ¿Queda por salir el recordatorio? Sale la víspera a las 18:00 del negocio */
function reminderAhead(startsAt: string, tz: string) {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d)
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
  const days = Math.round((Date.parse(day(new Date(startsAt))) - Date.parse(day(new Date()))) / 86400000)
  return days > 1 || (days === 1 && hour < 18)
}

// deno-lint-ignore no-explicit-any
async function onUpdate(u: any) {
  // Bloqueó el bot: no se le vuelve a escribir
  if (u.my_chat_member?.chat?.type === 'private' && u.my_chat_member.new_chat_member?.status === 'kicked') {
    const { error } = await forget(u.my_chat_member.chat.id)
    if (error) throw error
    return
  }
  const m = u.message
  // Solo en privado: en un grupo, los demás verían la cita
  if (!m?.text || m.chat?.type !== 'private') return
  const chat: number = m.chat.id
  const en = String(m.from?.language_code || '').startsWith('en')
  const [command, token] = m.text.trim().split(/\s+/)

  if (command === '/stop') {
    const { error } = await forget(chat)
    if (error) throw error
    await say(chat, en ? 'Done. I won’t send you any more reminders.' : 'Listo. No te enviaré más recordatorios.')
    return
  }
  if (command !== '/start' || !/^[A-Za-z0-9_-]{16,64}$/.test(token || '')) {
    await say(chat, en
      ? 'I remind you of your appointments the day before. To turn it on, open your appointment page and tap “Remind me on Telegram”. To stop the reminders, send /stop.'
      : 'Te recuerdo tus citas el día antes. Para activarlo, abre la página de tu cita y toca «Recordármela por Telegram». Para dejar de recibirlos, escribe /stop.')
    return
  }

  const { data: a, error } = await supabase.from('appointments').select(FIELDS).eq('token', token).maybeSingle()
  if (error) throw error
  if (!a || !active(a)) {
    await say(chat, en ? 'That appointment is no longer active.' : 'Esa cita ya no está activa.')
    return
  }
  const { error: e2 } = await supabase.from('telegram_links')
    .upsert({ appointment_id: a.id, chat_id: chat }, { onConflict: 'appointment_id' })
  if (e2) throw e2
  const d = describe(a)
  // deno-lint-ignore no-explicit-any
  const ahead = reminderAhead(a.starts_at, (a as any).businesses.timezone)
  const intro = d.en
    ? (ahead ? `Done, ${d.first}. I’ll remind you the day before at 6 PM.` : `Done, ${d.first}. Your appointment is coming up very soon, so this message is your reminder.`)
    : (ahead ? `Listo, ${d.first}. Te la recordaré el día antes a las 6 de la tarde.` : `Listo, ${d.first}. Tu cita es muy pronto, así que este mensaje te sirve de recordatorio.`)
  await say(chat, `${intro}\n\n${d.details}\n\n${d.en ? 'To stop the reminders, send /stop.' : 'Para dejar de recibirlos, escribe /stop.'}`, d.button)
}

async function remind(ids: string[]) {
  const { data, error } = await supabase.from('appointments').select(FIELDS).in('id', ids)
  if (error) throw error
  let sent = 0
  for (const a of data ?? []) {
    if (!active(a)) continue
    // Se marca antes de mandarlo, y solo si no lo estaba: dos llamadas a la vez no lo mandan dos veces
    const { data: chat, error: e } = await supabase.rpc('_telegram_claim', { p_appointment: a.id })
    if (e) throw e
    if (!chat) continue
    const d = describe(a)
    const text = `${d.en ? `Hi ${d.first}, your appointment is tomorrow.` : `Hola, ${d.first}. Mañana tienes cita.`}\n\n${d.details}\n\n${
      d.en ? 'If you can’t make it, please change or cancel it so someone else can use the spot.' : 'Si no puedes ir, cámbiala o cancélala para que otra persona use el hueco.'}`
    let r = await say(chat, text, d.button)
    if (r.error_code === 429) {
      await new Promise((ok) => setTimeout(ok, Math.min(r.parameters?.retry_after ?? 1, 10) * 1000))
      r = await say(chat, text, d.button)
    }
    if (r.ok) sent++
    else if (r.error_code === 403) await forget(chat) // bloqueó el bot o borró su cuenta
    else await supabase.from('telegram_links').update({ reminded_for: null }).eq('appointment_id', a.id) // se reintenta en una hora
  }
  return sent
}

/** name: cómo termina la dirección de esta función en Supabase (no siempre es «telegram») */
async function setup(name: string) {
  const me = await telegram('getMe', {})
  if (!me.ok || !me.result?.username) return new Response(`Telegram: ${me.description || 'sin respuesta'}`, { status: 502 })
  const hook = await telegram('setWebhook', {
    url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/${name}`,
    secret_token: await webhookSecret(),
    allowed_updates: ['message', 'my_chat_member'],
  })
  if (!hook.ok) return new Response(`Telegram: ${hook.description}`, { status: 502 })
  const { error } = await supabase.from('telegram_settings')
    .upsert({ id: 1, bot_username: me.result.username, function_name: name, enabled: true, connected_at: new Date().toISOString() })
  if (error) return new Response(error.message, { status: 500 })
  return new Response('ok', { status: 200 })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!SECRET || !BOT) return new Response(`Falta el secreto ${[!BOT && 'TELEGRAM_BOT_TOKEN', !SECRET && 'PUSH_SHARED_SECRET'].filter(Boolean).join(' y ')}`, { status: 500 })
  const fromTelegram = req.headers.get('x-telegram-bot-api-secret-token') === await webhookSecret()
  const fromDatabase = req.headers.get('x-push-secret') === SECRET
  if (!fromTelegram && !fromDatabase) return new Response('No autorizado', { status: 401 })

  // deno-lint-ignore no-explicit-any
  let body: any
  try {
    body = await req.json()
  } catch {
    return new Response('JSON inválido', { status: 400 })
  }
  try {
    if (fromTelegram) {
      await onUpdate(body)
      return new Response('ok', { status: 200 })
    }
    if (body?.kind === 'setup') return await setup(/^[A-Za-z0-9_-]{1,60}$/.test(body.function || '') ? body.function : 'telegram')
    if (body?.kind === 'remind' && Array.isArray(body.ids)) return new Response(`ok (${await remind(body.ids.slice(0, 100))})`, { status: 200 })
    return new Response('Faltan datos', { status: 400 })
  } catch (e) {
    // Con un 500, Telegram lo vuelve a intentar él solo
    console.error('telegram:', (e as Error)?.message)
    return new Response('Error', { status: 500 })
  }
})
