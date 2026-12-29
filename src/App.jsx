import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { Wrench, FileText, ScanLine, Wallet, Ellipsis, Users, Package, Truck, Settings, LogOut, Plus, Search, Car, ClipboardCheck, CalendarDays, TabletSmartphone, X, Sun, Stethoscope } from 'lucide-react';
import { useDato, useListo, salir, ponerModo } from './nucleo/almacen';
import { hayBluetooth } from './nucleo/gatito';
import { esAdmin, bajo } from './nucleo/reglas';
import { Avisos, Hoja } from './ui/piezas';
import { useRuta, ir, partir, cerrarDetalle, LISTA_DE } from './ui/ruta';
import Ingreso from './pantallas/Ingreso';
import Hoy from './pantallas/Hoy';

// Cada pantalla se baja aparte; apenas la app queda libre se adelantan todas.
const cargas = {
  taller: () => import('./pantallas/Taller'),
  diagnostico: () => import('./pantallas/Diagnostico'),
  orden: () => import('./pantallas/Orden'),
  entra: () => import('./pantallas/Entra'),
  guardado: () => import('./pantallas/Guardado'),
  formOrden: () => import('./pantallas/FormOrden'),
  presupuestos: () => import('./pantallas/Presupuestos'),
  presupuesto: () => import('./pantallas/Presupuesto'),
  hojaPresupuesto: () => import('./pantallas/HojaPresupuesto'),
  oc: () => import('./pantallas/OrdenesCompra'),
  agenda: () => import('./pantallas/Agenda'),
  clientes: () => import('./pantallas/Clientes'),
  cliente: () => import('./pantallas/Cliente'),
  stock: () => import('./pantallas/Stock'),
  precios: () => import('./pantallas/Precios'),
  producto: () => import('./pantallas/Producto'),
  llegada: () => import('./pantallas/Llegada'),
  lugar: () => import('./pantallas/Lugar'),
  compras: () => import('./pantallas/Compras'),
  compra: () => import('./pantallas/Compra'),
  plata: () => import('./pantallas/Plata'),
  ajustes: () => import('./pantallas/Ajustes'),
  escaner: () => import('./ui/Escaner'),
  busqueda: () => import('./ui/Busqueda'),
  mecanico: () => import('./pantallas/Mecanico'),
};
const P = Object.fromEntries(Object.entries(cargas).map(([k, f]) => [k, lazy(f)]));

export default function App() {
  return <><Puerta /><Avisos /></>;
}

function Puerta() {
  const listo = useListo();
  const sesion = useDato('sesion');
  const error = useDato('error'), modo = useDato('modo');
  if (!listo) return <div className="arranque">{error ? 'No pudimos conectar con tus datos. Revisá la señal y volvé a abrir la app.' : 'Abriendo el taller…'}</div>;
  if (!sesion) return <Ingreso />;
  return modo ? <Red><Suspense fallback={null}><P.mecanico /></Suspense></Red> : <Marco />;
}

const MENU = [
  ['hoy', 'Hoy', Sun], ['taller', 'Taller', Wrench], ['agenda', 'Agenda', CalendarDays], ['presupuestos', 'Presupuestos', FileText], ['oc', 'Municipalidad', ClipboardCheck],
  ['plata', 'Plata', Wallet],  ['clientes', 'Clientes', Users], ['stock', 'Stock', Package], ['compras', 'Compras', Truck], ['diagnostico', 'Diagnóstico', Stethoscope], ['ajustes', 'Ajustes', Settings],
];

function useSenal() {
  const [ok, setOk] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => setOk(navigator.onLine);
    window.addEventListener('online', f); window.addEventListener('offline', f);
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); };
  }, []);
  return ok;
}

