# Citora · versión 1.4

Plataforma para que cualquier negocio con citas cree su propia app de reservas.

- **Portada de Citora** (`/`): presentación, precios (Solo 1.500 CUP/mes y Equipo 3.000 CUP/mes) y botón "Crear mi app".
- **Creador** (`/crear`): el dueño elige tipo de negocio, nombre, enlace, color, moneda, servicios y horario (estos tres se pueden **saltar** y cambiar después), y crea su cuenta. Al terminar le damos la bienvenida a su negocio y le ofrecemos el **tutorial paso a paso** (sobre el panel de verdad, con citas de ejemplo). Empieza su prueba gratis con todo incluido.
- **Web de reservas de cada negocio** (`/barberia-leo/client`): servicios (con equipo, agrupados por la especialidad de quien los hace), galería de trabajos, opiniones con estrellas, lista de espera cuando un día está lleno, códigos de descuento, reservar en 4 pasos, página privada de la cita (cambiar fecha una vez, cancelar, avisar por WhatsApp, dejar su opinión después de ir), y **Mis citas** (`/barberia-leo/client/mis-citas`) con el historial y el número de visitas del cliente. Cada negocio se puede **instalar como app** en el móvil, con su nombre y su logo.
- **Panel del dueño** (`/barberia-leo/panel-admin`, solo con la cuenta del dueño; `/panel` lleva al tuyo). Abajo: Hoy · Agenda · Clientes · **Mi negocio** (enlace, servicios, horario, apariencia, equipo y reglas) · **Más** (solo las herramientas activas; el resto se activa con un toque). En Hoy, la tarjeta **Primeros pasos** lo lleva hasta su primera reserva. Incluye: Hoy, Agenda (día y semana), detalle de cita con mensajes de WhatsApp, citas manuales, Servicios, Horario (turnos por día, días cerrados y reglas), Ajustes (logo, color, enlace, políticas), **Apariencia** (color con paleta de 40 tonos o cualquier color, degradados con 10 combinaciones listas y dirección, botones con degradado, fondo de página, foto de portada, tipo de letra, forma de botones, frase, aviso destacado, texto del botón, mensaje tras reservar, Instagram/Facebook/TikTok/Google Maps y qué mostrar: precios, duraciones, horario, galería, opiniones; con vista previa en vivo) y Mensualidad (cómo pagar). Además, todo incluido: **Clientes** (ficha con historial, gasto, etiquetas y notas privadas), **Opiniones** (ocultar o responder) y **Galería**, **Estadísticas** (ingresos, asistencia, clientes nuevos, servicios, días y horas más pedidos), **Recordatorios** (las citas de mañana con su WhatsApp listo para enviar), **Lista de espera**, **Cupones**, **Equipo** (varios profesionales, cada uno con su agenda y su especialidad; el cliente elige con quién o "Cualquiera". Cada profesional nueva empieza sin servicios y, con su **enlace privado** (`/barberia-leo/equipo/<enlace>`), crea los suyos, sus precios y su horario sin cuenta; el dueño la avisa al momento de cada cambio de precio y puede anular el enlace. El dueño también atiende: sus servicios salen con su nombre y su especialidad) y **Respaldo** (citas, clientes y servicios en Excel). El propio panel también se instala como app.
- **Tu panel de administrador** (`/admin`), con cinco pestañas:
  - **Inicio:** "Para hoy" con un botón para cada cosa (comprobantes por revisar, pruebas y planes que vencen, negocios atascados, negocios que vencieron esta semana); cobrado este mes, pagando, en prueba y **activación** (cuántos recibieron su primera reserva por la web); embudo de 30 días (visitas → apps creadas → primera reserva → pagan).
  - **Negocios:** buscador, filtros (en prueba, pagando, vencidos, **atascados**, cortesía, sin negocio) y una ficha por negocio con sus **primeros pasos** (personalizó su app, activó los avisos, apuntó una cita, compartió su enlace, primera reserva por la web, reservas esta semana) y las acciones: WhatsApp, registrar pago, dar días de prueba, ver su web, cortesía, zona horaria, inhabilitar y eliminar.
  - **Cobros:** comprobantes por revisar (aprobar o rechazar), pagos registrados y registrar un pago a mano.
  - **Números:** cobros, conversión de prueba a pago, tipos de negocio, los que más reservan y las visitas a la portada.
  - **Ajustes:** tarjeta, precio, días de prueba, WhatsApp, zona horaria de los negocios nuevos, avisos, encuestas y lo técnico.

