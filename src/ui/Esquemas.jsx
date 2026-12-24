// Esquemas propios de lo que es igual en todos los autos. Los de cada modelo van en la biblioteca.
const T = ({ x, y, children, c = '', a = 'middle' }) => <text x={x} y={y} textAnchor={a} className={c}>{children}</text>;
const Hilo = ({ d, c = '' }) => <path d={d} className={`hilo ${c}`} />;
const Caja = ({ x, y, w, h, t, t2 }) => <g><rect x={x} y={y} width={w} height={h} rx="8" className="caja" /><T x={x + w / 2} y={y + h / 2 + (t2 ? -3 : 5)} c="fuerte">{t}</T>{t2 && <T x={x + w / 2} y={y + h / 2 + 15}>{t2}</T>}</g>;
const Punto = ({ x, y, n }) => <g><circle cx={x} cy={y} r="11" className="punto" /><T x={x} y={y + 4.5} c="blanco">{n}</T></g>;
const Masa = ({ x, y }) => <path d={`M${x} ${y}v10M${x - 12} ${y + 10}h24M${x - 7} ${y + 15}h14M${x - 3} ${y + 20}h6`} className="hilo masa" />;

const PINES = { 1: ['', 'De la marca'], 2: ['datos', 'J1850 +'], 3: ['', 'De la marca'], 4: ['masa', 'Masa de chasis'], 5: ['masa', 'Masa de señal'], 6: ['can', 'CAN alta'], 7: ['datos', 'Línea K'], 8: ['', 'De la marca'], 9: ['', 'De la marca'], 10: ['datos', 'J1850 −'], 11: ['', 'De la marca'], 12: ['', 'De la marca'], 13: ['', 'De la marca'], 14: ['can', 'CAN baja'], 15: ['datos', 'Línea L'], 16: ['mas', 'Batería 12 V'] };
const Obd = () => (
  <svg viewBox="0 0 360 170" role="img" aria-label="Conector OBD visto de frente: fila de arriba del 1 al 8, fila de abajo del 9 al 16">
    <path d="M18 12h324a8 8 0 0 1 8 10l-24 128a10 10 0 0 1-10 8H44a10 10 0 0 1-10-8L10 22a8 8 0 0 1 8-10z" className="caja" />
    {Object.entries(PINES).map(([n, [c]]) => { const i = (n - 1) % 8, abajo = n > 8; return <g key={n}><rect x={43 + i * 36} y={abajo ? 96 : 38} width="24" height="34" rx="5" className={`pin ${c}`} /><T x={55 + i * 36} y={abajo ? 118 : 60} c={c ? 'blanco' : ''}>{n}</T></g>; })}
  </svg>
);
const Rele = () => (
  <svg viewBox="0 0 360 220" role="img" aria-label="Relé: bobina entre 85 y 86, contacto entre 30 y 87">
    <rect x="90" y="30" width="180" height="160" rx="14" className="caja" />
    <rect x="118" y="82" width="34" height="56" rx="4" className="bobina" /><path d="M118 126l34-32" className="hilo" />
    <Hilo d="M135 82V14" c="mas" /><Hilo d="M135 138v68" c="masa" />
    <Hilo d="M225 206v-62" c="mas" /><Hilo d="M225 144l-22-50" /><circle cx="225" cy="144" r="4" className="borne" /><Hilo d="M200 82V14" /><Hilo d="M246 82V14" c="mas" />
    <circle cx="200" cy="86" r="4" className="borne" /><circle cx="246" cy="86" r="4" className="borne" />
    <T x="122" y="18" a="end" c="fuerte">86</T><T x="122" y="208" a="end" c="fuerte">85</T><T x="237" y="208" a="start" c="fuerte">30</T><T x="190" y="18" a="end" c="fuerte">87a</T><T x="256" y="18" a="start" c="fuerte">87</T>
    <T x="78" y="114" a="end">Bobina</T><T x="282" y="114" a="start">Contacto</T>
  </svg>
);
const Can = () => (
  <svg viewBox="0 0 360 200" role="img" aria-label="Red CAN: dos cables con una resistencia de 120 ohm en cada punta">
    <Hilo d="M40 90H320" c="can" /><Hilo d="M40 130H320" c="can2" />
    {[40, 320].map(x => <g key={x}><rect x={x - 9} y="94" width="18" height="32" rx="3" className="bobina" /><T x={x} y="156">120 Ω</T></g>)}
    {[['Motor', 80], ['ABS', 160], ['Tablero', 240]].map(([t, x]) => <g key={t}><Caja x={x - 32} y={14} w={64} h={38} t={t} /><Hilo d={`M${x - 10} 52V90`} c="can" /><Hilo d={`M${x + 10} 52V130`} c="can2" /></g>)}
    <Hilo d="M190 90v74" c="can" /><Hilo d="M206 130v34" c="can2" /><T x="182" y="184" a="end">OBD 6, alta</T><T x="214" y="184" a="start">OBD 14, baja</T>
  </svg>
);
const Sensor = () => (
  <svg viewBox="0 0 360 180" role="img" aria-label="Sensor de tres cables: 5 volts, señal y masa">
    <Caja x={10} y={30} w={96} h={120} t="Sensor" /><Caja x={236} y={30} w={114} h={120} t="Computadora" />
    <Hilo d="M106 54H236" c="mas" /><Hilo d="M106 90H236" c="can" /><Hilo d="M106 126H236" c="masa" />
    <T x="171" y="46">5 V</T><T x="171" y="82">Señal</T><T x="171" y="118">Masa</T>
    <Punto x={130} y={54} n="1" /><Punto x={130} y={90} n="2" /><Punto x={130} y={126} n="3" />
  </svg>
);
const Lambda = () => (
  <svg viewBox="0 0 360 210" role="img" aria-label="Sonda lambda de zirconio de cuatro cables">
    <Caja x={10} y={24} w={96} h={160} t="Sonda" t2="4 cables" /><Caja x={236} y={76} w={114} h={108} t="Computadora" />
    <Hilo d="M106 44H262" c="mas" /><T x="272" y="49" a="start">12 V con fusible</T><Hilo d="M106 90H236" c="masa" /><Hilo d="M106 128H236" c="can" /><Hilo d="M106 166H236" c="masa" />
    <T x="184" y="36">Calefactor +</T><T x="184" y="82">Calefactor −</T><T x="184" y="120">Señal</T><T x="184" y="158">Masa de señal</T>
    <Punto x={126} y={44} n="1" /><Punto x={126} y={90} n="2" /><Punto x={126} y={128} n="3" /><Punto x={126} y={166} n="4" />
  </svg>
);
const Carga = () => (
  <svg viewBox="0 0 360 220" role="img" aria-label="Circuito de carga y arranque: batería, burro de arranque y alternador">
    <Caja x={10} y={80} w={90} h={60} t="Batería" t2="12 V" /><Caja x={140} y={80} w={90} h={60} t="Burro" t2="50 y 30" /><Caja x={262} y={80} w={90} h={60} t="Alternador" t2="B+" />
    <Hilo d="M55 80V34H307V80" c="mas" /><Hilo d="M185 34V80" c="mas" />
    <Hilo d="M55 140v40H307V140" c="masa" /><Hilo d="M185 140v40" c="masa" /><Masa x={120} y={180} />
    <Punto x={120} y={34} n="1" /><Punto x={246} y={34} n="2" /><Punto x={246} y={180} n="3" /><Punto x={20} y={72} n="4" />
  </svg>
);

