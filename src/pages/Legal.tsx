// Políticas de Citora: Términos de uso, Privacidad y Reembolsos. Son textos largos y legales, así que
// van completos en español y en inglés aquí mismo (no pasan por t()): se muestra el del idioma de la
// visita. La versión de Cuba va siempre en español y no cobra con PayPal: lo que solo vale para la
// versión internacional (pagos con PayPal y reembolsos) se marca con IS_INT.
// Los datos que se repiten (correo, días, fecha) están en src/lib/legal.ts.
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CitoraLogo } from '../components/ui'
import { setBrandColor } from '../lib/brand'
import { IS_EN, t } from '../lib/i18n'
import { IS_INT } from '../lib/market'
import { NightBackdrop } from '../components/NightBackdrop'
import { LEGAL_UPDATED, REFUND_DAYS, SUPPORT_EMAIL, TRIAL_PURGE_DAYS } from '../lib/legal'

const updated = new Date(`${LEGAL_UPDATED}T12:00:00`).toLocaleDateString(IS_EN ? 'en-US' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const mail = <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand underline">{SUPPORT_EMAIL}</a>

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    setBrandColor(null)
    document.title = t('{title} · Citora', { title: title })
  }, [title])

  return (
    <div className="lp lpx-app min-h-dvh">
      <NightBackdrop />
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <CitoraLogo className="text-lg text-slate-900" />
          <Link to="/" className="text-sm font-semibold text-slate-500 hover:text-slate-700">{t('Volver')}</Link>
        </div>
      </header>
      <main className="lpx-frost mx-auto my-10 max-w-2xl space-y-4 rounded-[24px] px-6 py-10 leading-relaxed text-slate-700 sm:px-10">
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-400">{IS_EN ? `Last updated: ${updated}` : `Última actualización: ${updated}`}</p>
        {children}
        <nav className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-4 text-sm font-semibold text-slate-500">
          <Link to="/terminos" className="hover:text-slate-700">{IS_EN ? 'Terms of use' : 'Términos de uso'}</Link>
          <Link to="/privacidad" className="hover:text-slate-700">{IS_EN ? 'Privacy' : 'Privacidad'}</Link>
          {IS_INT && <Link to="/reembolsos" className="hover:text-slate-700">{IS_EN ? 'Refunds' : 'Reembolsos'}</Link>}
        </nav>
      </main>
    </div>
  )
}

