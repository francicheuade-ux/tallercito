// Los dos servicios de ARCA: WSAA (permiso de acceso, dura 12 horas) y WSFEv1 (facturas).
import https from 'node:https';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { firmarCMS } from './firma.js';
import { Problema, modoFactura } from './taller.js';

const HOSTS = { real: ['wsaa.afip.gov.ar', 'servicios1.afip.gov.ar'], prueba: ['wsaahomo.afip.gov.ar', 'wswhomo.afip.gov.ar'] };
const pem = v => String(v || '').replace(/\\n/g, '\n').trim();
export const datosArca = () => ({ modo: modoFactura(), cuit: process.env.ARCA_CUIT.replace(/\D/g, ''), ptoVta: Number(process.env.ARCA_PTO_VTA), cert: pem(process.env.ARCA_CERT), clave: pem(process.env.ARCA_KEY) });

const esc = v => String(v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const limpio = v => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, '&');
export const tag = (xml, n) => { const m = xml.match(new RegExp(`<(?:\\w+:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${n}>`)); return m ? limpio(m[1]).trim() : ''; };
const avisos = (xml, n) => [...xml.matchAll(new RegExp(`<${n}>\\s*<Code>(\\d+)</Code>\\s*<Msg>([\\s\\S]*?)</Msg>`, 'g'))].map(m => ({ codigo: Number(m[1]), texto: limpio(m[2]).trim() }));

// El servidor real de facturas usa un cifrado viejo que Node rechaza: se permite solo para ese pedido.
function enviar(host, path, accion, cuerpo) {
  return new Promise((ok, mal) => {
    const req = https.request({ host, path, method: 'POST', timeout: 25000, ...(host === HOSTS.real[1] ? { ciphers: 'DEFAULT@SECLEVEL=1' } : {}), headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${accion}"`, 'Content-Length': Buffer.byteLength(cuerpo) } }, res => {
      const p = [];
      res.on('data', d => p.push(d)).on('error', mal).on('end', () => ok({ estado: res.statusCode, xml: Buffer.concat(p).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('ARCA no contestó a tiempo'))).on('error', mal).end(cuerpo);
  });
}
const sobre = c => `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">${c}</soapenv:Envelope>`;

// ── Permiso de acceso ──
// ARCA no da otro mientras haya uno vigente, y el servidor no guarda nada entre usos. Por eso el
// permiso viaja cifrado a la app, que lo guarda y lo manda la próxima vez. Sin la clave privada no se abre.
const llave = a => createHash('sha256').update(`pase|${a.modo}|${a.cuit}|${a.clave}`).digest();
export function cerrarPase(a, datos) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', llave(a), iv);
  const t = Buffer.concat([c.update(JSON.stringify(datos)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), t]).toString('base64');
}
export function abrirPase(a, txt) {
  try {
    const b = Buffer.from(String(txt || ''), 'base64'), d = createDecipheriv('aes-256-gcm', llave(a), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const p = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]));
    return p.vence > Date.now() + 5 * 60000 ? p : null;
  } catch { return null; }
}
let enMemoria = '';
export async function conseguirPase(a, recibido) {
  const previo = abrirPase(a, recibido) || abrirPase(a, enMemoria);
  if (previo) return previo;
  const t = Date.now(), f = ms => new Date(ms).toISOString().replace(/\.\d+Z/, 'Z');
  const pedido = `<?xml version="1.0" encoding="UTF-8"?><loginTicketRequest version="1.0"><header><uniqueId>${Math.floor(t / 1000)}</uniqueId><generationTime>${f(t - 600000)}</generationTime><expirationTime>${f(t + 600000)}</expirationTime></header><service>wsfe</service></loginTicketRequest>`;
  let cms;
  try { cms = firmarCMS(pedido, a.cert, a.clave); } catch (e) { console.error('Firma', e.message); throw new Problema('El certificado de ARCA cargado en Vercel no es válido o no corresponde a la clave', {}, 503); }
  let r;
  try { r = await enviar(HOSTS[a.modo][0], '/ws/services/LoginCms', '', sobre(`<soapenv:Body><loginCms xmlns="http://wsaa.view.sua.dvadac.desein.afip.gov"><in0>${cms}</in0></loginCms></soapenv:Body>`)); } catch (e) { console.error('WSAA', e.message); throw new Problema('ARCA no contesta. Probá en unos minutos: todavía no se emitió nada.', {}, 502); }
  const dentro = tag(r.xml, 'loginCmsReturn');
  if (!dentro) {
    const cod = tag(r.xml, 'faultcode'), txt = tag(r.xml, 'faultstring');
    console.error('WSAA', cod, txt);
    if (/alreadyAuthenticated/.test(cod)) throw new Problema('ARCA ya tiene un permiso abierto y no da otro por ahora. Probá más tarde: todavía no se emitió nada.', {}, 409);
    if (/notAuthorized/.test(cod)) throw new Problema('Falta autorizar el certificado para factura electrónica en el Administrador de Relaciones de ARCA', {}, 403);
    throw new Problema(`ARCA no dio acceso: ${txt || 'sin detalle'}`, {}, 502);
  }
  const p = { token: tag(dentro, 'token'), sign: tag(dentro, 'sign'), vence: Date.parse(tag(dentro, 'expirationTime')) };
  enMemoria = cerrarPase(a, p);
  return { ...p, nuevo: enMemoria };
}

