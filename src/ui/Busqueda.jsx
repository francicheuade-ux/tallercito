import { useState } from 'react';
import { User, Package, Wrench, FileText, Car, Stethoscope, Warehouse } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { buscar, descripcionVehiculo, numeroOrden, plata, totalDe, aFecha, fechaCorta, estadoDe } from '../nucleo/reglas';
import { Hoja, Buscador, Patente, Vacio } from './piezas';
import { ir } from './ruta';
import { cuantosTxt, lugaresDe } from '../nucleo/lugares';
import { explicar, leerCodigo } from '../nucleo/diagnostico';

export default function Busqueda({ cerrar }) {
  return <Hoja abierta cerrar={cerrar} titulo="Buscar" ancha><Cuerpo cerrar={cerrar} /></Hoja>;
}

function Cuerpo({ cerrar }) {
  const [q, setQ] = useState('');
  const repairs = useDato('repairs'), clients = useDato('clients'), vehicles = useDato('vehicles'), inventory = useDato('inventory'), budgets = useDato('budgets'), config = useDato('config');
  const recientes = l => [...l].sort((a, b) => aFecha(b.date || b.createdAt) - aFecha(a.date || a.createdAt));
  const falla = leerCodigo(q);
  const grupos = !q.trim() ? [] : [
    ['Código de falla', falla ? [{ ...explicar(falla), id: falla }] : [], k => ({ ico: Stethoscope, t: `${k.codigo}: ${k.titulo}`, d: k.zona, ruta: ['diagnostico', k.codigo] })],
    ['Órdenes', recientes(repairs.filter(r => buscar(q, r.plate, r.vehicle, r.clientName, r.orderNumber, r.interno, r.description, r.oc?.numero, r.factura?.numero))), r => ({ ico: Wrench, t: r.vehicle || 'Vehículo', d: `Orden ${numeroOrden(r)}, ${fechaCorta(r.date)}. ${estadoDe(r).paso}`, fin: <Patente p={r.plate} />, ruta: ['orden', r.id] })],
    ['Clientes', clients.filter(c => buscar(q, c.name, c.phone)), c => ({ ico: User, t: c.name, d: c.phone, ruta: ['cliente', c.id] })],
    ['Vehículos', vehicles.filter(v => buscar(q, v.plate, descripcionVehiculo(v), v.interno)), v => ({ ico: Car, t: descripcionVehiculo(v), d: v.clientName, fin: <Patente p={v.plate} />, ruta: v.clientId ? ['cliente', v.clientId] : ['clientes'] })],
    ['Presupuestos', recientes(budgets.filter(b => buscar(q, b.plate, b.vehicle, b.clientName, b.budgetNumber, b.oc?.numero))), b => ({ ico: FileText, t: b.vehicle || 'Presupuesto', d: b.clientName, fin: plata(totalDe(b)), ruta: ['presupuesto', b.id] })],
    ['Repuestos', inventory.filter(p => buscar(q, p.name, p.sku, p.barcode, p.location, p.supplier)), p => ({ ico: Package, t: p.name, d: `Quedan ${p.quantity || 0}${p.location ? `, en ${p.location}` : ''}`, fin: p.salePrice ? plata(p.salePrice) : '', ruta: ['producto', p.id] })],
    ['Muebles y estantes', lugaresDe(inventory, config).filter(l => buscar(q, l.nombre)), l => ({ ico: Warehouse, t: l.nombre, d: cuantosTxt(l.items.length), ruta: ['lugar', l.nombre] })],
  ].filter(g => g[1].length);
  const abrir = ruta => { cerrar(); ir(...ruta); };
  return (
    <form className="busqueda" onSubmit={e => { e.preventDefault(); if (grupos[0]) abrir(grupos[0][2](grupos[0][1][0]).ruta); }}>
      <Buscador valor={q} cambiar={setQ} placeholder="Patente, cliente, orden o repuesto" foco />
      {q.trim() && !grupos.length && <Vacio titulo="Nada coincide con la búsqueda" />}
      {grupos.map(([nombre, lista, ver]) => (
        <section key={nombre}>
          <h3 className="grupo-titulo">{nombre}</h3>
          <div className="lista">{lista.slice(0, 5).map(x => { const f = ver(x), I = f.ico; return (
            <button type="button" className="fila" key={x.id || x.nombre} onClick={() => abrir(f.ruta)}><span className="ico"><I /></span><span className="medio"><span className="t">{f.t}</span>{f.d && <span className="d">{f.d}</span>}</span>{f.fin && <span className="fin">{f.fin}</span>}</button>); })}</div>
        </section>
      ))}
    </form>
  );
}
