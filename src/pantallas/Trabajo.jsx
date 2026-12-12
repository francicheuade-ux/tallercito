import { useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, Hoja, Campo, ir, useAviso } from '../componentes/base';
import { ESTADOS, plata, fechaLarga, fechaCorta, totalDe, totalACobrar, saldoDe, pagadoDe, telefonoWhatsApp, esOrganismo, hoyISO, formatearPatente } from '../util';

export function TablaItems({ items, laborCost }) {
  return (
    <table className="items">
      <tbody>
        {(items || []).map((it, i) => (
          <tr key={i}>
            <td>{it.name}<div className="cant">{it.qty} u. a {plata(it.cost)}</div></td>
            <td className="num">{plata((Number(it.cost) || 0) * (Number(it.qty) || 0))}</td>
          </tr>
        ))}
        {Number(laborCost) > 0 && <tr className="mo"><td>Mano de obra</td><td className="num">{plata(laborCost)}</td></tr>}
      </tbody>
    </table>
  );
}

export default function Trabajo({ id }) {
  const d = useDatos();
  const avisar = useAviso();
  const t = d.repairs.find(r => r.id === id);
  const [hoja, setHoja] = useState(null);

  if (!t) return <NoEncontrado />;

  const cliente = d.clients.find(c => c.id === t.clientId);
  const organismo = esOrganismo(cliente) || /municip/i.test(t.clientName || '');
  const total = Number(t.totalCost) || totalDe(t);
  const aCobrar = totalACobrar(t);
  const saldo = saldoDe(t);
  const idx = Math.max(0, ESTADOS.findIndex(e => e.id === (t.status || 'pendiente')));
  const siguiente = ESTADOS[idx + 1];
  const tel = cliente?.phone || '';
  const wa = telefonoWhatsApp(tel);

  const cambiarEstado = async status => {
    await d.actualizarTrabajo(t.id, { status });
    avisar(`Quedó como "${ESTADOS.find(e => e.id === status).paso}"`);
  };

  const avisarListo = () => {
    const msg = `Hola ${t.clientName || ''}, te escribimos de ${d.taller.nombre || 'el taller'}. Tu ${t.vehicle || 'vehículo'} (${formatearPatente(t.plate)}) ya está listo para retirar.${saldo > 0 ? ` El saldo es de ${plata(saldo)}.` : ''}`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <section aria-label="Trabajo">
      <button className="volver" onClick={() => ir('taller')}><Icono n="atras" chico />Taller</button>
      <div className="ficha">
        <div className="cabeza-orden ancho">
          <div className="fila">
            <Patente p={t.plate} grande />
            <div>
              <h1>{t.vehicle || 'Vehículo sin datos'}{t.interno ? `, interno ${t.interno}` : ''}</h1>
              <div className="sub">{[t.dependencia, t.km && `${Number(t.km).toLocaleString('es-AR')} km al ingresar`].filter(Boolean).join('. ')}</div>
            </div>
          </div>
          <div className="etapas" role="group" aria-label="Estado del trabajo">
            {ESTADOS.map((e, i) => (
              <button key={e.id} className={`etapa ${i < idx ? 'hecha' : i === idx ? 'actual' : ''}`} aria-current={i === idx ? 'step' : undefined}
                onClick={() => i !== idx && cambiarEstado(e.id)}>
                <span className="paso">{i + 1}</span>{e.paso}
              </button>
            ))}
          </div>
          <div className="orden-n"><span>Orden {t.orderNumber?.replace('ORD-', '') || 's/n'}</span><span>Ingresó {fechaLarga(t.date).toLowerCase() || 'sin fecha'}</span></div>
        </div>

        <div className="bloque">
          <h2>Qué se hace <button onClick={() => ir('trabajo', t.id, 'editar')}>Editar</button></h2>
          {t.description && <p style={{ marginBottom: 10 }}>{t.description}</p>}
          <TablaItems items={t.partsUsed} laborCost={t.laborCost} />
          <div className="totales"><div className="total"><span>Total</span><span className="num">{plata(total)}</span></div>
            {aCobrar !== total && <div><span className="nota">Se cobra lo que dice la orden de compra</span><span className="num">{plata(aCobrar)}</span></div>}</div>
          {t.notes && <p className="nota" style={{ marginTop: 10 }}>{t.notes}</p>}
        </div>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="bloque">
            <h2>Cliente</h2>
            <div className="cliente">
              <div>
                <strong>{t.clientName || 'Sin cliente'}</strong>
                {tel && <div className="nota">{tel}</div>}
              </div>
              {wa && (
                <div className="acciones-contacto">
                  <a className="btn tenue icono" href={`tel:${tel}`} aria-label={`Llamar a ${t.clientName}`}><Icono n="tel" chico /></a>
                  <a className="btn tenue" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><Icono n="chat" chico />WhatsApp</a>
                </div>
              )}
            </div>
            {cliente && <button className="btn tenue chico" style={{ marginTop: 10 }} onClick={() => ir('cliente', cliente.id)}>Ver ficha del cliente</button>}
          </div>

          {(t.oc || t.budgetId || organismo) && (
            <div className="bloque">
              <h2>Orden de compra y factura</h2>
              {t.oc?.numero ? (
                <>
                  <div className="dato"><span>Orden de compra</span><strong className="num">{t.oc.numero}</strong></div>
                  {t.oc.monto ? <div className="dato"><span>Monto de la OC</span><span className="num">{plata(t.oc.monto)}</span></div> : null}
                </>
              ) : <p className="nota">Este trabajo no tiene orden de compra cargada.</p>}
              {t.budgetNumber && <div className="dato"><span>Presupuesto</span><button style={{ color: 'var(--azul)', fontWeight: 600 }} onClick={() => ir('presupuesto', t.budgetId)}>N.º {t.budgetNumber}</button></div>}
              {t.factura?.numero
                ? <div className="dato"><span>Factura</span><strong>{t.factura.tipo} {t.factura.numero}</strong></div>
                : <button className="btn secundario" style={{ width: '100%', marginTop: 12 }} onClick={() => setHoja('factura')}><Icono n="hoja" chico />Registrar factura</button>}
            </div>
          )}

          <div className="bloque">
            <h2>Cobro</h2>
            {(t.payments || []).length > 0 && (
              <ul className="pagos">
                {t.payments.map((p, i) => (
                  <li key={i}><span>{fechaCorta(p.date)}{p.medio ? `, ${p.medio.toLowerCase()}` : ''}{p.retenciones ? `, con retenciones ${plata(p.retenciones)}` : ''}</span><span className="num">{plata(p.amount)}</span></li>
                ))}
              </ul>
            )}
            <div className="totales">
              {saldo > 0
                ? <div className="saldo"><span>Falta cobrar</span><span className="num">{plata(saldo)}</span></div>
                : <div className="saldo" style={{ background: 'var(--verde-suave)', color: 'var(--verde)' }}><span>Cobrado</span><span className="num">{plata(pagadoDe(t) || aCobrar)}</span></div>}
            </div>
            {saldo > 0 && <button className="btn secundario" style={{ width: '100%', marginTop: 12 }} onClick={() => setHoja('pago')}><Icono n="plata" chico />Registrar pago</button>}
          </div>
        </div>

        <div className="botonera ancho">
          {siguiente && <button className="btn principal" onClick={() => cambiarEstado(siguiente.id)}>Marcar {siguiente.paso.toLowerCase()}</button>}
          {wa && t.status === 'listo' && <button className="btn secundario" onClick={avisarListo}><Icono n="chat" chico />Avisar que está listo</button>}
          <button className="btn tenue" onClick={() => setHoja('borrar')}>Borrar trabajo</button>
        </div>
      </div>

      <Hoja abierta={hoja === 'pago'} alCerrar={() => setHoja(null)} titulo="Registrar pago">
        <FormPago saldo={saldo} organismo={organismo} alGuardar={async p => { await d.agregarPago(t.id, p); setHoja(null); avisar('Pago registrado'); }} />
      </Hoja>
      <Hoja abierta={hoja === 'factura'} alCerrar={() => setHoja(null)} titulo="Registrar factura">
        <FormFactura t={t} alGuardar={async f => { await d.registrarFactura(t.id, f); setHoja(null); avisar('Factura registrada'); }} />
      </Hoja>
      <Hoja abierta={hoja === 'borrar'} alCerrar={() => setHoja(null)} titulo={`¿Borrar la orden ${t.orderNumber || ''}?`}>
        <p className="nota" style={{ marginBottom: 16 }}>Se borra el trabajo con sus pagos. Los repuestos que descontó no vuelven solos al stock. No se puede deshacer.</p>
        <div className="pie-form">
          <button className="btn tenue" onClick={() => setHoja(null)}>Cancelar</button>
          <button className="btn peligro" onClick={async () => { await d.borrar('repairs', t.id); avisar('Trabajo borrado'); ir('taller'); }}>Borrar trabajo</button>
        </div>
      </Hoja>
    </section>
  );
}

