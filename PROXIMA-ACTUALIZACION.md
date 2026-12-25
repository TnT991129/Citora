# Próxima actualización: rediseño del panel, salones grandes, dos planes y portada nueva

Secciones 1 a 4: ideas acordadas el 5 de noviembre de 2026. Sección 0: rediseño aprobado el
13 de noviembre de 2026 para hacerlo **la semana del 16 de noviembre**, antes que todo lo demás.

## 0. Rediseño: alta, tutorial, panel del dueño y panel de administrador (lo primero)

**Por qué:** casi ningún negocio pasa de la prueba gratis porque no entiende la app y la deja. El
panel está saturado ("Más" tiene 16 entradas), el tutorial de diapositivas no se entiende y nada
lleva al dueño hasta su primera reserva real.

**Referencia visual aprobada:** `prototipo/index.html` (abrir en el navegador; necesita internet).
Cada pantalla trae al lado una nota "Qué cambia". Se puede abrir una pantalla concreta con
`index.html#p-hoy`, `#a-negocios`, `#p-hoy/ordenador` o `#p-hoy/movil/tutorial3`. **Copiar el
diseño de ahí, no reinventarlo.** La web de los clientes no cambia.

### 0.1 Crear la app (`Create.tsx`) — ✅ hecho el 15 de noviembre de 2026 (versión 1.4.0, en `staging`)

- Mismos 6 pasos. Debajo de la barra de progreso, cuánto falta ("Unos 3 minutos", "Último paso").
- Cada paso con una frase corta de para qué sirve, no párrafos.
- **Botón "Saltar"** debajo de "Siguiente", solo en los pasos que se cambian después:
  - Moneda → "Saltar, uso CUP".
  - Servicios → "Saltar, los reviso después" (se guardan los de ejemplo de su tipo de negocio).
  - Horario → "Saltar, de lunes a sábado de 9:00 a 18:00".
  - Sin saltar: tipo de negocio, nombre/enlace/WhatsApp y cuenta.
- Moneda con 3 opciones grandes y un precio de ejemplo en cada una.
- En "Tu cuenta", recordatorio de lo que dejó para después.
- **Si salta Servicios**, el panel le avisa: "Tus clientes verán los precios de ejemplo. Revísalos
  antes de compartir" (en Primeros pasos, en Mi negocio y en Servicios) hasta que los revise.

### 0.2 Bienvenida (sustituye a "¡Tu app está lista!") — ✅ hecho (1.4.0)

- "Te damos la bienvenida a {negocio}" (en neutro, sin "Bienvenido/a"), con una vista previa de su
  página de reservas.
- Tres botones: **Hacer el tutorial · 2 minutos**, **Ver mi página como un cliente**, **Ahora no,
  ir a mi panel**. El tutorial ya no se abre solo.

### 0.3 Tutorial paso a paso (sustituye a `Tour.tsx`) — ✅ hecho (1.4.0, `panel/tutorial.tsx`)

Guiado sobre la pantalla real: oscurece todo menos lo que explica, con una tarjeta y una flecha
que lo señala. En los pasos prácticos hay que **tocar el botón de verdad** para seguir (el resto no
se puede tocar) y hay un "Hazlo por mí". Muestra "Paso X de 9" con barra, "Atrás" y "Salir".
Usa **citas de ejemplo**: no confirma ni envía nada real.

1. Antes de empezar: qué va a aprender (4 cosas) y que usa citas de ejemplo.
2. Hoy: cuántas citas y cuánto dinero.
3. El día hora por hora: tarjetas = clientes, recuadros verdes = huecos libres.
4. *Práctico:* tocar **Confirmar** ("Confirmar es decirle al cliente: Sí, te espero").
5. *Práctico:* tocar **+** (Nueva cita, para lo que piden por WhatsApp o teléfono).
6. La hoja de Nueva cita: quién, qué y cuándo.
7. *Práctico:* tocar **Mi negocio**.
8. *Práctico:* tocar **Compartir** ("Tu enlace es como tu tienda en internet").
9. *Práctico:* tocar **Más**.
10. "Ajustes y avisos": activar los avisos en cada móvil.
11. Resumen de lo aprendido y dónde repetirlo (Más → Tutorial paso a paso).

En ordenador cambian los textos ("a la izquierda" en vez de "abajo", "Nueva cita" en vez de "+").
Durante el tutorial, la pantalla no se anima (si no, el resaltado no coincide con el botón).

### 0.4 Panel del dueño — ✅ hecho (1.4.0)

