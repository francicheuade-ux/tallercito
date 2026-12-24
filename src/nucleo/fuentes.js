// Lo que ya está publicado en internet sobre cada auto. Las páginas se abren en su sitio: acá solo
// se guarda a dónde ir y, en palabras propias, dónde está la ficha OBD2.
const llano = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Modelos con página comprobada en Opinautos (dic. 2026).
const OPINAUTOS = {
  toyota: 'hilux etios corolla-cross corolla yaris sw4 rav4 hiace', ford: 'ranger fiesta focus ecosport ka kuga mondeo transit f-100 escort territory maverick bronco falcon',
  volkswagen: 'amarok gol polo golf bora vento suran saveiro fox up voyage virtus t-cross taos tiguan nivus passat',
  fiat: 'strada cronos toro palio siena uno mobi argo fiorino punto idea linea ducato 500 pulse fastback duna doblo titano',
  chevrolet: 'meriva corsa classic onix prisma cruze agile aveo s10 spin tracker astra vectra celta montana captiva zafira cobalt spark',
  peugeot: '206 207 208 307 308 408 2008 3008 partner 405 504 boxer expert 301', renault: 'clio kangoo sandero logan duster megane fluence symbol kwid captur 12 19 9 master oroch koleos stepway laguna scenic alaskan trafic',
  citroen: 'c3-aircross c3-picasso c3 c4-cactus c4-lounge c4 berlingo xsara-picasso xsara c-elysee jumper c5 jumpy', honda: 'civic city fit hr-v cr-v accord',
  nissan: 'frontier versa march sentra tiida note np300', hyundai: 'tucson i10 santa-fe accent creta i30', kia: 'sportage rio cerato picanto sorento', jeep: 'renegade compass grand-cherokee cherokee wrangler',
  'mercedes-benz': 'sprinter vito clase-a clase-c', mitsubishi: 'l200 outlander montero lancer', suzuki: 'grand-vitara swift vitara fun jimny', chery: 'tiggo qq', ram: '1500',
};
const APODOS = { vw: 'volkswagen', chevy: 'chevrolet', mercedes: 'mercedes-benz', 'mercedes benz': 'mercedes-benz' };

// Marca y modelo como los escribió el taller ("Hilux SRX", "VW Amarok V6") → página conocida.
export function reconocer(v) {
  const marca = llano(v?.make), todo = ` ${llano(`${v?.make || ''} ${v?.model || ''}`)} `;
  const m = Object.keys(OPINAUTOS).find(k => k === marca.replace(' ', '-') || k === APODOS[marca] || todo.startsWith(` ${llano(k)} `)) || APODOS[todo.trim().split(' ')[0]];
  for (const [k, l] of m ? [[m, OPINAUTOS[m]]] : Object.entries(OPINAUTOS)) {
    // Sin marca, un número suelto (206, 12) puede ser cualquier cosa.
    const x = l.split(' ').sort((a, b) => b.length - a.length).find(s => (m || !/^\d+$/.test(s)) && s.length > (m ? 0 : 3) && (todo.includes(` ${llano(s)} `) || (s.includes('-') && todo.includes(` ${s.replace(/-/g, '')} `))));
    if (x) return { marca: k, modelo: x, anio: /^(19|20)\d\d$/.test(String(v.year || '').trim()) ? String(v.year).trim() : '' };
  }
  return null;
}

