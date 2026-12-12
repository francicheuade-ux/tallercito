import { useState } from 'react';
import { useDatos } from '../datos';
import { Campo } from '../componentes/base';

export default function Ingreso() {
  const { ingresar, taller } = useDatos();
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [recordar, setRecordar] = useState(true);
  const [error, setError] = useState('');

  const enviar = e => {
    e.preventDefault();
    if (!usuario.trim() || !clave) { setError('Completá tu usuario y tu contraseña.'); return; }
    if (!ingresar(usuario, clave, recordar)) setError('El usuario o la contraseña no coinciden. Revisalos y probá de nuevo.');
  };

  return (
    <div className="ingreso">
      <form className="caja-ingreso formulario" onSubmit={enviar} noValidate>
        <div>
          <h1>Tallercito</h1>
          <p className="sub">{taller.nombre || 'Gestión del taller'}</p>
        </div>
        <Campo etiqueta="Usuario">
          <input value={usuario} onChange={e => { setUsuario(e.target.value); setError(''); }} autoComplete="username" autoCapitalize="none" />
        </Campo>
        <Campo etiqueta="Contraseña">
          <div style={{ position: 'relative' }}>
            <input type={ver ? 'text' : 'password'} value={clave} onChange={e => { setClave(e.target.value); setError(''); }} autoComplete="current-password" style={{ width: '100%', paddingRight: 70 }} />
            <button type="button" onClick={() => setVer(v => !v)} style={{ position: 'absolute', right: 10, top: 11, fontSize: 14, fontWeight: 600, color: 'var(--azul)' }}>{ver ? 'Ocultar' : 'Mostrar'}</button>
          </div>
        </Campo>
        <label className="check"><input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)} />Recordarme en este dispositivo</label>
        {error && <p className="msj-error" role="alert" style={{ color: 'var(--rojo)', fontWeight: 600 }}>{error}</p>}
        <button className="btn principal" type="submit" style={{ height: 52 }}>Entrar</button>
      </form>
    </div>
  );
}
