import { loyaltyCard } from '../lib/loyalty'
import { t, tn } from '../lib/i18n'

/** La tarjeta de sellos, igual para el cliente y para el dueño */
export function StampCard({ balance, every, reward, title }: { balance: number; every: number; reward: string | null; title?: string }) {
  const c = loyaltyCard(balance, every)
  // Recién completada: se ve llena, no vacía
  const filled = c.rewards > 0 && c.stamps === 0 ? c.every : c.stamps
  const prize = reward || t('tu premio')
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-bold">{title || t('Tarjeta de fidelidad')}</p>
        <p className="shrink-0 text-sm tabular-nums text-slate-500">{t('{n} de {total}', { n: filled, total: c.every })}</p>
      </div>
      {c.every <= 15 ? (
        <div className="mt-3 flex flex-wrap gap-2" aria-hidden>
          {Array.from({ length: c.every }, (_, i) => (
            <span
              key={i}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${i < filled ? 'bg-brand text-white' : 'border-2 border-dashed border-slate-300 text-slate-400'}`}
            >
              {i < filled ? '✓' : i === c.every - 1 ? '🎁' : ''}
            </span>
          ))}
        </div>
      ) : (
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-brand" style={{ width: `${(filled / c.every) * 100}%` }} />
        </div>
      )}
      <p className="mt-3 text-sm text-slate-600">
        {c.rewards > 0
          ? <b className="text-emerald-800">{tn(c.rewards, '{n} premio listo: {prize}', '{n} premios listos: {prize}', { prize })}</b>
          : tn(c.left, 'Falta {n} visita para: {prize}', 'Faltan {n} visitas para: {prize}', { prize })}
      </p>
    </div>
  )
}
