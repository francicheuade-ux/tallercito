// Firma del pedido de acceso a ARCA: un mensaje CMS «SignedData», armado a mano para no sumar
// otra librería. Da lo mismo que `openssl smime -sign -nodetach -outform DER`.
import { X509Certificate, createHash, createPrivateKey, sign } from 'node:crypto';

const largo = n => { if (n < 128) return Buffer.from([n]); const b = []; for (let x = n; x; x >>= 8) b.unshift(x & 255); return Buffer.from([128 | b.length, ...b]); };
const tlv = (tag, ...p) => { const c = Buffer.concat(p); return Buffer.concat([Buffer.from([tag]), largo(c.length), c]); };
const sec = (...p) => tlv(0x30, ...p);
const conjunto = (...p) => tlv(0x31, ...p.sort(Buffer.compare));
const oid = hex => tlv(0x06, Buffer.from(hex, 'hex'));
const NULO = Buffer.from([5, 0]), UNO = Buffer.from([2, 1, 1]);
const DATOS = oid('2a864886f70d010701'), FIRMADO = oid('2a864886f70d010702'), SHA256 = sec(oid('608648016503040201'), NULO), RSA = sec(oid('2a864886f70d010101'), NULO);
const TIPO = oid('2a864886f70d010903'), RESUMEN = oid('2a864886f70d010904'), HORA = oid('2a864886f70d010905');

// Lee un elemento DER: dónde empieza su contenido y dónde termina.
function elemento(b, i) {
  let n = b[i + 1], ini = i + 2;
  if (n & 128) { const c = n & 127; n = b.readUIntBE(ini, c); ini += c; }
  return { ini, fin: ini + n, todo: b.subarray(i, ini + n) };
}
function emisorYSerie(der) {
  const tbs = elemento(der, elemento(der, 0).ini);
  let i = tbs.ini;
  if (der[i] === 0xa0) i = elemento(der, i).fin;
  const serie = elemento(der, i), alg = elemento(der, serie.fin);
  return sec(elemento(der, alg.fin).todo, serie.todo);
}

export function firmarCMS(texto, certPem, clavePem, ahora = new Date()) {
  const contenido = Buffer.from(texto, 'utf8'), cert = new X509Certificate(certPem), clave = createPrivateKey(clavePem);
  if (!cert.checkPrivateKey(clave)) throw new Error('El certificado y la clave no son pareja');
  const hora = ahora.toISOString().replace(/[-:T]/g, '').slice(2, 14);
  const atributos = [sec(TIPO, conjunto(DATOS)), sec(HORA, conjunto(tlv(0x17, Buffer.from(`${hora}Z`)))), sec(RESUMEN, conjunto(tlv(0x04, createHash('sha256').update(contenido).digest())))];
  const set = conjunto(...atributos);
  const marcado = Buffer.from(set); marcado[0] = 0xa0;
  const firmante = sec(UNO, emisorYSerie(cert.raw), SHA256, marcado, RSA, tlv(0x04, sign('sha256', set, clave)));
  return sec(FIRMADO, tlv(0xa0, sec(UNO, conjunto(SHA256), sec(DATOS, tlv(0xa0, tlv(0x04, contenido))), tlv(0xa0, cert.raw), conjunto(firmante)))).toString('base64');
}
