import { useState } from 'react';
import { nombreMes, plata, plataCorta } from '../nucleo/reglas';

// Entró y salió por mes. Tocar un mes lo elige; la misma información va en una tabla para lectores de pantalla.
export default function Barras({ meses, elegido, elegir }) {
  const [sobre, setSobre] = useState('');
  const max = Math.max(1, ...meses.flatMap(m => [m.entro, m.salio]));
  const base = 10 ** Math.floor(Math.log10(max));
  const tope = [1, 2, 2.5, 5, 10].map(k => k * base).find(v => v >= max);
  const ver = meses.find(m => m.mes === sobre) || meses.find(m => m.mes === elegido);
  return (
    <div className="grafico">
      <div className="leyenda"><span><i className="s1" />Entró</span><span><i className="s2" />Salió</span>{ver && <span className="lectura" aria-live="polite">{nombreMes(ver.mes)}: <b>{plata(ver.entro)}</b> y <b>{plata(ver.salio)}</b></span>}</div>
      <div className="lienzo">
        {[1, 0.5, 0].map(k => <span key={k} className="guia" style={{ bottom: `${k * 100}%` }}><small>{k ? plataCorta(tope * k) : '$ 0'}</small></span>)}
        <div className="meses">
          {meses.map(m => (
            <button key={m.mes} aria-pressed={m.mes === elegido} aria-label={`${nombreMes(m.mes)}: entró ${plata(m.entro)}, salió ${plata(m.salio)}`} onClick={() => elegir(m.mes)}
              onMouseEnter={() => setSobre(m.mes)} onMouseLeave={() => setSobre('')} onFocus={() => setSobre(m.mes)} onBlur={() => setSobre('')}>
              <i className="s1" style={{ height: `${m.entro / tope * 100}%` }} /><i className="s2" style={{ height: `${m.salio / tope * 100}%` }} />
              <small>{nombreMes(m.mes).slice(0, 3)}</small>
            </button>))}
        </div>
      </div>
    </div>
  );
}