function Marco() {
  const ruta = useRuta();
  const sesion = useDato('sesion');
  const inventory = useDato('inventory');
  const config = useDato('config');
  const senal = useSenal();
  const [hoja, setHoja] = useState(null);
  const [contexto, setContexto] = useState(null);
  const { compu, alLado } = ruta;
  const detras = partir(ruta.detras);
  const seccion = ['precios', 'llegada'].includes(ruta.pantalla) ? 'stock' : alLado ? (['precios', 'llegada'].includes(detras.pantalla) ? 'stock' : detras.pantalla) : LISTA_DE[ruta.pantalla] || ruta.pantalla;
  const marca = id => (seccion === id ? 'page' : undefined);
  const cerrar = () => setHoja(null);
  const elegir = (...r) => { cerrar(); ir(...r); };
  const menu = MENU.filter(([id]) => id !== 'ajustes' || esAdmin(sesion));
  const reponer = inventory.filter(bajo).length;

  useEffect(() => {
    const escaner = e => { setContexto(e.detail); setHoja('escaner'); };
    const tecla = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setHoja('buscar'); return; }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest?.('input,textarea,select')) return;
      if (e.key === 'Escape') cerrarDetalle();
      else if (e.key === 'n') { e.preventDefault(); setHoja('nuevo'); }
      else if (e.key === '/') { e.preventDefault(); setHoja('buscar'); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        // Flechas: pasa de fila en fila con el detalle siempre abierto al lado.
        const filas = [...document.querySelectorAll('[data-fila]')].filter(f => f.offsetParent);
        if (!filas.length) return;
        e.preventDefault();
        const i = filas.findIndex(f => f.getAttribute('aria-selected') === 'true');
        const f = filas[i < 0 ? 0 : Math.min(filas.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
        f.click(); f.scrollIntoView({ block: 'nearest' });
      }
    };
    const buscar = () => setHoja('buscar');
    window.addEventListener('tallercito:escanear', escaner);
    window.addEventListener('tallercito:buscar', buscar);
    window.addEventListener('keydown', tecla);
    if (hayBluetooth()) import('./nucleo/equipo').then(e => e.retomar());
    const adelantar = () => Object.values(cargas).forEach(f => f().catch(() => {}));
    const t = setTimeout(adelantar, 1200);
    return () => { clearTimeout(t); window.removeEventListener('tallercito:escanear', escaner); window.removeEventListener('tallercito:buscar', buscar); window.removeEventListener('keydown', tecla); };
  }, []);

  return (
    <div className={`marco ${alLado ? 'con-detalle' : ''}`}>
      <aside className="lateral">
        <div className="nombre">{config.tallerConfig?.nombre || 'Tallercito'}</div>
        <button className="btn primario" onClick={() => setHoja('nuevo')}><Plus />Nuevo</button>
        <button className="btn" onClick={() => { setContexto(null); setHoja('escaner'); }}><ScanLine />Escanear</button>
        <button className="btn" onClick={() => setHoja('buscar')}><Search />Buscar<kbd>⌘K</kbd></button>
        <nav aria-label="Secciones">
          {menu.map(([id, titulo, I]) => (
            <button key={id} onClick={() => ir(id)} aria-current={marca(id)}><I />{titulo}{id === 'stock' && reponer > 0 && <span className="cuenta" title="Para reponer">{reponer}</span>}</button>
          ))}
        </nav>
        <button className="salir" onClick={() => ponerModo('mecanico')}><TabletSmartphone />Modo mecánico</button>
        <button className="salir" onClick={salir}><LogOut />Salir ({sesion.name})</button>
      </aside>

      <main className="contenido">
        {!senal && <div className="sin-senal">Sin señal. Podés seguir: todo se guarda y se sube al volver la conexión.</div>}
        {compu && alLado
          ? <Red key={ruta.detras}><Suspense fallback={null}><Pantalla ruta={detras} nuevo={() => setHoja('nuevo')} /></Suspense></Red>
          : <Red key={ruta.hash}><Suspense fallback={null}><Pantalla ruta={ruta} nuevo={() => setHoja('nuevo')} /></Suspense></Red>}
      </main>
      {alLado && (
        <aside className="cajon" aria-label="Detalle">
          <button className="icono-btn cerrar-cajon" onClick={cerrarDetalle} aria-label="Cerrar detalle" title="Cerrar (Esc)"><X /></button>
          <Red key={ruta.hash}><Suspense fallback={null}><Pantalla ruta={ruta} /></Suspense></Red>
        </aside>
      )}

      <nav className="barra" aria-label="Secciones">
        <button onClick={() => ir('hoy')} aria-current={marca('hoy')}><Sun />Hoy</button>
        <button onClick={() => ir('taller')} aria-current={marca('taller')}><Wrench />Taller</button>
        <button className="scan" onClick={() => { setContexto(null); setHoja('escaner'); }} aria-label="Escanear"><ScanLine /></button>
        <button onClick={() => ir('presupuestos')} aria-current={marca('presupuestos')}><FileText /><span>Presup.</span></button>
        <button onClick={() => setHoja('mas')} aria-current={['agenda', 'oc', 'plata', 'clientes', 'stock', 'compras', 'diagnostico', 'ajustes'].includes(seccion) ? 'page' : undefined}><Ellipsis />Más</button>
      </nav>

      <Hoja abierta={hoja === 'nuevo'} cerrar={cerrar} titulo="Nuevo">
        <div className="lista">
          <Opcion icono={Car} t="Entra un auto" d="Abre una orden de trabajo" onClick={() => elegir('orden', 'nueva')} />
          <Opcion icono={CalendarDays} t="Turno" d="Anotalo en la agenda" onClick={() => elegir('agenda', 'nuevo')} />
          <Opcion icono={FileText} t="Presupuesto" d="Para la municipalidad o un particular" onClick={() => elegir('presupuesto', 'nuevo')} />
          <Opcion icono={Wallet} t="Gasto" d="Alquiler, luz, herramientas" onClick={() => elegir('plata', 'gasto')} />
          <Opcion icono={Truck} t="Llegó mercadería" d="Escaneás, ponés cuántos y listo" onClick={() => elegir('llegada')} />
          <Opcion icono={Users} t="Cliente" onClick={() => elegir('cliente', 'nuevo')} />
          <Opcion icono={Package} t="Repuesto" onClick={() => elegir('producto', 'nuevo')} />
        </div>
      </Hoja>

      <Hoja abierta={hoja === 'mas'} cerrar={cerrar} titulo="Más">
        <div className="lista">
          <Opcion icono={Search} t="Buscar" d="Patente, cliente, orden o repuesto" onClick={() => setHoja('buscar')} />
          {menu.filter(([id]) => !['hoy', 'taller', 'presupuestos'].includes(id)).map(([id, t, I]) => <Opcion key={id} icono={I} t={t} d={id === 'stock' && reponer ? `${reponer} para reponer` : ''} onClick={() => elegir(id)} />)}
          <Opcion icono={TabletSmartphone} t="Modo mecánico" d="Botones grandes, por voz y sin precios" onClick={() => ponerModo('mecanico')} />
          <Opcion icono={LogOut} t="Salir" d={`Entraste como ${sesion.name}`} onClick={salir} />
        </div>
      </Hoja>

      <Suspense fallback={null}>
        {hoja === 'escaner' && <P.escaner cerrar={cerrar} contexto={contexto} />}
        {hoja === 'buscar' && <P.busqueda cerrar={cerrar} />}
      </Suspense>
    </div>
  );
}