Cuando termina la prueba o el plan, la app del negocio se inhabilita sola: sus clientes ven "no está recibiendo reservas" y el dueño solo ve la pantalla de pago. No se borra nada.

---

## Puesta en marcha (una sola vez)

### 1. Supabase (base de datos)

1. Entra en [supabase.com](https://supabase.com) y crea un proyecto nuevo llamado `citora` (plan gratis). Guarda la contraseña de la base de datos.
2. Ve a **SQL Editor → New query**, pega todo el contenido de `supabase/schema.sql` y pulsa **Run**. Debe terminar sin errores. Se puede volver a ejecutar sin problema.
3. Ve a **Authentication → Sign In / Providers → Email** y **desactiva "Confirm email"**. Así el dueño entra a su panel al momento. (Si lo dejas activado también funciona: el borrador se guarda y la app se crea cuando confirma el correo, pero el plan gratis envía muy pocos correos por hora).
4. Ve a **Authentication → URL Configuration** y pon en **Site URL** la dirección donde publiques la app (por ejemplo `https://TU-USUARIO.github.io/citora/`). Añade la misma en **Redirect URLs**.
5. Ve a **Project Settings → API** (o **API Keys**) y copia:
   - **Project URL** → será `VITE_SUPABASE_URL`
   - **anon public** (o **Publishable key**) → será `VITE_SUPABASE_ANON_KEY`

### 2. Tu cuenta de administrador

1. En Supabase, **Authentication → Users → Add user → Create new user**: tu correo y una contraseña, con "Auto Confirm User" marcado.
2. En **SQL Editor**, ejecuta (cambiando el correo):
   ```sql
   insert into platform_admins (user_id)
   select id from auth.users where email = 'tu-correo@ejemplo.com';
   ```
3. Cuando la app esté publicada, entra en `/entrar` con ese correo. Irás directo a `/admin`. En **Ajustes** pon tu número de tarjeta, tu WhatsApp (con 53 delante) y revisa precios y días de prueba.

### 3. Publicar en GitHub Pages (gratis)

1. Crea un repositorio nuevo en GitHub llamado `citora`.
2. Sube todos los archivos de esta carpeta, **incluida la carpeta oculta `.github`** (sin ella no se publica sola). No subas `node_modules` ni `.env.local`.
3. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**, crea dos secretos:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. **Settings → Pages → Source: GitHub Actions**.
5. Ve a la pestaña **Actions**: la acción "Publicar Citora" compila y publica en un par de minutos. Tu app quedará en `https://TU-USUARIO.github.io/citora/`.

Cada vez que subas cambios a `main`, se vuelve a publicar sola.

Además se publica sola cada 6 horas, para poner al día la página de cada negocio (`/<negocio>/client`): su nombre,
su foto y sus servicios, para Google y para la vista previa de WhatsApp. Necesita el secreto `SUPABASE_DB_URL` (el
mismo del respaldo) y solo lee de la base de datos. Los negocios en prueba tienen vista previa, pero no salen en Google.

**Con dominio propio** (por ejemplo `citora.app`): en **Settings → Secrets and variables → Actions → Variables** crea `VITE_BASE` con valor `/`, y configura el dominio en **Settings → Pages**.

---

## Recordatorios por Telegram (opcional)

El cliente toca «Recordármela por Telegram» en la página de su cita y el bot le escribe el día antes a las 18:00
del negocio. Gratis, también en Cuba. Hasta el último paso nadie ve nada.

1. **Crear el bot:** en Telegram, escribe a `@BotFather`, manda `/newbot` y elige nombre y usuario. Te da una clave
   (token). No la compartas ni la pegues en un chat: quien la tenga controla el bot.
2. **Guardar la clave:** Supabase → Edge Functions → Secrets → `TELEGRAM_BOT_TOKEN`.
3. **Subir la función:** Supabase → Edge Functions → Deploy a new function → Via Editor. Nombre: `telegram`. Pega
   `supabase/functions/telegram/index.ts` y desactiva **Verify JWT** (Telegram llama sin sesión, con su propia clave).
   Si Supabase le pone otra dirección (ej. `/functions/v1/swift-worker`), vale igual: se escribe en el paso 5.
4. **Base de datos:** haz un respaldo (Actions → Respaldo) y después Actions → *Aplicar cambios a la base de datos* con
   archivo `telegram.sql`. Solo añade dos tablas y sus funciones; al principio del archivo está cómo quitarlo.
5. **Conectar:** `/admin` → Ajustes → Técnico → Recordatorios por Telegram → **Conectar el bot**. Ahí mismo se pausa.

Usa la dirección y la clave de los avisos push, que tienen que estar configurados.

**Lista de espera que avisa sola:** primero vuelve a pegar `supabase/functions/telegram/index.ts` en la función y
despliégala; después aplica `telegram-espera.sql` igual que en el paso 4. Se pausa con el mismo botón.

## El vigilante (avisa si algo falla)

Cada media hora comprueba Citora y te escribe por Telegram **solo si algo falla o se arregla**, más un resumen los
lunes. Si un lunes no llega, el vigilante está parado: mira la pestaña Actions. Solo mira y avisa; nunca cambia nada.

Comprueba: que la web abre, que el servidor responde, que se cargan los horarios para reservar, que las tareas
automáticas se ejecutan, que los envíos no fallan, que nadie sin cuenta puede leer las tablas, que hay respaldo del día,
que la última publicación salió bien y que las librerías no tienen fallos graves conocidos.

**Activarlo:**

1. En Telegram, escribe a `@BotFather`, manda `/newbot` y crea un bot **nuevo**, solo para esto (no el de los
   recordatorios). Abre tu bot y pulsa **Iniciar**.
2. GitHub → Settings → Secrets and variables → Actions → New repository secret: `VIGILANTE_BOT_TOKEN`, con la clave que te
   dio. No la pegues en ningún chat.
3. Actions → **Vigilante** → Run workflow. El bot te escribe tu número de chat.
4. Guarda ese número como otro secreto, `VIGILANTE_CHAT_ID`, y lanza el vigilante otra vez. Te confirmará que está en marcha.

**Segundo vigilante, fuera de GitHub:** GitHub a veces se retrasa, y si se cae no puede avisar. En
[UptimeRobot](https://uptimerobot.com) (plan gratis) crea dos monitores HTTP con aviso a tu correo:

- `https://citora-app.com`
- `https://TU-PROYECTO.supabase.co/rest/v1/rpc/get_public_prices?apikey=TU_ANON_KEY` (la clave pública, `VITE_SUPABASE_ANON_KEY`;
  **nunca** la `service_role`)

## Trabajar en tu computadora

```bash
npm install
cp .env.example .env.local   # y pon tus claves de Supabase
npm run dev                  # abre http://localhost:5173
npm run build                # comprueba que todo compila
npm test                     # pruebas de fechas, precios, WhatsApp y calendario
npm run lint                 # revisión automática del código (ESLint)
```

## Cómo cobrar (flujo manual)

Dos planes (los precios se cambian en `/admin` → Ajustes): **Citora Solo, 1.500 CUP al mes** (todo menos el equipo) y **Citora Equipo, 3.000 CUP al mes** (con varios profesionales). La prueba gratis es con Equipo. Sin el plan Equipo, el equipo no se ve, no recibe citas y su enlace no funciona; no se borra nada.

1. El dueño va a **Más → Mensualidad**, elige su plan (Solo o Equipo) y cuántos meses, ve tu tarjeta y el importe.
2. Pulsa **Enviar comprobante**: se abre WhatsApp con un mensaje ya escrito (meses, negocio, código, importe) y adjunta la captura.
3. Compruebas que el dinero llegó a tu tarjeta.
4. En `/admin` → **Cobros** apruebas el comprobante (o en **Negocios** buscas el negocio por su código y pulsas **Registrar pago**). Si aún le quedaban meses o días de prueba, se suman al final. El plan vale hasta el final del último día, en la hora del negocio.

## Seguridad

- Cada tabla tiene reglas RLS: cada dueño solo ve sus datos; los visitantes no leen ninguna tabla directamente.
- Todo lo delicado pasa por funciones en el servidor: reservar, cambiar, cancelar, crear negocio y activar mensualidades. El servidor recalcula siempre precios y duración.
- La base de datos impide dos citas que se solapen en el mismo negocio.
- Límites antiabuso: 2 citas pendientes por teléfono y 3 reservas al día por teléfono en cada negocio.
- El dueño no puede cambiarse el plan, la fecha de pago ni el código: lo bloquea un disparador en la base.
- No hay ninguna clave secreta en el código. La clave "anon/publishable" es pública por diseño.

## Pruebas

- `supabase/test/test.sql`: más de 60 comprobaciones de la base de datos (reservas, solapes, límites, prueba gratis, inhabilitación, activación, permisos).
- `supabase/test/e2e.py`: recorrido completo en el navegador (crear app → reservar → panel → fin de prueba → activar plan).

## Estructura

```
supabase/schema.sql        Base de datos completa (tablas, seguridad, funciones)
src/pages/Landing.tsx      Portada de Citora
src/pages/Create.tsx       Asistente "Crear mi app"
src/pages/public/          Web de reservas de cada negocio
src/pages/panel/           Panel del dueño
src/pages/admin/           Panel de administrador
src/lib/plans.ts           Planes y módulos (qué incluye cada plan)
src/lib/templates.ts       Tipos de negocio y servicios sugeridos
```

## Actualizar desde una fase anterior

Vuelve a ejecutar **todo** `supabase/schema.sql` en **SQL Editor** (es seguro: no borra datos). Crea las tablas nuevas (`reviews`, `gallery_photos`, `customer_notes`, `waitlist`, `discounts`, `staff`), las columnas nuevas de las citas y las funciones nuevas. Las fotos de la galería se guardan en el mismo almacén `logos`, en la carpeta de cada negocio.

## Pendiente para las siguientes fases

- **Próxima actualización:** mejoras para salones grandes, dos planes (Solo / Equipo), mejoras del panel y portada nueva con animaciones 3D. Ver [PROXIMA-ACTUALIZACION.md](PROXIMA-ACTUALIZACION.md).

- **Siguiente:** reserva atendida por varias personas seguidas (ej. corte con Leo y uñas con Yaneisy en una sola cita), sucursales, recordatorios automáticos por email.
- **Más adelante:** separar `schema.sql` en varios archivos y generar los tipos de TypeScript desde la base de datos.

## App de Android

`android/app.json` tiene sus datos. Para sacar una versión nueva: sube `appVersion` y `appVersionCode`, y el proceso
"Fabricar la app de Android" la construye, la firma y la deja en la rama de trabajo para revisarla. Necesita dos secretos de GitHub:
`ANDROID_KEYSTORE` (`signing.keystore` en base64) y `ANDROID_KEY_INFO` (el texto de `signing-key-info.txt`).
**Nunca subas esos archivos al repositorio**, que es público.
