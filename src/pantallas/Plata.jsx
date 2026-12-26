import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Plus, Download, Wallet, FileText, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarGasto, borrar } from '../nucleo/acciones';
import { enInicio, entregar } from '../nucleo/archivo';
import { lista, listaCon, medioInicial } from '../nucleo/config';
import { COMPROBANTES, aFecha, diaISO, diasDesde, faltaFacturar, fechaLarga, fechaCorta, hoyISO, ivaDe, mesDe, movimientos, moverMes, nombreMes, num, plata, saldoDe, totalACobrar, esAdmin } from '../nucleo/reglas';
import { Cabecera, Pestanas, Vacio, Hoja, Campo, Plata as CampoPlata, Patente, Boton } from '../ui/piezas';
import { hacer, avisar } from '../ui/avisos';
import Tabla from '../ui/Tabla';
import Barras from '../ui/Barras';
import { horasTxt, rendimiento } from '../nucleo/proceso';
import { GananciaMes } from '../ui/Ganancia';
import { ir, reemplazar, useCompu } from '../ui/ruta';

const suma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);

export default function Plata({ vista }) {
  const repairs = useDato('repairs'), expenses = useDato('expenses'), purchases = useDato('purchases'), clients = useDato('clients');
  const [mes, setMes] = useState(mesDe(new Date()));
  const [gasto, setGasto] = useState(vista === 'gasto' ? {} : null);
  const compu = useCompu(), admin = esAdmin(useDato('sesion'));
  const actual = ['cobrar', 'facturar', 'informe', 'rendimiento'].includes(vista) ? vista : 'caja';
  const deudas = repairs.filter(r => saldoDe(r) > 0);
  const sinFactura = repairs.filter(r => faltaFacturar(r, clients));
  const datos = { repairs, expenses, purchases, mes };
  return (
    <div className="angosta">
      <Cabecera titulo="Plata"><button className="btn primario" onClick={() => setGasto({})}><Plus />Gasto</button></Cabecera>
      <Pestanas etiqueta="Ver" valor={actual} cambiar={v => reemplazar('plata', v === 'caja' ? '' : v)} opciones={[{ id: 'caja', titulo: 'Caja' }, { id: 'cobrar', titulo: 'Por cobrar', cuenta: deudas.length }, { id: 'facturar', titulo: 'Facturas', cuenta: sinFactura.length }, { id: 'informe', titulo: 'IVA' }, { id: 'rendimiento', titulo: admin ? 'Ganancia' : 'Rendimiento' }]} />
      {actual !== 'cobrar' && !(compu && actual === 'caja') && (
        <div className="selector-mes"><button className="icono-btn" onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior"><ChevronLeft /></button><strong>{nombreMes(mes)}</strong><button className="icono-btn" disabled={mes >= mesDe(new Date())} style={{ opacity: mes >= mesDe(new Date()) ? 0.3 : 1 }} onClick={() => setMes(moverMes(mes, 1))} aria-label="Mes siguiente"><ChevronRight /></button></div>
      )}
      {actual === 'caja' && (compu ? <Panel {...datos} setMes={setMes} deudas={deudas} sinFactura={sinFactura} abrirGasto={setGasto} /> : <Caja {...datos} abrirGasto={setGasto} />)}
      {actual === 'cobrar' && <PorCobrar deudas={deudas} />}
      {actual === 'facturar' && <Facturas {...datos} pendientes={sinFactura} />}
      {actual === 'rendimiento' && <Rendimiento repairs={repairs} mes={mes} admin={admin} />}
      {actual === 'informe' && <Informe {...datos} />}
      <Hoja abierta={!!gasto} cerrar={() => setGasto(null)} titulo={gasto?.id ? 'Editar gasto' : 'Nuevo gasto'}>{gasto && <FormGasto g={gasto} cerrar={() => setGasto(null)} />}</Hoja>
    </div>
  );
}

