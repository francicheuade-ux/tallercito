import { Check, Circle } from 'lucide-react';
import { estadoDe, fechaCorta, pagadoDe, plata, saldoDe, totalACobrar, totalDe } from '../nucleo/reglas';
import { hallazgos, kmDe, queSeHizo, quienesTrabajaron, textoHallazgo } from '../nucleo/proceso';
import Adjuntos from './Adjuntos';
import Renglones from './Renglones';

function Parte({ titulo, children }) {
  return <section><h4>{titulo}</h4>{children}</section>;
}

// Una orden entera, solo para mirar. Lo que no se cargó no aparece.
export default function DetalleOrden({ r, precios, alAbrir }) {
  const tareas = r.tareas || [], faltan = (r.faltan || []).filter(x => !x.ok), notas = r.anotado || [], visto = hallazgos(r), gente = quienesTrabajaron(r);
  const cosas = [...(r.partsUsed || []).map(p => ({ t: p.name, n: Number(p.qty) })), ...(r.extras || []).map(e => ({ t: e.desc, n: Number(e.qty) || 1 }))];
  const suma = totalDe(r), total = totalACobrar(r), saldo = saldoDe(r), pagos = r.payments || [];
  const entro = `Entró el ${fechaCorta(r.date)}${kmDe(r) ? ` con ${kmDe(r)}` : ''}`;
  const estado = r.historico ? 'Viene del programa anterior' : r.entregadoEn && r.status === 'entregado' ? `Entregado el ${fechaCorta(r.entregadoEn)}` : estadoDe(r).paso;
  return (
    <article className="detalle-orden">
      <header><h3>{queSeHizo(r).titulo}</h3><p className="suave">{entro}. {estado}.</p></header>
      {tareas.length > 0 && <Parte titulo="Qué se hizo"><ul>{tareas.map((t, i) => <li key={i} className={t.ok ? 'ok' : ''}>{t.ok ? <Check aria-hidden /> : <Circle aria-hidden />}<span>{t.t}{!t.ok && <span className="suave"> (sin hacer)</span>}</span></li>)}</ul></Parte>}
      {faltan.length > 0 && <Parte titulo="Repuestos que faltan">{faltan.map((x, i) => <p key={i}>{x.t}{x.quien && <span className="suave">, lo pidió {x.quien}</span>}</p>)}</Parte>}
      {visto.length > 0 && <Parte titulo="Lo que se le encontró">{visto.map(h => <p key={h.punto}>{textoHallazgo(h)}</p>)}</Parte>}
      {precios ? total > 0 && <Parte titulo="Repuestos y mano de obra"><Renglones x={r} total={suma || total} />{suma > 0 && total !== suma && <p className="suave">{r.montoOC ? 'La orden de compra fue por' : 'Se acordó'} {plata(total)}.</p>}</Parte> : null}
      {(!precios || !total) && cosas.length > 0 && <Parte titulo="Repuestos">{cosas.map((c, i) => <p key={i}>{c.t}{c.n !== 1 && `, ${c.n}`}</p>)}</Parte>}
      {precios && !r.historico && total > 0 && <Parte titulo="Cobro"><div className="renglones">
        {pagos.map((p, i) => <div key={i}><span>{fechaCorta(p.date)}{p.medio && `, ${p.medio.toLowerCase()}`}{p.retenciones > 0 && <span className="d">y {plata(p.retenciones)} de retenciones</span>}</span><span>{plata(p.amount)}</span></div>)}
        {saldo > 0 ? <div><span>Falta cobrar</span><b>{plata(saldo)}</b></div> : <div><span>{pagadoDe(r) >= total ? 'Está todo pago' : 'Marcada como pagada'}</span></div>}
      </div></Parte>}
      {precios && r.factura && <Parte titulo="Factura"><p>{r.factura.tipo} {r.factura.numero}, {fechaCorta(r.factura.fecha)}</p></Parte>}
      {gente.length > 0 && <Parte titulo="Quién trabajó">{gente.map(g => <p key={g}>{g}</p>)}</Parte>}
      {(r.notes || notas.length > 0) && <Parte titulo="Notas">{r.notes && <p>{r.notes}</p>}{notas.map((x, i) => <p key={i}>{x.t}{x.quien && <span className="suave">, {x.quien}</span>}</p>)}</Parte>}
      <Adjuntos id={r.id} titulo="Fotos" soloVer />
      {alAbrir && <button type="button" className="btn" onClick={() => alAbrir(r)}>Abrir la orden</button>}
    </article>
  );
}