Diferencias con el prototipo: Hoy mantiene la línea de tiempo proporcional de la 1.3.0 y las citas
por confirmar salen en su propia lista con el botón "Confirmar"; Agenda conserva Día/Semana/Mes y
añade la tira de la semana con puntos en la vista de día. Ajustes mantiene sus campos, con los avisos
arriba.


- **Barra de abajo:** Hoy · Agenda · Clientes · **Mi negocio** (nueva) · Más. Servicios sale de la
  barra. Arriba, junto al nombre: "Prueba · 11 días" (lleva a Mensualidad). En ordenador, menú
  lateral con lo mismo y "Nueva cita".
- **Hoy:** resumen en una línea ("4 citas · 2 por confirmar · 8.300 CUP previstos") en vez de 3
  tarjetas; tarjeta **Primeros pasos**; próxima cita; Hoy/Mañana con la línea de tiempo y
  "Publicar huecos"; "Confirmar" en la propia fila; una sola fila "Mañana tienes N citas · Avisar"
  en vez de la lista de recordatorios; botón **+** flotante. La tarjeta del enlace se va a Mi negocio.
- **Primeros pasos** (hasta la primera reserva real, luego desaparece): revisar servicios y precios ·
  ver tu página como un cliente · hacer una reserva de prueba · activar los avisos en este móvil ·
  compartir el enlace en WhatsApp · recibir la primera reserva (se marca sola).
- **Agenda:** tira de la semana con puntos por cita y la misma lista que Hoy.
- **Clientes:** buscador y filtros "Todos · Fieles · Hace tiempo que no vienen · Nuevos". En
  "Hace tiempo que no vienen", botón **Escribirle** con "Te echamos de menos" ya escrito. Ficha
  en hoja: 3 números (visitas, gastado, no vino), notas, WhatsApp y Nueva cita.
- **Mi negocio:** tarjeta del enlace (botón verde **Compartir**, copiar, ver y cuántas personas lo
  abrieron esta semana). Debajo, "Lo que ven tus clientes" (Servicios, Horario, Apariencia) y
  "Cómo trabajas" (Equipo, Reglas de reserva).
- **Servicios:** lista nombre/duración/precio; se edita en una hoja con "Más opciones" plegado
  (foto, descripción, opciones, depósito, extra). Extras en su propia sección.
- **Horario:** un día por fila con interruptor y horas; días cerrados aparte; "Opciones avanzadas"
  plegado (clientes a la misma hora, antelación, tiempo entre citas).
- **Apariencia en dos niveles:** arriba color (10 colores), logo y portada con vista previa en
  vivo; plegado "Personalizar más" con letra, botones, degradado, textos, redes y qué mostrar.
- **Más en modo sencillo:**
  - "Tus herramientas": solo las activas. Al empezar: Recordatorios, Opiniones y Estadísticas.
  - "Más herramientas", cada una con **Activar**: Lista de espera, Cupones, Bonos, Galería,
    Gastos y Respaldo. No se quita nada, solo se esconde.
  - "Tu cuenta": Mensualidad y Ajustes y avisos (con aviso si no están activados).
  - "Ayuda": Tutorial paso a paso y **Hablar con una persona** (tu WhatsApp).
- **Mensualidad:** días que quedan con barra; "En estos días, Citora te trajo: N reservas, N por tu
  enlace, N CUP"; 1/3/6 meses; pago en 3 pasos numerados con la tarjeta para copiar.
- **Ajustes:** "Avisos en este móvil" arriba y grande; instalar el panel; datos del negocio;
  cuenta (modo oscuro y salir).

### 0.5 Panel de administrador — ✅ hecho el 14 de noviembre de 2026

Construido en `src/pages/admin/` (falta aplicar `schema.sql` y publicar). Diferencia con el
prototipo: los "primeros pasos x/6" del administrador salen de datos que ya existen (ver
`STEPS` en `adminData.ts`): personalizó su app, activó los avisos, apuntó una cita, alguien abrió su
enlace, primera reserva por la web y reservas esta semana. Cuando el panel del dueño tenga su lista
de Primeros pasos (0.4), se pueden unificar. "Atascado" = en prueba, creado hace 3 días o más y sin
ninguna reserva por la web.

Pestañas: Inicio · Negocios · Cobros (con número de pendientes) · Números · Ajustes. En ordenador,
menú lateral oscuro.

- **Inicio:**
  - "Buenos días, Osmel · Tienes N cosas para hoy".
  - Lista **Para hoy** con un botón cada cosa: comprobantes por revisar, pruebas que acaban,
    **negocios atascados**, vencidos.
  - 4 números: ingreso del mes, pagando, en prueba y **activación**.
  - **Embudo** de 30 días: visitas → apps creadas → primera reserva → pagan.
