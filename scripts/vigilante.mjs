// El vigilante de Citora (ver .github/workflows/vigilante.yml). Solo mira y avisa por Telegram: de la base de
// datos solo lee. El registro de GitHub es público: aquí no se escribe nunca el detalle de un problema.
import { execFile } from 'node:child_process'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const SITE = (process.env.SITE_URL || 'https://citora-app.com').replace(/\/$/, '')
const STATE_FILE = process.env.STATE_FILE || 'vigilante-estado.bin'
const HOUR = 3600_000
const run = promisify(execFile)
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

// ---------- Decisiones (sin red: se prueban en src/lib/vigilante.test.ts) ----------
// Un problema es { id, text, once? }. once: no se recuerda cada día (no es urgente).

/** Cada cuántos minutos toca una tarea. Solo las formas que usa Citora: cada N minutos, cada hora y cada día */
export function everyMinutes(schedule) {
  const [min, hour] = schedule.split(' ')
  if (min.startsWith('*/')) return Number(min.slice(2))
  return hour === '*' ? 60 : 1440
}

/** Las tareas que deberían existir, sacadas de los propios archivos .sql */
export const jobsInSql = (sql) => [...sql.matchAll(/cron\.schedule\('([^']+)',\s*'([^']+)'/g)].map((m) => m[1])

/** jobs: [{ name, schedule, active, minutes_ago, last: ['succeeded', ...] }], lo último primero */
export function cronProblems(expected, jobs) {
  const out = expected.filter((name) => !jobs.some((j) => j.name === name && j.active))
    .map((name) => ({ id: `tarea-falta:${name}`, text: `La tarea automática «${name}» no está puesta o está parada.` }))
  for (const j of jobs) {
    if (!j.active) continue
    const every = everyMinutes(j.schedule)
    // Diaria: 30 horas. Las demás: dos turnos perdidos. Sin ninguna ejecución apuntada (recién creada), no se sabe
    if (j.minutes_ago != null && j.minutes_ago > (every === 1440 ? 1800 : every * 2 + 10)) {
      out.push({ id: `tarea-parada:${j.name}`, text: `La tarea automática «${j.name}» lleva ${Math.round(j.minutes_ago / 60)} h sin ejecutarse.` })
    } else if (j.last.length && j.last.slice(0, every === 1440 ? 1 : 2).every((s) => s === 'failed')) {
      out.push({ id: `tarea-falla:${j.name}`, text: `La tarea automática «${j.name}» está dando error.` })
    }
  }
  return out
}

/** runs: { archivo: [{ conclusion, created_at }] }, lo último primero */
export function workflowProblems(runs, now) {
  const out = []
  const backup = runs['backup-db.yml'].find((r) => r.conclusion === 'success')
  if (!backup || now - Date.parse(backup.created_at) > 30 * HOUR) {
    out.push({ id: 'respaldo', text: 'Hace más de 30 horas que no se hace un respaldo bueno de la base de datos.' })
  }
  const names = { 'deploy.yml': 'La última publicación de la web falló: sigue puesta la versión anterior.', 'restore-test.yml': 'La última prueba de restaurar el respaldo falló: puede que el respaldo no sirva.' }
  for (const [file, text] of Object.entries(names)) {
    const last = runs[file].find((r) => ['success', 'failure', 'timed_out', 'startup_failure'].includes(r.conclusion))
    if (last && last.conclusion !== 'success') out.push({ id: `accion:${file}`, text })
  }
  return out
}

export function auditProblems(report) {
  return Object.values(report.vulnerabilities)
    .filter((v) => ['high', 'critical'].includes(v.severity))
    .map((v) => ({ id: `libreria:${v.name}`, once: true, text: `La librería ${v.name} tiene un fallo de seguridad conocido (${v.severity === 'critical' ? 'crítico' : 'grave'}). No es una caída: pídele a Claude que lo revise.` }))
}

/**
 * Compara lo de ahora con lo que ya se sabía. results: { grupo: [problemas] }, o null si no se pudo comprobar:
 * entonces se conserva lo que había, y si pasa 6 veces seguidas también se avisa.
 */
export function compare(state, results, now) {
  const known = state.problems ?? {}
  const misses = {}
  const problems = {}
  const fresh = [], remind = [], solved = []
  for (const [group, found] of Object.entries(results)) {
    let list = found
    if (found === null) {
      misses[group] = (state.misses?.[group] ?? 0) + 1
      list = Object.entries(known).filter(([, p]) => p.group === group).map(([id, p]) => ({ id, text: p.text, once: p.once }))
      if (misses[group] >= 6 && !list.some((p) => p.id === `ciego:${group}`)) {
        list.push({ id: `ciego:${group}`, text: `Llevo varias revisiones sin poder comprobar: ${group}.` })
      }
    }
    for (const p of list) {
      const old = known[p.id]
      const due = old && !p.once && now - old.told >= 24 * HOUR
      if (!old) fresh.push(p.text)
      else if (due) remind.push(p.text)
      problems[p.id] = { group, text: p.text, once: p.once, since: old?.since ?? now, told: old && !due ? old.told : now }
    }
  }
  for (const [id, p] of Object.entries(known)) if (!problems[id]) solved.push(p.text)
  return { fresh, remind, solved, state: { ...state, problems, misses } }
}

const list = (title, items) => items.length ? `${title}\n${items.map((t) => `• ${t}`).join('\n')}` : ''

/** El mensaje que toca mandar, o '' si no hay nada nuevo. Los lunes, un resumen: si no llega, el vigilante está parado */
export function message({ fresh, remind, solved, state }, now) {
  const first = !state.weekly
  const monday = new Date(now).getUTCDay() === 1 && new Date(now).getUTCHours() >= 13 && now - state.weekly > 2 * 24 * HOUR
  const parts = [list('🔴 Citora: hay algo que mirar', fresh), list('🟠 Sigue sin resolverse', remind), list('🟢 Resuelto', solved)]
  if (first || monday) {
    state.weekly = now
    const open = Object.values(state.problems).map((p) => p.text)
    if (first) parts.push('👋 El vigilante de Citora está en marcha. Te escribiré solo si algo falla o se arregla, y cada lunes con un resumen.')
    if (!open.length) parts.push('✅ Todo en orden.')
    else if (!first) parts.push(list('📋 Resumen de la semana. Pendiente:', open))
  }
  return parts.filter(Boolean).join('\n\n').slice(0, 4000)
}

// ---------- Comprobaciones ----------

const get = (url, options = {}) => fetch(url, { signal: AbortSignal.timeout(15000), ...options })

/** Tres intentos: un corte de unos segundos no despierta a nadie */
async function steady(check, pause = 15000) {
  for (let i = 0; i < 3; i++) {
    if (i) await wait(pause)
    try {
      if (await check()) return true
    } catch { /* otro intento */ }
  }
  return false
}

async function web() {
  const ok = await steady(async () => {
    const page = await get(`${SITE}/?vigilante=${Date.now()}`)
    const html = await page.text()
    const js = html.match(/src="([^"]+\.js)"/)?.[1]
    return page.ok && html.includes('id="root"') && js && (await get(new URL(js, `${SITE}/`))).ok
  })
  return ok ? [] : [{ id: 'web', text: `La web no abre bien: ${SITE}` }]
}