// [marca modelo, desde, hasta, página en Klavkarr, dónde está]
const OBD = [
  ['toyota hilux', 2005, 2009, 'Toyota-hilux-7', 'Arriba de los pedales'], ['toyota hilux', 2015, 0, 'Toyota-hilux-8', 'Debajo del volante, arriba del pedal de freno'],
  ['toyota corolla', 2006, 2013, 'Toyota-corolla-e140', 'A la izquierda, cerca de la palanca del capot'], ['toyota corolla', 2014, 2019, 'Toyota-corolla-11', 'Abajo a la izquierda del volante, arriba del apoyapié'], ['toyota rav4', 2013, 2018, 'Toyota-rav4-4', 'Arriba del apoyapié izquierdo'],
  ['ford ranger', 1997, 2005, 'Ford-ranger-1', 'Debajo del volante, arriba de los pedales'], ['ford ranger', 2006, 2011, 'Ford-ranger-2', 'Arriba de los pedales, a la derecha'], ['ford ranger', 2012, 2022, 'Ford-ranger-t6', 'A la izquierda del volante; hay que sacar el panel del conductor'],
  ['ford ecosport', 2013, 0, 'Ford-ecosport-2', 'En el compartimento de abajo del comando de luces'], ['ford ka', 1996, 2008, 'Ford-ka', 'Cerca de las bisagras de la puerta del conductor'], ['ford ka', 2015, 0, 'Ford-ka-plus', 'Arriba del pedal de freno'],
  ['ford focus', 1998, 2004, 'Ford-focus-2000', 'En la fusiblera, debajo del volante'], ['ford focus', 2005, 2011, 'Ford-Focus', 'En el portaobjetos de abajo del volante, a la izquierda'], ['ford focus', 2012, 2018, 'Ford-Focus-2012', 'Abajo a la izquierda del volante, detrás de una tapa que dice OBD'],
  ['ford fiesta', 2002, 2008, 'Ford-Fiesta', 'Debajo del volante, detrás de una tapa'], ['ford fiesta', 2009, 2012, 'Ford-fiesta-6', 'A la izquierda, detrás de la tapa de abajo del comando de luces'], ['ford kuga', 2013, 2016, 'Ford-kuga-2', 'A la izquierda del volante, detrás de una tapa'],
  ['volkswagen bora', 1998, 2005, 'Volkswagen-bora', 'Al pie de la consola central, detrás de una tapa'], ['volkswagen fox', 2005, 2011, 'Volkswagen-fox', 'Dentro de la fusiblera, debajo del volante'], ['volkswagen golf', 2013, 0, 'Volkswagen-golf-7', 'A la izquierda, arriba del apoyapié'],
  ['volkswagen polo', 2017, 0, 'Volkswagen-polo-6', 'Arriba a la izquierda de los pedales'], ['volkswagen t-cross', 2018, 0, 'Volkswagen-t-cross-1', 'Arriba del apoyapié'], ['volkswagen tiguan', 2016, 0, 'Volkswagen-tiguan-2', 'Abajo a la izquierda del volante, arriba del apoyapié'], ['volkswagen up', 2011, 0, 'Volkswagen-up', 'A la izquierda de los pedales, debajo de la fusiblera'],
  ['fiat palio', 1996, 2001, 'Fiat-palio-1', 'A la izquierda del volante, detrás de la tapa de fusibles'], ['fiat palio', 2004, 2007, 'Fiat-palio-1-3', 'A la izquierda del volante, detrás del portaobjetos, junto a los fusibles'], ['fiat siena', 2004, 2007, 'Fiat-siena-3', 'A la izquierda del volante, detrás de la tapa de fusibles'],
  ['fiat idea', 2003, 2012, 'Fiat-idea', 'Detrás de la tapa de fusibles, abajo del comando de luces'], ['fiat ducato', 2006, 2013, 'Fiat-Ducato', 'Abajo a la izquierda del tablero, detrás de la tapa de fusibles (con tornillos)'], ['fiat ducato', 2014, 0, 'Fiat-ducato-3', 'A la izquierda del volante, detrás de una tapa con dos tornillos'], ['fiat doblo', 2000, 2010, 'Fiat-Doblo', 'Abajo a la izquierda, cerca de las bisagras de la puerta'], ['fiat 500', 2007, 0, 'Fiat-500', 'Abajo a la izquierda del volante, detrás de una tapa'],
  ['chevrolet aveo', 2002, 2011, 'Chevrolet-aveo-1', 'Arriba de los pedales, a la derecha del volante'], ['chevrolet cruze', 2008, 2016, 'Chevrolet-cruze-1', 'Arriba de los pedales, a la izquierda'], ['chevrolet captiva', 2006, 2011, 'Chevrolet-captiva-1', 'Cerca de la palanca del capot'], ['chevrolet spark', 2009, 0, 'Chevrolet-spark-3', 'A la izquierda de los pedales, abajo de la palanca del capot'],
  ['peugeot 206', 1999, 2009, 'Peugeot-206', 'A la izquierda del volante, detrás de la tapa de fusibles'], ['peugeot 207', 2006, 2012, 'Peugeot-207', 'A la izquierda; hay que sacar la tapa que rodea la perilla de altura de luces'], ['peugeot 208', 2012, 2019, 'Peugeot-208', 'Debajo del volante, detrás de una tapa'], ['peugeot 2008', 2013, 2016, 'Peugeot-2008', 'A la izquierda del volante, detrás de la tapa de fusibles'],
  ['peugeot 301', 2012, 0, 'Peugeot-301-1', 'Abajo a la izquierda del volante, detrás de una tapa'], ['peugeot 307', 2001, 2004, 'Peugeot-307-Phase1', 'A la izquierda del volante, detrás de una tapa'], ['peugeot 307', 2006, 2008, 'Peugeot-307-Phase2', 'En la parte baja de la consola central, detrás de una tapa'], ['peugeot 308', 2007, 2013, 'Peugeot-308', 'Cerca de la palanca de cambios, detrás de una tapa'],
  ['peugeot partner', 1996, 2002, 'Peugeot-partner', 'A la izquierda del volante, detrás de una tapa'],
  ['renault clio', 1998, 2012, 'Renault-Clio-2', 'En la consola, detrás del cenicero'], ['renault kangoo', 1997, 2002, 'Renault-kangoo-1-phase1', 'Debajo del volante, detrás de la tapa grande'], ['renault kangoo', 2004, 2007, 'Renault-kangoo', 'A la izquierda del volante, en la fusiblera (tapa con dos tornillos)'],
  ['renault duster', 2010, 2017, 'Renault-duster-1', 'Dentro de la guantera'], ['renault fluence', 2009, 0, 'Renault-fluence-1', 'En la consola central, detrás de una tapa'], ['renault megane', 2002, 2009, 'Renault-Megane-2', 'Al pie de la consola, detrás de la tapa de abajo del lector de tarjeta'], ['renault symbol', 2008, 2013, 'Renault-symbol-2', 'En la consola central'], ['renault captur', 2013, 2017, 'Renault-captur', 'En la consola, cerca de la palanca de cambios'],
  ['renault master', 1997, 2009, 'Renault-master-2', 'Debajo del volante, detrás de la tapa de fusibles (dos tornillos)'], ['renault master', 2010, 2014, 'Renault-master-3', 'A la izquierda del volante, detrás del portaobjetos, junto a los fusibles'],
  ['citroen c3', 2002, 2009, 'Citroen-C3-1', 'A la izquierda del volante, detrás de la tapa de fusibles'], ['citroen c3', 2010, 2016, 'Citroen-C3-2', 'Debajo del volante, detrás de la tapa'], ['citroen c4', 2004, 2010, 'Citroen-C4', 'En la consola, debajo del cenicero'], ['citroen c4-lounge', 2012, 0, 'Citroen-c4-lounge-1', 'Al pie de la consola central'], ['citroen c4-cactus', 2014, 2018, 'Citroen-c4-cactus', 'Debajo del volante, detrás de la tapa grande'],
  ['citroen berlingo', 1996, 2008, 'Citroen-Berlingo', 'Debajo del volante, detrás de la tapa de fusibles'], ['citroen xsara-picasso', 1999, 2008, 'Citroen-Xsara-Picasso', 'Detrás de la tapa de fusibles, abajo del comando de altura de luces'],
  ['honda civic', 1996, 2000, 'Honda-civic-5', 'Arriba de los pedales a la izquierda, junto a la palanca del capot'], ['honda civic', 2001, 2005, 'Honda-civic-6', 'Arriba a la derecha del acelerador'], ['honda civic', 2006, 2011, 'Honda-Civic-7', 'Detrás de los pedales, con una tapa plástica'], ['honda civic', 2012, 2015, 'Honda-civic-9', 'En la fusiblera, debajo del volante'], ['honda civic', 2017, 0, 'Honda-civic-10', 'Arriba a la izquierda de los pedales'],
  ['honda cr-v', 2006, 2011, 'Honda-cr-v-3', 'Arriba del acelerador'], ['honda cr-v', 2012, 2017, 'Honda-cr-v-4', 'Arriba del acelerador, contra la consola'], ['honda hr-v', 2014, 2018, 'Honda-hr-v-2-1', 'Arriba del acelerador'], ['honda fit', 2007, 2014, 'Honda-jazz-2', 'A la derecha del volante, arriba de los pedales'],
];
export function fichaObd(v) {
  const c = reconocer(v), a = Number(c?.anio);
  if (!c || !a) return null;
  const x = OBD.find(([k, d, h]) => k === `${c.marca} ${c.modelo}` && a >= d && a <= (h || 9999));
  return x ? { donde: x[4], url: `https://www.klavkarr.com/location-plug-connector-obd/${x[3]}` } : null;
}

