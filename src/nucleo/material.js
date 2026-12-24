// Búsqueda hecha a mano (dic. 2026): diagramas y fallas conocidas de los modelos que pasan por el taller.
// Los documentos quedan en su sitio; las fallas están contadas en palabras propias y llevan a la fuente.
import { reconocer } from './fuentes';

const S = 'https://www.scribd.com/document/', P = 'https://pdfcoffee.com/', O = 'https://www.opinautos.com/';
// [marca modelo, desde, hasta, título, qué trae, dirección]
const DIAGRAMAS = [
  ['toyota hilux', 2016, 2023, 'Control de motor 1GD y 2GD', 'Relés, precalentamiento e inyección. Edición 2018, en inglés', `${S}537095931/Toyota-Hilux-2018-Overall-EWD-Engine-Hybrid-System-Engine-Control-1GD-FTV-2GD-FTV`],
  ['toyota hilux', 2016, 2023, 'Eléctrico de motor 1GD y 2GD', 'En inglés', `${S}549062116/1GD-FTV-2GD-FTV-01-01`],
  ['toyota hilux', 2016, 2023, 'Cableado del 1GD (2.8)', 'Guía de control de motor, en inglés', `${S}474739806/12`],
  ['toyota hilux', 2016, 2023, 'Libro de diagramas 2019', 'En inglés', 'https://www.slideshare.net/slideshow/_toyotahilux-2019-wiring-diagrama-pdf-pdf/279119382'],
  ['ford ranger', 2012, 2022, 'Eléctrico del 3.2 Duratorq', 'En portugués', `${P}ford-ranger-32-duratorq-diagrama-electrico-pdf-free.html`],
  ['ford ranger', 2012, 2022, 'Eléctrico del motor 2.2', 'Esquema de Autodata, en español', `${S}644697042/FORD-RANGER-2-2-ESQUEMA-ELECTRICO-MOTOR-Autodata`],
  ['ford ranger', 2012, 2022, 'Manual de taller y despiece 3.2', 'Lo comparten en el Club Ranger 4x4', 'https://clubranger4x4.com.ar/phpBB2/viewtopic.php?t=37993'],
  ['volkswagen amarok', 2010, 2022, 'Eléctrico 2.0 TDI', 'Fusibles, luces y accesorios', `${S}588815118/Diagrama-Electrico-Amarok-0`],
  ['volkswagen amarok', 2010, 2022, 'Eléctrico de motor CNEA y CSHA', '2.0 TDI; mirá el código de motor antes', `${S}587041729/Vw-Amarok-Motor-CNEA-CSHA`],
  ['volkswagen amarok', 2010, 2022, 'Otro eléctrico 2.0 TDI', '', `${S}392006009/Diagrama-amarok`],
  ['chevrolet meriva', 2002, 2012, 'Inyección 1.8, compartida con Corsa', 'Explica la inyección Delphi y sus terminales', `${P}diagrama-corsa-y-meriva-18-5-pdf-free.html`],
  ['chevrolet meriva', 2002, 2012, 'Terminales de la computadora', 'Pin por pin, conector del cableado', `${P}diagrama-meriva-brasil-3-pdf-free.html`],
  ['chevrolet meriva', 2002, 2012, 'Meriva 1.8 Delphi', '', `${S}497788366/Meriva-Delphi-1-8`],
  ['chevrolet meriva', 2002, 2012, 'Manual oficial de Chevrolet Argentina', 'Edición 2010, con todos los fusibles', 'https://mi.chevrolet.com.ar/content/dam/gmownercenter/gmsa/gmar/dynamic/manuals/2010/chevrolet/Meriva/es/om_ng-chevrolet_Meriva_my10-es_AR.pdf.pdf'],
  ['peugeot 206', 1999, 2012, 'Manual de taller eléctrico', 'Versión Full Mux: red, BSI y caja de motor BM34', `${P}peugeot-manual-de-taller-diagrama-electrico-peugeot-206-8-pdf-free.html`],
  ['peugeot 206', 1999, 2012, 'Diagramas de cableado', '', `${S}970755570/Diagramas-de-cableado-del-Peugeot-206`],
  ['peugeot 206', 1999, 2012, 'BSI por dentro', 'BSI B1, modelos Mercosur 1999 a 2002', `${S}664718162/Bsi-Interno-03`],
  ['fiat cronos', 2018, 0, 'Cajas de fusibles y relés', 'Argo y Cronos 2018 a 2021', 'https://fusible.info/fiat/diagrama-de-fusibles-fiat-argo-cronos-2018-2021'],
  ['fiat strada', 2020, 0, 'Cajas de fusibles y relés', 'Strada nueva, 2020 a 2022', 'https://fusible.info/fiat/diagrama-de-fusibles-fiat-strada-ram-700-2021-2022'],
  ['toyota etios', 2012, 2023, 'Fusibles 2020', 'En portugués', `${S}765144022/Diagrama-de-fusiveis-Toyota-Etios-2020`],
  ['chery tiggo-2', 2016, 0, 'Diagramas eléctricos 1.5 (A13T)', '298 páginas, en inglés. Es pago', 'https://mdjc-manuals.com/downloads/wiring-diagrams-manual-chery-tiggo-2-a13t/'],
  ['honda civic', 1992, 1995, 'Terminales de la computadora', 'Conectores A, B y D, en inglés', 'https://allpinouts.org/pinouts/connectors/car/1992-1995-honda-civic-ecu/'],
  ['honda civic', 1992, 1995, 'Terminales con colores de cable', 'OBD1, en inglés', 'https://civic-eg.com/causeforalarm/version9/resources/ecu_pinouts/obd1_pinouts.html'],
];

