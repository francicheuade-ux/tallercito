import { useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, Hoja, Campo, ir, volver, useAviso } from '../componentes/base';
import { plata, telefonoWhatsApp, esOrganismo, descripcionVehiculo, formatearPatente, deudaDe } from '../util';
import { TarjetaTrabajo } from './Taller';
import { NoEncontrado } from './Trabajo';

export default function Cliente({ id }) {
  const d = useDatos();
  const avisar = useAviso();
  const [hoja, setHoja] = useState(null);
  const [auto, setAuto] = useState(null);

  if (id === 'nuevo') {
    return (
      <section aria-label="Cliente nuevo">
        <button className="volver" onClick={() => volver('clientes')}><Icono n="atras" chico />Volver</button>
        <div className="encabezado"><div><h1>Cliente nuevo</h1></div></div>
        <div className="bloque" style={{ maxWidth: 560 }}>
          <FormCliente alGuardar={async c => { const nuevo = await d.guardarCliente(c); avisar('Cliente guardado'); ir('cliente', nuevo); }} />
        </div>
      </section>
    );
  }

  const c = d.clients.find(x => x.id === id);
  if (!c) return <NoEncontrado />;
  const autos = d.vehicles.filter(v => v.clientId === c.id);
  const trabajos = d.repairs.filter(r => r.clientId === c.id || (!r.clientId && r.clientName === c.name))
    .sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0));
  const deuda = deudaDe(c, d.repairs);
  const wa = telefonoWhatsApp(c.phone);
  const organismo = esOrganismo(c);

  return (
    <section aria-label={c.name}>
      <button className="volver" onClick={() => ir('clientes')}><Icono n="atras" chico />Clientes</button>
      <div className="encabezado">
        <div><h1>{c.name}</h1><p>{organismo ? 'Municipalidad u organismo' : 'Particular'}{c.email ? `. ${c.email}` : ''}</p></div>
        <button className="btn secundario" onClick={() => setHoja('editar')}><Icono n="lapiz" chico />Editar</button>
      </div>

      <div className="ficha">
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="bloque">
            <div className="cliente">
              <div><strong>{c.phone || 'Sin teléfono'}</strong><div className="nota">{trabajos.length} {trabajos.length === 1 ? 'trabajo' : 'trabajos'} en el taller</div></div>
              {wa && (
                <div className="acciones-contacto">
                  <a className="btn tenue icono" href={`tel:${c.phone}`} aria-label={`Llamar a ${c.name}`}><Icono n="tel" chico /></a>
                  <a className="btn tenue" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><Icono n="chat" chico />WhatsApp</a>
                </div>
              )}
            </div>
            {deuda > 0 && <div className="totales"><div className="saldo"><span>Te debe</span><span className="num">{plata(deuda)}</span></div></div>}
          </div>

          <div>
            <h2 className="seccion">Vehículos <button className="btn tenue chico" onClick={() => { setAuto({}); setHoja('auto'); }}><Icono n="mas" chico />Agregar</button></h2>
            <div className="lista">
              {autos.length ? autos.map(v => (
                <button className="renglon" key={v.id} onClick={() => { setAuto(v); setHoja('auto'); }}>
                  <Patente p={v.plate} />
                  <span className="cuerpo">
                    <span className="titulo" style={{ display: 'block' }}>{descripcionVehiculo(v) || 'Sin modelo'}{v.interno ? `, interno ${v.interno}` : ''}</span>
                    <span className="detalle">{[v.dependencia, v.km && `${Number(v.km).toLocaleString('es-AR')} km`].filter(Boolean).join('. ')}</span>
                  </span>
                </button>
              )) : <p className="vacio">No tiene vehículos cargados.</p>}
            </div>
          </div>
        </div>

        <div>
          <h2 className="seccion" style={{ marginTop: 0 }}>Historial</h2>
          <div className="lista">
            {trabajos.length ? trabajos.map(t => <TarjetaTrabajo key={t.id} t={t} />) : <p className="vacio">Todavía no hizo trabajos en el taller.</p>}
          </div>
        </div>
      </div>

      <Hoja abierta={hoja === 'editar'} alCerrar={() => setHoja(null)} titulo="Editar cliente">
        <FormCliente inicial={c} alGuardar={async x => { await d.guardarCliente({ ...x, id: c.id }); setHoja(null); avisar('Cliente actualizado'); }} />
      </Hoja>
      <Hoja abierta={hoja === 'auto'} alCerrar={() => setHoja(null)} titulo={auto?.id ? 'Editar vehículo' : 'Agregar vehículo'}>
        <FormVehiculo inicial={auto || {}} organismo={organismo} alGuardar={async v => {
          await d.guardarVehiculo({ ...v, ...(auto?.id ? { id: auto.id } : {}), clientId: c.id, clientName: c.name });
          setHoja(null); avisar(auto?.id ? 'Vehículo actualizado' : 'Vehículo agregado');
        }} />
      </Hoja>
    </section>
  );
}

