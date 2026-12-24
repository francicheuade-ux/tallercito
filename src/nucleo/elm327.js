// Habla con un adaptador ELM327 (Bluetooth o USB). Solo lee: nunca borra ni escribe en el auto.
export const hayConexion = () => 'serial' in navigator || 'bluetooth' in navigator;

const LETRAS = 'PCBU';
export function armarCodigo(a, b) {
  return `${LETRAS[a >> 6]}${(a >> 4) & 3}${(a & 15).toString(16)}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}
const bytes = h => (h.match(/../g) || []).map(x => parseInt(x, 16));
const pares = l => { const s = []; for (let i = 0; i + 1 < l.length; i += 2) if (l[i] || l[i + 1]) s.push(armarCodigo(l[i], l[i + 1])); return s; };
const lineas = t => t.toUpperCase().split(/[\r\n]+/).map(l => l.replace(/\s/g, '')).filter(l => /^[0-9A-F]+$/.test(l));

// CAN con encabezados: junta por computadora los mensajes partidos (ISO-TP) y devuelve sus datos.
export function mensajesCan(texto, largo) {
  const por = new Map();
  lineas(texto).forEach(l => {
    const quien = l.slice(0, largo), d = bytes(l.slice(largo));
    if (d.length < 2) return;
    const tipo = d[0] >> 4, m = por.get(quien) || { total: 0, partes: [] };
    if (tipo === 0) { m.total = d[0] & 15; m.partes = [[0, d.slice(1)]]; }
    else if (tipo === 1) { m.total = ((d[0] & 15) << 8) | d[1]; m.partes.push([0, d.slice(2)]); }
    else if (tipo === 2) { const n = d[0] & 15, vueltas = m.partes.filter(x => x[2] === n).length; m.partes.push([n + 16 * vueltas || 16, d.slice(1), n]); }
    por.set(quien, m);
  });
  return [...por.values()].map(m => m.partes.sort((a, b) => a[0] - b[0]).flatMap(x => x[1]).slice(0, m.total));
}

// modo: 0x03 confirmados, 0x07 pendientes. La respuesta suma 0x40.
export function leerRespuesta(texto, modo, protocolo) {
  const can = protocolo >= 6, eco = modo + 0x40;
  if (can) return [...new Set(mensajesCan(texto, protocolo === 7 || protocolo === 9 ? 8 : 3).filter(d => d[0] === eco).flatMap(d => pares(d.slice(2, 2 + d[1] * 2))))];
  return [...new Set(lineas(texto).map(bytes).filter(d => d[0] === eco).flatMap(d => pares(d.slice(1, 7))))];
}

const FALLAS = [
  [/UNABLE TO CONNECT|CAN ERROR|BUS INIT: ?\.*ERROR|BUS ERROR|FB ERROR/, 'El adaptador anda, pero el auto no contesta. Poné el contacto y revisá que la ficha haya entrado a fondo.'],
  [/STOPPED|BUFFER FULL|DATA ERROR/, 'La lectura se cortó. Probá de nuevo.'],
];

export async function leerAuto(canal, avanzar = () => {}) {
  const pedir = async (c, espera = 5000) => {
    const r = (await canal.pedir(c, espera)).toUpperCase();
    const f = FALLAS.find(([x]) => x.test(r));
    if (f) throw new Error(f[1]);
    return r;
  };
  avanzar('Preparando el adaptador…');
  await canal.pedir('ATZ', 6000);
  for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATSP0']) await pedir(c);
  avanzar('Buscando el auto…');
  const listo = await pedir('0100', 20000);
  if (!/41\s*00/.test(listo)) throw new Error('El auto no contestó. Poné el contacto y probá de nuevo.');
  const protocolo = parseInt((await pedir('ATDPN')).replace(/[^0-9A-F]/g, '').replace(/^A(?=.)/, ''), 16) || 0;
  if (protocolo > 9) throw new Error('Este auto usa un protocolo que todavía no sé leer.');
  await pedir(protocolo >= 6 ? 'ATH1' : 'ATH0');
  avanzar('Leyendo códigos…');
  const conf = await pedir('03', 12000), confirmados = leerRespuesta(conf, 3, protocolo);
  // Sin respuesta no es lo mismo que sin códigos.
  if (!confirmados.length && !/43/.test(conf)) throw new Error('La computadora no devolvió los códigos. Probá de nuevo con el contacto puesto.');
  const pendientes = leerRespuesta(await pedir('07', 12000).catch(() => ''), 7, protocolo).filter(c => !confirmados.includes(c));
  const tension = Number((await canal.pedir('ATRV', 3000).catch(() => '')).match(/(\d+[.,]\d+)/)?.[1]?.replace(',', '.')) || null;
  return { confirmados, pendientes, tension };
}

// Un pedido por vez: la respuesta termina con ">".
export function crearCanal(escribir, cerrar) {
  let buf = '', espera = null, cortado = false;
  return {
    recibir(t) { buf += t.replace(/\0/g, ''); if (espera && buf.includes('>')) { const f = espera; espera = null; const r = buf.slice(0, buf.indexOf('>')); buf = ''; f.ok(r); } },
    cortar() { cortado = true; espera?.mal(new Error('Se cortó la conexión con el adaptador.')); espera = null; },
    async pedir(c, ms = 5000) {
      if (cortado) throw new Error('Se cortó la conexión con el adaptador.');
      buf = '';
      let reloj;
      const r = new Promise((ok, mal) => { espera = { ok, mal }; reloj = setTimeout(() => { espera = null; mal(new Error('El adaptador no contesta. ¿Está enchufado y prendido?')); }, ms); });
      r.catch(() => {});
      try { await escribir(new TextEncoder().encode(`${c}\r`)); return await r; } finally { clearTimeout(reloj); espera = null; }
    },
    cerrar,
  };
}

export async function conectarSerie() {
  const puerto = await navigator.serial.requestPort();
  await puerto.open({ baudRate: 38400 });
  const lector = puerto.readable.getReader(), salida = puerto.writable.getWriter(), dec = new TextDecoder();
  const canal = crearCanal(d => salida.write(d), async () => {
    await lector.cancel().catch(() => {}); lector.releaseLock();
    await salida.close().catch(() => {}); salida.releaseLock();
    await puerto.close().catch(() => {});
  });
  (async () => { try { for (;;) { const { value, done } = await lector.read(); if (done) break; canal.recibir(dec.decode(value, { stream: true })); } } catch { /* se desconectó */ } canal.cortar(); })();
  return canal;
}

// Los adaptadores Bluetooth de bajo consumo usan alguno de estos servicios.
const BLE = [0xffe0, 0xfff0, 0x18f0, 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'];
export async function conectarBle() {
  const aparato = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE });
  const gatt = await aparato.gatt.connect();
  try {
    for (const s of await gatt.getPrimaryServices()) {
      const cs = await s.getCharacteristics();
      const oye = cs.find(c => c.properties.notify || c.properties.indicate), habla = cs.find(c => c.properties.writeWithoutResponse || c.properties.write);
      if (!oye || !habla) continue;
      const dec = new TextDecoder();
      const canal = crearCanal(async d => { for (let i = 0; i < d.length; i += 20) { const x = d.slice(i, i + 20); await (habla.properties.write ? habla.writeValueWithResponse(x) : habla.writeValueWithoutResponse(x)); } }, async () => gatt.disconnect());
      oye.addEventListener('characteristicvaluechanged', e => canal.recibir(dec.decode(e.target.value, { stream: true })));
      aparato.addEventListener('gattserverdisconnected', () => canal.cortar());
      await oye.startNotifications();
      return canal;
    }
  } catch (e) { gatt.disconnect(); throw e; }
  gatt.disconnect();
  throw new Error('Ese aparato no parece un adaptador OBD2.');
}
