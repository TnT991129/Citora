// Edge Function: el cliente paga el depósito de su cita con PayPal o con tarjeta (versión internacional,
// Pro y Equipo). El dinero va DIRECTO a la cuenta PayPal del negocio (businesses.deposit_paypal): es el
// "pagar a otra cuenta" de PayPal (payee en el pedido), así que Citora nunca tiene ese dinero ni puede
// devolverlo; la devolución la hace el negocio desde su PayPal.
// La llaman los botones de PayPal (src/pages/public/DepositPayPal.tsx): al reservar (la cita guarda el hueco
// mientras se paga, ver deposit_hold_until) o desde la página de la cita. El cliente no tiene sesión: el token
// de su cita es su llave. Nunca se cobra si el hueco ya se liberó: antes de cobrar se comprueba y se alarga.
//   { action: 'create', token }            → crea el pedido en PayPal con el importe del negocio y devuelve su id
//   { action: 'capture', token, order_id } → cobra el pedido aprobado y, si PayPal confirma el cobro, apunta
//                                            el depósito en la cita (deposit_paid): la cita queda confirmada
//
// Usa las mismas variables que paypal-checkout: PAYPAL_CLIENT_ID, PAYPAL_SECRET y PAYPAL_ENV. El negocio en
// modo de pruebas (platform_settings.paypal_sandbox_code) usa PayPal sandbox, con dinero falso:
// PAYPAL_SANDBOX_CLIENT_ID y PAYPAL_SANDBOX_SECRET.
// Se despliega con --no-verify-jwt (llaman clientes sin sesión).

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const LIVE = Deno.env.get('PAYPAL_ENV') === 'live'
const SANDBOX_API = 'https://api-m.sandbox.paypal.com'

/** La app de PayPal con la que se cobra: la real o la de pruebas (solo el negocio en modo de pruebas) */
function paypalEnv(sandbox: boolean) {
  if (sandbox) {
    return { api: SANDBOX_API, id: Deno.env.get('PAYPAL_SANDBOX_CLIENT_ID'), secret: Deno.env.get('PAYPAL_SANDBOX_SECRET') }
  }
  return { api: LIVE ? 'https://api-m.paypal.com' : SANDBOX_API, id: Deno.env.get('PAYPAL_CLIENT_ID'), secret: Deno.env.get('PAYPAL_SECRET') }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const fail = (code: string, status = 400) => json({ error: code }, status)
const code = (e: { message?: string } | null, fallback: string) => e?.message?.match(/[A-Z_]{5,}/)?.[0] || fallback

/** Sesión con PayPal: su dirección (real o de pruebas) y el permiso para llamarla */
interface PayPalSession { api: string; token: string }

async function paypalSession(sandbox: boolean): Promise<PayPalSession> {
  const { api, id, secret } = paypalEnv(sandbox)
  if (!id || !secret) throw new Error('PAGO_NO_CONFIGURADO')
  const res = await fetch(`${api}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) throw new Error('PAGO_NO_CONFIGURADO')
  return { api, token: (await res.json()).access_token }
}

async function paypal(pp: PayPalSession, path: string, body?: unknown, requestId?: string) {
  const res = await fetch(`${pp.api}${path}`, {
    method: body === null ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${pp.token}`,
      'Content-Type': 'application/json',
      ...(requestId ? { 'PayPal-Request-Id': requestId } : {}),
    },
    body: body === undefined || body === null ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, data }
}

interface Target {
  appointment_id: string
  paid: boolean
  sandbox: boolean
  payee: string
  amount: number
  currency: string
  business: string
  lang: string
  day: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return fail('METODO', 405)

  let input: { action?: string; token?: string; order_id?: string }
  try {
    input = await req.json()
  } catch {
    return fail('DATOS_INVALIDOS')
  }
  const apptToken = String(input.token || '')
  if (!/^[a-f0-9]{16,64}$/i.test(apptToken)) return fail('CITA_NO_EXISTE', 404)

  // Al cobrar, se alarga el plazo del hueco guardado; si ya caducó, no se cobra (RESERVA_CADUCADA)
  const { data: t, error: te } = await admin.rpc('deposit_order_target', { p_token: apptToken, p_extend: input.action === 'capture' })
  if (te) return fail(code(te, 'PAGO_NO_DISPONIBLE'))
  const target = t as Target
  if (target.paid) return json({ paid: true })

  try {
    const pp = await paypalSession(!!target.sandbox)

    if (input.action === 'create') {
      const en = target.lang === 'en'
      const { ok, data } = await paypal(pp, '/v2/checkout/orders', {
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: apptToken.slice(0, 32),
          custom_id: target.appointment_id,
          description: `${en ? 'Deposit' : 'Depósito'} · ${target.business} · ${target.day}`.slice(0, 127),
          amount: { currency_code: target.currency, value: Number(target.amount).toFixed(2) },
          // El dinero va a la cuenta PayPal del negocio, no a la de Citora
          payee: { email_address: target.payee },
        }],
        application_context: { brand_name: target.business.slice(0, 127), shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' },
      })
      if (!ok || !data.id) {
        console.error('create', JSON.stringify(data).slice(0, 500))
        return fail('PAGO_FALLIDO', 502)
      }
      return json({ id: data.id })
    }

    if (input.action === 'capture') {
      const orderId = String(input.order_id || '')
      if (!/^[A-Z0-9]{5,40}$/.test(orderId)) return fail('PEDIDO_NO_EXISTE', 404)
      let { ok, data } = await paypal(pp, `/v2/checkout/orders/${orderId}/capture`, undefined, `deposit-${orderId}`)
      // Si ya se cobró antes (petición repetida) o la respuesta es dudosa: lo que diga PayPal del pedido
      if (!ok || data?.status !== 'COMPLETED') ({ ok, data } = await paypal(pp, `/v2/checkout/orders/${orderId}`, null))
      const unit = data?.purchase_units?.[0]
      const capture = unit?.payments?.captures?.[0]
      // Que el pedido sea de ESTA cita y esté cobrado de verdad
      if (!ok || data?.status !== 'COMPLETED' || capture?.status !== 'COMPLETED' || unit?.custom_id !== target.appointment_id) {
        return fail('PAGO_NO_COMPLETADO', 402)
      }
      const { error } = await admin.rpc('deposit_paid', {
        p_token: apptToken, p_capture: capture.id, p_amount: Number(capture.amount.value), p_currency: capture.amount.currency_code,
      })
      if (error) return fail(code(error, 'PAGO_FALLIDO'), 500)
      return json({ paid: true })
    }

    return fail('DATOS_INVALIDOS')
  } catch (e) {
    return fail(e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : 'PAGO_FALLIDO', 500)
  }
})