// ── Facturas ──
async function llamar(a, pase, metodo, cuerpo) {
  const r = await enviar(HOSTS[a.modo][1], '/wsfev1/service.asmx', `http://ar.gov.afip.dif.FEV1/${metodo}`, sobre(`<soapenv:Body><${metodo} xmlns="http://ar.gov.afip.dif.FEV1/"><Auth><Token>${esc(pase.token)}</Token><Sign>${esc(pase.sign)}</Sign><Cuit>${a.cuit}</Cuit></Auth>${cuerpo}</${metodo}></soapenv:Body>`));
  if (r.estado !== 200 || !r.xml.includes(`${metodo}Result`)) throw new Error(`${metodo}: ${r.estado} ${tag(r.xml, 'faultstring')}`);
  return r.xml;
}
const siHayError = xml => { const e = avisos(xml, 'Err'); if (e.length) throw new Problema(`ARCA dice: ${e.map(x => x.texto).join(' ')}`, { arca: e }); };
const suave = async f => { try { return await f(); } catch (e) { if (e instanceof Problema) throw e; console.error(e.message); throw new Problema('ARCA no contesta. Probá en unos minutos: todavía no se emitió nada.', {}, 502); } };

export const ultimo = (a, pase, tipo) => suave(async () => {
  const xml = await llamar(a, pase, 'FECompUltimoAutorizado', `<PtoVta>${a.ptoVta}</PtoVta><CbteTipo>${tipo}</CbteTipo>`);
  siHayError(xml);
  const n = tag(xml, 'CbteNro');
  if (!/^\d+$/.test(n)) throw new Error('FECompUltimoAutorizado sin número');
  return Number(n);
});

export const consultar = (a, pase, tipo, nro) => suave(async () => {
  const xml = await llamar(a, pase, 'FECompConsultar', `<FeCompConsReq><CbteTipo>${tipo}</CbteTipo><CbteNro>${nro}</CbteNro><PtoVta>${a.ptoVta}</PtoVta></FeCompConsReq>`);
  siHayError(xml);
  return { cae: tag(xml, 'CodAutorizacion'), caeVence: tag(xml, 'FchVto'), docTipo: Number(tag(xml, 'DocTipo')), docNro: tag(xml, 'DocNro'), fecha: tag(xml, 'CbteFch'), total: Number(tag(xml, 'ImpTotal')), resultado: tag(xml, 'Resultado') };
});

export async function solicitar(a, pase, nro, f) {
  const d = v => v.toFixed(2);
  let xml;
  try {
    xml = await llamar(a, pase, 'FECAESolicitar', `<FeCAEReq><FeCabReq><CantReg>1</CantReg><PtoVta>${a.ptoVta}</PtoVta><CbteTipo>${f.tipo}</CbteTipo></FeCabReq><FeDetReq><FECAEDetRequest><Concepto>3</Concepto><DocTipo>${f.docTipo}</DocTipo><DocNro>${f.docNro}</DocNro><CbteDesde>${nro}</CbteDesde><CbteHasta>${nro}</CbteHasta><CbteFch>${f.fecha}</CbteFch><ImpTotal>${d(f.total)}</ImpTotal><ImpTotConc>0</ImpTotConc><ImpNeto>${d(f.neto)}</ImpNeto><ImpOpEx>0</ImpOpEx><ImpTrib>0</ImpTrib><ImpIVA>${d(f.iva)}</ImpIVA><FchServDesde>${f.desde}</FchServDesde><FchServHasta>${f.hasta}</FchServHasta><FchVtoPago>${f.vence}</FchVtoPago><MonId>PES</MonId><MonCotiz>1</MonCotiz><CondicionIVAReceptorId>${f.condicion}</CondicionIVAReceptorId><Iva><AlicIva><Id>5</Id><BaseImp>${d(f.neto)}</BaseImp><Importe>${d(f.iva)}</Importe></AlicIva></Iva></FECAEDetRequest></FeDetReq></FeCAEReq>`);
  } catch (e) {
    console.error(e.message);
    throw new Problema('ARCA no confirmó si la factura salió. No la hagas de nuevo por otro lado: tocá «Terminar de emitir» y se fija con el mismo número.', { incierto: true }, 504);
  }
  const cae = tag(xml, 'CAE'), obs = avisos(xml, 'Obs');
  if (/^\d{14}$/.test(cae) && tag(xml, 'Resultado') === 'A') return { cae, caeVence: tag(xml, 'CAEFchVto'), avisos: obs.map(o => o.texto) };
  const todo = [...avisos(xml, 'Err'), ...obs];
  throw new Problema(`ARCA no la aprobó: ${todo.map(x => x.texto).join(' ') || 'sin detalle'}`, { rechazada: true, arca: todo });
}
