import { describe, expect, it } from 'vitest'
import { startRoute } from './start'

const at = (url: string) => {
  const u = new URL(url, 'https://citora-app.com')
  return { pathname: u.pathname, search: u.search, hash: u.hash }
}

describe('qué versión abrir según la dirección', () => {
  it('la raíz es la internacional y /cu/ la de Cuba', () => {
    expect(startRoute(at('/'), '/', false, null)).toEqual({ market: 'int' })
    expect(startRoute(at('/crear'), '/', false, null)).toEqual({ market: 'int' })
    expect(startRoute(at('/cu/'), '/', false, null)).toEqual({ market: 'cu', pref: 'cu' })
    expect(startRoute(at('/cu/barberia-leo/panel-admin'), '/', false, null)).toEqual({ market: 'cu', pref: 'cu' })
  })

  it('las direcciones de /int/ de antes llevan a lo mismo en la raíz', () => {
    expect(startRoute(at('/int/'), '/', false, null)).toEqual({ go: '/' })
    expect(startRoute(at('/int/?c=barberia-leo'), '/', false, null)).toEqual({ go: '/?c=barberia-leo' })
    expect(startRoute(at('/int/barberia-leo/client/reservar'), '/', false, null)).toEqual({ go: '/barberia-leo/client/reservar' })
  })

  it('los enlaces de negocio en la raíz se abren ahí, mirando antes su versión', () => {
    expect(startRoute(at('/barberia-leo/panel-admin'), '/', true, 'cu')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?c=Barberia-Leo&v=reservar'), '/', true, null)).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?p=barberia-leo'), '/', false, null)).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/barberia-leo'), '/', false, null)).toEqual({ slug: 'barberia-leo' })
  })

  it('la portada lleva a Cuba a quien está allí o ya la usa, salvo con ?int', () => {
    expect(startRoute(at('/'), '/', true, null)).toEqual({ go: '/cu/' })
    expect(startRoute(at('/entrar?x=1'), '/', false, 'cu')).toEqual({ go: '/cu/entrar?x=1' })
    expect(startRoute(at('/?r=ABC-1234'), '/', true, null)).toEqual({ go: '/cu/?r=ABC-1234' })
    expect(startRoute(at('/'), '/', true, 'int')).toEqual({ market: 'int' })
    expect(startRoute(at('/crear?int'), '/', true, 'cu')).toEqual({ market: 'int', pref: 'int' })
  })

  it('funciona con el sitio en una subcarpeta (GitHub Pages sin dominio)', () => {
    expect(startRoute(at('/citora/int/crear'), '/citora/', false, null)).toEqual({ go: '/citora/crear' })
    expect(startRoute(at('/citora/'), '/citora/', true, null)).toEqual({ go: '/citora/cu/' })
    expect(startRoute(at('/citora/cu/crear'), '/citora/', false, null)).toEqual({ market: 'cu', pref: 'cu' })
  })
})