// [marca modelo, desde, hasta, falla, cómo se nota, qué mirar, códigos, fuente]
const FALLAS = [
  ['toyota hilux', 2016, 2023, 'Filtro de partículas tapado', 'Pide regenerar seguido, pierde fuerza. Pasa más con viajes cortos.', 'Leer la saturación y hacer regeneración forzada con escáner. No todas las versiones llevan filtro.', 'P2002, P244A, P244B', 'https://ozcarspares.com.au/toyota-hilux-common-problems/'],
  ['toyota hilux', 2016, 2023, 'Inyectores', 'Humo, marcha despareja en frío, arranque largo, consumo.', 'Filtro de gasoil y retornos primero. Si se cambian, hay que cargar el código de cada inyector.', 'P0201 a P0204', 'https://motorquips.com/1gd-engine-problems/'],
  ['ford ranger', 2012, 2022, 'Enfriador de la EGR fisurado', 'Baja el agua sin pérdida a la vista, humo blanco, recalienta.', 'Probar el enfriador con presión antes de abrir el motor.', '', 'https://www.enginefinder.co.za/blog/problems/ford-ranger-3-2-engine-problems/'],
  ['ford ranger', 2012, 2022, 'EGR sucia', 'Humo negro al acelerar o con carga.', 'Desmontar y limpiar; revisar también inyectores.', 'P0401, P0404', 'https://www.enginefinder.co.za/blog/problems/ford-ranger-3-2-engine-problems/'],
  ['ford ranger', 2012, 2022, 'Presión de aceite después del cambio', 'Luz de aceite o ruido justo después de un service.', 'No dejarla mucho tiempo sin aceite: la bomba puede descebarse. Controlar presión antes de acelerar.', '', 'https://unsealed4x4.com.au/ford-ranger-3-2l-common-problems-and-solutions/'],
  ['volkswagen amarok', 2010, 2022, 'Válvula EGR trabada', 'No pasa de 2.500 vueltas, titila la luz de precalentamiento.', 'Carbonilla en la válvula: limpiar y ver si cierra bien. Mirar también pérdidas en su enfriador.', 'P0299', `${O}volkswagen/amarok/defectos/valvula-egr/recientes`],
  ['volkswagen amarok', 2010, 2022, 'Consumo y pérdida de aceite', 'Aceite en la admisión o en la manguera del intercooler.', 'Válvula PCV de la tapa de válvulas, retenes de inyectores y mangueras.', '', `${O}ar/volkswagen/amarok/defectos/pierde-aceite`],
  ['fiat cronos', 2018, 0, 'Membrana de la tapa de válvulas (1.3)', 'Consume aceite, silba o queda inestable.', 'Revisar el respiradero de la tapa de válvulas antes de pensar en aros.', '', 'https://patentedigital.com/comparar/fiat-cronos-vs-ford-focus'],
  ['fiat strada', 2020, 0, 'Membrana de la tapa de válvulas (1.3)', 'Consume aceite, silba o queda inestable.', 'Mismo motor que el Cronos: revisar el respiradero de la tapa de válvulas.', '', 'https://patentedigital.com/comparar/fiat-cronos-vs-ford-focus'],
  ['chevrolet meriva', 2002, 2012, 'Sensor de cigüeñal', 'Se apaga andando o no arranca.', 'Sensor, su ficha y el aro magnético del cigüeñal. La ficha de la bobina puede dar el mismo síntoma.', '', `${O}ar/chevrolet/meriva/temas/e1bc219cb2/falla-de-sensor-de-ciguenal`],
  ['chevrolet meriva', 2002, 2012, 'Cuerpo de mariposa', 'Ralentí inestable o acelera a los tirones.', 'Falso contacto en los cables primero, después limpieza.', 'P0120, P1550', `${O}us/chevrolet/meriva/defectos/cuerpo-de-aceleracion`],
  ['peugeot 206', 1999, 2012, 'Sin chispa en la bobina', 'No arranca o falla, con luz de motor.', 'Ficha de la bobina, relé y sensor de cigüeñal antes de cambiar la BSI.', '', `${O}peugeot/206/defectos/bobina`],
  ['peugeot 206', 1999, 2012, 'Puente trasero', 'Ruido atrás, ruedas traseras inclinadas, gasta cubiertas.', 'Levantar atrás y buscar juego en los brazos: rulemanes y bujes del puente.', '', 'https://academiaxray.cl/blog/puente-trasero-peugeot-206/'],
  ['toyota etios', 2012, 2023, 'Bobina y bujías', 'Tiembla, pierde fuerza, ralentí que sube y baja.', 'Pasar la bobina a otro cilindro y ver si el código la sigue. Con GNC, medir compresión.', 'P0301 a P0304', `${O}us/toyota/etios/defectos/bobina`],
];
const anioDe = v => Number(String(v?.year || '').trim()) || 0;
// La lista de páginas conocidas dice "tiggo"; el 2 es otro auto.
const claveDe = v => { const c = reconocer(v); return !c ? '' : c.modelo === 'tiggo' && /tiggo\s*2\b/i.test(`${v.make || ''} ${v.model || ''}`) ? 'chery tiggo-2' : `${c.marca} ${c.modelo}`; };
const para = (lista, v) => { const k = claveDe(v), a = anioDe(v); return k ? lista.filter(x => x[0] === k && (!a || (a >= x[1] && a <= (x[2] || 9999)))) : []; };
const sitio = u => new URL(u).hostname.replace(/^www\.|^es\./, '');

export const diagramasWeb = v => para(DIAGRAMAS, v).map(x => ({ titulo: x[3], detalle: x[4], url: x[5], sitio: sitio(x[5]) }));
export const fallasConocidas = v => para(FALLAS, v).map(x => ({ titulo: x[3], sintoma: x[4], mirar: x[5], codigos: x[6], url: x[7], sitio: sitio(x[7]) }));
// Comprobado: de estos no hay ninguno subido.
const SIN_TALLER = ['fiat cronos', 'fiat strada', 'toyota etios'];
export const manualesTaller = v => { const k = claveDe(v); return k && !SIN_TALLER.includes(k) ? `${O}ar/${k.replace(' ', '/')}/info/manuales/taller-reparacion` : ''; };
// Para cualquier otro auto o sistema: busca solo donde la gente sube manuales y diagramas completos.
export const buscarDocumentos = (v, que) => `https://www.google.com/search?q=${encodeURIComponent(`${[v?.make, v?.model, v?.year].map(x => String(x || '').trim()).filter(Boolean).join(' ')} ${que.trim() || 'diagrama eléctrico'} (site:scribd.com OR site:pdfcoffee.com OR site:slideshare.net OR site:idoc.pub OR filetype:pdf)`)}`;
