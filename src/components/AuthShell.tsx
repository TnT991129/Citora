import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../lib/i18n'
import { LangSwitch } from './LangSwitch'
import { NightBackdrop } from './NightBackdrop'
import '../pages/landing/landing.css'

const POINTS = [t('Tus clientes reservan solos, a cualquier hora'), t('Recordatorios con un toque para que no falten'), t('Tu agenda, tus clientes y tus números en el móvil')]

function Logo({ className = '' }: { className?: string }) {
  return <span className={`lp-h ${className}`}>Citora<span className="text-[#f0532e]">.</span></span>
}

/**
 * Marco de las pantallas de acceso (entrar, contraseña nueva), con el estilo de la portada. En ordenador,
 * a la izquierda un panel oscuro con lo que hace Citora; en el móvil, solo el formulario.
 */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="lp lpx-app min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <NightBackdrop />
      <aside className="relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="relative flex min-h-11 w-fit items-center text-white"><Logo className="text-3xl" /></Link>
        <div className="relative">
          <p className="lp-h text-5xl xl:text-6xl">
            {t('Tu agenda')}
            <br />
            <span className="text-[#ff7a2a]">{t('se llena sola.')}</span>
          </p>
          <ul className="mt-9 space-y-3.5 text-[#d6d3d1]">
            {POINTS.map((p, i) => (
              <li key={p} className="lp-fade-in flex items-center gap-3" style={{ ['--i' as string]: i }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff6b1a] text-[#140a04]">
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
        <div className="absolute right-3 top-3 flex items-center gap-1">
          <LangSwitch />
        </div>
        <Link to="/" className="relative mb-8 flex min-h-11 items-center lg:hidden"><Logo className="text-3xl" /></Link>
        <div className="ui-page lpx-frost relative w-full max-w-md rounded-[24px] px-6 py-10 sm:px-10">
          <h1 className="lp-h text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="relative mt-8 text-sm text-slate-600">{footer}</div>}
      </main>
    </div>
  )
}
