import { useState } from 'react';
import { ingresar, useDato } from '../nucleo/almacen';
import { Campo } from '../ui/piezas';

export default function Ingreso() {
  const nombre = useDato('config').tallerConfig?.nombre;
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const enviar = async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setOcupado(true);
    const ok = await ingresar(f.get('usuario'), f.get('clave'));
    if (!ok) { setError('Usuario o contraseña incorrectos.'); setOcupado(false); }
  };
  return (
    <main className="ingreso">
      <div className="marca"><h1>Tallercito</h1>{nombre && <p className="suave">{nombre}</p>}</div>
      <form onSubmit={enviar}>
        <Campo etiqueta="Usuario"><input name="usuario" autoComplete="username" autoCapitalize="none" required /></Campo>
        <Campo etiqueta="Contraseña" error={error}><input name="clave" type="password" autoComplete="current-password" required onChange={() => setError('')} /></Campo>
        <button className="btn primario" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
