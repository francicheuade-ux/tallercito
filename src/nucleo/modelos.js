// Lo que vale para todos los autos de un mismo modelo: dónde está cada cosa y sus datos técnicos.
const llano = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

export const LUGARES = [
  { id: 'obd', titulo: 'Ficha OBD2', ejemplo: 'Debajo del volante, a la izquierda, detrás de una tapita' },
  { id: 'fusiblera', titulo: 'Fusiblera del habitáculo', ejemplo: 'Detrás de la guantera' },
  { id: 'fusiblera2', titulo: 'Fusiblera del motor', ejemplo: 'Al lado de la batería' },
  { id: 'computadora', titulo: 'Computadora de motor', ejemplo: 'Sobre el pasarruedas izquierdo' },
  { id: 'bateria', titulo: 'Batería', ejemplo: 'Debajo del asiento del acompañante' },
  { id: 'chasis', titulo: 'Número de chasis y motor', ejemplo: 'Chasis en el larguero derecho; motor al lado del filtro' },
];

export const FICHA = [
  ['Lubricación', [['aceite', 'Aceite de motor', '5W-30 sintético'], ['litros', 'Litros con filtro', '6,5'], ['filtroAceite', 'Filtro de aceite', ''], ['aceiteCaja', 'Aceite de caja', ''], ['aceiteDif', 'Aceite de diferencial', '']]],
  ['Fluidos', [['refrigerante', 'Refrigerante', ''], ['frenos', 'Líquido de frenos', 'DOT 4'], ['direccion', 'Líquido de dirección', '']]],
  ['Encendido y distribución', [['bujias', 'Bujías', ''], ['luz', 'Luz de bujías', '0,8 mm'], ['distribucion', 'Distribución', 'Correa, cada 100.000 km'], ['bateriaTipo', 'Batería', '12 V 75 Ah']]],
  ['Ruedas', [['cubiertas', 'Cubiertas', '265/65 R17'], ['presionDel', 'Presión adelante', '32 lb'], ['presionTras', 'Presión atrás', '35 lb'], ['torqueRueda', 'Torque de ruedas', '']]],
  ['Torques', [['torqueTapa', 'Tapa de cilindros', ''], ['torqueCarter', 'Tapón de cárter', ''], ['torqueOtros', 'Otros torques', '']]],
];

export const nombreModelo = m => [m.marca, m.modelo, m.desde && m.hasta ? `${m.desde} a ${m.hasta}` : m.desde ? `desde ${m.desde}` : m.hasta ? `hasta ${m.hasta}` : ''].filter(Boolean).join(' ');

// Entre varias generaciones gana la que tiene el año del auto; si no, la que vale para todos los años.
export function modeloDe(modelos, v) {
  if (!v?.make || !v?.model) return null;
  const anio = Number(String(v.year || '').trim()) || 0;
  const iguales = modelos.filter(m => llano(m.marca) === llano(v.make) && llano(m.modelo) === llano(v.model));
  const conAnios = m => !!(Number(m.desde) || Number(m.hasta));
  return iguales.find(m => conAnios(m) && anio && anio >= (Number(m.desde) || 0) && anio <= (Number(m.hasta) || 9999)) || iguales.find(m => !conAnios(m)) || null;
}
export const cargado = m => LUGARES.filter(l => m.lugares?.[l.id]?.texto || m.lugares?.[l.id]?.fotos).length;

// Página pública con fotos de la ficha OBD2. Solo las marcas que se comprobó que tiene.
const KLAVKARR = { ford: 'Ford', toyota: 'Toyota', volkswagen: 'Volkswagen', vw: 'Volkswagen', fiat: 'Fiat', chevrolet: 'Chevrolet', peugeot: 'Peugeot', renault: 'Renault', citroen: 'Citroen', honda: 'Honda', nissan: 'Nissan', mercedes: 'Mercedes', 'mercedes benz': 'Mercedes', 'mercedes-benz': 'Mercedes', iveco: 'Iveco', hyundai: 'Hyundai', kia: 'Kia', jeep: 'Jeep', audi: 'Audi', bmw: 'BMW', suzuki: 'Suzuki', mitsubishi: 'Mitsubishi', dodge: 'Dodge', chery: 'Chery' };
export const paginaObd = marca => `https://www.klavkarr.com/location-plug-connector-obd${KLAVKARR[llano(marca)] ? `/${KLAVKARR[llano(marca)]}` : '.php'}`;

// ── Lo que se repite ──
const DIA = 864e5;
const fecha = v => (!v ? 0 : typeof v.toDate === 'function' ? +v.toDate() : v.seconds ? v.seconds * 1000 : +new Date(v));
const claves = r => [...(r.fallas || []).map(f => f.codigo), ...(r.sintomas || []).map(s => s.id)];

// El mismo auto, por lo mismo, en el último año antes de esta orden.
export function vueltas(r, repairs, esMismo) {
  const mias = claves(r);
  return repairs.filter(x => x.id !== r.id && fecha(x.date) <= fecha(r.date) && fecha(r.date) - fecha(x.date) < 365 * DIA && esMismo(x))
    .map(x => ({ r: x, por: claves(x).filter(k => mias.includes(k)) })).filter(x => x.por.length).sort((a, b) => fecha(b.r.date) - fecha(a.r.date));
}

// Qué falla más en cada modelo: cuenta autos distintos, no visitas del mismo.
export function repetidas(repairs, autoDe) {
  const m = new Map();
  repairs.forEach(r => {
    const v = autoDe(r);
    if (!v?.make || !v?.model) return;
    claves(r).forEach(k => {
      const id = `${llano(v.make)}|${llano(v.model)}|${k}`;
      if (!m.has(id)) m.set(id, { id, make: v.make.trim(), model: v.model.trim(), clave: k, autos: new Set(), soluciones: [] });
      const f = m.get(id), s = (r.fallas || []).find(x => x.codigo === k)?.solucion;
      f.autos.add(v.id);
      if (s) f.soluciones.push(s);
    });
  });
  return [...m.values()].filter(f => f.autos.size > 1).map(f => ({ ...f, autos: f.autos.size })).sort((a, b) => b.autos - a.autos);
}
export const mismoModelo = (f, v) => !!v && llano(f.make) === llano(v.make) && llano(f.model) === llano(v.model);