// Manuales que la propia fábrica tiene publicados.
const FORD = 'https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/';
const OFICIALES = [
  ['ford ranger', 2012, 2022, `${FORD}fve_ranger_2019_manual.pdf`, 'Manual de Ford, edición 2019'], ['ford ranger', 2023, 0, `${FORD}Ranger_2025_chile.pdf`, 'Manual de Ford, edición 2025'],
  ['volkswagen amarok', 2017, 2020, 'https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-amarok/Amarok%20MY%202018.pdf', 'Manual de Volkswagen, edición 2018, en portugués'],
];

const google = (t, extra = '') => `https://www.google.com/search?q=${encodeURIComponent(t)}${extra}`;
const nombre = v => [v?.make, v?.model, v?.year].map(x => String(x || '').trim()).filter(Boolean).join(' ');

export function fuentesDe(v) {
  const c = reconocer(v), n = nombre(v), a = Number(c?.anio);
  if (!n) return [];
  const base = c && `https://www.opinautos.com/ar/${c.marca}/${c.modelo}`, anio = c?.anio ? `/${c.anio}` : '';
  return [
    ...(c ? [
      { id: 'fusibles', titulo: 'Fusibles y relés', sitio: 'Opinautos', url: `${base}/info/fusibles${anio}` },
      { id: 'fallas', titulo: 'Fallas que cuentan los dueños', sitio: 'Opinautos', url: `${base}/defectos` },
      ...OFICIALES.filter(([k, d, h]) => a && k === `${c.marca} ${c.modelo}` && a >= d && a <= (h || 9999)).map(o => ({ id: 'oficial', titulo: 'Manual oficial', sitio: o[4], url: o[3] })),
      { id: 'manual', titulo: 'Manual del usuario', sitio: 'Opinautos', url: `${base}/info/manuales${anio}` },
    ] : [{ id: 'fusibles', titulo: 'Fusibles y relés', sitio: 'Google', url: google(`diagrama fusibles ${n}`, '&udm=2') }]),
    { id: 'diagramas', titulo: 'Diagramas eléctricos', sitio: 'Imágenes de Google', url: google(`diagrama eléctrico ${n}`, '&udm=2') },
  ];
}

const TEMA = { arranque: 'arranque', recalienta: 'radiador', frenos: 'frenos', vibra: 'vibraciones', ruido: 'ruido', potencia: 'fuerza-y-aceleracion', ralenti: 'se-apaga', humo: 'humo', embrague: 'embrague', direccion: 'direccion', consumo: 'combustible', bateria: 'sistema-electrico' };
export const casosSintoma = (id, titulo, v) => {
  const c = reconocer(v);
  return c && TEMA[id] ? `https://www.opinautos.com/ar/${c.marca}/${c.modelo}/defectos/${TEMA[id]}` : nombre(v) ? google(`${nombre(v)} ${titulo.toLowerCase()} solución`) : '';
};
export const videos = (...t) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t.filter(Boolean).join(' '))}`;
export const imagenes = (...t) => google(t.filter(Boolean).join(' '), '&udm=2');