- **Negocios** (antes "Dueños"):
  - Buscador y filtros Todos · En prueba · Pagando · Vencidos · **Atascados**.
  - Tabla de columnas fijas: negocio (con "Activo hace…" o el aviso de atascado debajo), estado,
    **primeros pasos x/6** y reservas en 30 días.
  - Al tocar un negocio se abre su ficha al lado. A la vista: WhatsApp, Registrar pago, Dar días y
    Ver su página. Plegado: cortesía, zona horaria, inhabilitar y borrar.
- **Cobros:** comprobantes por revisar con la captura, Aprobar y Rechazar; historial en tabla
  (fecha, negocio, meses, importe) y "Registrar pago a mano".
- **Números:** 4 cifras, cobrado por mes, tipos de negocio y visitas por origen (barra de colores).
  Junta Estadísticas y Tráfico.
- **Ajustes:**
  - En ordenador, dos columnas: qué es cada grupo a la izquierda y sus campos a la derecha.
  - Grupos: dónde te pagan, precio y prueba, contacto, encuestas (se mueven aquí) y técnico.
  - "Guardar cambios" arriba.

### 0.6 Lo que necesita base de datos o datos nuevos — ✅ hecho (columna `businesses.onboarding`, `get_my_progress`, evento `paso_saltado`)

- **Primeros pasos por negocio** (para el panel del dueño y la columna x/6 del administrador):
  guardar en el servidor qué pasos tiene hechos cada negocio. Así se ve en cualquier móvil y lo
  ve el administrador. Algunos salen solos de los datos (primera reserva por la web, avisos activados).
- **Negocios atascados:** creados hace más de X días sin reservas, o sin entrar desde hace X días.
  Ampliar `admin_business_activity` con la última entrada del dueño.
- **Herramientas activas** de cada negocio (modo sencillo de "Más"): una columna en `businesses`.
- **Servicios de ejemplo sin revisar:** marcar si saltó ese paso en el alta.
- **Activación y embudo:** eventos nuevos en `analytics.ts` / `track_event`:
  `enlace_compartido`, `avisos_activados`, `primera_reserva_real`, `tutorial_hecho`,
  `paso_saltado`.
- **Mi negocio:** "lo abrieron N personas esta semana" sale de las visitas que ya se miden.

### 0.7 Ya existe y solo cambia de sitio

"Avisar a todos" de los recordatorios de mañana y "Publicar mis huecos" ya están en Hoy
(`Today.tsx`): se mantienen con el diseño nuevo. Lo mismo con los avisos de vencimiento,
el registro de pagos y las encuestas.

## Hecho el 15 de noviembre de 2026 en `staging` (versión 1.4.0, sin publicar)

- Sección 0 completa (alta, bienvenida, tutorial, panel del dueño).
- Equipo: cada profesional nueva empieza sin servicios y crea los suyos con su **enlace privado**
  (`/:slug/equipo/:token`), con su especialidad y su horario; el dueño recibe un aviso con cada
  cambio de precio. El dueño también atiende (nombre y especialidad en "Tú también atiendes").
- Página de reservas agrupada por especialidad; aviso si se mezclan servicios de personas distintas.
- Auditoría (fases A y B): los servicios del dueño se reservan en su agenda aunque haya equipo;
  al cambiar de fecha la cita conserva quién la atiende; los servicios de quien deja el equipo se
  ocultan solos; el profesional de una cita tiene que ser del mismo negocio; Sentry carga aparte.
- **Pendiente de la auditoría (fase C):** reserva atendida por varias personas seguidas, partir
  `schema.sql` en varios archivos, generar los tipos de TypeScript desde la base de datos (necesita
  `npx supabase login`), prueba completa del navegador en GitHub y dividir los archivos grandes.

## Lo que ya existe (no hay que hacerlo)

Equipo de profesionales con foto, horario y servicios propios; varias citas a la misma hora;
lista de espera; depósitos; paquetes; cupones; gastos y estadísticas del negocio.

## 1. Mejoras para salones grandes (por orden)

1. **Agenda en columnas por profesional.** Una columna por persona para ver quién está libre y
   dónde cabe una cita. *Empezar por aquí.*
2. **Ausencias por profesional.** Vacaciones, día libre o "hoy sale a las 3" de una sola persona,
   sin cerrar todo el negocio (ahora los días y horas cerradas son de todo el negocio).
   *Empezar por aquí también.*
3. **Estadísticas y comisiones por profesional.** Facturado, clientes atendidos y "no vino" de cada
   uno; con un % de comisión por trabajador, lo que hay que pagarle a fin de mes.
