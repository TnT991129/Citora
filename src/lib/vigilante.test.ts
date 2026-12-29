import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: script de GitHub Actions en JavaScript, sin tipos
import { auditProblems, compare, cronProblems, everyMinutes, jobsInSql, message, seal, unseal, workflowProblems } from '../../scripts/vigilante.mjs'

const H = 3600_000
const now = Date.parse('2026-12-30T15:00:00Z') // miércoles
const job = (o = {}) => ({ name: 'a', schedule: '0 * * * *', active: true, minutes_ago: 30, last: ['succeeded', 'succeeded'], ...o })
const ids = (list: { id: string }[]) => list.map((p) => p.id)

describe('vigilante: tareas automáticas', () => {
  it('sabe cada cuánto toca cada tarea de los .sql', () => {
    const sql = readFileSync(join(__dirname, '../../supabase/schema.sql'), 'utf8')
    expect(jobsInSql(sql)).toContain('citora-recordatorios')
    expect(['*/5 * * * *', '20 * * * *', '45 8 * * *'].map(everyMinutes)).toEqual([5, 60, 1440])
  })
  it('avisa si falta, está parada o falla, y no por un tropiezo suelto', () => {
    expect(cronProblems(['a'], [job()])).toEqual([])
    expect(ids(cronProblems(['a', 'b'], [job()]))).toEqual(['tarea-falta:b'])
    expect(ids(cronProblems(['a'], [job({ active: false })]))).toEqual(['tarea-falta:a'])
    expect(cronProblems(['a'], [job({ minutes_ago: 125 })])).toEqual([])
    expect(ids(cronProblems(['a'], [job({ minutes_ago: 131 })]))).toEqual(['tarea-parada:a'])
    expect(cronProblems(['a'], [job({ schedule: '45 8 * * *', minutes_ago: 1500 })])).toEqual([])
    expect(cronProblems(['a'], [job({ last: ['failed', 'succeeded'] })])).toEqual([])
    expect(ids(cronProblems(['a'], [job({ last: ['failed', 'failed'] })]))).toEqual(['tarea-falla:a'])
    expect(cronProblems(['a'], [job({ minutes_ago: null, last: [] })])).toEqual([])
  })
})

describe('vigilante: respaldos, publicación y librerías', () => {
  const at = (h: number, conclusion = 'success') => ({ conclusion, created_at: new Date(now - h * H).toISOString() })
  it('mira el último respaldo bueno y la última publicación', () => {
    expect(workflowProblems({ 'backup-db.yml': [at(5)], 'deploy.yml': [at(1, 'cancelled'), at(2)], 'restore-test.yml': [] }, now)).toEqual([])
    expect(ids(workflowProblems({ 'backup-db.yml': [at(5, 'failure'), at(31)], 'deploy.yml': [at(1, 'failure')], 'restore-test.yml': [at(9)] }, now)))
      .toEqual(['respaldo', 'accion:deploy.yml'])
  })
  it('solo avisa de fallos graves, también en librerías que vienen dentro de otras', () => {
    const v = (name: string, severity: string) => ({ name, severity })
    expect(ids(auditProblems({ vulnerabilities: { a: v('a', 'high'), b: v('b', 'moderate'), c: v('c', 'critical') } }))).toEqual(['libreria:a', 'libreria:c'])
  })
})

describe('vigilante: cuándo escribe', () => {
  const down = { web: [{ id: 'web', text: 'caída' }] }
  const start = { weekly: now - H }
  it('avisa una vez, lo recuerda al día siguiente y dice cuándo se arregla', () => {
    const a = compare(start, down, now)
    expect(message(a, now)).toContain('🔴')
    const b = compare(a.state, down, now + H)
    expect(message(b, now + H)).toBe('')
    const c = compare(b.state, down, now + 24 * H)
    expect(message(c, now + 24 * H)).toContain('🟠')
    const d = compare(c.state, { web: [] }, now + 25 * H)
    expect(message(d, now + 25 * H)).toContain('🟢')
    expect(d.state.problems).toEqual({})
  })
  it('si no pudo comprobar, no lo da por resuelto, y avisa a la sexta', () => {
    let r = compare(start, down, now)
    for (let i = 1; i <= 5; i++) {
      r = compare(r.state, { web: null }, now + i)
      expect(message(r, now + i)).toBe('')
    }
    r = compare(r.state, { web: null }, now + 6)
    expect(r.fresh).toHaveLength(1)
    r = compare(r.state, { web: null }, now + 7)
    expect(r.fresh).toHaveLength(0)
  })
  it('lo que no es urgente no se repite cada día', () => {
    const lib = { lib: [{ id: 'l', text: 'x', once: true }] }
    expect(message(compare(compare(start, lib, now).state, lib, now + 30 * H), now + 30 * H)).toBe('')
  })
  it('se presenta la primera vez y manda un solo resumen los lunes', () => {
    const first = compare({}, { web: [] }, now)
    expect(message(first, now)).toContain('Todo en orden')
    const monday = Date.parse('2027-01-04T13:07:00Z')
    const r = compare(first.state, { web: [] }, monday)
    expect(message(r, monday)).toContain('Todo en orden')
    expect(message(compare(r.state, { web: [] }, monday + H), monday + H)).toBe('')
  })
  it('la memoria va cifrada', () => {
    const box = seal({ x: 'secreto' }, 'clave')
    expect(box.toString()).not.toContain('secreto')
    expect(unseal(box, 'clave')).toEqual({ x: 'secreto' })
    expect(unseal(box, 'otra')).toEqual({})
  })
})