function FormCliente({ inicial = {}, alGuardar }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', tipo: /municip/i.test(inicial.name || '') ? 'organismo' : 'particular', ...inicial });
  const [error, setError] = useState('');
  const enviar = e => {
    e.preventDefault();
    if (!f.name?.trim()) { setError('Poné el nombre.'); return; }
    alGuardar({ name: f.name.trim(), phone: f.phone || '', email: f.email || '', tipo: f.tipo });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Nombre" error={error}><input value={f.name} onChange={e => { setF({ ...f, name: e.target.value }); setError(''); }} /></Campo>
      <div className="fila-campos">
        <Campo etiqueta="Teléfono"><input type="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Campo>
        <Campo etiqueta="Correo"><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Campo>
      </div>
      <div className="seg-claro" role="group" aria-label="Tipo de cliente">
        <button type="button" aria-pressed={f.tipo !== 'organismo'} onClick={() => setF({ ...f, tipo: 'particular' })}>Particular</button>
        <button type="button" aria-pressed={f.tipo === 'organismo'} onClick={() => setF({ ...f, tipo: 'organismo' })}>Municipalidad u organismo</button>
      </div>
      <button className="btn principal" type="submit">Guardar cliente</button>
    </form>
  );
}

function FormVehiculo({ inicial, organismo, alGuardar }) {
  const [f, setF] = useState({ plate: '', make: '', model: '', year: '', km: '', interno: '', dependencia: '', ...inicial });
  const [error, setError] = useState('');
  const set = (k, v) => { setF(x => ({ ...x, [k]: v })); setError(''); };
  const enviar = e => {
    e.preventDefault();
    if (!f.plate.trim() && !f.make.trim()) { setError('Poné la patente o la marca.'); return; }
    const { plate, make, model, year, km, interno, dependencia } = f;
    alGuardar({ plate: formatearPatente(plate), make, model, year, km, interno, dependencia });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Patente" error={error}><input className="patente-input" value={f.plate} onChange={e => set('plate', e.target.value)} placeholder="AE 512 KD" /></Campo>
      <div className="fila-campos tres">
        <Campo etiqueta="Marca"><input value={f.make} onChange={e => set('make', e.target.value)} /></Campo>
        <Campo etiqueta="Modelo"><input value={f.model} onChange={e => set('model', e.target.value)} /></Campo>
        <Campo etiqueta="Año"><input inputMode="numeric" value={f.year} onChange={e => set('year', e.target.value)} /></Campo>
      </div>
      <div className="fila-campos">
        <Campo etiqueta="Kilómetros"><input inputMode="numeric" value={f.km} onChange={e => set('km', e.target.value)} /></Campo>
        {organismo && <Campo etiqueta="N.º de interno"><input value={f.interno} onChange={e => set('interno', e.target.value)} /></Campo>}
      </div>
      {organismo && <Campo etiqueta="Dependencia"><input value={f.dependencia} onChange={e => set('dependencia', e.target.value)} placeholder="Obras Públicas" /></Campo>}
      <button className="btn principal" type="submit">Guardar vehículo</button>
    </form>
  );
}
