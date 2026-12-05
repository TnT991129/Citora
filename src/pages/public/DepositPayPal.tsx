// El cliente paga el depósito de su cita con PayPal o con tarjeta (sin cuenta de PayPal), desde la página
// de su cita. El dinero va directo a la cuenta PayPal del negocio (ver supabase/functions/paypal-deposit):
// Citora solo crea el pedido y, cuando PayPal confirma el cobro, apunta el depósito en la cita.
import { useEffect, useRef, useState } from 'react'
import { Alert, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/i18n'

interface PayPalButtonsApi {
  Buttons: (opts: {
    style?: Record<string, string | number>
    createOrder: () => Promise<string>
    onApprove: (data: { orderID: string }) => Promise<void>
    onError: (err: unknown) => void
  }) => { render: (el: HTMLElement) => Promise<void>; close: () => Promise<void> }
}

// Este SDK va con otra moneda y otro destinatario que el de la mensualidad (PayPalPay): se carga con su
// propio nombre (data-namespace) para que los dos no se pisen
const NS = 'paypalDeposit'
const loading = new Map<string, Promise<PayPalButtonsApi>>()

function loadSdk(clientId: string, currency: string, payee: string): Promise<PayPalButtonsApi> {
  const key = `${clientId}|${currency}|${payee}`
  const cached = loading.get(key)
  if (cached) return cached
  const p = new Promise<PayPalButtonsApi>((resolve, reject) => {
    // Otro destinatario o moneda: el SDK anterior se quita (solo puede haber uno con este nombre)
    document.querySelectorAll(`script[data-namespace="${NS}"]`).forEach((s) => s.remove())
    delete (window as unknown as Record<string, unknown>)[NS]
    const s = document.createElement('script')
    s.src = 'https://www.paypal.com/sdk/js?' + new URLSearchParams({
      'client-id': clientId,
      currency,
      intent: 'capture',
      components: 'buttons',
      'disable-funding': 'paylater,credit',
      // El destinatario del pago (la cuenta PayPal del negocio): PayPal lo exige al pagar a otra cuenta
      'merchant-id': payee,
    }).toString()
    s.async = true
    s.dataset.namespace = NS
    s.onload = () => {
      const api = (window as unknown as Record<string, PayPalButtonsApi | undefined>)[NS]
      if (api) resolve(api)
      else reject(new Error('PAGO_NO_DISPONIBLE'))
    }
    s.onerror = () => {
      loading.delete(key)
      reject(new Error('PAGO_NO_DISPONIBLE'))
    }
    document.head.appendChild(s)
  })
  loading.set(key, p)
  return p
}

async function callDeposit<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('paypal-deposit', { body })
  if (error) {
    let code = 'PAGO_FALLIDO'
    try {
      const ctx = (error as { context?: Response }).context
      const j = ctx ? await ctx.json() : null
      if (j?.error) code = j.error
    } catch {
      /* sin detalle: error genérico */
    }
    throw new Error(code)
  }
  return data as T
}

export function DepositPayPal({ token, clientId, currency, payee, onPaid }: {
  token: string
  clientId: string
  currency: string
  payee: string
  onPaid: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const paidRef = useRef(onPaid)
  paidRef.current = onPaid
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    let buttons: { close: () => Promise<void> } | null = null
    loadSdk(clientId, currency, payee)
      .then((pp) => {
        if (!alive || !box.current) return
        const b = pp.Buttons({
          style: { layout: 'vertical', color: 'gold', shape: 'pill', label: 'pay', height: 45 },
          createOrder: async () => {
            setError(null)
            const r = await callDeposit<{ id?: string; paid?: boolean }>({ action: 'create', token })
            if (r.paid || !r.id) {
              paidRef.current()
              throw new Error('YA_PAGADO')
            }
            return r.id
          },
          onApprove: async ({ orderID }) => {
            setBusy(true)
            try {
              await callDeposit({ action: 'capture', token, order_id: orderID })
              paidRef.current()
            } catch (e) {
              setError(e instanceof Error && e.message === 'PAGO_NO_COMPLETADO'
                ? errorMessage(e)
                : t('No pudimos confirmar tu pago. Si PayPal te cobró, no pagues otra vez: avisa al negocio por WhatsApp.'))
            } finally {
              setBusy(false)
            }
          },
          onError: (e) => {
            if (e instanceof Error && e.message === 'YA_PAGADO') return
            setError(errorMessage(e instanceof Error ? e : new Error('PAGO_FALLIDO')))
          },
        })
        buttons = b
        return b.render(box.current).then(() => alive && setReady(true))
      })
      .catch((e) => alive && setError(errorMessage(e)))
    return () => {
      alive = false
      buttons?.close().catch(() => {})
    }
  }, [clientId, currency, payee, token])

  return (
    <div className="space-y-2">
      {!ready && !error && <PageLoader />}
      {busy && <Alert kind="info">{t('Confirmando tu pago con PayPal… no cierres esta pantalla.')}</Alert>}
      {/* Fondo blanco también en modo oscuro: el formulario de tarjeta de PayPal está pensado para fondo claro */}
      <div ref={box} style={{ colorScheme: 'light', backgroundColor: '#ffffff' }} className={`w-full rounded-2xl p-3 ${busy ? 'pointer-events-none opacity-50' : ''}`} />
      {error && <Alert>{error}</Alert>}
    </div>
  )
}