// eslint-disable-next-line react-refresh/only-export-components
export const ESQUEMAS = [
  { id: 'obd', titulo: 'Conector OBD', de: 'Qué es cada pin, visto de frente', Dibujo: Obd, pasos: ['Pin 16: 12 V siempre, también sin contacto. Si no hay, mirá el fusible: suele ser el del encendedor.', 'Pines 4 y 5: masa.', 'Pines 6 y 14: red CAN, la que usan los autos nuevos.', 'Pin 7: línea K, en muchos autos anteriores.', 'Los pines sin color los usa cada marca a su manera.'] },
  { id: 'rele', titulo: 'Relé', de: 'Cómo saber si falla el relé o lo que lo maneja', Dibujo: Rele, pasos: ['Borne 30: tensión de batería.', 'Entre 85 y 86: al activarlo tiene que haber 12 V. Si no hay, el problema está antes del relé.', 'Con el relé activado, 87 tiene que tener la misma tensión que 30.', 'Con el relé en la mano, la bobina suele medir entre 50 y 120 Ω.', 'El 87a solo está en los de cinco patas: tiene contacto en reposo.'], ojo: 'Mirá el dibujo en el propio relé: en algunos cambia el orden de las patas.' },
  { id: 'can', titulo: 'Red CAN', de: 'Para fallas de comunicación (códigos U)', Dibujo: Can, pasos: ['Desconectá la batería y esperá unos minutos.', 'Medí resistencia entre los pines 6 y 14 del OBD.', '60 Ω: la red está entera.', '120 Ω: falta una punta, por un cable cortado o un módulo desenchufado.', 'Cerca de 0 Ω: los dos cables están en corto.', 'Con contacto: el pin 6 anda entre 2,5 y 3,5 V, y el 14 entre 1,5 y 2,5 V.'], ojo: 'En autos con módulo de enlace (gateway), el OBD puede no mostrar la red interna.' },
  { id: 'sensor', titulo: 'Sensor de tres cables', de: 'MAP, mariposa, pedal, presión', Dibujo: Sensor, pasos: ['Con la ficha desenchufada y contacto: 5 V en el cable 1.', 'Cable 3 contra masa: menos de 0,1 V con todo enchufado.', 'Cable 2: la señal cambia pareja, sin saltos, al mover lo que mide.', 'Si faltan los 5 V, desenchufá los otros sensores de a uno: alguno puede tenerlos en corto.'], ojo: 'Algunos sensores de giro y caudalímetros trabajan con 12 V. El orden de los cables cambia según el modelo.' },
  { id: 'lambda', titulo: 'Sonda lambda', de: 'De zirconio, cuatro cables', Dibujo: Lambda, pasos: ['Cable 1: 12 V con el motor en marcha.', 'Entre 1 y 2, desenchufada: el calefactor suele medir entre 2 y 15 Ω en frío.', 'Entre 3 y 4, con motor caliente: la señal sube y baja entre 0,1 y 0,9 V.', 'Quieta cerca de 0,1 V: mezcla pobre. Quieta cerca de 0,9 V: mezcla rica.', 'La que va después del catalizador tiene que estar casi quieta.'], ojo: 'Las de banda ancha (cinco o seis cables) no se miden así: usá el escáner.' },
  { id: 'carga', titulo: 'Carga y arranque', de: 'Caídas de tensión y alternador', Dibujo: Carga, pasos: ['Batería en reposo: cerca de 12,6 V si está cargada.', 'Punto 4, al dar arranque: no debería bajar de 9,6 V.', 'En marcha: entre 13,8 y 14,7 V.', 'Punto 1, del positivo de batería al burro, dando arranque: menos de 0,5 V.', 'Punto 2, del alternador a la batería, con luces prendidas: menos de 0,3 V.', 'Punto 3, del negativo de batería a la carcasa: menos de 0,2 V.'], ojo: 'Los autos con alternador inteligente pueden cargar a menos tensión en algunos momentos.' },
];

export function Esquema({ id }) {
  const { Dibujo, pasos, ojo } = ESQUEMAS.find(x => x.id === id);
  return (
    <div className="esquema">
      <div className="dibujo"><Dibujo /></div>
      {id === 'obd' && <ul className="leyenda">{[['mas', '16: batería'], ['masa', '4 y 5: masa'], ['can', '6 y 14: red CAN'], ['datos', '2, 7, 10 y 15: redes anteriores']].map(([c, t]) => <li key={c}><i className={c} />{t}</li>)}</ul>}
      <ul className="medir">{pasos.map(p => <li key={p}>{p}</li>)}</ul>
      {ojo && <div className="alerta">{ojo}</div>}
    </div>
  );
}
