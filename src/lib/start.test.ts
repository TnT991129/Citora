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

  it('/login y /registro, escritos a mano, llevan a Entrar y a Crear', () => {
    expect(startRoute(at('/login'), '/')).toEqual({ go: '/entrar' })
    expect(startRoute(at('/login/'), '/')).toEqual({ go: '/entrar/' })
    expect(startRoute(at('/registro?r=ABC-1234'), '/')).toEqual({ go: '/crear?r=ABC-1234' })
    expect(startRoute(at('/cu/login'), '/')).toEqual({ go: '/cu/entrar' })
    expect(startRoute(at('/citora/login'), '/citora/')).toEqual({ go: '/citora/entrar' })
    // Nada más cambia: un negocio cuyo nombre empieza igual sigue siendo un negocio
    expect(startRoute(at('/loginsa/client'), '/')).toEqual({ slug: 'loginsa' })
    expect(startRoute(at('/constructor'), '/')).toEqual({ slug: 'constructor' })
  })

  it('los enlaces de negocio en la raíz se abren ahí, mirando antes su versión', () => {
    expect(startRoute(at('/barberia-leo/panel-admin'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?c=Barberia-Leo&v=reservar'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/?p=barberia-leo'), '/')).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/barberia-leo'), '/')).toEqual({ slug: 'barberia-leo' })
  })

  it('las páginas para buscadores (/app/…) se abren en la internacional, también desde Cuba', () => {
    expect(startRoute(at('/app/barberias'), '/')).toEqual({ market: 'int' })
    expect(startRoute(at('/app/barberias'), '/', true)).toEqual({ market: 'int' })
    expect(startRoute(at('/cu/app/turnos?x=1'), '/')).toEqual({ go: '/app/turnos?x=1' })
    // "app" está reservado: no puede ser el enlace de un negocio
    expect(startRoute(at('/app'), '/')).toEqual({ market: 'int' })
  })

  it('a quien está en Cuba la portada lo lleva a /cu/, salvo con ?int', () => {
    expect(startRoute(at('/'), '/', true)).toEqual({ go: '/cu/' })
    expect(startRoute(at('/entrar'), '/', true)).toEqual({ go: '/cu/entrar' })
    expect(startRoute(at('/?r=ABC-1234'), '/', true)).toEqual({ go: '/cu/?r=ABC-1234' })
    expect(startRoute(at('/?int'), '/', true)).toEqual({ market: 'int', stayInt: true })
    expect(startRoute(at('/'), '/', true, true)).toEqual({ market: 'int' })
    // Los enlaces de negocio no se tocan: se abren con la versión de su negocio
    expect(startRoute(at('/barberia-leo/client'), '/', true)).toEqual({ slug: 'barberia-leo' })
    expect(startRoute(at('/cu/'), '/', true)).toEqual({ market: 'cu' })
  })

  it('funciona con el sitio en una subcarpeta (GitHub Pages sin dominio)', () => {
    expect(startRoute(at('/citora/int/crear'), '/citora/')).toEqual({ go: '/citora/crear' })
    expect(startRoute(at('/citora/'), '/citora/')).toEqual({ market: 'int' })
    expect(startRoute(at('/citora/cu/crear'), '/citora/')).toEqual({ market: 'cu' })
  })
})
