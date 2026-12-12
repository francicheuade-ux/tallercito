import { useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, Hoja, Campo, ir, useAviso } from '../componentes/base';
import { ETAPAS_PRESU, plata, fechaLarga, hoyISO, telefonoWhatsApp, formatearPatente, esOrganismo, totalDe, etapaDe } from '../util';
import { imprimirPresupuesto } from '../imprimir';
import { TablaItems, NoEncontrado } from './Trabajo';

export default function Presupuesto({ id }) {
  const d = useDatos();
  const avisar = useAviso();
  const b = d.budgets.find(x => x.id === id);
  const [hoja, setHoja] = useState(null);
  const [pasando, setPasando] = useState(false);
  if (!b) return <NoEncontrado />;

  const etapa = etapaDe(b);
  const idx = ETAPAS_PRESU.findIndex(e => e.id === etapa);
  const total = totalDe(b) || Number(b.totalCost) || 0;
  const cliente = d.clients.find(c => c.id === b.clientId);
  const organismo = esOrganismo(cliente) || /municip/i.test(b.clientName || '');
  const empresa = (d.taller.empresas || []).find(e => e.id === b.empresaId) || d.taller.empresas?.[0] || { nombre: d.taller.nombre, direccion: d.taller.direccion, telefono: d.taller.telefono, email: d.taller.email };
  const wa = telefonoWhatsApp(cliente?.phone || b.clientPhone);
  const difOC = b.oc?.monto ? Number(b.oc.monto) - total : 0;

  const pasar = async () => {
    setPasando(true);
    try {
      const repairId = await d.pasarATrabajo(b);
      avisar('Listo, el trabajo quedó en el taller');
      ir('trabajo', repairId);
    } catch (e) { console.error(e); avisar('No se pudo pasar a trabajo. Probá de nuevo.', 'error'); setPasando(false); }
  };

  const mandarWhatsApp = () => {
    const msg = `Hola ${b.clientName || ''}, te mandamos el presupuesto N.º ${b.budgetNumber} de ${empresa.nombre || 'el taller'} para tu ${b.vehicle || 'vehículo'} (${formatearPatente(b.plate)}).\n\n${b.description || ''}\n\nTotal: ${plata(total)}`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <section aria-label="Presupuesto">
      <button className="volver" onClick={() => ir('presupuestos')}><Icono n="atras" chico />Presupuestos</button>
      <div className="ficha">
        <div className="cabeza-orden ancho">
          <div className="fila">
            <Patente p={b.plate} grande />
            <div>
              <h1>{b.vehicle || 'Vehículo'}{b.interno ? `, interno ${b.interno}` : ''}</h1>
              <div className="sub">{[b.clientName, b.dependencia, b.km && `${Number(b.km).toLocaleString('es-AR')} km`].filter(Boolean).join('. ')}</div>
            </div>
          </div>
          <div className="etapas" style={{ gridTemplateColumns: 'repeat(5,1fr)' }} role="list" aria-label="Circuito del presupuesto">
            {ETAPAS_PRESU.map((e, i) => (
              <div key={e.id} role="listitem" className={`etapa ${i < idx ? 'hecha' : i === idx ? 'actual' : ''}`} aria-current={i === idx ? 'step' : undefined}>
                <span className="paso">{i + 1}</span>{e.titulo}
              </div>
            ))}
          </div>
          <div className="orden-n"><span>Presupuesto {b.budgetNumber || 's/n'}</span><span>{fechaLarga(b.createdAt || (b.date && `${b.date}T12:00:00`))}</span></div>
        </div>

        <div className="bloque">
          <h2>Qué incluye <button onClick={() => ir('presupuesto', b.id, 'editar')}>Editar</button></h2>
          {b.description && <p style={{ marginBottom: 10 }}>{b.description}</p>}
          <TablaItems items={b.partsUsed} laborCost={b.laborCost} />
          <div className="totales"><div className="total"><span>Total presupuestado</span><span className="num">{plata(total)}</span></div></div>
          {b.notes && <p className="nota" style={{ marginTop: 10 }}>{b.notes}</p>}
        </div>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="bloque">
            <h2>Orden de compra {b.oc?.numero && etapa === 'oc' && <button onClick={() => setHoja('oc')}>Corregir</button>}</h2>
            {b.oc?.numero ? (
              <>
                <div className="dato"><span>Número</span><strong className="num">{b.oc.numero}</strong></div>
                {b.oc.fecha && <div className="dato"><span>Fecha</span><span>{fechaLarga(`${b.oc.fecha}T12:00:00`)}</span></div>}
                <div className="dato"><span>Monto</span><strong className="num">{plata(b.oc.monto)}</strong></div>
                {difOC === 0
                  ? <p className="oc-alerta ok">Coincide con el presupuesto.</p>
                  : <p className="oc-alerta mal">La orden de compra es {plata(Math.abs(difOC))} {difOC > 0 ? 'más' : 'menos'} que el presupuesto. Se factura y se cobra lo que dice la orden.</p>}
              </>
            ) : (
              <>
                <p className="nota" style={{ marginBottom: 12 }}>{organismo ? 'Cuando la municipalidad te mande la orden de compra, cargala acá.' : 'Si el cliente te confirma, podés pasarlo directo a trabajo.'}</p>
                <button className="btn principal" style={{ width: '100%' }} onClick={() => setHoja('oc')}><Icono n="hoja" chico />Cargar orden de compra</button>
              </>
            )}
          </div>

          {b.repairId && (
            <div className="bloque">
              <h2>Trabajo</h2>
              <p className="nota" style={{ marginBottom: 10 }}>Este presupuesto ya es la orden {(b.orderNumber || '').replace('ORD-', '')}.{b.factura?.numero ? ` ${b.factura.tipo} ${b.factura.numero}.` : ''}</p>
              <button className="btn secundario" style={{ width: '100%' }} onClick={() => ir('trabajo', b.repairId)}>Ver el trabajo</button>
            </div>
          )}

          <div className="botonera">
            {!b.repairId && (etapa === 'oc' || !organismo) && <button className="btn principal" disabled={pasando} onClick={pasar}>{pasando ? 'Pasando…' : 'Pasar a trabajo'}</button>}
            <button className="btn secundario" onClick={() => { if (!imprimirPresupuesto({ ...b, totalCost: total }, empresa)) avisar('Habilitá las ventanas emergentes para imprimir.', 'error'); }}>Imprimir o guardar PDF</button>
            {wa && <button className="btn secundario" onClick={mandarWhatsApp}><Icono n="chat" chico />Mandar por WhatsApp</button>}
            {!b.repairId && <button className="btn tenue" onClick={() => setHoja('borrar')}>Borrar</button>}
          </div>
        </div>
      </div>

      <Hoja abierta={hoja === 'oc'} alCerrar={() => setHoja(null)} titulo="Orden de compra">
        <FormOC b={b} total={total} alGuardar={async oc => {
          await d.actualizarPresupuesto(b.id, { oc, estado: 'oc' });
          setHoja(null); avisar('Orden de compra cargada');
        }} />
      </Hoja>
      <Hoja abierta={hoja === 'borrar'} alCerrar={() => setHoja(null)} titulo={`¿Borrar el presupuesto ${b.budgetNumber || ''}?`}>
        <p className="nota" style={{ marginBottom: 16 }}>No se puede deshacer.</p>
        <div className="pie-form">
          <button className="btn tenue" onClick={() => setHoja(null)}>Cancelar</button>
          <button className="btn peligro" onClick={async () => { await d.borrar('budgets', b.id); avisar('Presupuesto borrado'); ir('presupuestos'); }}>Borrar presupuesto</button>
        </div>
      </Hoja>
    </section>
  );
}

function FormOC({ b, total, alGuardar }) {
  const [numero, setNumero] = useState(b.oc?.numero || '');
  const [fecha, setFecha] = useState(b.oc?.fecha || hoyISO());
  const [monto, setMonto] = useState(String(b.oc?.monto || total || ''));
  const [error, setError] = useState('');
  const enviar = e => {
    e.preventDefault();
    if (!numero.trim()) { setError('Poné el número de la orden de compra, por ejemplo 2841/2026.'); return; }
    alGuardar({ numero: numero.trim(), fecha, monto: Number(String(monto).replace(/\./g, '').replace(',', '.')) || 0 });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Número de orden de compra" error={error}><input value={numero} onChange={e => { setNumero(e.target.value); setError(''); }} placeholder="2841/2026" /></Campo>
      <div className="fila-campos">
        <Campo etiqueta="Fecha"><input type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Monto"><input inputMode="decimal" value={monto} onChange={e => setMonto(e.target.value)} /></Campo>
      </div>
      <p className="nota">Leer la orden de compra con una foto llega con el escáner, en el próximo paso.</p>
      <button className="btn principal" type="submit">Guardar orden de compra</button>
    </form>
  );
}
