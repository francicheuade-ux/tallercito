// Lo mismo que vio el taller, contado para quien no es mecánico.
import { explicar } from './diagnostico';
import { sintomaDe } from './sintomas';
import { hallazgos, textoHallazgo } from './proceso';
import { formatearPatente } from './reglas';

const SIMPLE = {
  vvt: 'El sistema que ajusta las válvulas del motor no responde como debería.', punto: 'Dos partes del motor que giran juntas perdieron la sincronización.', calefactor: 'Un sensor del escape no llega a su temperatura de trabajo.',
  riel: 'El combustible no llega al motor con la presión correcta.', maf: 'El sensor que mide el aire que entra al motor da un dato incorrecto.', map: 'El sensor de presión de aire del motor da un dato incorrecto.', temp: 'Un sensor de temperatura da un dato incorrecto.',
  mariposa: 'La pieza que regula la entrada de aire al motor no trabaja bien.', pedal: 'El acelerador manda una señal incorrecta.', termostato: 'El motor tarda demasiado en llegar a su temperatura.', lambda: 'Un sensor del escape da un dato incorrecto.',
  pobre: 'Al motor le entra más aire o menos combustible de lo debido.', rica: 'Al motor le entra más combustible o menos aire de lo debido.', inyector: 'Un inyector de combustible no trabaja bien.', recalienta: 'El motor levantó demasiada temperatura.', bomba: 'Hay una falla en la alimentación eléctrica del combustible.',
  turbo: 'El turbo no trabaja con la presión correcta.', encendido: 'Uno o más cilindros no están quemando bien el combustible.', bobina: 'Hay una falla en el encendido de un cilindro.', detonacion: 'El sensor que escucha los golpes del motor da un dato incorrecto.', giro: 'Un sensor que mide el giro del motor falla.',
  precalentamiento: 'El sistema que ayuda a arrancar en frío no trabaja bien.', egr: 'La válvula que recircula gases del escape no trabaja bien.', aire2: 'Falla un sistema que reduce la contaminación al arrancar.', cata: 'El catalizador no está limpiando bien los gases del escape.', evap: 'Hay una pérdida o falla en el sistema de vapores de nafta.',
  nivel: 'El medidor de combustible da un dato incorrecto.', dpf: 'El filtro de partículas del escape necesita atención.', ventilador: 'El ventilador que enfría el motor no trabaja bien.', rueda: 'Un sensor de velocidad da un dato incorrecto.', freno: 'El interruptor del pedal de freno no trabaja bien.', ralenti: 'El motor no se mantiene estable cuando está parado.',
  inmo: 'El sistema antirrobo no reconoce la llave.', aceite: 'Hay un problema con la presión de aceite o con su sensor.', ac: 'Hay una falla en el aire acondicionado.', carga: 'La batería o el sistema que la carga no están bien.', arranque: 'Hay una falla en el circuito de arranque.', ecu: 'La computadora del auto registró un error propio.', ref5: 'Falla la alimentación de varios sensores.',
  caja: 'La caja automática registró una falla.', red: 'Algunas partes electrónicas del auto no se comunican entre sí.',
};
export const paraCliente = codigo => { const k = explicar(codigo); return SIMPLE[k.grupo] || 'La computadora del auto registró una falla.'; };

export const hayInforme = r => !!((r.fallas || []).length || (r.sintomas || []).length || hallazgos(r).length);

export function partesInforme(r) {
  return [
    ['Lo que se revisó', (r.sintomas || []).map(s => `${sintomaDe(s.id)?.titulo || s.id}: ${s.resultado.charAt(0).toLowerCase()}${s.resultado.slice(1)}.`)],
    ['Lo que marcó la computadora del auto', (r.fallas || []).map(f => `${paraCliente(f.codigo)} (${f.codigo})${f.solucion ? ` Causa: ${f.solucion}.` : ''}`)],
    ['Para hacer ya', hallazgos(r).filter(h => h.e === 'urgente').map(h => `${textoHallazgo(h)}.`)],
    ['Para hacer pronto', hallazgos(r).filter(h => h.e !== 'urgente').map(h => `${textoHallazgo(h)}.`)],
    ['Trabajos hechos', (r.tareas || []).filter(t => t.ok).map(t => `${t.t}.`)],
  ].map(([t, l]) => [t, l.map(x => x.replace(/\.\.$/, '.'))]).filter(([, l]) => l.length);
}
export const mensajeInforme = r => [`Hola ${(r.clientName || '').split(' ')[0]}, te paso el diagnóstico de ${r.vehicle || 'tu auto'}${r.plate ? ` (${formatearPatente(r.plate)})` : ''}.`, ...partesInforme(r).map(([t, l]) => `*${t}*\n${l.map(x => `• ${x}`).join('\n')}`), 'Cualquier duda, escribinos.'].join('\n\n');
