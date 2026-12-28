import { presupuestoCfg } from '../nucleo/config';
import { num, plata, precioFijoDe, renglonesDe } from '../nucleo/reglas';

const importe = (cost, qty = 1) => (num(cost) ? plata(num(cost) * qty) : <span className="falta-precio">Sin precio</span>);
export default function Renglones({ x, total }) {
  const fijo = precioFijoDe(x) > 0;
  return (
    <div className="renglones">
      {renglonesDe(x).map((it, i) => <div key={i}><span>{it.name}{Number(it.qty) !== 1 && <span className="d">{String(it.qty).replace('.', ',')}{!fijo && num(it.cost) > 0 && ` a ${plata(it.cost)}`}</span>}</span>{!fijo && <span>{importe(it.cost, it.qty)}</span>}</div>)}
      {!fijo && Number(x.laborCost) > 0 && <div><span>{presupuestoCfg().mano}</span><span>{plata(x.laborCost)}</span></div>}
      <div className="total"><span>Total{fijo && <span className="d">Un solo precio por todo</span>}</span><span>{total ? plata(total) : 'Sin precio'}</span></div>
    </div>
  );
}
