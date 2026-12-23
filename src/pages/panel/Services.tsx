import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Empty, Field, Modal, Toggle } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { cupRate, duration, money, price } from '../../lib/format'
import { imageExt, resizeImage, shrinkImage } from '../../lib/image'
import { supabase } from '../../lib/supabase'
import type { Service, ServiceOption } from '../../lib/types'
import { pricesUnreviewed } from '../../lib/onboarding'
import { usePanel } from './context'
import { Icon } from './Panel'
import { RateCard } from './RateCard'
import { t } from '../../lib/i18n'

// Las opciones nuevas no tienen id todavía: se lo pone la base de datos al guardar
type EditingOption = Omit<ServiceOption, 'id'> & { id?: string }
type Editing = Omit<Partial<Service>, 'options'> & {
  name: string
  price: number
  duration_min: number
  is_extra: boolean
  options: EditingOption[]
  multi_options: boolean
}

const MAX_OPTIONS = 12
// La principal (photo_url) y hasta 5 más (photos); ver services_guard en schema.sql
const MAX_PHOTOS = 6

/** Todas las fotos del servicio, la principal primero */
const photoList = (s: { photo_url?: string | null; photos?: string[] }) => [s.photo_url, ...(s.photos || [])].filter((u): u is string => Boolean(u))