const MEDIOS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Cheque'];

function FormPago({ saldo, organismo, alGuardar }) {
  const [monto, setMonto] = useState(String(saldo || ''));
  const [ret, setRet] = useState('');
  const [medio, setMedio] = useState(organismo ? 'Transferencia' : 'Efectivo');
  const [error, setError] = useState('');
  const enviar = e => {
    e.preventDefault();
    const m = Number(String(monto).replace(/\./g, '').replace(',', '.'));
    if (!m || m <= 0) { setError('Poné cuánto entró.'); return; }
    alGuardar({ amount: m, retenciones: Number(String(ret).replace(/\./g, '').replace(',', '.')) || 0, medio });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Cuánto entró" error={error}><input inputMode="decimal" value={monto} onChange={e => { setMonto(e.target.value); setError(''); }} /></Campo>
      {organismo && <Campo etiqueta="Retenciones" ayuda="Lo que te retuvieron (IIBB, Ganancias…). Se descuenta del saldo."><input inputMode="decimal" value={ret} onChange={e => setRet(e.target.value)} placeholder="0" /></Campo>}
      <div className="filtros" style={{ margin: 0, padding: 0, flexWrap: 'wrap' }} role="group" aria-label="Medio de pago">
        {MEDIOS.map(m => <button type="button" key={m} className="chip" aria-pressed={medio === m} onClick={() => setMedio(m)}>{m}</button>)}
      </div>
      <button className="btn principal" type="submit">Guardar pago</button>
    </form>
  );
}

