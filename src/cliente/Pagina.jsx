import { useEffect, useState } from 'react';
import { esPatenteVieja, fechaLarga, mensajeWhatsApp, plata, telefonoWhatsApp } from '../nucleo/reglas';

const SIN_SENAL = 'No se pudo conectar. Revisá la señal y probá de nuevo.';
async function pedir(url, opciones) {
  let r;
  try { r = await fetch(url, opciones); } catch { throw new Error(SIN_SENAL); }
  const d = await r.json().catch(() => ({ error: SIN_SENAL }));
  if (!r.ok) throw Object.assign(new Error(d.error || SIN_SENAL), { definitivo: [404, 410].includes(r.status) });
  return d;
}

export default function Pagina({ clave }) {
  const [p, setP] = useState(null), [error, setError] = useState(null), [vez, setVez] = useState(0);
  const url = `/api/presupuesto?t=${encodeURIComponent(clave)}`;
  useEffect(() => {
    let sigue = true;
    pedir(url).then(d => { if (sigue) { setP(d); document.title = `Presupuesto de ${d.taller}`; } }, e => { if (sigue) setError(e); });
    return () => { sigue = false; };
  }, [url, vez]);

  if (error) return (
    <main className="centro"><h1>{error.message}</h1>
      {error.definitivo ? <p>Pedile al taller que te mande el link actual.</p> : <button className="boton" onClick={() => { setError(null); setVez(vez + 1); }}>Probar de nuevo</button>}
    </main>
  );
  if (!p) return <main className="centro" role="status"><p>Abriendo el presupuesto…</p></main>;
  const conPrecio = p.items.some(x => 't' in x), tel = telefonoWhatsApp(p.tel);
  return (
    <main>
      <header><strong>{p.taller}</strong><span>Presupuesto {p.numero}</span></header>
      <section className="auto">
        {p.patente && <span className={`patente ${esPatenteVieja(p.patente) ? 'vieja' : ''}`}>{p.patente}</span>}
        <h1>{p.auto || 'Tu auto'}</h1>
        {p.detalle && <p>{p.detalle}</p>}
      </section>
      {p.fotos > 0 && (
        <section className="fotos" aria-label="Fotos">
          {Array.from({ length: p.fotos }, (_, i) => <a key={i} href={`${url}&foto=${i}`} target="_blank" rel="noreferrer"><img src={`${url}&foto=${i}`} alt={`Foto ${i + 1} de tu auto`} loading="lazy" onError={e => { e.target.parentElement.hidden = true; }} /></a>)}
        </section>
      )}
      <section className="hoja">
        <h2>{p.items.length ? 'Qué incluye' : 'Precio'}</h2>
        <ul>{p.items.map((x, i) => <li key={i}><span>{x.n}{x.q !== 1 && <small>{String(x.q).replace('.', ',')} unidades</small>}</span>{conPrecio && <span>{plata(x.t)}</span>}</li>)}</ul>
        <div className="total"><span>Total{(p.pie ?? 'IVA incluido') && <small>{p.pie ?? 'IVA incluido'}</small>}</span><span>{plata(p.total)}</span></div>
        {p.condiciones?.length > 0 && <div className="condiciones">{p.condiciones.map((x, i) => <p key={i}>{x}</p>)}</div>}
      </section>
      <Respuesta p={p} clave={clave} alResponder={setP} />
      {tel.length >= 12 && <a className="boton suave" href={mensajeWhatsApp(p.tel, `Hola, tengo una duda sobre el presupuesto ${p.numero} de mi ${p.auto || 'auto'}.`)} target="_blank" rel="noreferrer">Tengo una duda</a>}
    </main>
  );
}

function Respuesta({ p, clave, alResponder }) {
  const [paso, setPaso] = useState(''), [nombre, setNombre] = useState(''), [mensaje, setMensaje] = useState('');
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  if (p.respuesta === 'si') return <section className="listo" role="status"><h2>Presupuesto aprobado</h2><p>{p.nombre}, {fechaLarga(p.fecha).toLowerCase()}. El taller ya lo puede ver.</p></section>;
  const mandar = async (e, respuesta) => {
    e.preventDefault();
    if (respuesta === 'si' && nombre.trim().length < 3) { setError('Escribí tu nombre y apellido'); return; }
    setOcupado(true); setError('');
    try {
      const d = await pedir('/api/presupuesto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: clave, respuesta, nombre, mensaje }) });
      setPaso(''); alResponder(d);
    } catch (x) { setError(x.message); }
    setOcupado(false);
  };
  const volver = () => { setPaso(''); setError(''); };
  if (paso === 'si') return (
    <form className="hoja" onSubmit={e => mandar(e, 'si')} noValidate>
      <label>Tu nombre y apellido<input value={nombre} onChange={e => setNombre(e.target.value)} autoComplete="name" autoFocus maxLength={80} aria-invalid={!!error} aria-describedby="error" /></label>
      <p id="error" className="error" role="alert">{error}</p>
      <button className="boton primario" disabled={ocupado}>{ocupado ? 'Enviando…' : `Aprobar ${plata(p.total)}`}</button>
      <button type="button" className="boton suave" onClick={volver} disabled={ocupado}>Volver</button>
    </form>
  );
  if (paso === 'no') return (
    <form className="hoja" onSubmit={e => mandar(e, 'no')}>
      <label>¿Querés contarle algo al taller? Es opcional<textarea value={mensaje} onChange={e => setMensaje(e.target.value)} maxLength={400} rows={3} autoFocus /></label>
      <p className="error" role="alert">{error}</p>
      <button className="boton primario" disabled={ocupado}>{ocupado ? 'Enviando…' : 'Avisar que por ahora no'}</button>
      <button type="button" className="boton suave" onClick={volver} disabled={ocupado}>Volver</button>
    </form>
  );
  return (
    <>
      {p.respuesta === 'no' && <section className="hoja" role="status"><h2>Le avisamos al taller que por ahora no</h2><p>Si cambiás de idea, lo podés aprobar acá.</p></section>}
      <div className="decidir">
        <button className="boton primario" onClick={() => setPaso('si')}>Aprobar</button>
        {p.respuesta !== 'no' && <button className="boton" onClick={() => setPaso('no')}>Por ahora no</button>}
      </div>
    </>
  );
}