function Caja({ mes, abrirGasto, ...datos }) {
  const lista = movimientos(datos).filter(m => mesDe(m.fecha) === mes);
  const entro = suma(lista.filter(m => m.monto > 0), m => m.monto), salio = -suma(lista.filter(m => m.monto < 0), m => m.monto);
  const dias = [...new Set(lista.map(m => diaISO(m.fecha)))];
  return (
    <>
      <div className="cifras"><div><span>Quedó en el mes</span><b className={entro < salio ? 'negativo' : ''}>{plata(entro - salio)}</b></div><div><span>Entró</span><b>{plata(entro)}</b></div><div><span>Salió</span><b>{plata(salio)}</b></div></div>
      {!lista.length && <Vacio icono={Wallet} titulo="Sin movimientos este mes">Acá aparecen los cobros, los gastos y las compras pagadas.</Vacio>}
      {dias.map(d => (
        <section key={d}><h2 className="grupo-titulo">{fechaLarga(d)}</h2><div className="lista">{lista.filter(m => diaISO(m.fecha) === d).map(m => (
          <button className="fila" key={m.tipo + m.id} onClick={() => (m.gasto ? abrirGasto(m.gasto) : ir(...m.ruta))}>
            <span className={`ico ${m.monto >= 0 ? 'verde' : ''}`}>{m.monto >= 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
            <span className="medio"><span className="t">{m.titulo}</span><span className="d">{[m.detalle, m.medio].filter(Boolean).join('. ')}</span></span>
            <span className={`fin ${m.monto > 0 ? 'positivo' : ''}`}>{plata(m.monto)}{m.retenciones > 0 && <span className="d">y {plata(m.retenciones)} retenido</span>}</span>
          </button>))}</div></section>
      ))}
    </>
  );
}

// Compu: todo el estado del negocio en una sola pantalla.
function Panel({ mes, setMes, deudas, sinFactura, abrirGasto, ...datos }) {
  const [tipo, setTipo] = useState('todo');
  const todos = movimientos(datos);
  const hoy = mesDe(new Date());
  const de = m => {
    const l = todos.filter(x => mesDe(x.fecha) === m);
    return { mes: m, entro: suma(l.filter(x => x.monto > 0), x => x.monto), salio: -suma(l.filter(x => x.monto < 0), x => x.monto) };
  };
  const meses = [-5, -4, -3, -2, -1, 0].map(n => de(moverMes(hoy, n)));
  const actual = de(mes);
  const lista = todos.filter(m => mesDe(m.fecha) === mes && (tipo === 'todo' || (tipo === 'entro' ? m.monto > 0 : m.monto < 0)));
  const aPagar = datos.purchases.filter(c => !c.pagada);
  const viejas = [...deudas].sort((a, b) => aFecha(a.date) - aFecha(b.date));
  return (
    <div className="panel-plata">
      <div className="cifras cuatro">
        <div><span>Quedó en {nombreMes(mes).toLowerCase()}</span><b className={actual.entro < actual.salio ? 'negativo' : ''}>{plata(actual.entro - actual.salio)}</b></div>
        <div><span>Te deben</span><b>{plata(suma(deudas, saldoDe))}</b></div>
        <div><span>Falta facturar</span><b>{plata(suma(sinFactura, totalACobrar))}</b></div>
        <div><span>Debés a proveedores</span><b>{plata(suma(aPagar, c => c.total))}</b></div>
      </div>
      <section className="panel zona-grafico"><h2>Últimos seis meses</h2><Barras meses={meses} elegido={mes} elegir={setMes} /></section>
      <section className="zona-mov">
        <div className="titulo-panel"><h2>Movimientos de {nombreMes(mes).toLowerCase()}</h2>
          <Pestanas etiqueta="Tipo" valor={tipo} cambiar={setTipo} opciones={[{ id: 'todo', titulo: 'Todo' }, { id: 'entro', titulo: 'Entró' }, { id: 'salio', titulo: 'Salió' }]} /></div>
        {lista.length ? (
          <div className="lista">{lista.map(m => (
            <button className="fila" key={m.tipo + m.id} onClick={() => (m.gasto ? abrirGasto(m.gasto) : ir(...m.ruta))}>
              <span className={`ico ${m.monto >= 0 ? 'verde' : ''}`}>{m.monto >= 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
              <span className="medio"><span className="t">{m.titulo}</span><span className="d">{[fechaCorta(m.fecha), m.detalle, m.medio].filter(Boolean).join(', ')}</span></span>
              <span className={`fin ${m.monto > 0 ? 'positivo' : ''}`}>{plata(m.monto)}{m.retenciones > 0 && <span className="d">y {plata(m.retenciones)} retenido</span>}</span>
            </button>))}</div>
        ) : <div className="lista"><Vacio icono={Wallet} titulo="Sin movimientos">Acá aparecen los cobros, los gastos y las compras pagadas.</Vacio></div>}
      </section>
      <div className="zona-lado pila">
        <Resumen titulo="Para cobrar primero" vacio="Nadie te debe nada" filas={viejas.map(r => [r.id, r.clientName || 'Sin cliente', `${r.vehicle || ''}, hace ${diasDesde(r.date)} días`, saldoDe(r), ['orden', r.id]])} todas={() => ir('plata', 'cobrar')} />
        <Resumen titulo="Para facturar" vacio="Todo facturado" filas={sinFactura.map(r => [r.id, r.vehicle, r.oc ? `OC ${r.oc.numero}` : r.clientName, totalACobrar(r), ['orden', r.id]])} todas={() => ir('plata', 'facturar')} />
        {aPagar.length > 0 && <Resumen titulo="Para pagar" filas={aPagar.map(c => [c.id, c.proveedor, fechaCorta(c.fecha), c.total, ['compra', c.id]])} todas={() => ir('compras')} />}
      </div>
    </div>
  );
}

function Resumen({ titulo, filas, vacio, todas }) {
  return (
    <section className="panel"><div className="titulo-panel"><h2>{titulo}</h2>{filas.length > 4 && <button className="enlace" onClick={todas}>Ver {filas.length}</button>}</div>
      {filas.length ? <div className="lista">{filas.slice(0, 4).map(([id, t, d, monto, ruta]) => <button className="fila" key={id} onClick={() => ir(...ruta)}><span className="medio"><span className="t">{t}</span><span className="d">{d}</span></span><span className="fin">{plata(monto)}</span></button>)}</div> : <p className="suave">{vacio}</p>}
    </section>
  );
}

function PorCobrar({ deudas }) {
  const compu = useCompu();
  const grupos = [...agrupar(deudas)].map(([n, l]) => [n, l, suma(l, saldoDe)]).sort((a, b) => b[2] - a[2]);
  if (!deudas.length) return <Vacio icono={Wallet} titulo="Nadie te debe nada" />;
  return (
    <>
      <div className="cifras"><div><span>Te deben</span><b>{plata(suma(deudas, saldoDe))}</b></div><div><span>De autos ya entregados</span><b>{plata(suma(deudas.filter(r => r.status === 'entregado'), saldoDe))}</b></div></div>
      {compu ? <Tabla filas={deudas} inicial={{ id: 'd', dir: -1 }} abrir={r => ['orden', r.id]} columnas={[
        { id: 'c', t: 'Cliente', ver: r => <b>{r.clientName || 'Sin cliente'}</b>, valor: r => r.clientName || '' },
        { id: 'v', t: 'Vehículo', ver: r => r.vehicle, valor: r => r.vehicle || '' },
        { id: 'p', t: 'Patente', ver: r => <Patente p={r.plate} />, extra: true },
        { id: 'f', t: 'Factura', ver: r => r.factura?.numero || '', valor: r => r.factura?.numero || '', extra: true },
        { id: 'e', t: 'Dónde está', ver: r => (r.status === 'entregado' ? 'Entregado' : 'En el taller'), valor: r => r.status, extra: true },
        { id: 'd', t: 'Días', ver: r => diasDesde(r.date), valor: r => diasDesde(r.date), num: true },
        { id: 's', t: 'Debe', ver: r => plata(saldoDe(r)), valor: saldoDe, num: true }]} /> : grupos.map(([n, l, t]) => (
        <section key={n}><h2 className="grupo-titulo">{n}: {plata(t)}</h2><div className="lista">{l.sort((a, b) => aFecha(a.date) - aFecha(b.date)).map(r => (
          <button className="fila" key={r.id} onClick={() => ir('orden', r.id)}><span className="medio"><span className="t">{r.vehicle || 'Vehículo'}</span><span className="d">{r.status === 'entregado' ? `Entregado, entró hace ${diasDesde(r.date)} días` : 'Todavía en el taller'}{r.factura && `. ${r.factura.tipo} ${r.factura.numero}`}</span></span><span className="fin">{plata(saldoDe(r))}<Patente p={r.plate} /></span></button>))}</div></section>
      ))}
    </>
  );
}
const agrupar = l => l.reduce((m, r) => { const k = r.clientName || 'Sin cliente'; return m.set(k, [...(m.get(k) || []), r]); }, new Map());

const emitidas = (repairs, mes) => repairs.filter(r => r.factura && mesDe(r.factura.fecha) === mes).sort((a, b) => aFecha(b.factura.fecha) - aFecha(a.factura.fecha));

function Facturas({ repairs, mes, pendientes }) {
  const compu = useCompu();
  const hechas = emitidas(repairs, mes);
  return (
    <>
      {pendientes.length > 0 && <section><h2 className="grupo-titulo">Falta facturar</h2><div className="lista">{pendientes.map(r => <button className="fila" key={r.id} onClick={() => ir('orden', r.id)}><span className="medio"><span className="t">{r.vehicle}</span><span className="d">{r.clientName}{r.oc && `. OC ${r.oc.numero}`}</span></span><span className="fin">{plata(totalACobrar(r))}<Patente p={r.plate} /></span></button>)}</div></section>}
      <h2 className="grupo-titulo">Emitidas en el mes{hechas.length > 0 && `: ${plata(suma(hechas, r => r.factura.monto))}`}</h2>
      {hechas.length && compu ? <Tabla filas={hechas} abrir={r => ['orden', r.id]} columnas={[
        { id: 'n', t: 'Número', ver: r => <><b>{r.factura.numero}</b><span className="d">{r.factura.tipo}</span></>, valor: r => r.factura.numero },
        { id: 'f', t: 'Fecha', ver: r => fechaCorta(r.factura.fecha), valor: r => +aFecha(r.factura.fecha) },
        { id: 'c', t: 'Cliente', ver: r => r.clientName, valor: r => r.clientName || '' },
        { id: 'o', t: 'Orden de compra', ver: r => r.oc?.numero || '', extra: true },
        { id: 'i', t: 'IVA', ver: r => plata(ivaDe(r.factura.monto)), valor: r => r.factura.monto, num: true, extra: true },
        { id: 't', t: 'Total', ver: r => plata(r.factura.monto), valor: r => r.factura.monto, num: true },
        { id: 'e', t: 'Cobro', ver: r => <span className={saldoDe(r) ? 'negativo' : 'positivo'}>{saldoDe(r) ? 'Sin cobrar' : 'Cobrada'}</span>, valor: saldoDe }]} />
        : hechas.length ? <div className="lista">{hechas.map(r => <button className="fila" key={r.id} onClick={() => ir('orden', r.id)}><span className="medio"><span className="t">{r.factura.tipo} {r.factura.numero}</span><span className="d">{fechaCorta(r.factura.fecha)}, {r.clientName}</span></span><span className="fin">{plata(r.factura.monto)}<span className={`d ${saldoDe(r) ? 'negativo' : 'positivo'}`}>{saldoDe(r) ? 'Sin cobrar' : 'Cobrada'}</span></span></button>)}</div> : <Vacio icono={FileText} titulo="Ninguna factura este mes" />}
    </>
  );
}

function Informe({ repairs, expenses, purchases, mes }) {
  const ventas = emitidas(repairs, mes);
  const gastos = expenses.filter(g => mesDe(g.fecha) === mes), compras = purchases.filter(c => mesDe(c.fecha) === mes);
  const pagos = movimientos({ repairs, expenses: [], purchases: [] }).filter(m => mesDe(m.fecha) === mes);
  const facturado = suma(ventas, r => r.factura.monto), ivaVentas = ivaDe(facturado);
  // Solo la Factura A da crédito fiscal.
  const ivaCompras = suma([...gastos, ...compras].filter(x => x.comprobante === 'Factura A'), x => x.iva);
  const retenciones = suma(pagos, m => m.retenciones), saldo = ivaVentas - ivaCompras;
  const rubros = [['Compras de repuestos', suma(compras, c => c.total)], ...[...new Set([...lista('rubros'), ...gastos.map(g => g.rubro).filter(Boolean)])].map(n => [n, suma(gastos.filter(g => g.rubro === n), g => g.monto)])].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);

  const bajar = () => {
    const n = v => (Number(v) || 0).toFixed(2).replace('.', ',');
    const celda = v => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) && !/^-?[\d,]+$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
    const filas = [['Tipo', 'Fecha', 'Comprobante', 'Número', 'Nombre', 'Detalle', 'Total', 'IVA', 'Retenciones'],
      ...ventas.map(r => ['Venta', r.factura.fecha, r.factura.tipo, r.factura.numero, r.clientName, r.factura.detalle, n(r.factura.monto), n(ivaDe(r.factura.monto)), '']),
      ...compras.map(c => ['Compra', c.fecha, c.comprobante, c.numero, c.proveedor, (c.items || []).map(i => i.name).join(', '), n(c.total), n(c.iva), '']),
      ...gastos.map(g => ['Gasto', g.fecha, g.comprobante, g.numero, g.rubro, g.detalle, n(g.monto), n(g.iva), '']),
      ...pagos.map(m => ['Cobro', diaISO(m.fecha), '', '', m.titulo, m.detalle, n(m.monto), '', n(m.retenciones)])];
    entregar(new File(['\ufeff' + filas.map(f => f.map(celda).join(';')).join('\r\n')], `taller-${mes}.csv`, { type: 'text/csv' }))
      .then(() => enInicio() || avisar('Planilla descargada'), () => avisar('No se pudo pasar la planilla. Probá de nuevo.', 'error'));
  };
  return (
    <div className="pila">
      <section className="panel"><h2>IVA estimado</h2><div className="renglones"><div><span>Facturaste</span><span>{plata(facturado)}</span></div><div><span>IVA de tus ventas</span><span>{plata(ivaVentas)}</span></div><div><span>IVA de compras y gastos<span className="d">Solo con Factura A</span></span><span>{plata(-ivaCompras)}</span></div><div className="total"><span>{saldo >= 0 ? 'A pagar' : 'A favor'}</span><span>{plata(Math.abs(saldo))}</span></div></div>
        <p className="suave chica" style={{ marginTop: 10 }}>Cuenta todo al 21%, sin saldos de meses anteriores ni retenciones. El número final lo da tu contador.</p></section>
      {retenciones > 0 && <section className="panel"><div className="titulo-panel" style={{ margin: 0 }}><h2>Retenciones sufridas</h2><b>{plata(retenciones)}</b></div></section>}
      <section className="panel"><h2>En qué se fue la plata</h2>{rubros.length ? <div className="renglones">{rubros.map(([n, t]) => <div key={n}><span>{n}</span><span>{plata(t)}</span></div>)}</div> : <p className="suave">Sin gastos ni compras este mes.</p>}</section>
      <button className="btn" onClick={bajar}><Download />Bajar planilla para el contador</button>
    </div>
  );
}