function FormFactura({ t, alGuardar }) {
  const [tipo, setTipo] = useState('Factura B');
  const [numero, setNumero] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [monto, setMonto] = useState(String(t.oc?.monto || t.totalCost || ''));
  const [error, setError] = useState('');
  const detalle = `Reparación de vehículo ${t.vehicle || ''} dominio ${formatearPatente(t.plate)}${t.interno ? `, interno ${t.interno}` : ''}${t.oc?.numero ? `, según Orden de Compra N.º ${t.oc.numero}` : ''}`;
  const enviar = e => {
    e.preventDefault();
    if (!numero.trim()) { setError('Poné el número de la factura, por ejemplo 0003-00000412.'); return; }
    alGuardar({ tipo, numero: numero.trim(), fecha, monto: Number(monto) || 0, detalle });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <p className="nota">Hasta que conectemos ARCA, emitís la factura como siempre y acá anotás el número. Así el trabajo pasa a "facturado sin cobrar".</p>
      <div className="bloque" style={{ padding: 12, fontSize: 14.5 }}><strong>Detalle para copiar:</strong><br />{detalle}
        <button type="button" className="btn tenue chico" style={{ marginTop: 8, display: 'flex' }} onClick={() => navigator.clipboard?.writeText(detalle)}>Copiar detalle</button>
      </div>
      <div className="seg-claro" role="group" aria-label="Tipo de factura">
        {['Factura B', 'Factura A'].map(x => <button type="button" key={x} aria-pressed={tipo === x} onClick={() => setTipo(x)}>{x}</button>)}
      </div>
      <Campo etiqueta="Número" error={error}><input value={numero} onChange={e => { setNumero(e.target.value); setError(''); }} placeholder="0003-00000412" /></Campo>
      <div className="fila-campos">
        <Campo etiqueta="Fecha"><input type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Monto"><input inputMode="decimal" value={monto} onChange={e => setMonto(e.target.value)} /></Campo>
      </div>
      <button className="btn principal" type="submit">Guardar factura</button>
    </form>
  );
}

export function NoEncontrado() {
  return (
    <div className="vacio">
      <p>No encontramos lo que buscabas. Puede que se haya borrado.</p>
      <button className="btn secundario" onClick={() => ir('taller')}>Volver al taller</button>
    </div>
  );
}