export default function Services() {
  const { business, services, staff, reloadServices, onboarding, markStep } = usePanel()
  const example = pricesUnreviewed(onboarding)
  // De quién es cada servicio: si solo lo hace una persona del equipo, es suyo (lo pudo crear ella con su enlace)
  const [doers, setDoers] = useState<Record<string, string[]>>({})
  useEffect(() => {
    if (staff.length === 0) return setDoers({})
    supabase.from('staff_services').select('staff_id, service_id').then(({ data }) => {
      const map: Record<string, string[]> = {}
      for (const r of (data as { staff_id: string; service_id: string }[] | null) || []) (map[r.service_id] ||= []).push(r.staff_id)
      setDoers(map)
    })
  }, [staff, services])
  const ownerOf = (id: string) => {
    const ids = doers[id] || []
    return ids.length === 1 ? staff.find((x) => x.id === ids[0]) || null : null
  }
  const [editing, setEditing] = useState<Editing | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const rate = cupRate(business)
  const main = services.filter((s) => !s.is_extra)
  const extras = services.filter((s) => s.is_extra)

  const open = (e: Editing) => {
    setError(null)
    setEditing(e)
  }

  const save = async () => {
    if (!editing) return
    if (!editing.name.trim()) return setError(t('Escribe el nombre del servicio.'))
    const options = editing.options.map((o) => ({ ...o, name: o.name.trim(), price: Math.max(0, Number(o.price) || 0) }))
    if (options.length === 1) return setError(t('Pon al menos 2 opciones, o quítalas y deja un solo precio.'))
    if (options.some((o) => !o.name)) return setError(t('Escribe el nombre de cada opción.'))
    setBusy(true)
    setError(null)
    const payload = {
      name: editing.name.trim(),
      description: editing.description?.trim() || null,
      // Con opciones, la base de datos guarda como precio el de la más barata
      price: options.length ? Math.min(...options.map((o) => o.price)) : Math.max(0, Number(editing.price) || 0),
      duration_min: editing.duration_min,
      is_extra: editing.is_extra,
      // Solo si tiene o tenía opciones: así guardar un servicio normal vale también con un schema.sql anterior
      ...(options.length || services.find((s) => s.id === editing.id)?.options?.length
        ? { options, multi_options: options.length > 0 && editing.multi_options }
        : {}),
      // Igual: solo si se usa, para que valga también con una base anterior
      ...(editing.cleanup_min || services.find((s) => s.id === editing.id)?.cleanup_min ? { cleanup_min: editing.cleanup_min || 0 } : {}),
    }
    const { error } = editing.id
      ? await supabase.from('services').update(payload).eq('id', editing.id)
      : await supabase.from('services').insert({ ...payload, business_id: business.id, position: services.length })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setEditing(null)
    // Cambió un servicio: ya no son los de ejemplo
    markStep('precios')
    reloadServices()
  }

  const remove = async () => {
    if (!editing?.id) return
    const who = ownerOf(editing.id)
    if (who && !window.confirm(t('Este servicio es de {name}. ¿Seguro que quieres borrarlo? Dejará de salir en su lista.', { name: who.name }))) return
    setBusy(true)
    const { error } = await supabase.from('services').delete().eq('id', editing.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setEditing(null)
    reloadServices()
  }

  const toggle = async (s: Service, active: boolean) => {
    await supabase.from('services').update({ active }).eq('id', s.id)
    reloadServices()
  }

  // Guarda la lista de fotos: la primera es la principal (la que sale en la lista de servicios)
  const savePhotos = async (list: string[]) => {
    if (!editing?.id) return
    const change = { photo_url: list[0] || null, photos: list.slice(1) }
    const { error } = await supabase.from('services').update(change).eq('id', editing.id)
    if (error) throw error
    setEditing((e) => (e ? { ...e, ...change } : e))
    reloadServices()
  }

  const uploadPhotos = async (files: File[]) => {
    if (!editing?.id) return
    const list = photoList(editing)
    const room = MAX_PHOTOS - list.length
    const batch = files.filter((f) => f.type.startsWith('image/')).slice(0, room)
    setError(files.length > room ? t('Puedes tener hasta {MAX} fotos. Se subirán {room}.', { MAX: MAX_PHOTOS, room }) : null)
    setUploading(true)
    try {
      for (let i = 0; i < batch.length; i++) {
        // La principal, cuadrada y pequeña (sale en las listas); las demás, enteras para verlas en grande
        const blob = list.length === 0 ? await resizeImage(batch[i], 480) : await shrinkImage(batch[i], 1080)
        const path = `${business.id}/service-${editing.id}-${Date.now()}-${i}.${imageExt(blob)}`
        const { error: upErr } = await supabase.storage.from('logos').upload(path, blob, { contentType: blob.type })
        if (upErr) throw upErr
        list.push(supabase.storage.from('logos').getPublicUrl(path).data.publicUrl)
      }
      if (batch.length) await savePhotos(list)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const removePhoto = async (url: string) => {
    if (!editing) return
    try {
      await savePhotos(photoList(editing).filter((u) => u !== url))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  // Sube o baja dentro de su lista (principales o complementos) y deja las posiciones seguidas
  const moveItem = async (list: Service[], index: number, dir: -1 | 1) => {
    const j = index + dir
    if (j < 0 || j >= list.length) return
    const order = [...list]
    ;[order[index], order[j]] = [order[j], order[index]]
    const all = [...(list === main ? order : main), ...(list === extras ? order : extras)]
    await Promise.all(all.map((s, i) => (s.position === i ? null : supabase.from('services').update({ position: i }).eq('id', s.id))))
    reloadServices()
  }

  const row = (list: Service[]) => (s: Service, i: number) => (
    <div key={s.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 ${s.active ? '' : 'opacity-60'}`}>
      <div className="flex flex-col">
        <button onClick={() => moveItem(list, i, -1)} disabled={i === 0} className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-20" aria-label={t('Subir')}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 15l6-6 6 6" /></svg>
        </button>
        <button onClick={() => moveItem(list, i, 1)} disabled={i === list.length - 1} className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-20" aria-label={t('Bajar')}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      {s.photo_url && <img src={s.photo_url} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />}
      <button className="min-w-0 flex-1 text-left" onClick={() => open({ ...s, options: s.options || [], multi_options: Boolean(s.multi_options) })}>
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold">{s.is_extra ? '+ ' : ''}{s.name}</span>
          {ownerOf(s.id) && <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">{t('de')}{' '}{ownerOf(s.id)!.name.split(' ')[0]}</span>}
          {s.hidden_with_staff && !s.active && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{t('oculto: ya no está en el equipo')}</span>}
        </p>
        <p className="text-sm text-slate-500">
          {s.options?.length
            ? t('{length} opciones{v} · desde {price}', { length: s.options.length, v: s.multi_options ? t(' (puede elegir varias)') : '', price: price(s.price, business.currency, rate) })
            : price(s.price, business.currency, rate)}{s.duration_min > 0 && <> · {duration(s.duration_min)}</>}{Number(s.cleanup_min) > 0 && <> · {t('+{d} de limpieza', { d: duration(Number(s.cleanup_min)) })}</>}
        </p>
      </button>
      <Toggle checked={s.active} onChange={(v) => toggle(s, v)} label={s.active ? t('Visible') : t('Oculto')} />
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{t('Servicios')}</h1>
        <Button size="sm" onClick={() => open({ name: '', price: 0, duration_min: 60, is_extra: false, options: [], multi_options: false })}>{t('+ Servicio')}</Button>
      </div>
      <p className="text-sm text-slate-500">{t('Los servicios ocultos no aparecen en tu web, pero se guardan. Las citas ya hechas mantienen su precio.')}</p>

      {example && (
        <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <b>{t('Estos son de ejemplo.')}</b> {t('Toca cada uno y cambia los precios y duraciones por los tuyos: tus clientes los ven tal cual.')}
            <button onClick={() => markStep('precios')} className="mt-2 block font-bold text-amber-900 underline">{t('Ya los revisé, están bien')}</button>
          </div>
        </div>
      )}

      <RateCard />

      {main.length === 0 && <Empty title={t('No tienes servicios')}>{t('Añade el primero para que puedan reservar.')}</Empty>}
      <div className="space-y-2">{main.map(row(main))}</div>

      <section className="space-y-2 pt-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t('Complementos')}</h2>
            <p className="text-sm text-slate-500">{t('Extras opcionales que el cliente añade a un servicio, como un lavado o un diseño.')}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => open({ name: '', price: 0, duration_min: 15, is_extra: true, options: [], multi_options: false })}>{t('+ Complemento')}</Button>
        </div>
        {extras.length === 0 && <p className="rounded-2xl bg-white/60 px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-200">{t('Todavía no tienes complementos.')}</p>}
        <div className="space-y-2">{extras.map(row(extras))}</div>
      </section>

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={editing.id ? (editing.is_extra ? t('Editar complemento') : t('Editar servicio')) : editing.is_extra ? t('Nuevo complemento') : t('Nuevo servicio')}
          footer={
            <div className="flex gap-2">
              {editing.id && <Button variant="danger" onClick={remove} disabled={busy}>{t('Eliminar')}</Button>}
              <Button block onClick={save} loading={busy}>{t('Guardar')}</Button>
            </div>
          }
        >
          <div className="space-y-4">
            {editing.id ? (
              <div>
                <p className="mb-1.5 text-sm font-semibold">{t('Fotos')}</p>
                <div className="flex flex-wrap gap-2">
                  {photoList(editing).map((url, i) => (
                    <div key={url} className="relative">
                      <img src={url} alt="" className="h-16 w-16 rounded-xl object-cover" />
                      {i === 0 && <span className="absolute bottom-0.5 left-0.5 rounded-md bg-black/60 px-1 text-[10px] font-bold text-white">{t('Principal')}</span>}
                      <button
                        type="button"
                        onClick={() => removePhoto(url)}
                        aria-label={t('Quitar foto')}
                        className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-600 shadow ring-1 ring-slate-200 hover:text-red-600"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    </div>
                  ))}
                  {photoList(editing).length < MAX_PHOTOS && (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-400 hover:border-brand hover:text-brand disabled:opacity-50"
                      aria-label={t('Subir foto')}
                    >
                      {uploading ? <span className="text-xs">…</span> : <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>}
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{t('Hasta {n} fotos. Tus clientes las ven al tocar el servicio en tu web.', { n: MAX_PHOTOS })}</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    if (files.length) uploadPhotos(files)
                    e.target.value = ''
                  }}
                />
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('Guarda el servicio para poder añadirle fotos.')}</p>
            )}
            <Field label={t('Nombre')}><input className="input" value={editing.name} maxLength={80} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label={t('Descripción (opcional)')} hint={t('Qué incluye, cómo se hace, qué debe saber el cliente…')}>
              <textarea className="input min-h-[5.5rem]" rows={3} value={editing.description || ''} maxLength={600} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              {editing.options.length === 0 ? (
                <Field label={t('Precio ({currency})', { currency: business.currency })} hint={rate && editing.price > 0 ? `≈ ${money(Math.round(editing.price * rate), 'CUP')}` : undefined}>
                  <input className="input" type="number" min={0} step="any" inputMode="decimal" value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
                </Field>
              ) : (
                <Field label={t('Precio')}>
                  <p className="input flex items-center text-slate-500">{t('Según la opción')}</p>
                </Field>
              )}
              <Field label={editing.is_extra ? t('Tiempo que añade') : t('Duración')}>
                <select className="input" value={editing.duration_min} onChange={(e) => setEditing({ ...editing, duration_min: Number(e.target.value) })}>
                  {[...(editing.is_extra ? [0] : []), 5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((m) => <option key={m} value={m}>{m === 0 ? t('No añade tiempo') : duration(m)}</option>)}
                </select>
              </Field>
            </div>
            <Field
              label={t('Limpieza después')}
              hint={business.allow_overrun
                ? t('Tienes activado que las citas se pasen de tiempo, así que la limpieza no bloquea el turno siguiente.')
                : t('Tiempo para limpiar o preparar. No se puede reservar y el cliente no lo ve.')}
            >
              <select className="input" value={editing.cleanup_min || 0} onChange={(e) => setEditing({ ...editing, cleanup_min: Number(e.target.value) })}>
                {[...new Set([0, 5, 10, 15, 20, 30, 45, 60, editing.cleanup_min || 0])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m === 0 ? t('Sin limpieza') : duration(m)}</option>)}
              </select>
            </Field>
            <PriceOptions editing={editing} setEditing={setEditing} currency={business.currency} />
            <Toggle
              checked={editing.is_extra}
              onChange={(v) => setEditing({ ...editing, is_extra: v, duration_min: !v && editing.duration_min < 5 ? 15 : editing.duration_min })}
              label={t('Es un complemento (extra opcional que se añade a un servicio)')}
            />
            {error && <Alert>{error}</Alert>}
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Varias opciones de precio dentro de un mismo servicio; el cliente elige una (o varias, si se permite). Duran lo mismo. */
function PriceOptions({ editing, setEditing, currency }: {
  editing: Editing
  setEditing: (e: Editing) => void
  currency: string
}) {
  const opts = editing.options
  const set = (options: EditingOption[]) => setEditing({ ...editing, options })
  if (opts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-3">
        <p className="text-sm font-semibold">{t('¿El precio cambia según el caso?')}</p>
        <p className="text-xs text-slate-500">{t('Pon cada variante con su nombre y su precio. El cliente elige al reservar.')}</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          onClick={() => set([{ name: '', price: Number(editing.price) || 0 }, { name: '', price: Number(editing.price) || 0 }])}
        >
          {t('+ Añadir opciones de precio')}
        </Button>
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t('Opciones de precio')}</p>
        <button type="button" onClick={() => set([])} className="text-xs font-semibold text-slate-500 underline">{t('Quitar opciones')}</button>
      </div>
      {opts.map((o, i) => (
        <div key={o.id || `nueva-${i}`} className="flex items-center gap-2">
          <input
            className="input min-w-0 flex-1"
            placeholder={t('Nombre del servicio')}
            aria-label={t('Nombre de la opción {v}', { v: i + 1 })}
            value={o.name}
            maxLength={40}
            onChange={(e) => set(opts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
          />
          <input
            className="input w-28 shrink-0"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            aria-label={t('Precio de la opción {v} ({currency})', { v: i + 1, currency: currency })}
            value={o.price}
            onChange={(e) => set(opts.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))}
          />
          <button
            type="button"
            onClick={() => set(opts.filter((_, j) => j !== i))}
            aria-label={t('Quitar la opción {v}', { v: i + 1 })}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      ))}
      {opts.length < MAX_OPTIONS && (
        <Button size="sm" variant="ghost" onClick={() => set([...opts, { name: '', price: 0 }])}>{t('+ Otra opción')}</Button>
      )}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
          checked={editing.multi_options}
          onChange={(e) => setEditing({ ...editing, multi_options: e.target.checked })}
        />
        <span>
          <span className="block text-sm font-semibold">{t('El cliente puede elegir varias')}</span>
          <span className="block text-xs text-slate-500">{t('Se suman los precios de las que elija. Si no, elige solo una.')}</span>
        </span>
      </label>
      <p className="text-xs text-slate-500">{t('Precios en')}{' '}{currency}{t('. Todas duran lo mismo. Las citas ya hechas mantienen su precio.')}</p>
    </div>
  )
}
