import { presupuestoCfg } from '../nucleo/config';
import { plata } from '../nucleo/reglas';

export default function Renglones({ x, total }) {
  return (
    <div className="renglones">
      {(x.partsUsed || []).map((it, i) => <div key={i}><span>{it.name}{Number(it.qty) !== 1 && <span className="d">{it.qty} a {plata(it.cost)}</span>}</span><span>{plata(it.cost * it.qty)}</span></div>)}
      {(x.extras || []).map((e, i) => <div key={`e${i}`}><span>{e.desc}</span><span>{plata(e.price * (e.qty || 1))}</span></div>)}
      {Number(x.laborCost) > 0 && <div><span>{presupuestoCfg().mano}</span><span>{plata(x.laborCost)}</span></div>}
      <div className="total"><span>Total</span><span>{plata(total)}</span></div>
    </div>
  );
}
