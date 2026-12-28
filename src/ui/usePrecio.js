import { useDato } from '../nucleo/almacen';
import { ultimaDe } from '../nucleo/aprobacion';
import { motivoSeparado } from '../nucleo/precio';

export const useDatosPrecio = () => ({ inventory: useDato('inventory'), repairs: useDato('repairs'), budgets: useDato('budgets'), vehicles: useDato('vehicles') });

// La orden y el presupuesto del mismo trabajo, y si cambian juntos.
export function useUnidos({ r, b }) {
  const repairs = useDato('repairs'), budgets = useDato('budgets'), aprobaciones = useDato('aprobaciones');
  const orden = r || (b?.repairId && repairs.find(x => x.id === b.repairId)) || null, papel = b || (r?.budgetId && budgets.find(x => x.id === r.budgetId)) || null;
  if (!orden || !papel) return null;
  return { r: orden, b: papel, motivo: motivoSeparado({ r: orden, b: papel, aprobado: ultimaDe(papel, aprobaciones)?.respuesta === 'si' }) };
}
