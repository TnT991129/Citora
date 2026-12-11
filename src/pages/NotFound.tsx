import { Link } from 'react-router-dom'
import { CitoraLogo } from '../components/ui'
import { NightBackdrop } from '../components/NightBackdrop'
import { t } from '../lib/i18n'

export default function NotFound() {
  return (
    <div className="lp lpx-app flex min-h-dvh items-center justify-center p-6">
      <NightBackdrop />
      <div className="lpx-frost flex w-full max-w-md flex-col items-center gap-4 rounded-[24px] px-6 py-12 text-center">
      <CitoraLogo className="text-xl" />
      <h1 className="text-2xl font-bold">{t('Página no encontrada')}</h1>
      <p className="text-slate-600">{t('Revisa el enlace o vuelve al inicio.')}</p>
      <Link to="/" className="lpx-btn mt-2 inline-flex min-h-12 items-center rounded-[10px] px-6 font-semibold">{t('Ir al inicio')}</Link>
      </div>
    </div>
  )
}