4. **Precio distinto según el profesional.** Ej.: el corte con el maestro cuesta más que con el aprendiz.
5. **Cuentas para trabajadores.** La más valiosa, pero la más grande (cambia los permisos de toda
   la base de datos). Hacerla con calma después de las dos primeras.
   - Recepcionista: ve y crea citas de todos; no ve dinero ni ajustes.
   - Profesional: solo sus citas del día y marcarlas como hechas.
   - Dueño: todo.
6. **Venta de productos y cobro en caja.** Cita más productos (champú, cera…) con control sencillo
   de lo que queda.
7. **Varias sucursales con una sola cuenta.** Para cadenas: un dueño, varios locales, cifras juntas.

## 2. Dos planes de precio

Dividir por número de profesionales, no por funciones.

| | **Citora Solo** | **Citora Equipo** |
|---|---|---|
| Para quién | Quien trabaja por su cuenta | Salones, barberías y spas con varios trabajadores |
| Profesionales | 1 | Varios |
| Varias citas a la misma hora | No | Sí |
| Todo lo actual (reservas, WhatsApp, clientes, cobros, cupones…) | Sí | Sí |
| Mejoras para salones de la sección 1 | No | Sí |
| Precio | 1.500 CUP (el actual) | Por ejemplo, entre 3.000 y 3.500 CUP |

Otros nombres posibles: Personal / Negocio, Profesional / Estudio, Uno / Equipo.
Nombre preferido: **Solo / Equipo** (falta que el dueño de Citora lo confirme).

### Reglas para lanzarlo bien

- **No quitarle nada a nadie de golpe.** Los negocios que ya usan varios profesionales pasan a
  Equipo con su precio actual durante unos meses, avisándoles antes.
- **La prueba gratis con el plan Equipo completo.** Al acabar, cada negocio elige su plan.
- **Lanzar los dos planes cuando Equipo tenga al menos dos mejoras nuevas** (agenda por columnas
  y ausencias por profesional). Si no, solo se diferenciaría en "varios profesionales", que ya existe.

### Qué hay que tocar

- Precios de los dos planes en el panel de administrador (la base de datos ya guarda tres precios
  de plan, ahora todos iguales, y tiene `plan_has` para saber qué incluye cada uno).
- Página de inicio y página del plan con dos tarjetas de precio.
- Asistente de crear negocio y aviso de fin de prueba: elegir plan.
- Paso de los negocios actuales a su plan, respetando el precio antiguo.

## 3. Mejoras de las funciones que ya existen

Revisión del panel hecha el 5 de noviembre de 2026. Ordenadas de más a menos útil.

1. **Recordatorios en cadena.** Ahora se pulsa "Enviar" cliente por cliente. Botón **"Avisar a
   todos"**: al volver de WhatsApp se abre el siguiente. Y que el dueño pueda cambiar el texto
   del mensaje.
2. **Recuperar clientes que dejaron de venir.** La ficha ya dice "⏰ 45 días sin venir". Añadir un
   botón **"Escribirle"** con un mensaje tipo "Te echamos de menos" y, si quiere, un cupón.
3. **Lista de espera más rápida.** El aviso "Se liberó un hueco" ya llega al dueño. Que abra la
   lista de espera con un WhatsApp ya escrito: "Se liberó un hueco hoy a las 4:00, ¿lo quieres?".
4. **Pedir opiniones.** Poner el enlace para opinar en el mensaje de "gracias" después de la cita
   (ahora el cliente solo lo ve si entra en "Mis citas").
5. **Control del depósito.** Marcar "depósito recibido" y, si se quiere, cancelar sola la cita si
   no se paga en X horas.
6. **Citas fijas.** Cliente que viene todos los martes o cada 15 días: crear la cita una vez y que
   se repita sola.
7. **Tiempo de limpieza entre citas.** Ej.: 10 minutos tras cada tinte o pedicura, sin poder
   reservar en ese hueco.
8. **Gastos fijos.** Alquiler, luz o internet se apuntan solos cada mes.
9. **Estadísticas comparadas.** "Este mes ganaste un 12 % más que el anterior", servicios que más
   dejan y mejores clientes.
10. **Cumpleaños de clientes.** Guardar la fecha y avisar al dueño ese día para felicitar con descuento.

Las más rápidas y que más se notan: **1, 2 y 4** (no tocan la base de datos o casi nada).

## 4. Portada nueva con animaciones 3D y modernas

Ya tiene animaciones al aparecer, texto que entra palabra a palabra, elementos flotantes y una
cinta de logos (`landing.css` y `motion.ts`), pero nada en 3D.

