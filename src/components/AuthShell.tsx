import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../lib/i18n'
import { LangSwitch } from './LangSwitch'
import '../pages/landing/landing.css'

const POINTS = [t('Tus clientes reservan solos, a cualquier hora'), t('Recordatorios automáticos para que no falten'), t('Tu agenda, tus clientes y tus números en el móvil')]

function Logo({ className = '' }: { className?: string }) {
  return <span className={`lp-h ${className}`}>Citora<span className="text-[#f0532e]">.</span></span>
}

/**
 * Marco de las pantallas de acceso (entrar, contraseña nueva), con el estilo de la portada. En ordenador,
 * a la izquierda un panel oscuro con lo que hace Citora; en el móvil, solo el formulario.
 */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  // Como la portada: siempre en claro (el panel sigue con el modo que elija cada uno)
  useEffect(() => {
    const root = document.documentElement
    const wasDark = root.classList.contains('dark')
    root.classList.remove('dark')
    return () => {
      if (wasDark) root.classList.add('dark')
    }
  }, [])
  return (
    <div className="lp min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-32 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(closest-side,rgb(240_83_46/0.45),transparent)]" />
        <Link to="/" className="relative flex min-h-11 w-fit items-center text-white"><Logo className="text-3xl" /></Link>
        <div className="relative">
          <p className="lp-h text-5xl xl:text-6xl">
            {t('Tu agenda')}
            <br />
            <span className="text-[#ff8a6b]">{t('se llena sola.')}</span>
          </p>
          <ul className="mt-9 space-y-3.5 text-slate-300">
            {POINTS.map((p, i) => (
              <li key={p} className="lp-fade-in flex items-center gap-3" style={{ ['--i' as string]: i }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f0532e] text-slate-900">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-400">© {new Date().getFullYear()} Citora</p>
      </aside>

      <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-12">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(255_209_190/0.55),transparent)] lg:hidden" />
        <div className="absolute right-3 top-3 flex items-center gap-1">
          <LangSwitch />
        </div>
        <Link to="/" className="relative mb-8 flex min-h-11 items-center lg:hidden"><Logo className="text-3xl" /></Link>
        <div className="ui-page relative w-full max-w-sm">
          <h1 className="lp-h text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="relative mt-8 text-sm text-slate-600">{footer}</div>}
      </main>
    </div>
  )
}
