import { useState } from 'react'
import { useInstall } from '../lib/pwa'
import { Button, Modal } from './ui'
import { t } from '../lib/i18n'

/** "Instalar app": abre el aviso del sistema en Android/Chrome o explica los pasos (iPhone, o Android sin el aviso) */
export function InstallButton({ label = t('Instalar app'), appName, block, variant = 'secondary' }: {
  label?: string
  appName: string
  block?: boolean
  variant?: 'primary' | 'secondary' | 'ghost'
}) {
  const { mode, install } = useInstall()
  const [help, setHelp] = useState(false)
  if (!mode) return null

  return (
    <>
      <Button variant={variant} block={block} onClick={() => (mode === 'prompt' ? install() : setHelp(true))}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
        {label}
      </Button>
      <Modal open={help} onClose={() => setHelp(false)} title={t('Instalar {name}', { name: appName })} footer={<Button block onClick={() => setHelp(false)}>{t('Entendido')}</Button>}>
        {mode === 'android' ? (
          <>
            <ol className="space-y-3 text-slate-700">
              <li>
                <b>1.</b> {t('Si la abriste desde WhatsApp, Instagram o Facebook, toca los tres puntos ⋮ de arriba y elige')} <b>{t('"Abrir en Chrome"')}</b>.
              </li>
              <li>
                <b>2.</b> {t('En Chrome, toca los tres puntos ⋮ arriba a la derecha.')}
              </li>
              <li>
                <b>3.</b> {t('Elige')} <b>{t('"Instalar app"')}</b> {t('o')} <b>{t('"Añadir a pantalla de inicio"')}</b> {t('y confirma.')}
              </li>
            </ol>
            <p className="mt-4 text-sm text-slate-500">
              {t('Si en ese menú sale "Abrir app", el teléfono cree que ya la tienes: búscala en Ajustes → Aplicaciones, desinstálala y vuelve a hacer estos pasos.')}
            </p>
          </>
        ) : (
        <>
        <ol className="space-y-3 text-slate-700">
          <li>
            <b>1.</b> {t('Abre esta página en')} <b>Safari</b>.
          </li>
          <li className="flex flex-wrap items-center gap-1">
            <b>2.</b> {t('Pulsa el botón')} <b>{t('Compartir')}</b>
            <svg viewBox="0 0 24 24" className="inline h-5 w-5 text-sky-600" fill="none" stroke="currentColor" strokeWidth="2" aria-label={t('icono compartir')}>
              <path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" />
            </svg>
            {t('abajo en la pantalla.')}
          </li>
          <li>
            <b>3.</b> {t('Elige')} <b>{t('"Añadir a pantalla de inicio"')}</b> {t('y pulsa')} <b>{t('Añadir')}</b>.
          </li>
        </ol>
        <p className="mt-4 text-sm text-slate-500">{t('Aparecerá el icono de {name} en tu móvil, como cualquier otra app.', { name: appName })}</p>
        </>
        )}
      </Modal>
    </>
  )
}
