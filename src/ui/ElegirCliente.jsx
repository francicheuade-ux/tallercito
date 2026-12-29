import { useState } from 'react';
import { Building2, Plus, User, X } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { buscar, esOrganismo } from '../nucleo/reglas';
import { Campo, Pestanas } from './piezas';

// nombre: el de una orden vieja sin ficha de cliente. elegir(null) vuelve a buscar.
export default function ElegirCliente({ cliente, nombre, nuevo, setNuevo, elegir, error }) {
  const clients = useDato('clients');
  const [q, setQ] = useState(''), t = q.trim();
  if (!nuevo && (cliente || nombre)) return (
    <div className="elegido"><span className="medio"><b>{cliente?.name || nombre}</b>{cliente?.phone && <><br /><span className="suave chica">{cliente.phone}</span></>}</span>
      <button type="button" className="btn chico" onClick={() => elegir(null)}>Cambiar</button></div>
  );
  if (nuevo) return (
    <>
      <div className="con-boton" style={{ alignItems: 'end' }}>
        <Campo etiqueta="Nombre del cliente" error={error} className="crece"><input value={nuevo.name} onChange={e => setNuevo({ ...nuevo, name: e.target.value })} autoFocus={!nuevo.name} autoComplete="off" /></Campo>
        <button type="button" className="icono-btn" onClick={() => setNuevo(null)} aria-label="Buscar otro cliente"><X /></button>
      </div>
      <Campo etiqueta="Teléfono (si lo tenés)"><input type="tel" value={nuevo.phone} onChange={e => setNuevo({ ...nuevo, phone: e.target.value })} /></Campo>
      <Pestanas etiqueta="Tipo de cliente" valor={nuevo.tipo} cambiar={tipo => setNuevo({ ...nuevo, tipo })} opciones={[{ id: 'particular', titulo: 'Particular' }, { id: 'organismo', titulo: 'Municipalidad u organismo' }]} />
    </>
  );
  return (
    <>
      <Campo etiqueta="Buscar por nombre o teléfono" error={error}><input value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></Campo>
      <div className="sugerencias">
        {(t ? clients.filter(c => buscar(t, c.name, c.phone)).slice(0, 5) : clients.filter(esOrganismo).slice(0, 2)).map(c => (
          <button type="button" className="fila" key={c.id} onClick={() => { elegir(c); setQ(''); }}>
            {esOrganismo(c) ? <Building2 /> : <User />}<span className="medio"><span className="t">{c.name}</span>{c.phone && <span className="d">{c.phone}</span>}</span></button>
        ))}
        <button type="button" className="fila" onClick={() => setNuevo({ name: t, phone: '', tipo: /municip/i.test(t) ? 'organismo' : 'particular' })}><Plus /><span className="medio">Cliente nuevo{t && <>: <b>{t}</b></>}</span></button>
      </div>
    </>
  );
}
