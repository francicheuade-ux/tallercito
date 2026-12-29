import { useState } from 'react';
import { Pencil, Phone, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarCliente, borrar } from '../nucleo/acciones';
import { deudaDe, descripcionVehiculo, esOrganismo, plata, telefonoWhatsApp, mensajeWhatsApp, aFecha, totalACobrar, etapaDe, totalDe } from '../nucleo/reglas';
import { Cabecera, Campo, Patente, Pestanas, Confirmar, Vacio, Hoja } from '../ui/piezas';
import { CONDICIONES } from '../nucleo/arca';
import HojaVehiculo from '../ui/HojaVehiculo';
import { hacer } from '../ui/avisos';
import { ir, reemplazar } from '../ui/ruta';
import { FilaOrden } from './Taller';

export default function Cliente({ id }) {
  const c = useDato('clients').find(x => x.id === id);
  const vehicles = useDato('vehicles').filter(v => v.clientId === id);
  const todas = useDato('repairs'), budgets = useDato('budgets');
  const [hoja, setHoja] = useState('');
  const [auto, setAuto] = useState(null);
  if (id === 'nuevo') return <div className="angosta"><Cabecera titulo="Nuevo cliente" atras={['clientes']} /><section className="panel"><FormCliente c={{}} luego={n => reemplazar('cliente', n)} /></section></div>;
  if (!c) return <Vacio titulo="Este cliente ya no existe"><button className="btn" onClick={() => reemplazar('clientes')}>Ver clientes</button></Vacio>;
  const ordenes = todas.filter(r => r.clientId === id || (!r.clientId && r.clientName === c.name)).sort((a, b) => aFecha(b.date) - aFecha(a.date));
  const abiertos = budgets.filter(b => b.clientId === id && ['enviado', 'oc'].includes(etapaDe(b)));
  const deuda = deudaDe(c, todas);
  const cerrar = () => setHoja('');
  return (
    <>
      <Cabecera titulo={c.name} detalle={esOrganismo(c) ? 'Organismo público' : 'Particular'} atras={['clientes']}><button className="icono-btn" onClick={() => setHoja('editar')} aria-label="Editar cliente"><Pencil /></button></Cabecera>
      <div className="cifras"><div><span>Debe</span><b className={deuda > 0 ? 'negativo' : ''}>{plata(deuda)}</b></div><div><span>Trabajos</span><b>{ordenes.length}</b></div><div><span>Total trabajado</span><b>{plata(ordenes.reduce((s, r) => s + totalACobrar(r), 0))}</b></div></div>
      <div className="dos">
        <section className="panel"><h2>Trabajos</h2>{ordenes.length ? <div className="lista">{ordenes.map(r => <FilaOrden key={r.id} r={r} />)}</div> : <p className="suave">Todavía no tiene trabajos.</p>}</section>
        <div className="pila">
          <section className="panel"><h2>Contacto</h2>
            {telefonoWhatsApp(c.phone) ? <div className="botones"><a className="btn" href={mensajeWhatsApp(c.phone, '')} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a><a className="btn" href={`tel:${c.phone}`}><Phone />{c.phone}</a></div> : <p className="suave">Sin teléfono cargado.</p>}
            {(c.email || c.cuit) && <p className="suave" style={{ marginTop: 10, overflowWrap: 'anywhere' }}>{[c.email, c.cuit && `CUIT ${c.cuit}`].filter(Boolean).join(', ')}</p>}
          </section>
          <section className="panel"><div className="titulo-panel"><h2>Vehículos</h2><button className="enlace" onClick={() => setAuto({ clientId: id })}><Plus />Agregar</button></div>
            {vehicles.length ? <div className="lista">{vehicles.map(v => <button className="fila" key={v.id} onClick={() => setAuto(v)}><span className="medio"><span className="t">{descripcionVehiculo(v) || 'Vehículo'}</span><span className="d">{[v.interno && `Interno ${v.interno}`, v.dependencia].filter(Boolean).join(', ')}</span></span><Patente p={v.plate} /></button>)}</div> : <p className="suave">Sin vehículos.</p>}
          </section>
          {abiertos.length > 0 && <section className="panel"><h2>Presupuestos abiertos</h2><div className="lista">{abiertos.map(b => <button className="fila" key={b.id} onClick={() => ir('presupuesto', b.id)}><span className="medio"><span className="t">{b.vehicle}</span></span><span className="fin">{plata(totalDe(b))}</span></button>)}</div></section>}
          <button className="enlace rojo" style={{ justifySelf: 'center' }} onClick={() => setHoja('borrar')}><Trash2 />Borrar cliente</button>
        </div>
      </div>
      <Hoja abierta={hoja === 'editar'} cerrar={cerrar} titulo="Editar cliente"><FormCliente c={c} luego={cerrar} /></Hoja>
      <HojaVehiculo v={auto} abierta={!!auto} cerrar={() => setAuto(null)} />
      <Confirmar abierta={hoja === 'borrar'} cerrar={cerrar} titulo={`¿Borrar a ${c.name}?`} texto="Se borra la ficha para siempre. Sus trabajos y vehículos quedan guardados." boton="Borrar cliente" accion={() => borrar('clients', id)} exito="Cliente borrado" luego={() => reemplazar('clientes')} />
    </>
  );
}

function FormCliente({ c, luego }) {
  const [f, setF] = useState({ name: c.name || '', phone: c.phone || '', email: c.email || '', cuit: c.cuit || '', direccion: c.direccion || '', condicionIva: c.condicionIva || (esOrganismo(c) ? 4 : 5), tipo: esOrganismo(c) ? 'organismo' : 'particular' });
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); const r = await hacer(() => guardarCliente({ ...(c.id ? { id: c.id } : {}), ...f, name: f.name.trim() }), 'Cliente guardado'); if (r) luego(r); }}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={pon('name')} required pattern=".*\S.*" data-foco={!c.id || undefined} /></Campo>
      <Pestanas etiqueta="Tipo de cliente" valor={f.tipo} cambiar={tipo => setF({ ...f, tipo, condicionIva: tipo === 'organismo' ? 4 : 5 })} opciones={[{ id: 'particular', titulo: 'Particular' }, { id: 'organismo', titulo: 'Municipalidad u organismo' }]} />
      <Campo etiqueta="Teléfono"><input type="tel" value={f.phone} onChange={pon('phone')} /></Campo>
      <div className="par"><Campo etiqueta="CUIT o DNI"><input inputMode="numeric" value={f.cuit} onChange={pon('cuit')} /></Campo><Campo etiqueta="Email"><input type="email" value={f.email} onChange={pon('email')} /></Campo></div>
      <Campo etiqueta="Dirección" ayuda="Sale en la factura"><input value={f.direccion} onChange={pon('direccion')} autoComplete="off" /></Campo>
      <Campo etiqueta="Condición frente al IVA"><select value={f.condicionIva} onChange={e => setF({ ...f, condicionIva: Number(e.target.value) })}>{CONDICIONES.map(x => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
      <button className="btn primario">Guardar cliente</button>
    </form>
  );
}