- **3D con CSS, sin librerías pesadas.** Three.js o similares pesan cientos de KB y van lentos en
  los Android baratos y con datos móviles de Cuba. Con CSS (`perspective`, `rotate3d`) se consigue
  lo mismo casi sin peso.
- Ideas:
  - **Móvil en 3D** con la app de un negocio dentro, que gira al hacer scroll o al mover el dedo.
  - **Tarjetas que se inclinan** siguiendo el dedo o el ratón (servicios, precios, opiniones).
  - **Capas con profundidad** (parallax) en la portada: fondo, móvil y avisos flotando a
    distintas velocidades.
  - **Pasos de "cómo funciona"** que se dan la vuelta como cartas al llegar a ellos.
  - **Contadores animados** (negocios, citas reservadas) y botones con brillo al pasar.
- **Que no se rompa nada:** respetar "reducir movimiento" del móvil, sin 3D en móviles muy lentos,
  y comprobar que la portada sigue cargando rápido (medirlo antes y después).
- No toca la base de datos ni el panel de los negocios: se puede lanzar sola, cuando se quiera.

## 5. Días de prueba gratis aparte para Cuba y la versión internacional — ✅ hecho el 11 de diciembre de 2026 (sin publicar)

Pedido por el dueño de Citora: poder dar, por ejemplo, 3 días de prueba en Cuba y 14 fuera.
Está en la rama `claude/dias-prueba-por-version` (sale de `main`, sin el rediseño de noche).

- **Ajustes del administrador → Prueba y descuentos:** dos campos, "Prueba gratis · Cuba" (el de
  siempre) y "Prueba gratis · Internacional". Vacío = los mismos días que Cuba.
- Solo cuenta para los negocios que se crean después; los que ya están en prueba no cambian.
- La portada, el asistente de crear la app y las páginas de temas enseñan los días de su versión.
- **Base de datos:** una columna nueva y vacía, `platform_settings.trial_days_int` (0 a 60 días);
  `create_business` y `get_public_prices` la usan. Al aplicarla no cambia nada para nadie hasta
  que se ponga un número. Probado con `supabase/test/test.sql` y aplicándola sobre una base con datos.

**Para publicarlo, en este orden:**

1. Unir la rama a `main` (se publica la web). Si la web sale antes que la base, todo sigue como
   hoy y el campo "Internacional" sale desactivado con un aviso.
2. GitHub → Actions → "Aplicar schema.sql a Supabase" → destino `oficial`.
3. Poner los días de la versión internacional en Ajustes → Prueba y descuentos.
4. Cuando se publique el rediseño de noche (portada, asistente y páginas de temas), usar en él
   `trialDaysOf(prices)` en lugar de `prices.trial_days`.

## 6. Tienda de temas (✅ 1.7.0) y tarjetas de fidelidad (✅ hechas, 1.8.0)

- **Tienda de temas:** `lib/themes.ts`, `panel/Themes.tsx`. Diez diseños gratis que solo cambian
  colores, letra, botones y fondo de lo que guarda Apariencia.
- **Tarjetas de fidelidad:** `panel/Loyalty.tsx`, `panel/LoyaltyBox.tsx`, `components/StampCard.tsx`.
  Parten de la «Tarjeta de cliente fiel» de Reglas de reserva y conservan lo configurado.
  - Los sellos no se guardan: son las citas hechas desde `businesses.loyalty_since` más los
    movimientos de `loyalty_entries` (inicio, ajuste, canje). Corregir una cita corrige la tarjeta.
  - Al canjear en una cita, el premio puede bajar su total (`loyalty_percent`, `loyalty_discount`). Si
    la cita se cancela o el cliente no viene, el premio vuelve solo.
  - Quien ya usaba la sencilla conserva la tarjeta en curso de cada cliente (se pasa una sola vez).

## 7. Panel del dueño nuevo: «la agenda manda» (modelo elegido) — ✅ publicado el 11 de diciembre de 2026

**Avance (rama `claude/serene-pascal-fmxwb3`, sin publicar):**
- [x] **Parte 1 · Estructura y navegación.** Barra de iconos con el número de citas por confirmar,
  menú de cada sección, buscador «Buscar o ir a…» (Ctrl K / ⌘K; opciones, clientes y acciones),
  «Mi página» y «+ Nuevo» arriba; en el móvil, barra de abajo con el «+» y «Más» en cuadrícula, y
  las opciones de cada sección en pestañas. Paleta de noche en todo el panel. Todas las rutas de antes
  siguen abriendo (y `/clients`, que en inglés no abría, ahora lleva a Clientes). Pantallas nuevas:
  Ayuda e «Invita y gana meses». El tutorial señala los sitios nuevos (probado entero en móvil y
  ordenador). Sin cambios en la base de datos.