function Opcion({ icono: I, t, d, onClick }) {
  return <button className="fila" onClick={onClick}><span className="ico azul"><I /></span><span className="medio"><span className="t">{t}</span>{d && <span className="d">{d}</span>}</span></button>;
}

function Pantalla({ ruta: { pantalla, id, extra }, nuevo }) {
  const sesion = useDato('sesion');
  const clave = `${pantalla}/${id}/${extra}`;
  switch (pantalla) {
    case 'orden': return id === 'nueva' ? <P.entra key={clave} desde={extra} /> : extra === 'guardado' ? <P.guardado key={clave} id={id} /> : extra === 'editar' ? <P.formOrden key={clave} tipo="orden" id={id} /> : <P.orden key={id} id={id} />;
    case 'presupuestos': return <P.presupuestos />;
    case 'agenda': return <P.agenda key={id === 'nuevo' ? 'nuevo' : 'agenda'} vista={id} />;
    case 'oc': return <P.oc />;
    case 'presupuesto': return id === 'nuevo' ? <P.formOrden key={clave} tipo="presupuesto" patente={extra} /> : extra === 'editar' ? <P.formOrden key={clave} tipo="presupuesto" id={id} /> : extra === 'hoja' ? <P.hojaPresupuesto key={clave} id={id} /> : <P.presupuesto key={id} id={id} />;
    case 'modelo': return esAdmin(sesion) ? <P.hojaPresupuesto key={clave} modelo={id} desde={extra} /> : <Hoy nuevo={nuevo} />;
    case 'clientes': return <P.clientes />;
    case 'cliente': return <P.cliente key={id} id={id} />;
    case 'stock': return <P.stock key={id} vista={id} />;
    case 'llegada': return <P.llegada />;
    case 'lugar': return <P.lugar key={id} nombre={id} />;
    case 'precios': return <P.precios />;
    case 'producto': return <P.producto key={id} id={id} />;
    case 'compras': return <P.compras />;
    case 'compra': return <P.compra key={id} id={id} />;
    case 'plata': return <P.plata key={id === 'gasto' ? 'gasto' : 'plata'} vista={id} />;
    case 'ajustes': return esAdmin(sesion) ? <P.ajustes /> : <Hoy nuevo={nuevo} />;
    case 'taller': return <P.taller nuevo={nuevo} />;
    case 'diagnostico': return <P.diagnostico key={id} vista={id} />;
    default: return <Hoy nuevo={nuevo} />;
  }
}

// Si una pantalla falla, el resto sigue andando.
class Red extends Component {
  state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    if (!this.state.mal) return this.props.children;
    return <div className="vacio"><strong>Esta pantalla no se pudo abrir</strong><p>Tus datos están bien. Recargá para seguir.</p><button className="btn primario" onClick={() => location.reload()}>Recargar</button></div>;
  }
}
