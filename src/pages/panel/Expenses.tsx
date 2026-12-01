import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { usePanel } from './context'
import { MoneyLog } from './MoneyLog'
import { RecurringExpenses } from './RecurringExpenses'
import { t } from '../../lib/i18n'

const CATEGORIES = [t('Materiales'), t('Alquiler'), t('Electricidad y agua'), t('Salarios'), t('Transporte'), t('Publicidad'), t('Impuestos'), t('Otros')]

/** Apunta los gastos fijos que ya tocan antes de leer la lista */
const applyRecurring = () => supabase.rpc('owner_apply_recurring')

export default function Expenses() {
  const { link } = usePanel()
  const [reloadKey, setReloadKey] = useState(0)
  return (
    <MoneyLog
      table="expenses"
      categories={CATEGORIES}
      beforeLoad={applyRecurring}
      reloadKey={reloadKey}
      text={{
        title: t('Gastos'),
        add: t('+ Gasto'),
        intro: <>{t('Apunta lo que gastas en tu negocio. En')}{' '}<Link to={link('estadisticas')} className="font-semibold text-brand">{t('Estadísticas')}</Link> {t('verás tu ganancia: ingresos menos gastos.')}</>,
        newTitle: t('Nuevo gasto'),
        editTitle: t('Editar gasto'),
        empty: t('Sin gastos este mes'),
        emptyHint: t('Añade el primero con «+ Gasto».'),
        notePlaceholder: t('Ej. Tintes y champú'),
        amountError: t('Escribe el importe del gasto.'),
      }}
    >
      <RecurringExpenses categories={CATEGORIES} onChanged={() => setReloadKey((n) => n + 1)} />
    </MoneyLog>
  )
}