- [x] **Parte 2 · Agenda por profesional (ordenador).** Inicio del panel en el ordenador: una columna
  por profesional (o una sola si no hay equipo, y «Sin asignar» si alguna cita no tiene a nadie), con
  lo ocupado que está, la raya naranja de la hora, colores por estado (confirmada, por confirmar con
  borde punteado, hecha en verde con ✓, no vino tachada) y los descansos rayados (las horas
  bloqueadas del Horario). Tocar un hueco abre «Nueva cita» con esa hora y ese profesional. Flechas,
  «Hoy», filtro por profesional y Día / Semana. A la derecha, «Tu día»: citas e ingresos con la barra
  de lo cobrado, quién está ahora y quién viene, «Pendiente de ti» (confirmar, ¿vinieron?, avisar a
  los de mañana) y el enlace. Al tocar una cita, su ficha en ese sitio: Confirmar / Cobrar / Cobrada,
  WhatsApp, Mover, No vino, Cancelar (pide confirmación), notas, «Ver ficha completa» y la tarjeta de
  fidelidad bloqueada. Usa las mismas acciones de siempre. El tutorial del ordenador la explica. En el
  móvil el inicio sigue siendo Hoy hasta la parte 4.
- [x] Parte 3 · Clientes en dos columnas (lista y ficha).
- [x] Parte 4 · Móvil: tira de días, resumen y línea de tiempo en la Agenda; repaso final.

Elegido el 11 de diciembre de 2026, entre 3 propuestas, como el modelo que más gustó. **Referencia
visual:** `prototipo/panel-c.html` (abrir en el navegador; se puede navegar entero y tiene un
selector «¿Dónde está…?» que dice dónde queda cada opción). **Copiar el diseño de ahí.** Mantiene
la paleta de noche de la app (fondo `#0b0908`, texto `#f4efe9`, naranja `#ff6b1a` solo para lo que
pide acción). Conserva **todas** las opciones del panel actual; solo cambia dónde están. La web de
los clientes no cambia y no hace falta tocar la base de datos para la estructura.

**Ordenador**
- **Barra de iconos a la izquierda:** Agenda (con el número de citas por confirmar), Clientes,
  Dinero, Mi página, Atraer, Equipo; abajo y apartadas, Cuenta y Ayuda.
- Cada sección con varias opciones abre su **menú propio** al lado:
  - Dinero: Caja del día, Estadísticas, Gastos, Ingresos extra, Inversiones.
  - Mi página: Enlace y compartir, Servicios y precios, Horario, Apariencia, Galería, Opiniones,
    Tienda de temas.
  - Atraer: Recordatorios, Lista de espera, Cupones, Bonos, Tarjetas de fidelidad.
  - Equipo: Equipo, Reglas de reserva.
  - Cuenta: Mensualidad, Ajustes y avisos, Respaldo, Invita y gana meses, Instalar el panel.
  - Ayuda: Tutorial, Hablar con una persona, Grupo de Citora, Novedades.
- **Barra de arriba:** buscador «Buscar o ir a…» (también con Ctrl K / ⌘K) que encuentra
  opciones, clientes y acciones; botón «Mi página»; botón **«+ Nuevo»** con menú: Cita, Cerrar un
  día u hora, Cliente, Gasto, Ingreso extra, Cupón.
- **Agenda (pantalla de inicio):**
  - Una columna por profesional, con su foto/inicial y lo ocupado que está ese día.
  - Línea naranja de la hora actual.
  - Colores por estado: confirmada = naranja, por confirmar = borde punteado con etiqueta,
    hecha = verde con ✓, descanso = rayado.
  - Tocar un hueco vacío abre «Nueva cita» con esa hora y ese profesional ya puestos.
  - Filtro por profesional y vista Día / Semana; flechas y botón «Hoy».
- **Panel derecho «Tu día»** (sustituye a la pantalla Hoy): citas e ingresos del día con barra de
  lo cobrado frente a lo previsto, quién está ahora y quién viene después, **pendiente de ti**
  (confirmar citas, ¿vinieron?, avisar a los de mañana) y el enlace para compartir.
- **Al tocar una cita**, ese panel pasa a ser su ficha: hora, profesional, servicio y precio;
  botón principal según el estado (Confirmar / Cobrar / Cobrada); WhatsApp, Mover, No vino,
  Cancelar; nota del cliente; «Ver ficha completa»; tarjeta de fidelidad.
- **Clientes:** lista a la izquierda (buscador y filtros Todos / Fieles / No vuelven / Nuevos) y
  ficha a la derecha (visitas, gastado, última visita, gasto medio, próxima cita, notas, historial).

