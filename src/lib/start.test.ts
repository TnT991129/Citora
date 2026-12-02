import { describe, expect, it } from 'vitest'
import { startRoute } from './start'

const at = (url: string) => {
  const u = new URL(url, 'https://citora-app.com')
  return { pathname: u.pathname, search: u.search, hash: u.hash }
}

describe('qué versión abrir según la dirección', () => {
  it('la raíz es la internacional para todos y /cu/ la de Cuba', () => {
    expect(startRoute(at('/'), '/')).toEqual({ market: 'int' })
    expect(startRoute(at('/crear'), '/')).toEqual({ market: 'int' })
    expect(startRoute(at('/?r=ABC-1234'), '/')).toEqual({ market: 'int' })
    expect(startRoute(at('/cu/'), '/')).toEqual({ market: 'cu' })
    expect(startRoute(at('/cu/barberia-leo/panel-admin'), '/')).toEqual({ market: 'cu' })
  })

  it('las direcciones de /int/ de antes llevan a lo mismo en la raíz', () => {
    expect(startRoute(at('/int/'), '/')).toEqual({ go: '/' })
    expect(startRoute(at('/int/?c=barberia-leo'), '/')).toEqual({ go: '/?c=barberia-leo' })
    expect(startRoute(at('/int/barberia-leo/client/reservar'), '/')).toEqual({ go: '/barberia-leo/client/reservar' })
  })

  it('los enlaces de negocio en la raíz se abren ahí, mirando antes su versión', () => {
    expect(startRoute(at('/barberia-leo/panel-admin'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?c=Barberia-Leo&v=reservar'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?p=barberia-leo'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/barberia-leo'), '/')).toEqual({ slug: 'barberia-leo' })
  })

  it('funciona con el sitio en una subcarpeta (GitHub Pages sin dominio)', () => {
    expect(startRoute(at('/citora/int/crear'), '/citora/')).toEqual({ go: '/citora/crear' })
    expect(startRoute(at('/citora/'), '/citora/')).toEqual({ market: 'int' })
    expect(startRoute(at('/citora/cu/crear'), '/citora/')).toEqual({ market: 'cu' })
  })
})
