// Fondo de la portada al bajar (lo usa Scene3D, variante "page"): una noche que avanza hasta la mañana
// y la agenda de la semana que se va llenando de citas.
// - Agenda: un plano en perspectiva con la pantalla de una semana (días con fecha, horas, rejilla y citas
//   con nombre y servicio). Se dibuja una sola vez en un canvas; un shader enciende cada cita en su momento
//   (destello naranja que se queda en brasa) leyendo una textura diminuta con una casilla por hora y día.
// - Noche: estrellas que titilan, la Vía Láctea, una luna que se pone, estrellas fugaces y una ciudad
//   con ventanas que se apagan de madrugada y se vuelven a encender al amanecer.
type Three = typeof import('three')
type Scene = import('three').Scene
type Camera = import('three').PerspectiveCamera
type Renderer = import('three').WebGLRenderer

export type Night = {
  /** p: 0 (arriba, 23:47) a 1 (abajo, amanecer); t: segundos. Devuelve cuántas citas hay ya reservadas */
  update: (p: number, t: number) => number
  resize: (camera: Camera, narrow: boolean) => void
  dispose: () => void
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

// La agenda dibujada: 7 días × 11 horas (9:00 a 19:00)
const DAYS = 7
const ROWS = 11
const W = 2048
const H = 1408
const X0 = 176
const Y0 = 196
const CW = (W - X0 - 36) / DAYS
const RH = (H - Y0 - 36) / ROWS
const NAMES = ['Carlos R.', 'Miguel A.', 'Yoan P.', 'Raúl D.', 'Ernesto L.', 'Andrés M.', 'Luis T.', 'Jorge C.', 'Laura G.', 'Ana P.', 'Sofía M.', 'Dani R.', 'Marta L.', 'Elena V.', 'Pablo S.', 'Lucía F.', 'Iván B.', 'Nora C.']

type Appt = { d: number; r: number; len: number; name: string; svc: string; th: number }

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function createNight(THREE: Three, scene: Scene, renderer: Renderer, opts: { services: string[]; lang: string; rnd: () => number; agenda?: boolean }): Night {
  const { rnd } = opts
  const disposables: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

  /* ---------------- La agenda ---------------- */
  const appts: Appt[] = []
  for (let d = 0; d < DAYS; d++) {
    let r = 0
    while (r < ROWS) {
      // Domingo más tranquilo; algún hueco libre cada día
      if (rnd() < (d === 6 ? 0.5 : d === 5 ? 0.22 : 0.14)) {
        r++
        continue
      }
      const len = r < ROWS - 1 && rnd() < 0.28 ? 2 : 1
      appts.push({ d, r, len, name: NAMES[Math.floor(rnd() * NAMES.length)], svc: opts.services[Math.floor(rnd() * opts.services.length)], th: 0.04 + rnd() * 0.7 + r * 0.012 + (d > 4 ? 0.08 : 0) })
      r += len
    }
  }
  const cellAppt = new Int16Array(DAYS * ROWS).fill(-1)
  appts.forEach((a, i) => {
    for (let k = 0; k < a.len; k++) cellAppt[a.d * ROWS + a.r + k] = i
  })

  // Canal rojo: forma de cada cita; verde: su texto; azul: la agenda (fechas, horas, rejilla)
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  const blue = (a: number) => `rgba(0,0,255,${a})`
  const font = (w: number, px: number) => `${w} ${px}px Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
  // Marco y rejilla
  ctx.strokeStyle = blue(0.4)
  ctx.lineWidth = 3
  roundRect(ctx, 6, 6, W - 12, H - 12, 36)
  ctx.stroke()
  ctx.strokeStyle = blue(0.13)
  ctx.lineWidth = 2
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath()
    ctx.moveTo(X0 - 20, Y0 + r * RH)
    ctx.lineTo(W - 36, Y0 + r * RH)
    ctx.stroke()
  }
  for (let d = 0; d <= DAYS; d++) {
    ctx.beginPath()
    ctx.moveTo(X0 + d * CW, Y0 - 24)
    ctx.lineTo(X0 + d * CW, H - 36)
    ctx.stroke()
  }
  // Días de la semana que viene, con su fecha
  const monday = new Date()
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7))
  const wd = new Intl.DateTimeFormat(opts.lang, { weekday: 'short' })
  ctx.textAlign = 'center'
  for (let d = 0; d < DAYS; d++) {
    const day = new Date(monday)
    day.setDate(monday.getDate() + d)
    const cx = X0 + d * CW + CW / 2
    ctx.fillStyle = blue(0.55)
    ctx.font = font(600, 30)
    ctx.fillText(wd.format(day).replace('.', '').toUpperCase(), cx, 84)
    ctx.fillStyle = blue(1)
    ctx.font = font(700, 58)
    ctx.fillText(String(day.getDate()), cx, 150)
  }
  // Horas
  ctx.textAlign = 'right'
  ctx.font = font(500, 30)
  ctx.fillStyle = blue(0.55)
  for (let r = 0; r < ROWS; r++) ctx.fillText(`${9 + r}:00`, X0 - 30, Y0 + r * RH + 38)
  // Citas: forma (rojo) y texto (verde)
  ctx.textAlign = 'left'
  for (const a of appts) {
    const x = X0 + a.d * CW + 7
    const y = Y0 + a.r * RH + 6
    const w = CW - 14
    const h = a.len * RH - 12
    ctx.fillStyle = 'rgb(255,0,0)'
    roundRect(ctx, x, y, w, h, 14)
    ctx.fill()
    ctx.fillStyle = 'rgb(0,255,0)'
    ctx.fillRect(x + 12, y + 14, 6, h - 28) // la barrita de color a la izquierda de cada cita
    ctx.font = font(700, 33)
    ctx.fillText(a.name, x + 32, y + 42, w - 44)
    ctx.fillStyle = 'rgba(0,255,0,0.62)'
    ctx.font = font(500, 26)
    ctx.fillText(a.len > 1 ? `${9 + a.r}:00 · ${a.svc}` : a.svc, x + 32, y + 78, w - 44)
  }
  const map = keep(new THREE.CanvasTexture(cv))
  map.anisotropy = renderer.capabilities.getMaxAnisotropy()
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter

  // Una casilla por hora y día: cuánto lleva encendida su cita (0 a 1)
  const litData = new Uint8Array(DAYS * ROWS * 4)
  const lit = keep(new THREE.DataTexture(litData, DAYS, ROWS, THREE.RGBAFormat))
  lit.magFilter = THREE.NearestFilter
  lit.minFilter = THREE.NearestFilter
  lit.needsUpdate = true

  const agendaMat = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { map: { value: map }, lit: { value: lit }, uAlpha: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D map; uniform sampler2D lit; uniform float uAlpha; varying vec2 vUv;
        void main(){
          vec4 a = texture2D(map, vUv);
          vec2 px = vec2(vUv.x * ${W}.0, (1.0 - vUv.y) * ${H}.0);
          vec2 cell = (px - vec2(${X0}.0, ${Y0}.0)) / vec2(${CW.toFixed(3)}, ${RH.toFixed(3)});
          float k = 0.0;
          if (cell.x >= 0.0 && cell.y >= 0.0 && cell.x < ${DAYS}.0 && cell.y < ${ROWS}.0) k = texture2D(lit, (floor(cell) + 0.5) / vec2(${DAYS}.0, ${ROWS}.0)).r;
          vec3 flash = vec3(1.0, 0.45, 0.13);
          vec3 ember = vec3(0.27, 0.11, 0.05);
          vec3 block = k < 0.3 ? mix(vec3(0.07, 0.05, 0.04), flash, k / 0.3) : mix(flash, ember, (k - 0.3) / 0.7);
          float shown = smoothstep(0.0, 0.25, k);
          vec3 col = vec3(0.055, 0.043, 0.04);
          col = mix(col, vec3(0.86, 0.82, 0.78), a.b * 0.6);
          col = mix(col, block, a.r * shown);
          vec3 ink = mix(vec3(1.0, 0.78, 0.6), vec3(1.0, 0.95, 0.9), smoothstep(0.3, 0.8, k));
          col = mix(col, ink, a.g * shown * mix(0.9, 0.55, smoothstep(0.3, 1.0, k)));
          gl_FragColor = vec4(col, (0.5 + 0.3 * a.r * shown) * uAlpha);
        }`,
    }),
  )
  const agendaGeo = keep(new THREE.PlaneGeometry(8.6, (8.6 * H) / W))
  const agenda = new THREE.Mesh(agendaGeo, agendaMat)
  // Sin agenda (páginas de crear la app, entrar…): solo la noche
  agenda.visible = opts.agenda !== false
  scene.add(agenda)

  /* ---------------- La noche ---------------- */
  // Estrellas: la mayoría pequeñas, algunas grandes y brillantes; cada una titila a su ritmo
  const STARS = 900
  const pos = new Float32Array(STARS * 3)
  const size = new Float32Array(STARS)
  const phase = new Float32Array(STARS)
  const bright = new Float32Array(STARS)
  for (let i = 0; i < STARS; i++) {
    pos.set([(rnd() - 0.5) * 64, -4 + Math.pow(rnd(), 0.8) * 20, -34 + rnd() * 6], i * 3)
    const big = rnd() < 0.05
    size[i] = big ? 4 + rnd() * 3 : 1.2 + rnd() * 1.8
    phase[i] = rnd()
    bright[i] = big ? 0.9 : 0.25 + rnd() * 0.6
  }
  const starGeo = keep(new THREE.BufferGeometry())
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  starGeo.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
  const starMat = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uNight: { value: 1 }, uPx: { value: Math.min(window.devicePixelRatio || 1, 1.75) } },
      vertexShader: `
        attribute float aSize; attribute float aPhase; attribute float aBright;
        uniform float uTime; uniform float uPx; varying float vA;
        void main(){
          vA = aBright * (0.6 + 0.4 * sin(uTime * (0.6 + aPhase * 1.8) + aPhase * 40.0));
          gl_PointSize = aSize * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uNight; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = a * a;
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.86), a * vA * uNight);
        }`,
    }),
  )
  scene.add(new THREE.Points(starGeo, starMat))

  // Vía Láctea: una banda de polvo de estrellas, muy tenue
  const mw = document.createElement('canvas')
  mw.width = 1024
  mw.height = 512
  const mctx = mw.getContext('2d')!
  const band = mctx.createLinearGradient(0, 0, 0, 512)
  band.addColorStop(0, 'rgba(160,150,200,0)')
  band.addColorStop(0.5, 'rgba(170,160,210,0.22)')
  band.addColorStop(1, 'rgba(160,150,200,0)')
  mctx.fillStyle = band
  mctx.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 2600; i++) {
    const y = 256 + (rnd() + rnd() + rnd() - 1.5) * 170
    mctx.fillStyle = `rgba(255,240,230,${0.15 + rnd() * 0.5})`
    mctx.fillRect(rnd() * 1024, y, rnd() < 0.9 ? 1 : 2, rnd() < 0.9 ? 1 : 2)
  }
  const milky = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(new THREE.CanvasTexture(mw)), transparent: true, depthWrite: false, opacity: 0.5, rotation: -0.42 })))
  milky.position.set(-2, 6, -36)
  milky.scale.set(70, 18, 1)
  scene.add(milky)

  // La luna: creciente, con halo; baja hasta ponerse cuando amanece
  const mc = document.createElement('canvas')
  mc.width = mc.height = 512
  const lctx = mc.getContext('2d')!
  // Primero el disco, luego se recorta la sombra (queda la luna creciente) y por detrás, el halo
  lctx.fillStyle = '#fff3e2'
  lctx.beginPath()
  lctx.arc(256, 256, 60, 0, Math.PI * 2)
  lctx.fill()
  lctx.globalCompositeOperation = 'destination-out'
  lctx.beginPath()
  lctx.arc(226, 236, 56, 0, Math.PI * 2)
  lctx.fill()
  lctx.globalCompositeOperation = 'destination-over'
  const halo = lctx.createRadialGradient(270, 270, 40, 256, 256, 256)
  halo.addColorStop(0, 'rgba(255,236,210,0.28)')
  halo.addColorStop(0.35, 'rgba(255,220,190,0.08)')
  halo.addColorStop(1, 'rgba(255,220,190,0)')
  lctx.fillStyle = halo
  lctx.fillRect(0, 0, 512, 512)
  const moon = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(new THREE.CanvasTexture(mc)), transparent: true, depthWrite: false })))
  moon.scale.set(5.2, 5.2, 1)
  scene.add(moon)

  // Estrella fugaz: una estela que cruza el cielo de vez en cuando, solo de noche
  const sc = document.createElement('canvas')
  sc.width = 256
  sc.height = 4
  const sctx = sc.getContext('2d')!
  const trail = sctx.createLinearGradient(0, 0, 256, 0)
  trail.addColorStop(0, 'rgba(255,240,225,0)')
  trail.addColorStop(1, 'rgba(255,245,235,1)')
  sctx.fillStyle = trail
  sctx.fillRect(0, 0, 256, 4)
  const shootMat = keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(sc)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  const shoot = new THREE.Mesh(keep(new THREE.PlaneGeometry(4.5, 0.035)), shootMat)
  shoot.rotation.z = -0.5
  scene.add(shoot)
  let nextShoot = 3
  let shootStart = -10
  const shootFrom = new THREE.Vector3()

  // La ciudad: siluetas de edificios con ventanas. De madrugada se apagan; al amanecer se encienden
  const CITY_W = 2048
  const CITY_H = 360
  const city = document.createElement('canvas')
  city.width = CITY_W
  city.height = CITY_H
  const cctx = city.getContext('2d')!
  type Win = { x: number; y: number; on: number }
  const wins: Win[] = []
  const blocks: [number, number, number][] = []
  for (let x = 0; x < CITY_W; ) {
    const w = 60 + rnd() * 120
    const h = 70 + Math.pow(rnd(), 1.6) * 250
    blocks.push([x, w, h])
    for (let wy = CITY_H - h + 18; wy < CITY_H - 14; wy += 22) {
      for (let wx = x + 10; wx < x + w - 14; wx += 18) if (rnd() < 0.7) wins.push({ x: wx, y: wy, on: rnd() })
    }
    x += w + (rnd() < 0.3 ? 10 + rnd() * 30 : 0)
  }
  const cityTex = keep(new THREE.CanvasTexture(city))
  let cityStep = -1
  const drawCity = (p: number) => {
    // Ventanas encendidas: un 22 % a medianoche, un 6 % de madrugada y casi la mitad al amanecer
    const share = p < 0.45 ? 0.22 - (p / 0.45) * 0.16 : 0.06 + ((p - 0.45) / 0.55) * 0.42
    cctx.clearRect(0, 0, CITY_W, CITY_H)
    cctx.fillStyle = '#060508'
    for (const [x, w, h] of blocks) cctx.fillRect(x, CITY_H - h, w, h)
    for (const win of wins) {
      if (win.on > share) continue
      cctx.fillStyle = win.on < share * 0.3 ? 'rgba(255,200,140,0.95)' : 'rgba(255,170,90,0.75)'
      cctx.fillRect(win.x, win.y, 7, 10)
    }
    cityTex.needsUpdate = true
  }
  const cityMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ map: cityTex, transparent: true, depthWrite: false })))
  scene.add(cityMesh)

  /* ---------------- Tamaño y movimiento ---------------- */
  let agendaLow = 0
  let view = { halfW: 10, halfH: 6 } // a la distancia de la luna y la ciudad
  const resize = (camera: Camera, narrow: boolean) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const dist = camera.position.z - -30
    view = { halfH: dist * tan, halfW: dist * tan * camera.aspect }
    // La ciudad a lo ancho, abajo del todo
    const cw = view.halfW * 2.1
    const ch = (cw * CITY_H) / CITY_W
    cityMesh.scale.set(cw, ch * (narrow ? 1.8 : 1), 1)
    cityMesh.position.set(0, -view.halfH + (ch * (narrow ? 1.8 : 1)) / 2 - 0.2, -30)
    moon.scale.setScalar(narrow ? 3.6 : 5.2)
    // La agenda: ancha en el ordenador; en el móvil, de cerca (se ve una parte)
    const aHalfW = (camera.position.z - -6) * tan * camera.aspect
    agendaMat.uniforms.uAlpha.value = narrow ? 0.5 : 1
    agendaLow = narrow ? 0.7 : 0
    agenda.scale.setScalar(narrow ? 1.05 : Math.max(0.9, Math.min(1.35, (aHalfW * 2 * 0.62) / 8.6)))
  }

  const update = (p: number, t: number) => {
    // La agenda: tumbada al principio, se levanta y se acerca mientras se llena
    agenda.position.set(0, -3.6 - agendaLow + p * 0.4, -6.5 + p * 1.2)
    agenda.rotation.set(-0.86 + p * 0.3, 0, (p - 0.5) * 0.05)
    let count = 0
    for (let c = 0; c < DAYS * ROWS; c++) {
      const ai = cellAppt[c]
      const k = ai < 0 ? 0 : clamp01((p - appts[ai].th) / 0.06)
      // casilla c = día * ROWS + fila; en la textura, x = día, y = fila
      const d = Math.floor(c / ROWS)
      const r = c % ROWS
      litData[(r * DAYS + d) * 4] = Math.round(k * 255)
    }
    for (const a of appts) if (p > a.th + 0.02) count++
    lit.needsUpdate = true

    // La noche se apaga al amanecer
    const night = 1 - smooth(0.5, 0.95, p)
    starMat.uniforms.uTime.value = t
    starMat.uniforms.uNight.value = night
    ;(milky.material as InstanceType<Three['SpriteMaterial']>).opacity = 0.5 * (1 - smooth(0.35, 0.8, p))
    moon.position.set(view.halfW * 0.62, view.halfH * 0.62 - smooth(0.1, 1, p) * view.halfH * 1.25, -30)
    ;(moon.material as InstanceType<Three['SpriteMaterial']>).opacity = 1 - smooth(0.75, 1, p)

    // Una estrella fugaz cada 7 a 12 segundos
    if (t > nextShoot && night > 0.4) {
      shootStart = t
      nextShoot = t + 7 + rnd() * 5
      shootFrom.set((rnd() - 0.2) * view.halfW, view.halfH * (0.35 + rnd() * 0.5), -30)
    }
    const life = t - shootStart // dura 0,9 s
    if (life >= 0 && life < 0.9 && night > 0.4) {
      shoot.position.set(shootFrom.x - life * 9, shootFrom.y - life * 5, -30)
      shootMat.opacity = Math.sin((life / 0.9) * Math.PI) * night
    } else shootMat.opacity = 0

    const step = Math.round(p * 30)
    if (step !== cityStep) {
      cityStep = step
      drawCity(p)
    }
    return count
  }

  return {
    update,
    resize,
    dispose: () => disposables.forEach((x) => x.dispose()),
  }
}