**Móvil**
- Arriba: negocio, fecha y lupa (abre el mismo buscador).
- Agenda: tira de días, resumen «9 citas · 2 por confirmar · $118 cobrado» que abre «Tu día»,
  filtro por profesional y las citas en **línea de tiempo** con la marca «Ahora».
- Tocar una cita abre su ficha desde abajo (mismas acciones que en ordenador).
- Barra de abajo: Agenda, Clientes, **+** (Nueva cita, cerrar un hueco, gasto, ingreso, cupón),
  Dinero (con sus opciones en pestañas), Más (buscador y el resto de secciones en cuadrícula).

**Cuidado al hacerlo**
- Hacerlo por partes y probar cada una en `staging` antes de publicar; no cambiar ninguna función
  de la base de datos ni lo que guarda cada opción, solo la navegación y las pantallas.
- Todas las rutas actuales del panel deben seguir abriendo (redirigir las viejas a su sitio nuevo)
  para que no se rompan enlaces ni el tutorial.
- El tutorial paso a paso tendrá que señalar los sitios nuevos.

## 8. Panel de administrador nuevo: «barra de iconos» (modelo C elegido) — publicado

- [x] Parte 1 · Barra de iconos, menú de cada sección que baja a su parte, buscador (negocios y
  opciones, Ctrl K), Cuba / Internacional arriba con sus comprobantes, Mensajes (Encuestas y Avisos,
  antes en Ajustes) y, en el móvil, barra abajo con «Más». Todas las pantallas, las de siempre.
- [x] Parte 2 · Inicio con «Para hoy» a la derecha (comprobantes, pruebas que acaban, atascados y
  vencidos, cada uno con su botón), las 4 cifras, cobrado por mes y embudo.
- [x] Parte 3 · Negocios: tabla con la ficha al lado sin salir de ella; «Más opciones» plegado.
- [x] Parte 4 · Comprobantes en tarjetas, Números con embudo, móvil (ficha a pantalla completa) y
  repaso final.

Elegido el 11 de diciembre de 2026, entre 3 propuestas. **Referencia visual:**
`prototipo/panel-admin-c.html` (se navega entero, en ordenador y móvil, con Cuba e Internacional, y
tiene un selector «¿Dónde está…?»). **Copiar el diseño de ahí.** Es el mismo modelo que el panel
del dueño nuevo (sección 7), para que los dos se manejen igual, con la paleta de noche de la app.
Conserva **todas** las opciones del panel actual (`src/pages/admin/`); solo cambia dónde están y
cómo se ven. No hace falta tocar la base de datos para la estructura.

**Ordenador**
- **Barra de iconos a la izquierda:** Inicio (con el número de cosas para hoy), Negocios, Cobros
  (con los comprobantes por revisar), Números, Mensajes; abajo y apartados, Ajustes y Salir.
- Cada sección con varias opciones abre su **menú propio** al lado:
  - Negocios: Negocios, Cuentas sin negocio.
  - Cobros: Comprobantes, Pagos registrados, Registrar pago a mano.
  - Números: Dinero, Negocios y prueba (embudo del registro al pago, tipos, nuevos por mes),
    Reservas, Invitaciones, Visitas y tráfico.
  - Mensajes: Encuestas, Avisos en este dispositivo.
  - Ajustes: Dónde te pagan, Mensualidades, Prueba y descuentos, Contacto, Negocios nuevos,
    Técnico. Botón «Guardar cambios» arriba de cada uno.
- **Barra de arriba:** buscador (también Ctrl K / ⌘K) que encuentra negocios por nombre o código
  y cualquier opción; el cambio **Cuba / Internacional** siempre a la vista, cada uno con su número
  de comprobantes pendientes.
- **Inicio:** 4 cifras (cobrado este mes, pagando, en prueba, activación), cobrado por mes y embudo
  de 30 días; a la derecha el panel **«Para hoy»** (comprobantes, pruebas que acaban, atascados y
  vencidos, cada uno con su botón) y los últimos pagos.
- **Negocios:** buscador, orden y filtros con su número (Todos, En prueba, Pagando, Vencidos,
  Atascados, Cortesía, Sin negocio); tabla con negocio y aviso debajo, estado, primeros pasos x/6
  y reservas en 30 días. **Al tocar un negocio su ficha se abre al lado sin salir de la tabla:**
  aviso de su estado, 3 cifras, mensaje por WhatsApp con tipo, Registrar pago, Dar días, Su
  página y, plegado en «Más opciones», cortesía, zona horaria, contraseña provisional, cambiar de
  versión, inhabilitar y eliminar.
