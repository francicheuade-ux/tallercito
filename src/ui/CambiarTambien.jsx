// Aviso de que la orden y su presupuesto cambian juntos, o por qué no.
export default function CambiarTambien({ unidos, esOrden, valor, cambiar }) {
  if (!unidos) return null;
  const n = Number(unidos.b.budgetNumber) || '', otro = esOrden ? `el presupuesto ${n}` : 'la orden de trabajo';
  return <label className="interruptor"><input type="checkbox" checked={valor} onChange={e => cambiar(e.target.checked)} /><span>Cambiar también {otro}<br /><span className="suave chica">{valor && !unidos.motivo ? 'Quedan los dos con los mismos precios.' : `${unidos.motivo} ${valor ? 'Igual se va a cambiar.' : 'Queda como está.'}`.trim()}</span></span></label>;
}
