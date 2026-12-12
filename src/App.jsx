import { useState } from 'react';
import { DatosProvider, useDatos } from './datos';
import { AvisosProvider, Icono, Hoja, useRuta, ir } from './componentes/base';
import Ingreso from './pantallas/Ingreso';
import Taller from './pantallas/Taller';
import Trabajo from './pantallas/Trabajo';
import FormOrden from './pantallas/FormOrden';
import Presupuestos from './pantallas/Presupuestos';
import Presupuesto from './pantallas/Presupuesto';
import Clientes from './pantallas/Clientes';
import Cliente from './pantallas/Cliente';
import Stock from './pantallas/Stock';
import Producto from './pantallas/Producto';
import Caja from './pantallas/Caja';
import Escaner from './componentes/Escaner';

export default function App() {
  return (
    <AvisosProvider>
      <DatosProvider>
        <Puerta />
      </DatosProvider>
    </AvisosProvider>
  );
}

function Puerta() {
  const { listo, usuario } = useDatos();
  if (!listo) return <div className="cargando">Cargando el taller…</div>;
  if (!usuario) return <Ingreso />;
  return <Marco />;
}

// Qué ítem del menú se marca para cada pantalla.
const SECCION = { trabajo: 'taller', presupuesto: 'presupuestos', cliente: 'clientes', producto: 'stock' };
const EN_MAS = ['clientes', 'stock'];

function Marco() {
  const ruta = useRuta();
  const { taller, usuario, salir } = useDatos();
  const [hoja, setHoja] = useState(null);
  const seccion = SECCION[ruta.pantalla] || ruta.pantalla;
  const actual = id => (seccion === id ? 'page' : undefined);
  const cerrar = () => setHoja(null);
  const elegir = (...ruta) => { setHoja(null); ir(...ruta); };

  return (
    <div className="app">
      <aside className="lateral" aria-label="Navegación">
        <div className="logo">Tallercito</div>
        <div className="taller">{taller.nombre || 'Mi taller'}</div>
        <button className="btn principal" onClick={() => setHoja('nuevo')}><Icono n="mas" chico />Nuevo</button>
        <button className="btn secundario" onClick={() => setHoja('escaner')}><Icono n="scan" chico />Escanear</button>
        <nav>
          <button onClick={() => ir('taller')} aria-current={actual('taller')}><Icono n="llave" />Taller</button>
          <button onClick={() => ir('presupuestos')} aria-current={actual('presupuestos')}><Icono n="hoja" />Presupuestos</button>
          <div className="grupo">Plata</div>
          <button onClick={() => ir('caja')} aria-current={actual('caja')}><Icono n="plata" />Caja</button>
          <button onClick={() => ir('clientes')} aria-current={actual('clientes')}><Icono n="gente" />Clientes</button>
          <div className="grupo">Compras</div>
          <button onClick={() => ir('stock')} aria-current={actual('stock')}><Icono n="caja" />Stock</button>
        </nav>
        <div className="usuario">
          <span className="inicial">{(usuario.name || '?')[0]}</span>{usuario.name}
          <button onClick={salir} aria-label="Salir" title="Salir" style={{ marginLeft: 'auto', color: '#AEB6BE' }}><Icono n="salir" chico /></button>
        </div>
      </aside>

      <main className="contenido">
        <Pantalla ruta={ruta} abrirNuevo={() => setHoja('nuevo')} />
      </main>

      <nav className="barra" aria-label="Navegación">
        <button onClick={() => ir('taller')} aria-current={actual('taller')}><Icono n="llave" />Taller</button>
        <button onClick={() => ir('presupuestos')} aria-current={actual('presupuestos')}><Icono n="hoja" />Presupuestos</button>
        <button className="nuevo" onClick={() => setHoja('escaner')} aria-label="Escanear"><span className="circulo"><Icono n="scan" /></span></button>
        <button onClick={() => ir('caja')} aria-current={actual('caja')}><Icono n="plata" />Caja</button>
        <button onClick={() => setHoja('mas')} aria-current={EN_MAS.includes(seccion) ? 'page' : undefined}><Icono n="menu" />Más</button>
      </nav>

      <Hoja abierta={hoja === 'nuevo'} alCerrar={cerrar} titulo="¿Qué querés cargar?">
        <Opcion icono="auto" titulo="Entra un auto" detalle="Abre una orden de trabajo nueva" onClick={() => elegir('trabajo', 'nuevo')} />
        <Opcion icono="hoja" titulo="Presupuesto" detalle="Para la municipalidad o un particular" onClick={() => elegir('presupuesto', 'nuevo')} />
        <Opcion icono="gente" titulo="Cliente" detalle="Con su teléfono y sus vehículos" onClick={() => elegir('cliente', 'nuevo')} />
        <Opcion icono="caja" titulo="Repuesto" detalle="Sumar un producto al stock" onClick={() => elegir('producto', 'nuevo')} />
      </Hoja>

      <Hoja abierta={hoja === 'mas'} alCerrar={cerrar} titulo="Más">
        <Opcion icono="gente" titulo="Clientes" detalle="Vehículos, historial y lo que deben" onClick={() => elegir('clientes')} />
        <Opcion icono="caja" titulo="Stock" detalle="Repuestos, ubicaciones y qué reponer" onClick={() => elegir('stock')} />
        <Opcion icono="salir" titulo="Salir" detalle={`Ingresaste como ${usuario.name}`} onClick={() => { setHoja(null); salir(); }} />
      </Hoja>

      <Escaner abierto={hoja === 'escaner'} alCerrar={cerrar} />
    </div>
  );
}

function Opcion({ icono, titulo, detalle, onClick }) {
  return (
    <button className="opcion" onClick={onClick}>
      <span className="ico-caja"><Icono n={icono} /></span>
      <span><strong>{titulo}</strong><span className="d">{detalle}</span></span>
    </button>
  );
}

function Pantalla({ ruta, abrirNuevo }) {
  const { pantalla, id, extra } = ruta;
  switch (pantalla) {
    case 'trabajo':
      if (id === 'nuevo') return <FormOrden key={extra} tipo="trabajo" patente={extra} />;
      if (extra === 'editar') return <FormOrden tipo="trabajo" id={id} />;
      return <Trabajo id={id} />;
    case 'presupuestos': return <Presupuestos />;
    case 'presupuesto':
      if (id === 'nuevo') return <FormOrden tipo="presupuesto" />;
      if (extra === 'editar') return <FormOrden tipo="presupuesto" id={id} />;
      return <Presupuesto id={id} />;
    case 'clientes': return <Clientes />;
    case 'cliente': return <Cliente id={id} />;
    case 'stock': return <Stock />;
    case 'producto': return <Producto id={id} />;
    case 'caja': return <Caja />;
    default: return <Taller abrirNuevo={abrirNuevo} />;
  }
}