// Cómo viene el taller: cuánto deja cada trabajo y qué hizo cada mecánico.
function Rendimiento({ repairs, mes, admin }) {
  const inventory = useDato('inventory'), mecanicos = useDato('config').tallerConfig?.mecanicos || [];
  const x = rendimiento({ repairs, inventory, mecanicos, mes });
  if (!x.autos) return <Vacio icono={Wallet} titulo="Ningún auto entregado este mes">Cuando entregues autos vas a ver cuánto dejó cada uno y qué hizo cada mecánico.</Vacio>;
  return (
    <div className="pila">
      {admin && <GananciaMes mes={mes} />}
      <div className="cifras" style={{ margin: 0 }}><div><span>Mano de obra</span><b>{plata(x.mano)}</b></div><div><span>Autos entregados</span><b>{x.autos}</b></div><div><span>Promedio por auto</span><b>{plata(x.total / x.autos)}</b></div>{x.dias !== null && <div><span>Días en el taller</span><b>{x.dias.toLocaleString('es-AR', { maximumFractionDigits: 1 })}</b></div>}{x.min >= 1 && <div><span>Horas trabajadas</span><b>{horasTxt(x.min)}</b></div>}</div>
      {!admin && <section className="panel"><h2>Repuestos</h2><div className="renglones"><div><span>Los cobraste</span><span>{plata(x.repuestos)}</span></div><div><span>Te costaron</span><span>{plata(-x.gastado)}</span></div><div className="total"><span>Te dejaron</span><span>{plata(x.repuestos - x.gastado)}</span></div></div>
        {x.sinCosto > 0 && <p className="suave chica" style={{ marginTop: 10 }}>{x.sinCosto === 1 ? 'Un repuesto no tiene costo cargado' : `${x.sinCosto} repuestos no tienen costo cargado`}, así que la ganancia real es menor.</p>}</section>}
      <section className="panel"><h2>Por mecánico</h2><div className="lista">{x.personas.map(p => (
        <div className="fila" key={p.id}><span className="medio"><span className="t">{p.nombre}</span><span className="d">{[p.autos === 1 ? '1 auto' : `${p.autos} autos`, p.min >= 1 && horasTxt(p.min)].filter(Boolean).join(', ')}</span></span><span className="fin">{plata(p.mano)}{p.porcentaje > 0 && <span className="d">Comisión {plata(p.comision)}</span>}</span></div>))}</div>
        <p className="suave chica" style={{ marginTop: 10 }}>Mano de obra de los autos entregados, con IVA incluido. La comisión de cada uno se pone en Ajustes.</p></section>
    </div>
  );
}

