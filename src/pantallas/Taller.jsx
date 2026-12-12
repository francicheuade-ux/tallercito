import { useMemo, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, ir } from '../componentes/base';
import { ESTADOS, estadoCobro, saldoDe, plataCorta, fechaLarga, buscar } from '../util';

export function TarjetaTrabajo({ t, apilada }) {
  const cobro = t.factura && saldoDe(t) > 0
    ? { tipo: 'debe', texto: `Facturado, falta cobrar` }
    : estadoCobro(t);
  return (
    <button className="trabajo" onClick={() => ir('trabajo', t.id)} style={apilada ? { flexDirection: 'column', gap: 10 } : undefined}>
      <Patente p={t.plate} />
      <span className="cuerpo">
        <span className="auto" style={{ display: 'block' }}>{t.vehicle || 'Vehículo sin datos'}{t.interno ? `, interno ${t.interno}` : ''}</span>
        {t.description && <span className="tarea">{t.description}</span>}
        <span className="pie">
          <span>{t.clientName || 'Sin cliente'}</span>
          <span className={`plata ${cobro.tipo}`}>{cobro.texto}</span>
          {t.oc?.numero && <span>OC {t.oc.numero}</span>}
        </span>
      </span>
    </button>
  );
}

export default function Taller({ abrirNuevo }) {
  const { repairs } = useDatos();
  const [q, setQ] = useState('');
  const [verEntregados, setVerEntregados] = useState(false);

  const filtrados = useMemo(() => repairs
    .filter(r => buscar(q, r.plate, r.clientName, r.vehicle, r.orderNumber, r.interno, r.description))
    .sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0)), [repairs, q]);

  const adentro = repairs.filter(r => r.status !== 'entregado');
  const paraRetirar = repairs.filter(r => r.status === 'listo');
  const teDeben = repairs.reduce((s, r) => s + saldoDe(r), 0);
  const columnas = ESTADOS.filter(e => e.id !== 'entregado');
  const entregados = filtrados.filter(r => r.status === 'entregado').slice(0, 30);

  return (
    <section aria-label="Taller">
      <div className="encabezado">
        <div>
          <h1>En el taller</h1>
          <p>{fechaLarga(new Date())}</p>
        </div>
        <button className="btn principal solo-celu-ib" onClick={abrirNuevo}><Icono n="mas" chico />Nuevo</button>
      </div>

      <label className="buscador">
        <Icono n="lupa" chico />
        <input type="search" placeholder="Buscar patente, cliente, interno u orden" aria-label="Buscar" value={q} onChange={e => setQ(e.target.value)} />
      </label>

      <div className="franja">
        <button onClick={() => setVerEntregados(false)}><div className="cifra num">{adentro.length}</div><div className="que">{adentro.length === 1 ? 'auto adentro' : 'autos adentro'}</div></button>
        <button onClick={() => document.getElementById('col-listo')?.scrollIntoView({ behavior: 'smooth' })}><div className="cifra num">{paraRetirar.length}</div><div className="que">para retirar</div></button>
        <button className="deuda" onClick={() => ir('caja')}><div className="cifra num">{plataCorta(teDeben)}</div><div className="que">te deben</div></button>
      </div>

      <div className="tablero">
        {columnas.map(e => {
          const lista = filtrados.filter(r => (r.status || 'pendiente') === e.id);
          return (
            <div className="columna" key={e.id} id={`col-${e.id}`}>
              <h2><span className="marca" style={{ background: e.color }} />{e.titulo}<span className="cuenta">{lista.length}</span></h2>
              <div className="lista">
                {lista.length ? lista.map(t => <TarjetaTrabajo key={t.id} t={t} />)
                  : <p className="vacio">{q ? 'Nada coincide con la búsqueda.' : e.id === 'pendiente' ? 'No hay autos esperando.' : e.id === 'en_proceso' ? 'Nada en curso ahora.' : 'Ninguno para retirar.'}</p>}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="seccion" style={{ marginTop: 28 }}>
        Entregados
        <button className="btn tenue chico" onClick={() => setVerEntregados(v => !v)}>{verEntregados ? 'Ocultar' : 'Ver los últimos'}</button>
      </h2>
      {verEntregados && (
        <div className="lista">
          {entregados.length ? entregados.map(t => <TarjetaTrabajo key={t.id} t={t} />) : <p className="vacio">Todavía no hay trabajos entregados.</p>}
        </div>
      )}
    </section>
  );
}