- **Comprobantes:** tarjetas con la captura, importe, meses y nota, Aprobar / Rechazar / WhatsApp.

**Móvil**
- Arriba: Citora Admin, lupa y el cambio Cuba / Internacional.
- Barra de abajo: Inicio, Negocios, Cobros (con número), Números y Más (Mensajes y Ajustes, con
  buscador).
- Las opciones de cada sección, en pestañas deslizables; la ficha de un negocio se abre a pantalla
  completa con «‹ Negocios».

**Cuidado al hacerlo**
- Las mismas funciones de la base de datos que hoy (`admin_stats_for`, `admin_business_activity`,
  etc.): no cambiar lo que guardan ni cómo se aprueban los pagos.
- Probarlo en `staging` antes de publicar; las confirmaciones de borrar, inhabilitar y cambiar de
  versión se quedan como están.

## Orden propuesto

0. **Semana del 16 de noviembre:** el rediseño de la sección 0. Por partes: alta y bienvenida →
   tutorial → panel del dueño (Hoy, Mi negocio, Más en modo sencillo, Primeros pasos) → panel de
   administrador. La sección 0 ya incluye "Escribirle" a clientes que no vienen (punto 2 de la
   sección 3); "Avisar a todos" (punto 1) ya está hecho.
1. Mejoras rápidas de la sección 3: pedir opiniones.
2. **Paneles nuevos (secciones 7 y 8), con la misma estructura:** primero el del dueño (ya trae
   la agenda en columnas por profesional, el punto 3 de esta lista), después el de administrador.
3. Agenda en columnas por profesional (sale con el panel del dueño nuevo).
4. Ausencias por profesional.
5. Dividir en Solo / Equipo y lanzar.
6. Después, por este orden: resto de la sección 3, comisiones, precio por profesional, cuentas de
   trabajadores, productos y sucursales.

## 9. Versión 1.7.0 — ✅ publicada el 23 de diciembre de 2026

- Texto propio del recordatorio de WhatsApp, citas fijas (semanales o cada 15 días), limpieza entre
  citas, cumpleaños de clientes, estadísticas y comisión por profesional, precio por profesional y
  tienda de temas.
- **Base de datos:** `supabase/schema.sql` ya aplicado en la oficial. La de staging no: falta el secreto
  `SUPABASE_DB_URL_STAGING` en GitHub.
- **Quedó fuera:** ausencias por profesional, tarjetas de fidelidad, cuentas para trabajadores,
  productos, sucursales y citas con varios profesionales.
- **Por comprobar en un móvil de verdad:** los avisos push en iPhone.

## 10. Versión 1.8.0 — ✅ publicada el 23 de diciembre de 2026

- Tarjetas de fidelidad (sección 6). `supabase/schema.sql` ya aplicado en la base oficial antes
  de publicar la web.
- Añadido después, dentro de la misma 1.8.0: la tarjeta puede ser para todos o solo para los clientes
  que elija el dueño (`loyalty_selected`, tabla `loyalty_members`).
- Añadido el 25 de diciembre, dentro de la misma 1.8.0: correcciones de Equipo para salones grandes
  (cabecera de la agenda, quitar a alguien sin perder su historial, horario propio fuera del del
  negocio, citas del propio dueño, comisión con fecha y más de 1000 citas).

## 11. Ausencias por persona — ✅ publicadas el 25 de diciembre de 2026 (1.8.0)

- Días enteros o unas horas, para cada profesional y para el dueño (tabla `staff_absences`). Las pone el
  dueño en Equipo o la propia persona con su enlace (se avisa al dueño). Las citas ya hechas no se tocan.
- **Orden al publicar:** primero `supabase/schema.sql`, después la web.

## 12. Pasar una cita a otra persona (publicado el 25 de diciembre, dentro de la 1.8.0)

- «Mover» cambia el día, la hora o la persona (`owner_move_options`, `owner_move_appointment`). El precio
  acordado no cambia. Desde la lista de citas de una ausencia se abre directamente.
- **Orden al publicar:** primero `supabase/schema.sql`, después la web.

## 13. Tema «Navidad» en la Tienda de temas (publicado el 25 de diciembre, dentro de la 1.8.0)

- Gratis, como los demás; es el diseño que ya eligió el dueño de Citora (el negocio conserva su logo y su portada).
  Colores en `lib/themes.ts`; trineo, bolas, nieve, luces, acebo y aviso de bastón de caramelo en `components/ChristmasDecor.tsx`
  (`appearance.decor = 'navidad'`). Los adornos solo se ven del 15 de noviembre al 7 de enero.
- **Orden al publicar:** primero `supabase/schema.sql` (si no, se guardan los colores pero no los adornos), después la web.
