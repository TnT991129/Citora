import { describe, expect, it, vi } from 'vitest'
import { freshTokenFetch } from './freshToken'

const URL_REST = 'https://x.supabase.co/rest/v1/businesses'
const expired = () => new Response('{"code":"PGRST303","message":"JWT expired"}', { status: 401 })
const auth = (init?: RequestInit) => new Headers(init?.headers).get('Authorization')
const send = (token: string) => ({ method: 'POST', body: '{}', headers: { Authorization: `Bearer ${token}`, apikey: 'k' } })
const server = () => vi.fn(async (_: RequestInfo | URL, init?: RequestInit) => (auth(init) === 'Bearer nuevo' ? new Response('ok') : expired()))

describe('sesión caducada según el servidor', () => {
  it('la renueva una sola vez para todas las peticiones y las repite', async () => {
    const net = server()
    const renew = vi.fn(async () => 'nuevo')
    const f = freshTokenFetch(renew, net)
    const all = await Promise.all([1, 2, 3].map(() => f(URL_REST, send('viejo'))))
    expect(all.map((r) => r.status)).toEqual([200, 200, 200])
    expect(renew).toHaveBeenCalledTimes(1)
    expect(net.mock.calls.at(-1)![1]).toMatchObject({ method: 'POST', body: '{}' })
  })

  it('si no se puede renovar, devuelve el error y no insiste', async () => {
    const net = server()
    expect((await freshTokenFetch(async () => null, net)(URL_REST, send('viejo'))).status).toBe(401)
    expect((await freshTokenFetch(async () => { throw new Error('sin red') }, net)(URL_REST, send('viejo'))).status).toBe(401)
    expect(net).toHaveBeenCalledTimes(2)
  })

  it('no toca otros errores ni las peticiones de la propia sesión', async () => {
    const renew = vi.fn(async () => 'nuevo')
    await freshTokenFetch(renew, async () => new Response('{"message":"permission denied"}', { status: 401 }))(URL_REST, send('viejo'))
    await freshTokenFetch(renew, async () => expired())('https://x.supabase.co/auth/v1/user', send('viejo'))
    expect(renew).not.toHaveBeenCalled()
  })
})
