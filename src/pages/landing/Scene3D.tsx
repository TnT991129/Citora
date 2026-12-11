// Escenas 3D de la portada (three.js, cargado aparte para no frenar la primera pintura).
// - hero: la esfera de un reloj alrededor del móvil, con dos anillos de luz y piezas que flotan. Cada cita
//   reservada se enciende en su hora ("booked"). Al bajar, la escena se inclina y se abre.
// - page: fondo fijo para el resto de la página. Al bajar, la cámara viaja entre piezas oscuras y luces
//   naranjas, y los anillos giran con el scroll. Se oculta mientras se ve la portada.
// Se para fuera de pantalla y con la pestaña oculta; con "reducir movimiento" no hay movimiento propio.
import { useEffect, useRef } from 'react'
import { LOCALE, t as tx } from '../../lib/i18n'
import { createNight, type Night } from './night'
import { canRun3D, whenIdle } from './late3d'

type Variant = 'hero' | 'page'

/** Horas de la agenda que tienen su sitio en el reloj (las de la portada, ver ScreenAgenda) */
const CLOCK_HOURS = [9, 10, 11.5, 1, 3, 4, 5, 6]

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export default function Scene3D({ variant = 'hero', booked = [], calm = false, className = '' }: { variant?: Variant; booked?: number[]; calm?: boolean; className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const bookedRef = useRef(booked)
  const redraw = useRef<() => void>(() => {})
  const bookedKey = booked.join(',')

  useEffect(() => {
    bookedRef.current = booked
    redraw.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookedKey])

  useEffect(() => {
    const el = host.current
    if (!el) return
    let disposed = false
    let cleanup = () => {}
    // Teléfonos sencillos o con datos lentos: sin escena (ni se descarga three.js)
    if (!canRun3D()) return

    const cancelIdle = whenIdle(() => Promise.all([import('three'), import('three/examples/jsm/geometries/RoundedBoxGeometry.js')]).then(([THREE, { RoundedBoxGeometry }]) => {
      if (disposed) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
      } catch {
        return // sin WebGL: la página se ve igual, sin la escena
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.1
      el.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
      camera.position.set(0, 0, 14)

      // Luz: casi a oscuras, con dos focos naranjas detrás (bordes brillantes) y uno blanco suave delante.
      // Los focos viajan con la cámara, así que las piezas brillan igual en toda la página.
      const lights = new THREE.Group()
      lights.add(new THREE.AmbientLight(0xffffff, 0.18))
      const key = new THREE.DirectionalLight(0xfff1e6, 0.9)
      key.position.set(2, 6, 8)
      const rimL = new THREE.PointLight(0xff6b1a, 140, 0, 2)
      rimL.position.set(-7, 2, -3)
      const rimR = new THREE.PointLight(0xff8a3d, 110, 0, 2)
      rimR.position.set(7, -2, -2)
      lights.add(key, rimL, rimR)
      scene.add(lights)

      const world = new THREE.Group()
      scene.add(world)
      const materials: { dispose: () => void }[] = []
      const mat = <M extends { dispose: () => void }>(m: M) => (materials.push(m), m)

      const dark = mat(new THREE.MeshPhysicalMaterial({ color: 0x15100d, metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }))
      const glow = mat(new THREE.MeshStandardMaterial({ color: 0x331405, emissive: 0xff7a2a, emissiveIntensity: 1.6, roughness: 0.3 }))
      const ringMat = mat(new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff6b1a, emissiveIntensity: 1.3, roughness: 0.4, metalness: 0.2 }))
      const ring2Mat = mat(new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.22 }))

      const tile = new RoundedBoxGeometry(1.6, 1.0, 0.22, 5, 0.18)
      const cube = new RoundedBoxGeometry(0.9, 0.9, 0.9, 5, 0.2)
      const bead = new THREE.SphereGeometry(0.22, 32, 32)

      // Piezas: flotan despacio; en "page", "ex" las pega al borde de la pantalla (-1 izquierda, 1 derecha)
      type Piece = { mesh: InstanceType<typeof THREE.Mesh>; base: InstanceType<typeof THREE.Vector3>; ex: number; speed: number; phase: number; spin: number; rot: InstanceType<typeof THREE.Euler> }
      const pieces: Piece[] = []
      let seed = 7
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
      const add = (geo: InstanceType<typeof THREE.BufferGeometry<import('three').NormalBufferAttributes>>, m: InstanceType<typeof THREE.Material>, x: number, y: number, z: number, s = 1, ex = 0) => {
        const mesh = new THREE.Mesh(geo, m)
        mesh.position.set(x, y, z)
        mesh.scale.setScalar(s)
        mesh.rotation.set(rnd() * 3, rnd() * 3, 0)
        world.add(mesh)
        pieces.push({ mesh, base: mesh.position.clone(), ex, speed: 0.35 + rnd() * 0.25, phase: rnd() * Math.PI * 2, spin: 0.15 + rnd() * 0.2, rot: mesh.rotation.clone() })
      }

      // Los dos anillos de luz (en la portada rodean el móvil; en el fondo, la pantalla)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(variant === 'hero' ? 3.1 : 4.6, 0.022, 24, 240), ringMat)
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(variant === 'hero' ? 3.9 : 5.6, 0.01, 16, 240), ring2Mat)
      const rings = new THREE.Group()
      rings.add(ring, ring2)
      ring.rotation.set(1.28, 0.22, 0)
      ring2.rotation.set(1.25, -0.35, 0.2)

      // ---- Portada: el reloj de citas ----
      const dial = new THREE.Group()
      type Slot = { hour: number; core: InstanceType<typeof THREE.Mesh>; halo: InstanceType<typeof THREE.Mesh>; s: number; v: number }
      const slots: Slot[] = []
      let sweep: InstanceType<typeof THREE.Mesh> | null = null
      const R = 2.05
      const angleOf = (h: number) => Math.PI / 2 - ((h % 12) * Math.PI) / 6
      let night: Night | null = null
      let skyClock: HTMLParagraphElement | null = null
      let lastMinute = -1
      let booked = 0

      if (variant === 'hero') {
        world.add(rings)
        dial.rotation.set(0.22, -0.14, 0)
        world.add(dial)
        dial.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 16, 240), mat(new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff6b1a, emissiveIntensity: 1.0, roughness: 0.4 }))))
        dial.add(new THREE.Mesh(new THREE.TorusGeometry(R + 0.4, 0.007, 8, 240), mat(new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.16 }))))
        // Las marcas de las horas (más largas en las 12, 3, 6 y 9) y los minutos, muy tenues
        const major = mat(new THREE.MeshBasicMaterial({ color: 0xffc29a, transparent: true, opacity: 0.6 }))
        const minor = mat(new THREE.MeshBasicMaterial({ color: 0xffc29a, transparent: true, opacity: 0.28 }))
        for (let i = 0; i < 12; i++) {
          const big = i % 3 === 0
          const tick = new THREE.Mesh(new THREE.BoxGeometry(0.045, big ? 0.34 : 0.18, 0.03), big ? major : minor)
          const a = angleOf(i)
          const r = R - (big ? 0.3 : 0.23)
          tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0)
          tick.rotation.z = a - Math.PI / 2
          dial.add(tick)
        }
        const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 8, 8), minor, 60)
        const m4 = new THREE.Matrix4()
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2
          dots.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0))
        }
        dial.add(dots)
        // El destello que recorre las horas, como una aguja de luz
        sweep = new THREE.Mesh(
          new THREE.TorusGeometry(R, 0.034, 12, 90, 0.85),
          mat(new THREE.MeshBasicMaterial({ color: 0xffa060, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })),
        )
        dial.add(sweep)
        // Una luz por cita: se enciende cuando alguien reserva esa hora
        const coreGeo = new THREE.SphereGeometry(0.1, 24, 24)
        const coreMat = mat(new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false }))
        const haloGeo = new THREE.SphereGeometry(0.26, 24, 24)
        const haloMat = mat(new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }))
        for (const hour of CLOCK_HOURS) {
          const a = angleOf(hour)
          const core = new THREE.Mesh(coreGeo, coreMat)
          const halo = new THREE.Mesh(haloGeo, haloMat)
          for (const m of [core, halo]) {
            m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.04)
            m.scale.setScalar(0)
            dial.add(m)
          }
          slots.push({ hour, core, halo, s: 0, v: 0 })
        }
        // Las piezas de siempre, alrededor
        add(tile, dark, -5.8, 0.1, -1, 1)
        add(cube, dark, 5.6, 0.5, -2, 1.05)
        add(tile, dark, 4.6, -2.3, 0, 0.8)
        add(cube, dark, -4.4, -2.6, -1.5, 0.75)
        add(bead, glow, -6.2, 0.4, 0.5, 1)
        add(bead, glow, 3.9, -0.7, 1.5, 0.7)
        add(bead, glow, 6.4, -3.6, 1, 0.6)
      } else {
        // El fondo: la noche que avanza hasta la mañana y la agenda de la semana que se va llenando (night.ts)
        night = createNight(THREE, scene, renderer, {
          services: [tx('Corte'), tx('Barba'), tx('Corte y barba')],
          lang: LOCALE,
          rnd,
          agenda: !calm,
        })
        // El reloj de la esquina, que avanza de la noche a la mañana con el scroll
        if (!calm) {
          skyClock = document.createElement('p')
          skyClock.className = 'lpx-sky-clock'
          el.appendChild(skyClock)
        }
      }

      const render = () => renderer.render(scene, camera)

      // Tamaño: llena su caja. En la portada se centra en el móvil; en el fondo, las piezas van a los bordes
      const resize = () => {
        const w = el.clientWidth || 1
        const h = el.clientHeight || 1
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        const narrow = w < 640
        const tan = Math.tan((camera.fov * Math.PI) / 360)
        if (variant === 'hero') {
          world.scale.setScalar(narrow ? 0.8 : 1)
          const device = el.parentElement?.querySelector('.lpx-device')
          if (device) {
            const a = el.getBoundingClientRect()
            const d = device.getBoundingClientRect()
            const unit = h / (2 * camera.position.z * tan)
            world.position.y = (a.top + h / 2 - (d.top + d.height / 2)) / unit
          }
        } else {
          night?.resize(camera, narrow)
        }
        render()
      }

      // El ratón inclina la escena un poco (en el móvil no hay ratón: se queda quieta)
      const pointer = { x: 0, y: 0 }
      const onPointer = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1
      }

      // Scroll: en la portada, cuánto se ha bajado de ella; en el fondo, cuánto de la página
      const scroll = { target: 0, now: 0 }
      const readScroll = () => {
        if (variant === 'hero') scroll.target = clamp01(window.scrollY / (el.clientHeight || 1))
        else scroll.target = clamp01(window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight))
      }

      // Cada cita reservada aparece con un pequeño rebote; las demás se apagan
      const settleSlots = (instant: boolean) => {
        const lit = new Set(bookedRef.current)
        for (const sl of slots) {
          const target = lit.has(sl.hour) ? 1 : 0
          if (instant) {
            sl.s = target
            sl.v = 0
          } else {
            sl.v = (sl.v + (target - sl.s) * 0.09) * 0.8
            sl.s += sl.v
          }
          const sc = Math.max(0, sl.s)
          sl.core.scale.setScalar(sc)
          sl.halo.scale.setScalar(sc * (1 + 0.12 * Math.sin(performance.now() / 600 + sl.hour)))
        }
      }

      const clock = new THREE.Clock()
      const pose = (t: number) => {
        const p = scroll.now
        if (variant === 'hero') {
          if (sweep) sweep.rotation.z = -t * 0.45
          ring.rotation.set(1.28 + p * 0.7, 0.22, t * 0.08)
          ring2.rotation.set(1.25 - p * 0.5, -0.35, 0.2 - t * 0.05)
          dial.rotation.set(0.22 + p * 0.95, -0.14 + Math.sin(t * 0.3) * 0.05, 0)
          world.position.z = p * 3
          for (const pc of pieces) {
            pc.mesh.position.x = pc.base.x * (1 + p * 0.6)
            pc.mesh.position.y = pc.base.y + Math.sin(t * pc.speed + pc.phase) * 0.25 + p * Math.sign(pc.base.y || 1) * 1.2
            pc.mesh.rotation.set(pc.rot.x + t * pc.spin * 0.36 + p * 2, pc.rot.y + t * pc.spin * 0.48, 0)
          }
        } else {
          if (night) booked = night.update(p, t)
          // El cielo: de noche cerrada a azul profundo y, al final, un amanecer naranja por abajo
          const at = (stops: number[][]) => {
            const x = p * (stops.length - 1)
            const i = Math.min(stops.length - 2, Math.floor(x))
            const f = x - i
            return stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * f))
          }
          const top = at([[9, 8, 10], [10, 12, 24], [17, 16, 36], [36, 22, 34]])
          const bottom = at([[11, 9, 8], [14, 13, 26], [40, 22, 30], [110, 46, 20]])
          const glowA = (clamp01((p - 0.55) / 0.45) * 0.5).toFixed(3)
          el.style.background = `radial-gradient(120% 70% at 50% 112%, rgb(255 107 26 / ${glowA}), transparent 70%), linear-gradient(180deg, rgb(${top}), rgb(${bottom}))`
          // La hora: de 23:47 a 08:00
          const minute = Math.round(23 * 60 + 47 + p * (8 * 60 + 13)) % (24 * 60)
          if (skyClock && minute !== lastMinute) {
            lastMinute = minute
            skyClock.innerHTML = `<b>${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}</b><span>${tx('{length} citas', { length: booked })}</span>`
          }
        }
        if (variant === 'hero') {
          world.rotation.y += (pointer.x * 0.12 - world.rotation.y) * 0.04
          world.rotation.x += (pointer.y * 0.08 - world.rotation.x) * 0.04
        } else {
          camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.04
        }
      }
      const tick = () => {
        scroll.now += (scroll.target - scroll.now) * 0.08
        settleSlots(false)
        pose(clock.getElapsedTime())
        render()
      }

      let running = false
      let visible = true
      const loop = () => {
        if (!running) return
        tick()
        requestAnimationFrame(loop)
      }
      const update = () => {
        const should = visible && !document.hidden && !reduced
        if (should && !running) {
          running = true
          clock.start()
          requestAnimationFrame(loop)
        } else if (!should) running = false
      }
      // Quieta (reducir movimiento): el scroll coloca la escena al momento, sin inercia
      const onScroll = () => {
        readScroll()
        if (reduced && visible) {
          scroll.now = scroll.target
          pose(0)
          render()
        }
      }
      // La portada se ve cuando está en pantalla; el fondo, cuando la portada ya casi no se ve
      const hero = variant === 'page' ? document.querySelector('.lpx-hero') : null
      const io = new IntersectionObserver(
        ([e]) => {
          visible = hero ? e.intersectionRatio < 0.3 : e.isIntersecting
          if (hero) el.toggleAttribute('data-hidden', !visible)
          if (visible && reduced) onScroll()
          update()
        },
        { threshold: hero ? [0, 0.3, 0.6] : 0 },
      )
      io.observe(hero ?? el)
      const ro = new ResizeObserver(resize)
      ro.observe(el)
      window.addEventListener('pointermove', onPointer, { passive: true })
      window.addEventListener('scroll', onScroll, { passive: true })
      document.addEventListener('visibilitychange', update)
      redraw.current = () => {
        if (running) return
        settleSlots(true)
        render()
      }
      readScroll()
      scroll.now = scroll.target
      settleSlots(true)
      pose(0)
      resize()
      el.dataset.ready = ''

      cleanup = () => {
        running = false
        redraw.current = () => {}
        io.disconnect()
        ro.disconnect()
        window.removeEventListener('pointermove', onPointer)
        window.removeEventListener('scroll', onScroll)
        document.removeEventListener('visibilitychange', update)
        scene.traverse((o) => {
          const m = o as InstanceType<typeof THREE.Mesh>
          if (m.geometry) m.geometry.dispose()
        })
        materials.forEach((m) => m.dispose())
        night?.dispose()
        renderer.dispose()
        renderer.domElement.remove()
      }
    }))

    return () => {
      disposed = true
      cancelIdle()
      cleanup()
    }
  }, [variant, calm])

  const box = variant === 'page' ? 'lpx-scene lpx-scene-page fixed inset-0' : 'lpx-scene absolute inset-0'
  return <div ref={host} aria-hidden className={`${box} pointer-events-none ${className}`} />
}
