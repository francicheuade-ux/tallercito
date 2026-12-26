// Habla por Bluetooth con las impresoras térmicas portátiles que usan la aplicación Fun Print.
// Comandos según https://github.com/rbaron/catprinter (licencia MIT).
const SERVICIOS = [0xae30, 0xaf30], ESCRIBE = 0xae01, AVISA = 0xae02;

const crc8 = d => { let c = 0; for (const b of d) { c ^= b; for (let i = 0; i < 8; i++) c = c & 128 ? ((c << 1) ^ 7) & 255 : (c << 1) & 255; } return c; };
export const orden = (cmd, datos) => [0x51, 0x78, cmd, 0, datos.length & 255, datos.length >> 8, ...datos, crc8(datos), 0xff];
const INICIO = [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c], FIN = [0xaa, 0x55, 0x17, 0, 0, 0, 0, 0, 0, 0, 0x17];
const ESTADO = orden(0xa3, [0]);

// Cuánto calienta. Los dos bytes son iguales a propósito: así no importa en qué orden los lea cada modelo.
export const FUERZAS = { suave: 0x60, normal: 0x98, fuerte: 0xd8 };
const LENTO = 36, RAPIDO = 8; // Más lento marca mejor.

// De un dibujo de 384 puntos de ancho a lo que entiende la impresora: un bit por punto, el de la izquierda primero.
export function tira({ width, height, data }, fuerza = 'normal') {
  const calor = FUERZAS[fuerza] || FUERZAS.normal;
  const s = [...orden(0xa4, [0x32]), ...orden(0xbd, [LENTO]), ...orden(0xaf, [calor, calor]), ...orden(0xbe, [1]), ...orden(0xa6, INICIO)];
  for (let y = 0; y < height; y++) {
    const r = new Array(width / 8).fill(0);
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4] < 128) r[x >> 3] |= 1 << (x & 7);
    s.push(...orden(0xa2, r));
  }
  s.push(...orden(0xbd, [RAPIDO]), ...orden(0xa1, [0x30, 0]), ...orden(0xa1, [0x30, 0]), ...orden(0xa6, FIN), ...ESTADO);
  return new Uint8Array(s);
}

const PROBLEMAS = [[1, 'La impresora se quedó sin papel.'], [2, 'La tapa de la impresora está abierta.'], [4, 'La impresora está muy caliente. Esperá unos minutos.'], [8, 'La impresora tiene poca batería. Ponela a cargar.']];
const APAGADA = 'La impresora no contesta. Fijate que esté prendida y cerca.';
const espera = ms => new Promise(r => setTimeout(r, ms));
const conTope = (p, ms, texto) => Promise.race([p, espera(ms).then(() => { throw new Error(texto); })]);

export const hayBluetooth = () => 'bluetooth' in navigator;
// Solo se puede llamar desde un toque: el navegador muestra la lista de aparatos.
export const elegir = () => navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICIOS });
// Algunos Chrome recuerdan la impresora ya elegida.
export const recordada = async nombre => (await navigator.bluetooth?.getDevices?.().catch(() => []))?.find(d => d.name === nombre);

export async function abrir(aparato) {
  const gatt = await conTope(aparato.gatt.connect().catch(e => { console.error(e); throw new Error(APAGADA); }), 15000, APAGADA);
  try {
    let servicio;
    for (const s of SERVICIOS) servicio ||= await gatt.getPrimaryService(s).catch(() => null);
    if (!servicio) throw new Error('Ese aparato no es una impresora de las que conozco.');
    const habla = await servicio.getCharacteristic(ESCRIBE), oye = await servicio.getCharacteristic(AVISA);
    let pausa = false, contestar = null, trozo = 120;
    oye.addEventListener('characteristicvaluechanged', e => {
      const v = new Uint8Array(e.target.value.buffer, e.target.value.byteOffset, e.target.value.byteLength);
      if (v[0] !== 0x51 || v[1] !== 0x78) return;
      if (v[2] === 0xae) pausa = v[6] === 0x10; // Memoria llena: hay que esperarla.
      // Según el modelo, la pausa también llega como estado.
      if (v[2] === 0xa3) { pausa = v[6] === 0x10; if (!pausa) { contestar?.(v[6]); contestar = null; } }
    });
    await oye.startNotifications();
    const mandar = async d => {
      for (let i = 0; i < d.length;) {
        for (let n = 0; pausa; n++) { if (n > 300) throw new Error('La impresora dejó de contestar. Apagala y prendela.'); await espera(50); }
        if (!gatt.connected) throw new Error('Se cortó la conexión con la impresora.');
        const x = d.slice(i, i + trozo);
        try { await (habla.properties.writeWithoutResponse ? habla.writeValueWithoutResponse(x) : habla.writeValueWithResponse(x)); } catch (e) {
          // Hay impresoras que solo aceptan de a poco. Se prueba al principio, cuando todavía no se imprimió nada.
          if (i || trozo === 20 || !gatt.connected) throw e;
          trozo = 20; continue;
        }
        i += trozo;
        await espera(trozo > 20 ? 20 : 6);
      }
    };
    const preguntar = async ms => {
      const r = new Promise(ok => { contestar = ok; });
      await mandar(new Uint8Array(ESTADO));
      return Promise.race([r, espera(ms).then(() => null)]);
    };
    const revisar = async (tope = 4) => {
      const e = await preguntar(2500), p = e && PROBLEMAS.slice(0, tope).find(([b]) => e & b);
      if (p) throw new Error(p[1]);
    };
    return {
      revisar, cerrar: () => gatt.disconnect(),
      async imprimir(dibujo, fuerza) {
        await revisar(3);
        const fin = new Promise(ok => { contestar = ok; });
        await mandar(tira(dibujo, fuerza));
        // Contesta cuando terminó, o que sigue ocupada (0x80). Si se quedó sin papel a mitad de camino, lo dice acá.
        let e = await Promise.race([fin, espera(6000).then(() => null)]);
        for (let n = 0; n < 40 && e !== null && e & 0x80; n++) { await espera(400); e = await preguntar(2500); }
        const p = e && PROBLEMAS.slice(0, 3).find(([b]) => e & b);
        if (p) throw new Error(`${p[1]} Puede haber salido una parte.`);
      },
    };
  } catch (e) { gatt.disconnect(); throw e; }
}
