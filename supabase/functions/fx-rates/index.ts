// Edge Function: actualiza una vez al día los tipos de cambio (cuántas unidades de cada moneda vale 1 USD).
// Sirven para enseñar en la versión internacional el precio aproximado en la moneda del visitante
// («12,99 USD · unos 245 MXN»). Se cobra siempre en USD: esto es solo una orientación.
//
// La llama la base de datos con pg_cron (ver _fx_refresh en schema.sql), con la cabecera x-push-secret.
// Fuente: ExchangeRate-API, acceso abierto y sin clave (https://www.exchangerate-api.com), que pide citarla
// donde se enseñen los cambios. Se despliega con --no-verify-jwt (la protege el secreto compartido).
//
// Variables de entorno: PUSH_SHARED_SECRET (el mismo de notify-push y send-email). SUPABASE_URL y
// SUPABASE_SERVICE_ROLE_KEY las pone Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

/** Las monedas que pueden elegir los negocios de la versión internacional (ver INT_CURRENCIES en format.ts) */
const CURRENCIES = ['EUR', 'MXN', 'COP', 'ARS', 'CLP', 'PEN', 'UYU', 'DOP', 'BRL', 'CAD', 'GBP']

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const secret = req.headers.get('x-push-secret') || ''
  if (!secret || secret !== Deno.env.get('PUSH_SHARED_SECRET')) return new Response('No autorizado', { status: 401 })

  const res = await fetch('https://open.er-api.com/v6/latest/USD')
  if (!res.ok) return new Response(`Fuente de cambios: ${res.status}`, { status: 502 })
  const data = (await res.json()) as { result?: string; rates?: Record<string, number> }
  if (data.result !== 'success' || !data.rates) return new Response('Fuente de cambios sin datos', { status: 502 })

  const rates: Record<string, number> = {}
  for (const c of CURRENCIES) {
    const v = Number(data.rates[c])
    if (Number.isFinite(v) && v > 0) rates[c] = v
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: saved, error } = await admin.rpc('fx_save', { p_rates: rates })
  if (error) return new Response(error.message, { status: 500 })
  return new Response(JSON.stringify({ saved }), { headers: { 'Content-Type': 'application/json' } })
})
