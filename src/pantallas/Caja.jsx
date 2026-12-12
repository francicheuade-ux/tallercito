import { useMemo } from 'react';
import { useDatos } from '../datos';
import { ir } from '../componentes/base';
import { plata, plataCorta, saldoDe, aFecha, fechaLarga, diasDesde, formatearPatente } from '../util';

export default function Caja() {
  const { repairs } = useDatos();

  const { hoy, mes, porCobrar, teDeben } = useMemo(() => {
    const ahora = new Date();
    const esHoy = f => f && f.toDateString() === ahora.toDateString();
    const esMes = f => f && f.getMonth() === ahora.getMonth() && f.getFullYear() === ahora.getFullYear();
    const pagos = repairs.flatMap(r => (r.payments || []).map(p => ({ ...p, r, f: aFecha(p.date) })));
    const deudas = repairs.filter(r => saldoDe(r) > 0)
      .map(r => ({ r, saldo: saldoDe(r), dias: diasDesde(r.factura?.fecha ? `${r.factura.fecha}T12:00:00` : r.date) }))
      .sort((a, b) => b.dias - a.dias);
    const grupos = {};
    deudas.forEach(x => { const k = x.r.clientName || 'Sin cliente'; (grupos[k] ||= { nombre: k, clientId: x.r.clientId, items: [], total: 0 }); grupos[k].items.push(x); grupos[k].total += x.saldo; });
    return {
      hoy: pagos.filter(p => esHoy(p.f)).sort((a, b) => b.f - a.f),
      mes: pagos.filter(p => esMes(p.f)).reduce((s, p) => s + (Number(p.amount) || 0), 0),
      porCobrar: Object.values(grupos).sort((a, b) => b.total - a.total),
      teDeben: deudas.reduce((s, x) => s + x.saldo, 0),
    };
  }, [repairs]);

  const entroHoy = hoy.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  return (
    <section aria-label="Caja">
      <div className="encabezado"><div><h1>Caja</h1><p>{fechaLarga(new Date())}</p></div></div>
      <div className="franja">
        <button><div className="cifra num">{plataCorta(entroHoy)}</div><div className="que">entró hoy</div></button>
        <button><div className="cifra num">{plataCorta(mes)}</div><div className="que">entró este mes</div></button>
        <button className="deuda"><div className="cifra num">{plataCorta(teDeben)}</div><div className="que">te deben</div></button>
      </div>

      <h2 className="seccion">Cobros de hoy</h2>
      <div className="lista">
        {hoy.length ? hoy.map((p, i) => (
          <button className="renglon" key={i} onClick={() => ir('trabajo', p.r.id)}>
            <span className="cuerpo">
              <span className="titulo" style={{ display: 'block' }}>{p.r.clientName || 'Sin cliente'}, {formatearPatente(p.r.plate)}</span>
              <span className="medio">{p.medio || 'Sin medio'}</span>{p.retenciones ? <span className="detalle"> con retenciones de {plata(p.retenciones)}</span> : null}
            </span>
            <span className="mov entra">+ {plata(p.amount)}</span>
          </button>
        )) : <p className="vacio">Hoy todavía no entró plata. Los pagos se cargan desde cada trabajo.</p>}
      </div>

      <h2 className="seccion">Por cobrar <small>quien más debe, primero</small></h2>
      <div className="lista">
        {porCobrar.length ? porCobrar.map(g => (
          <div key={g.nombre} style={{ borderBottom: '1px solid var(--linea)' }}>
            <div className="renglon" style={{ borderBottom: 0, paddingBottom: 4 }}>
              <span className="cuerpo"><span className="titulo" style={{ display: 'block' }}>{g.nombre}</span>
                <span className="detalle">{g.items.length === 1 ? '1 trabajo' : `${g.items.length} trabajos`}. El más viejo tiene {g.items[0].dias} días.</span></span>
              <span className="lado"><span className="plata debe num">{plata(g.total)}</span></span>
            </div>
            {g.items.map(({ r, saldo, dias }) => (
              <button key={r.id} className="renglon" style={{ borderBottom: 0, padding: '6px 14px 6px 28px' }} onClick={() => ir('trabajo', r.id)}>
                <span className="cuerpo"><span className="detalle">{formatearPatente(r.plate)}{r.interno ? `, interno ${r.interno}` : ''}{r.oc?.numero ? `, OC ${r.oc.numero}` : ''}{r.factura?.numero ? `, ${r.factura.tipo} ${r.factura.numero}` : ''}. {dias} días.</span></span>
                <span className="num" style={{ fontWeight: 600 }}>{plata(saldo)}</span>
              </button>
            ))}
          </div>
        )) : <p className="vacio">Nadie te debe nada.</p>}
      </div>
      <p className="nota" style={{ marginTop: 12 }}>Gastos, proveedores y el resumen de IVA para el contador llegan en el próximo paso.</p>
    </section>
  );
}
