// Ingresos extra: el dinero que entra sin una cita (venta de productos, trabajos sin reserva...).
// Se suman a los ingresos de las citas en Estadísticas.
import { Link } from 'react-router-dom'
import { usePanel } from './context'
import { MoneyLog } from './MoneyLog'
import { t } from '../../lib/i18n'

const CATEGORIES = [t('Venta de productos'), t('Trabajo sin cita'), t('Venta de bonos'), t('Otros')]

export default function Incomes() {
  const { link } = usePanel()
  return (
    <MoneyLog
      table="incomes"
      categories={CATEGORIES}
      withMethod
      text={{
        title: t('Ingresos extra'),
        add: t('+ Ingreso'),
        intro: <>{t('Apunta el dinero que entra sin una cita: productos que vendes, trabajos sin reserva… En')}{' '}<Link to={link('estadisticas')} className="font-semibold text-brand">{t('Estadísticas')}</Link> {t('se suman a lo que cobras en tus citas.')}</>,
        newTitle: t('Nuevo ingreso'),
        editTitle: t('Editar ingreso'),
        empty: t('Sin ingresos extra este mes'),
        emptyHint: t('Añade el primero con «+ Ingreso».'),
        notePlaceholder: t('Ej. 2 champús'),
        amountError: t('Escribe el importe del ingreso.'),
      }}
    />
  )
}