const H = ({ children }: { children: ReactNode }) => <h2 className="pt-2 font-bold text-slate-900">{children}</h2>
const Ul = ({ children }: { children: ReactNode }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>

// ---------------------------------------------------------------------------------------------
// Términos de uso
// ---------------------------------------------------------------------------------------------

export function Terms() {
  if (IS_EN) {
    return (
      <LegalPage title="Terms of use">
        <p>These terms apply to everyone who uses Citora: business owners who create their app, the people who work with them, and the clients who book appointments. By using Citora you accept them.</p>

        <H>1. What Citora is</H>
        <p>Citora is an online tool that lets a business create its own booking website and app and manage its appointments, clients and finances. Citora provides the tool; each business provides its own services.</p>

        <H>2. Bookings</H>
        <p>When you book an appointment, the agreement for that service (a haircut, a massage, a manicure…) is between you and the business, not with Citora. Prices, deposits, cancellations, changes and refunds of the service are set by each business on its own Policies page. If you have a problem with a service, contact the business first.</p>
        {IS_INT && <p>Some businesses ask for a deposit to book: you pay it with PayPal or a card when booking, and the appointment is only saved once it's paid. That money goes directly to the business's PayPal account, not to Citora: if you cancel and are owed a refund, the business refunds it from its PayPal, according to its policies.</p>}

        <H>3. Your account</H>
        <Ul>
          <li>You must be at least 18 years old and use Citora for a real business, with truthful information.</li>
          <li>You are responsible for keeping your password safe and for what is done with your account, including by the team members you add.</li>
          <li>One account corresponds to one business.</li>
        </Ul>

        <H>4. Free trial</H>
        <p>Every new business gets a free trial with all features, without entering a card. When it ends, you choose whether to pay to keep using Citora. If you never pay, your business and its data are deleted automatically {TRIAL_PURGE_DAYS} days after the trial ends.</p>

        <H>5. Plans and payments</H>
        {IS_INT ? (
          <Ul>
            <li>Prices are shown in US dollars (USD) per month on the Plan page before you pay. Paying for several months at once may include a discount.</li>
            <li>Payments are made through PayPal, with a PayPal account or with a debit or credit card. Citora never sees or stores your card details.</li>
            <li>Each payment covers the months you choose, paid in advance. <b>There is no automatic renewal</b>: nothing is charged again unless you pay again yourself.</li>
            <li>Your bank or PayPal may apply currency conversion fees or taxes from your country; those are not controlled by Citora.</li>
            <li>If we change prices, the change never affects months you have already paid, and we will announce it in the app beforehand.</li>
            <li>If your paid period ends and you don't renew, the panel is locked and your booking site stops accepting new bookings until you pay again. Your data is kept as explained in the Privacy policy.</li>
          </Ul>
        ) : (
          <p>The monthly price and how to pay are shown on the Plan page of your panel. Each payment covers the months you choose, paid in advance, with no automatic renewal.</p>
        )}

        {IS_INT && (
          <>
            <H>6. Refunds</H>
            <p>Your first payment can be fully refunded if you ask within {REFUND_DAYS} days. Details are in the <Link to="/reembolsos" className="font-semibold text-brand underline">Refund policy</Link>.</p>
          </>
        )}

        <H>{IS_INT ? '7' : '6'}. Acceptable use</H>
        <p>You may not use Citora to:</p>
        <Ul>
          <li>offer illegal services or content, or deceive your clients;</li>
          <li>send spam or messages your clients did not agree to receive;</li>
          <li>upload photos or texts you don't have the right to use, or that are violent, sexual or offensive (gallery photos are reviewed automatically and can be blocked);</li>
          <li>try to access other businesses' data, overload the service or get around the payment system.</li>
        </Ul>

        <H>{IS_INT ? '8' : '7'}. Your data and your clients' data</H>
        <p>The information of your business and your clients belongs to you. Citora stores it only so your app works, does not sell it and does not use it to advertise other businesses. As a business, you are responsible for having your clients' permission to store their details and contact them. How data is handled is explained in the <Link to="/privacidad" className="font-semibold text-brand underline">Privacy policy</Link>.</p>

        <H>{IS_INT ? '9' : '8'}. Cancelling your account</H>
        <p>You can stop using Citora whenever you want and delete your account yourself from Settings in your panel. We may suspend or delete an account that breaks these terms, after warning you when possible.</p>

        <H>{IS_INT ? '10' : '9'}. Availability and liability</H>
        <p>We work to keep Citora available and secure, but the service is provided "as is" and we cannot guarantee that it will never fail or be interrupted. Citora is not responsible for the services each business provides, nor for indirect losses (such as lost bookings or profits). In any case, Citora's total liability is limited to the amount you paid for Citora in the last 12 months.</p>

        <H>{IS_INT ? '11' : '10'}. Changes to these terms</H>
        <p>We may update these terms. If the change is important, we will let you know in the app before it applies. The date at the top shows the latest version.</p>

        <H>{IS_INT ? '12' : '11'}. Contact</H>
        <p>For any question about these terms, write to {mail}.</p>
      </LegalPage>
    )
  }

  return (
    <LegalPage title="Términos de uso">
      <p>Estos términos se aplican a todas las personas que usan Citora: los dueños de negocio que crean su app, las personas que trabajan con ellos y los clientes que reservan citas. Al usar Citora los aceptas.</p>

      <H>1. Qué es Citora</H>
      <p>Citora es una herramienta en línea que permite a un negocio crear su propia web y app de reservas y gestionar sus citas, sus clientes y sus cuentas. Citora pone la herramienta; cada negocio pone sus propios servicios.</p>

      <H>2. Reservas</H>
      <p>Al reservar una cita, el acuerdo de ese servicio (un corte de pelo, un masaje, una manicura…) es entre tú y el negocio, no con Citora. Los precios, depósitos, cancelaciones, cambios y devoluciones del servicio los decide cada negocio en su propia página de Políticas. Si tienes un problema con un servicio, habla primero con el negocio.</p>
      {IS_INT && <p>Algunos negocios piden un depósito para reservar: lo pagas con PayPal o con tarjeta al reservar, y la cita solo se guarda cuando está pagado. Ese dinero va directo a la cuenta PayPal del negocio, no a Citora: si cancelas y te corresponde una devolución, la hace el negocio desde su PayPal, según sus políticas.</p>}

      <H>3. Tu cuenta</H>
      <Ul>
        <li>Debes tener al menos 18 años y usar Citora para un negocio real, con información verdadera.</li>
        <li>Eres responsable de guardar bien tu contraseña y de lo que se haga con tu cuenta, también por las personas de tu equipo que añadas.</li>
        <li>Cada cuenta corresponde a un negocio.</li>
      </Ul>

      <H>4. Prueba gratis</H>
      <p>Cada negocio nuevo tiene una prueba gratis con todo incluido, sin poner ninguna tarjeta. Al terminar, eliges si pagas para seguir usando Citora. Si no pagas nunca, tu negocio y sus datos se borran solos {TRIAL_PURGE_DAYS} días después de terminar la prueba.</p>

      <H>5. Planes y pagos</H>
      {IS_INT ? (
        <Ul>
          <li>Los precios se muestran en dólares estadounidenses (USD) al mes en la página Mensualidad, antes de pagar. Si pagas varios meses de una vez, puede haber descuento.</li>
          <li>Los pagos se hacen con PayPal, con una cuenta de PayPal o con tarjeta de débito o crédito. Citora nunca ve ni guarda los datos de tu tarjeta.</li>
          <li>Cada pago cubre los meses que elijas, por adelantado. <b>No hay renovación automática</b>: no se te vuelve a cobrar nada si no vuelves a pagar tú.</li>
          <li>Tu banco o PayPal pueden cobrar comisiones por cambio de moneda o impuestos de tu país; eso no depende de Citora.</li>
          <li>Si cambiamos los precios, el cambio nunca afecta a los meses que ya pagaste, y lo avisaremos antes en la app.</li>
          <li>Si se acaba el período pagado y no renuevas, el panel se bloquea y tu web deja de aceptar reservas nuevas hasta que vuelvas a pagar. Tus datos se guardan como explica la política de Privacidad.</li>
        </Ul>
      ) : (
        <p>El precio de la mensualidad y cómo pagarla se muestran en la página Mensualidad de tu panel. Cada pago cubre los meses que elijas, por adelantado y sin renovación automática.</p>
      )}

      {IS_INT && (
        <>
          <H>6. Reembolsos</H>
          <p>Tu primer pago se devuelve entero si lo pides en los {REFUND_DAYS} días siguientes. Los detalles están en la <Link to="/reembolsos" className="font-semibold text-brand underline">política de reembolsos</Link>.</p>
        </>
      )}

      <H>{IS_INT ? '7' : '6'}. Uso permitido</H>
      <p>No puedes usar Citora para:</p>
      <Ul>
        <li>ofrecer servicios o contenidos ilegales, o engañar a tus clientes;</li>
        <li>enviar mensajes masivos o que tus clientes no aceptaron recibir;</li>
        <li>subir fotos o textos que no tengas derecho a usar, o que sean violentos, sexuales u ofensivos (las fotos de la galería se revisan de forma automática y pueden bloquearse);</li>
        <li>intentar entrar en los datos de otros negocios, sobrecargar el servicio o saltarte el sistema de pago.</li>
      </Ul>

      <H>{IS_INT ? '8' : '7'}. Tus datos y los de tus clientes</H>
      <p>La información de tu negocio y de tus clientes es tuya. Citora la guarda solo para que tu app funcione, no la vende y no la usa para anunciar otros negocios. Como negocio, eres responsable de tener el permiso de tus clientes para guardar sus datos y escribirles. Cómo se tratan los datos se explica en la <Link to="/privacidad" className="font-semibold text-brand underline">política de Privacidad</Link>.</p>

      <H>{IS_INT ? '9' : '8'}. Dar de baja tu cuenta</H>
      <p>Puedes dejar de usar Citora cuando quieras y borrar tu cuenta tú mismo desde Ajustes, en tu panel. Podemos suspender o borrar una cuenta que no cumpla estos términos, avisando antes siempre que sea posible.</p>

      <H>{IS_INT ? '10' : '9'}. Disponibilidad y responsabilidad</H>
      <p>Trabajamos para que Citora esté siempre disponible y segura, pero el servicio se ofrece «tal cual» y no podemos garantizar que nunca falle o se interrumpa. Citora no es responsable de los servicios que presta cada negocio ni de pérdidas indirectas (como reservas o ganancias perdidas). En cualquier caso, la responsabilidad total de Citora se limita a lo que hayas pagado por Citora en los últimos 12 meses.</p>

      <H>{IS_INT ? '11' : '10'}. Cambios en estos términos</H>
      <p>Podemos actualizar estos términos. Si el cambio es importante, te avisaremos en la app antes de que se aplique. La fecha de arriba indica la última versión.</p>

      <H>{IS_INT ? '12' : '11'}. Contacto</H>
      <p>Para cualquier duda sobre estos términos, escríbenos a {mail}.</p>
    </LegalPage>
  )
}

// ---------------------------------------------------------------------------------------------
// Privacidad
// ---------------------------------------------------------------------------------------------

export function Privacy() {
  if (IS_EN) {
    return (
      <LegalPage title="Privacy policy">
        <p>This page explains what data Citora stores, why, who helps us store it, how long we keep it and how you can see or delete it.</p>

        <H>If you book an appointment</H>
        <p>The business receives your name, your phone number and, if you write one, a note for your appointment. It uses them to serve you, contact you (for example by WhatsApp) and keep its own client records. If the business asks for a deposit, it also receives the screenshot of the payment you upload.{IS_INT && ' If you leave your email when booking, we use it only to send you the confirmation and the reminder of that appointment, on behalf of the business.'} Your data is not sold or used to advertise other businesses. To see, correct or delete your data, contact the business; if it doesn't answer, write to us at {mail}.</p>

        <H>If you have a business on Citora</H>
        <p>We store your email and password (encrypted), the details of your business (name, phone number, address, services, prices, hours, photos), your team members, appointments, clients, income and expenses, and your payments to Citora. We use them only to make your app work, to contact you about your account and to improve Citora.</p>
        {IS_INT && <p>Payments are processed by PayPal. Citora only receives the amount, the date and the payment reference; never your card details.</p>}

        <H>What we never do</H>
        <Ul>
          <li>We don't sell or rent any data.</li>
          <li>We don't show ads or use advertising cookies.</li>
          <li>We don't use your clients' data to contact them about other businesses.</li>
        </Ul>

        <H>Visits and app usage</H>
        <p>We count visits anonymously to know how many people use Citora and improve it: which pages are viewed, from what kind of device and where the visit comes from (for example, Instagram). We don't use cookies for this or store your IP address or your name: your browser only keeps a random number. These statistics are deleted after 13 months. Your browser also stores your session and preferences (language, light or dark mode) so you don't have to repeat them. When you open the home page we check which country you are connecting from, only to show you the right version (Cuba or international); we don't store it on our servers.</p>

        <H>Services that help us</H>
        <p>To work, Citora uses these providers, which only process the data needed for their task:</p>
        <Ul>
          <li><b>Supabase</b>: database, accounts and file storage.</li>
          <li><b>GitHub Pages</b>: delivers the website.</li>
          {IS_INT && <li><b>PayPal</b>: processes payments.</li>}
          {IS_INT && <li><b>Resend</b>: sends appointment confirmation and reminder emails.</li>}
          <li><b>Sightengine</b>: automatically reviews gallery photos to block inappropriate content.</li>
          <li><b>Sentry</b>: receives technical error reports so we can fix failures.</li>
          <li><b>Google Fonts</b>: provides the fonts of the website.</li>
          <li>The push service of your browser (Google, Apple or Mozilla), only if you turn on notifications.</li>
          <li><b>Telegram</b>: sends your appointment reminder, only if you turn it on. We keep your chat number (not your Telegram phone or name) until the appointment is deleted or you send /stop to the bot.</li>
        </Ul>
        <p>Some of these providers are located in other countries, such as the United States.</p>

        <H>How long we keep data</H>
        <Ul>
          <li>Free trials that end without payment: the business and all its data are deleted {TRIAL_PURGE_DAYS} days after the trial ends.</li>
          <li>Businesses that have paid at least once: their data is not deleted even if they stop paying, so everything is there if they come back. It is only deleted if the owner deletes the account or asks us to delete it.</li>
          <li>If you delete your account, your business and all its data are deleted at once and cannot be recovered.</li>
          <li>Payment records may be kept longer when needed for accounting or legal obligations.</li>
        </Ul>

        <H>Your rights</H>
        <p>You can see and correct your data from your panel at any time, download a copy in Excel from More → Data backup, and delete your account from Settings. You can also write to us at {mail} to ask for access, correction or deletion of your data, or if you have any question about your privacy. We will answer within 30 days.</p>

        <H>Security</H>
        <p>Data travels encrypted (HTTPS), passwords are stored encrypted, and each business can only access its own data. Gallery photos and payment screenshots are reviewed or kept private as appropriate.</p>

        <H>Minors</H>
        <p>Citora is not intended for people under 18. Businesses that book appointments for minors must have their parents' or guardians' consent.</p>

        <H>Changes</H>
        <p>If we change this policy in an important way, we will let you know in the app. The date at the top shows the latest version.</p>
      </LegalPage>
    )
  }

  return (
    <LegalPage title="Política de privacidad">
      <p>Esta página explica qué datos guarda Citora, para qué, quién nos ayuda a guardarlos, cuánto tiempo los conservamos y cómo puedes verlos o borrarlos.</p>

      <H>Si reservas una cita</H>
      <p>El negocio recibe tu nombre, tu teléfono y, si la escribes, una nota para tu cita. Los usa para atenderte, contactarte (por ejemplo, por WhatsApp) y llevar su propio registro de clientes. Si el negocio pide un depósito, también recibe la captura del pago que subas.{IS_INT && ' Si dejas tu correo al reservar, lo usamos solo para mandarte la confirmación y el recordatorio de esa cita, en nombre del negocio.'} Tus datos no se venden ni se usan para anunciarte otros negocios. Para ver, corregir o borrar tus datos, habla con el negocio; si no te responde, escríbenos a {mail}.</p>

      <H>Si tienes un negocio en Citora</H>
      <p>Guardamos tu correo y tu contraseña (cifrada), los datos de tu negocio (nombre, teléfono, dirección, servicios, precios, horario, fotos), las personas de tu equipo, las citas, los clientes, los ingresos y gastos, y tus pagos a Citora. Los usamos solo para que tu app funcione, para escribirte sobre tu cuenta y para mejorar Citora.</p>
      {IS_INT && <p>Los pagos los procesa PayPal. Citora solo recibe el importe, la fecha y la referencia del pago; nunca los datos de tu tarjeta.</p>}

      <H>Lo que nunca hacemos</H>
      <Ul>
        <li>No vendemos ni alquilamos ningún dato.</li>
        <li>No mostramos publicidad ni usamos cookies publicitarias.</li>
        <li>No usamos los datos de tus clientes para escribirles sobre otros negocios.</li>
      </Ul>

      <H>Visitas y uso de la app</H>
      <p>Contamos las visitas de forma anónima para saber cuánta gente usa Citora y mejorarla: qué páginas se ven, desde qué tipo de dispositivo y de dónde viene la visita (por ejemplo, Instagram). Para esto no usamos cookies ni guardamos tu IP ni tu nombre: tu navegador solo guarda un número al azar. Estas estadísticas se borran a los 13 meses. Tu navegador también guarda tu sesión y tus preferencias (idioma, modo claro u oscuro) para que no tengas que repetirlas. Al abrir la portada miramos desde qué país te conectas, solo para enseñarte tu versión (Cuba o internacional); no lo guardamos en nuestros servidores.</p>

      <H>Servicios que nos ayudan</H>
      <p>Para funcionar, Citora usa estos proveedores, que solo tratan los datos necesarios para su tarea:</p>
      <Ul>
        <li><b>Supabase</b>: base de datos, cuentas y archivos.</li>
        <li><b>GitHub Pages</b>: entrega la web.</li>
        {IS_INT && <li><b>PayPal</b>: procesa los pagos.</li>}
        {IS_INT && <li><b>Resend</b>: envía los correos de confirmación y recordatorio de las citas.</li>}
        <li><b>Sightengine</b>: revisa automáticamente las fotos de la galería para bloquear contenido inapropiado.</li>
        <li><b>Sentry</b>: recibe informes técnicos de errores para poder arreglar fallos.</li>
        <li><b>Google Fonts</b>: da los tipos de letra de la web.</li>
        <li>El servicio de avisos de tu navegador (Google, Apple o Mozilla), solo si activas las notificaciones.</li>
        <li><b>Telegram</b>: envía el recordatorio de tu cita, solo si lo activas. Guardamos el número de tu chat (no tu teléfono ni tu nombre de Telegram) hasta que se borra la cita o escribes /stop al bot.</li>
      </Ul>
      <p>Algunos de estos proveedores están en otros países, como Estados Unidos.</p>

      <H>Cuánto tiempo guardamos los datos</H>
      <Ul>
        <li>Pruebas gratis que terminan sin pagar: el negocio y todos sus datos se borran {TRIAL_PURGE_DAYS} días después de terminar la prueba.</li>
        <li>Negocios que pagaron alguna vez: sus datos no se borran aunque dejen de pagar, para que lo encuentren todo si vuelven. Solo se borran si el dueño borra su cuenta o nos pide borrarlos.</li>
        <li>Si borras tu cuenta, tu negocio y todos sus datos se borran en el momento y no se pueden recuperar.</li>
        <li>Los registros de pagos pueden guardarse más tiempo cuando lo exijan la contabilidad o la ley.</li>
      </Ul>

      <H>Tus derechos</H>
      <p>Puedes ver y corregir tus datos desde tu panel cuando quieras, descargar una copia en Excel en Más → Respaldo de datos y borrar tu cuenta desde Ajustes. También puedes escribirnos a {mail} para pedir acceso, corrección o borrado de tus datos, o si tienes cualquier duda sobre tu privacidad. Te responderemos en un máximo de 30 días.</p>

      <H>Seguridad</H>
      <p>Los datos viajan cifrados (HTTPS), las contraseñas se guardan cifradas y cada negocio solo puede entrar en sus propios datos. Las fotos de la galería y las capturas de pago se revisan o se guardan en privado, según corresponda.</p>

      <H>Menores</H>
      <p>Citora no está pensada para menores de 18 años. Los negocios que reservan citas para menores deben contar con el permiso de sus padres o tutores.</p>

      <H>Cambios</H>
      <p>Si cambiamos esta política de forma importante, te avisaremos en la app. La fecha de arriba indica la última versión.</p>
    </LegalPage>
  )
}

// ---------------------------------------------------------------------------------------------
// Reembolsos (versión internacional: pagos con PayPal)
// ---------------------------------------------------------------------------------------------

export function Refunds() {
  if (IS_EN) {
    return (
      <LegalPage title="Refund policy">
        <p>This policy applies to payments for Citora made with PayPal (with a PayPal account or with a card). Before paying, every business can use Citora free during the trial, so you can try everything first.</p>

        <H>First payment: {REFUND_DAYS}-day guarantee</H>
        <p>If Citora isn't for you, you can ask for a full refund of your <b>first payment</b> within <b>{REFUND_DAYS} days</b> of making it, for whatever reason. When we refund it, the months of that payment are removed and your app goes back to unpaid.</p>

        <H>Later payments</H>
        <p>Later payments are not refunded, not even in part, but you lose nothing: Citora keeps working until the end of the months you paid. Since there is <b>no automatic renewal</b>, there is nothing to cancel: if you don't pay again, you are not charged again.</p>

        <H>Errors are always fixed</H>
        <p>If you were charged twice, charged for a plan or a number of months you didn't choose, or charged without your app being activated, write to us: we will fix it or refund it in full, at any time.</p>

        <H>How to ask for a refund</H>
        <Ul>
          <li>Write to {mail} from the email of your account, with your business code (you can see it at the top of your panel).</li>
          <li>We answer within 2 business days.</li>
          <li>The refund is made through PayPal to the same account or card you paid with. Depending on your bank, it can take 5 to 10 business days to show up.</li>
        </Ul>

        <H>Before opening a claim in PayPal</H>
        <p>Please write to us first: we solve most issues the same day. If you open a dispute in PayPal, we will reply there with the details of your payment.</p>

        <H>Services you book with a business</H>
        <p>This policy only covers payments to Citora. Payments and deposits for the services of each business (a haircut, a massage…) are refunded according to the policies of that business. Deposits paid with PayPal or a card when booking go directly to the business's PayPal account, so only the business can refund them.</p>
      </LegalPage>
    )
  }

  return (
    <LegalPage title="Política de reembolsos">
      <p>Esta política se aplica a los pagos de Citora hechos con PayPal (con cuenta de PayPal o con tarjeta). Antes de pagar, todo negocio puede usar Citora gratis durante la prueba, para probarlo todo primero.</p>

      <H>Primer pago: garantía de {REFUND_DAYS} días</H>
      <p>Si Citora no es para ti, puedes pedir la devolución completa de tu <b>primer pago</b> en los <b>{REFUND_DAYS} días</b> siguientes a hacerlo, por el motivo que sea. Al devolverlo, se quitan los meses de ese pago y tu app vuelve a quedar sin pagar.</p>

      <H>Pagos siguientes</H>
      <p>Los pagos siguientes no se devuelven, ni en parte, pero no pierdes nada: Citora sigue funcionando hasta que terminen los meses que pagaste. Como <b>no hay renovación automática</b>, no hay nada que cancelar: si no vuelves a pagar, no se te vuelve a cobrar.</p>

      <H>Los errores siempre se arreglan</H>
      <p>Si se te cobró dos veces, se te cobró un plan o unos meses que no elegiste, o se te cobró y tu app no se activó, escríbenos: lo arreglamos o te devolvemos el dinero entero, en cualquier momento.</p>

      <H>Cómo pedir un reembolso</H>
      <Ul>
        <li>Escribe a {mail} desde el correo de tu cuenta, con el código de tu negocio (lo ves arriba en tu panel).</li>
        <li>Respondemos en un máximo de 2 días hábiles.</li>
        <li>La devolución se hace por PayPal a la misma cuenta o tarjeta con la que pagaste. Según tu banco, puede tardar de 5 a 10 días hábiles en verse.</li>
      </Ul>

      <H>Antes de abrir una reclamación en PayPal</H>
      <p>Escríbenos primero, por favor: resolvemos casi todo el mismo día. Si abres una disputa en PayPal, responderemos allí con los datos de tu pago.</p>

      <H>Servicios que reservas con un negocio</H>
      <p>Esta política solo cubre los pagos a Citora. Los pagos y depósitos por los servicios de cada negocio (un corte, un masaje…) se devuelven según las políticas de ese negocio. Los depósitos pagados con PayPal o con tarjeta al reservar van directo a la cuenta PayPal del negocio, así que solo el negocio puede devolverlos.</p>
    </LegalPage>
  )
}