function FormGasto({ g, cerrar }) {
  const [f, setF] = useState({ monto: g.monto ? String(g.monto) : '', rubro: g.rubro || '', detalle: g.detalle || '', fecha: g.fecha || hoyISO(), comprobante: g.comprobante || 'Sin comprobante', numero: g.numero || '', medio: g.medio || medioInicial('Efectivo') });
  const [iva, setIva] = useState(g.iva ? String(g.iva) : null);
  const conIva = f.comprobante === 'Factura A';
  const calculado = Math.round(ivaDe(num(f.monto)));
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const enviar = async e => {
    e.preventDefault();
    if (num(f.monto) <= 0) { avisar('Poné cuánto gastaste', 'error'); return; }
    if (!f.rubro) { avisar('Elegí en qué gastaste', 'error'); return; }
    if (await hacer(() => guardarGasto({ ...(g.id ? { id: g.id } : {}), ...f, monto: num(f.monto), iva: !conIva ? 0 : iva === null ? calculado : num(iva) }), 'Gasto guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Cuánto"><CampoPlata valor={f.monto} cambiar={monto => setF({ ...f, monto })} autoFocus /></Campo>
      <div className="opciones" role="group" aria-label="En qué">{listaCon('rubros', f.rubro).map(r => <button type="button" key={r} aria-pressed={f.rubro === r} onClick={() => setF({ ...f, rubro: r })}>{r}</button>)}</div>
      <Campo etiqueta="Detalle"><input value={f.detalle} onChange={pon('detalle')} placeholder="Luz de diciembre" /></Campo>
      <div className="par"><Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={pon('fecha')} required /></Campo><Campo etiqueta="Pagaste con"><select value={f.medio} onChange={pon('medio')}>{listaCon('medios', f.medio).map(m => <option key={m}>{m}</option>)}</select></Campo></div>
      <div className="par"><Campo etiqueta="Comprobante"><select value={f.comprobante} onChange={pon('comprobante')}>{COMPROBANTES.map(m => <option key={m}>{m}</option>)}</select></Campo>{f.comprobante !== 'Sin comprobante' && <Campo etiqueta="Número"><input value={f.numero} onChange={pon('numero')} /></Campo>}</div>
      {conIva && <Campo etiqueta="IVA incluido"><CampoPlata valor={iva ?? (calculado ? String(calculado) : '')} cambiar={setIva} /></Campo>}
      <button className="btn primario">Guardar gasto</button>
      {g.id && <Boton className="enlace rojo" alTocar={() => borrar('expenses', g.id)} exito="Gasto borrado" luego={cerrar}><Trash2 />Borrar gasto</Boton>}
    </form>
  );
}