const { SUPABASE_URL = '', ANON_KEY = '', DB_URL = '', GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env
const rest = (path, body) => get(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`, {
  headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, ...(body && { method: 'POST', body: JSON.stringify(body) }),
})

async function api() {
  const ok = await steady(async () => {
    const res = await rest('rpc/get_public_prices', {})
    return res.ok && (await res.json()) !== null
  })
  return ok ? [] : [{ id: 'api', text: 'El servidor (Supabase) no responde: los clientes no pueden reservar ni los negocios entrar.' }]
}

/** Una consulta que devuelve JSON, en una transacción de solo lectura: Postgres rechaza cualquier cambio */
async function sql(query) {
  const { stdout } = await run('psql', [DB_URL, '-XqtA', '-v', 'ON_ERROR_STOP=1', '-c', 'begin transaction read only',
    '-c', "set local statement_timeout = '20s'", '-c', query, '-c', 'commit'], { timeout: 40000, env: { ...process.env, PGCONNECT_TIMEOUT: '10' } })
  return JSON.parse(stdout)
}

/** Lo mismo que ve un cliente al elegir día, con un negocio activo de verdad. Solo mira: no reserva */
async function booking() {
  const slug = await sql(`select coalesce(to_json(min(slug)), 'null') from public.businesses
    where public.business_effective_plan(plan, trial_ends_at, paid_until) is not null`)
  if (!slug) return []
  const day = (n) => new Date(Date.now() + n * 24 * HOUR).toISOString().slice(0, 10)
  const ok = await steady(async () => {
    const [business, days] = await Promise.all([
      rest('rpc/get_public_business', { p_slug: slug }),
      rest('rpc/get_available_days', { p_slug: slug, p_from: day(1), p_to: day(7), p_duration: 30 }),
    ])
    return business.ok && (await business.json()) !== null && days.ok && Array.isArray(await days.json())
  })
  return ok ? [] : [{ id: 'reservas', text: 'La página de reservas no carga los horarios: los clientes no pueden reservar.' }]
}

export const CRON_SQL = `select coalesce(json_agg(json_build_object('name', j.jobname, 'schedule', j.schedule, 'active', j.active,
    'minutes_ago', (select extract(epoch from now() - max(d.start_time)) / 60 from cron.job_run_details d where d.command = j.command),
    'last', (select coalesce(json_agg(x.status), '[]') from (select d.status from cron.job_run_details d
      where d.command = j.command and d.status in ('succeeded', 'failed') order by d.runid desc limit 2) x))), '[]')
  from cron.job j where j.jobname like 'citora-%'`
// Por command y no por jobid: cada vez que se aplica schema.sql, las tareas se vuelven a crear con otro número

async function cron() {
  const read = (f) => jobsInSql(readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8'))
  const has = await sql(`select json_build_object('tg', to_regclass('public.telegram_settings') is not null, 'wait', to_regclass('public.waitlist_telegram') is not null)`)
  const expected = [...read('schema.sql'), ...(has.tg ? read('telegram.sql') : []), ...(has.wait ? read('telegram-espera.sql') : [])]
  return cronProblems(expected, await sql(CRON_SQL))
}

/** Los avisos (push, correo, Telegram) salen por pg_net, que guarda unas horas la respuesta de cada envío */
export const NET_SQL = `select to_json(count(*)) from net._http_response
  where created > now() - interval '2 hours' and (timed_out or error_msg is not null or status_code >= 400)`

async function notices() {
  const n = await sql(NET_SQL)
  return n >= 3 ? [{ id: 'avisos', text: 'Están fallando envíos automáticos (notificaciones, correos o recordatorios).' }] : []
}

/** ¿Alguien sin cuenta puede leer alguna tabla? Se intenta de verdad, con la clave pública de la web */
async function privacy() {
  const tables = await sql(`select coalesce(json_agg(json_build_object('name', c.relname, 'open', c.relkind in ('r', 'p') and not c.relrowsecurity)), '[]')
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')`)
  const out = tables.filter((t) => t.open).map((t) => ({ id: `sin-reglas:${t.name}`, text: `URGENTE: la tabla «${t.name}» no tiene activada la protección por negocio (RLS).` }))
  for (let i = 0; i < tables.length; i += 8) {
    await Promise.all(tables.slice(i, i + 8).map(async ({ name }) => {
      const res = await rest(`${encodeURIComponent(name)}?limit=1`)
      if (res.status >= 500) throw new Error('sin respuesta')
      if (res.ok && (await res.json()).length) out.push({ id: `publico:${name}`, text: `URGENTE: cualquiera puede leer la tabla «${name}» sin tener cuenta.` })
    }))
  }
  return out
}

async function workflows() {
  const files = ['backup-db.yml', 'deploy.yml', 'restore-test.yml']
  const lists = await Promise.all(files.map(async (f) => {
    const res = await get(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${f}/runs?branch=main&status=completed&per_page=20`,
      { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } })
    if (!res.ok) throw new Error('GitHub')
    return [f, (await res.json()).workflow_runs]
  }))
  return workflowProblems(Object.fromEntries(lists), Date.now())
}

async function libraries() {
  // Con fallos, npm audit termina en error pero deja igual el informe
  const { stdout } = await run('npm', ['audit', '--omit=dev', '--package-lock-only', '--json'], { timeout: 60000, maxBuffer: 1e8 }).catch((e) => e)
  return auditProblems(JSON.parse(stdout))
}

// ---------- Telegram y memoria ----------

const TOKEN = process.env.VIGILANTE_BOT_TOKEN || ''
const CHAT = process.env.VIGILANTE_CHAT_ID || ''

async function telegram(method, body) {
  for (let i = 0; i < 3; i++) {
    if (i) await wait(5000)
    try {
      const res = await get(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json()
      if (json.ok) return json.result
    } catch { /* sin el detalle: la dirección lleva la clave */ }
  }
  throw new Error('Telegram no aceptó el mensaje. Revisa VIGILANTE_BOT_TOKEN y VIGILANTE_CHAT_ID.')
}

/** Aún sin VIGILANTE_CHAT_ID: a quien haya escrito al bot le dice, solo a él, su número */
async function tellChatIds() {
  const updates = await telegram('getUpdates', {})
  const chats = new Set(updates.filter((u) => u.message?.chat?.type === 'private').map((u) => u.message.chat.id))
  for (const id of chats) await telegram('sendMessage', { chat_id: id, text: `Tu número de chat es ${id}\n\nGuárdalo en GitHub como VIGILANTE_CHAT_ID y vuelve a lanzar el vigilante.` })
  console.log(chats.size ? 'Mira Telegram: el bot te ha escrito tu número de chat.' : '::warning::Escribe primero /start a tu bot en Telegram y vuelve a lanzar esto.')
}

const key = (secret) => createHash('sha256').update(`vigilante:${secret}`).digest()

export function seal(state, secret) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key(secret), iv)
  const data = Buffer.concat([c.update(JSON.stringify(state)), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), data])
}

/** Sin memoria o con otra clave, se empieza de cero */
export function unseal(buffer, secret) {
  try {
    const d = createDecipheriv('aes-256-gcm', key(secret), buffer.subarray(0, 12), { authTagLength: 16 })
    d.setAuthTag(buffer.subarray(12, 28))
    return JSON.parse(Buffer.concat([d.update(buffer.subarray(28)), d.final()]).toString())
  } catch {
    return {}
  }
}

async function main() {
  if (!TOKEN) return console.log('::warning::El vigilante está apagado: falta el secreto VIGILANTE_BOT_TOKEN (ver README).')
  if (!CHAT) return await tellChatIds()

  const checks = {
    'la web': web, 'el servidor': api, 'las reservas': booking, 'las tareas automáticas': cron, 'los avisos': notices,
    'la privacidad de los datos': privacy, 'los respaldos y la publicación': workflows, 'las librerías': libraries,
  }
  const results = Object.fromEntries(await Promise.all(Object.entries(checks).map(async ([name, check]) => {
    try {
      return [name, await check()]
    } catch {
      return [name, null]
    }
  })))
  // Con el servidor caído, lo demás también falla: basta con un aviso
  if (results['el servidor'].length && results['las reservas']?.length) results['las reservas'] = null

  const now = Date.now()
  const outcome = compare(existsSync(STATE_FILE) ? unseal(readFileSync(STATE_FILE), TOKEN) : {}, results, now)
  const text = message(outcome, now)
  if (text) await telegram('sendMessage', { chat_id: CHAT, text, link_preview_options: { is_disabled: true } })
  // Después de avisar: si Telegram falla, la próxima vez lo intenta de nuevo
  writeFileSync(STATE_FILE, seal(outcome.state, TOKEN))
  const missed = Object.values(results).filter((r) => r === null).length
  console.log(`Comprobado: ${Object.keys(checks).length - missed} de ${Object.keys(checks).length}. ${text ? 'Mensaje enviado.' : 'Sin novedades.'}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    // Solo el mensaje propio de Telegram: los demás errores podrían llevar datos o claves
    console.log(`::error::${e.message?.startsWith('Telegram') ? e.message : 'El vigilante no pudo terminar.'}`)
    process.exitCode = 1
  })
}
