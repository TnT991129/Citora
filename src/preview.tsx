// Solo para la vista previa (no se publica en la web): la portada y las demás páginas públicas, con un
// router en memoria. La ruta inicial se puede elegir con #/crear, #/entrar, #/app/<tema>...
import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import Landing from './pages/Landing'

const Create = lazy(() => import('./pages/Create'))
const Login = lazy(() => import('./pages/Login'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Topic = lazy(() => import('./pages/Topic'))
const Panel = lazy(() => import('./pages/panel/Panel'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })))
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })))
const Refunds = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Refunds })))

const start = location.hash.replace(/^#/, '') || '/'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MemoryRouter initialEntries={[start]}>
      <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#0b0908' }} />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/crear" element={<Create />} />
          <Route path="/entrar" element={<Login />} />
          <Route path="/restablecer" element={<ResetPassword />} />
          <Route path="/terminos" element={<Terms />} />
          <Route path="/privacidad" element={<Privacy />} />
          <Route path="/reembolsos" element={<Refunds />} />
          <Route path="/app/:topic" element={<Topic />} />
          <Route path="/panel/*" element={<Panel />} />
          <Route path="/:slug/panel-admin/*" element={<Panel />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </MemoryRouter>
  </React.StrictMode>,
)
