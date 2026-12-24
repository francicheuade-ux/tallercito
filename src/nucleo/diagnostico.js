// Códigos de falla OBD-II. Los genéricos significan lo mismo en todas las marcas; los propios
// de cada fabricante no se inventan: se explica qué zona del auto señalan.
import { aFecha } from './reglas';

const LISTA = `
P0010 Variador del árbol de admisión, banco 1: circuito|vvt
P0011 Árbol de admisión adelantado de más, banco 1|vvt
P0012 Árbol de admisión atrasado de más, banco 1|vvt
P0013 Variador del árbol de escape, banco 1: circuito|vvt
P0014 Árbol de escape adelantado de más, banco 1|vvt
P0015 Árbol de escape atrasado de más, banco 1|vvt
P0016 Cigüeñal y árbol de levas fuera de punto, banco 1 sensor A|punto
P0017 Cigüeñal y árbol de levas fuera de punto, banco 1 sensor B|punto
P0018 Cigüeñal y árbol de levas fuera de punto, banco 2 sensor A|punto
P0019 Cigüeñal y árbol de levas fuera de punto, banco 2 sensor B|punto
P0020 Variador del árbol de admisión, banco 2: circuito|vvt
P0021 Árbol de admisión adelantado de más, banco 2|vvt
P0022 Árbol de admisión atrasado de más, banco 2|vvt
P0030 Calefactor de la sonda lambda, banco 1 sensor 1: circuito|calefactor
P0031 Calefactor de la sonda lambda, banco 1 sensor 1: señal baja|calefactor
P0032 Calefactor de la sonda lambda, banco 1 sensor 1: señal alta|calefactor
P0036 Calefactor de la sonda lambda, banco 1 sensor 2: circuito|calefactor
P0037 Calefactor de la sonda lambda, banco 1 sensor 2: señal baja|calefactor
P0038 Calefactor de la sonda lambda, banco 1 sensor 2: señal alta|calefactor
P0050 Calefactor de la sonda lambda, banco 2 sensor 1: circuito|calefactor
P0051 Calefactor de la sonda lambda, banco 2 sensor 1: señal baja|calefactor
P0052 Calefactor de la sonda lambda, banco 2 sensor 1: señal alta|calefactor
P0056 Calefactor de la sonda lambda, banco 2 sensor 2: circuito|calefactor
P0057 Calefactor de la sonda lambda, banco 2 sensor 2: señal baja|calefactor
P0058 Calefactor de la sonda lambda, banco 2 sensor 2: señal alta|calefactor
P0087 Presión de combustible demasiado baja en el riel|riel
P0088 Presión de combustible demasiado alta en el riel|riel
P0089 Regulador de presión de combustible: rendimiento|riel
P0090 Regulador de presión de combustible: circuito|riel
P0091 Regulador de presión de combustible: señal baja|riel
P0092 Regulador de presión de combustible: señal alta|riel
P0093 Pérdida grande en el sistema de combustible|riel
P0100 Caudalímetro (MAF): circuito|maf
P0101 Caudalímetro (MAF): lectura fuera de rango|maf
P0102 Caudalímetro (MAF): señal baja|maf
P0103 Caudalímetro (MAF): señal alta|maf
P0104 Caudalímetro (MAF): falla intermitente|maf
P0105 Presión de admisión (MAP): circuito|map
P0106 Presión de admisión (MAP): lectura fuera de rango|map
P0107 Presión de admisión (MAP): señal baja|map
P0108 Presión de admisión (MAP): señal alta|map
P0109 Presión de admisión (MAP): falla intermitente|map
P0110 Temperatura del aire de admisión: circuito|temp
P0111 Temperatura del aire de admisión: lectura fuera de rango|temp
P0112 Temperatura del aire de admisión: señal baja|temp
P0113 Temperatura del aire de admisión: señal alta|temp
P0114 Temperatura del aire de admisión: falla intermitente|temp
P0115 Temperatura del refrigerante: circuito|temp
P0116 Temperatura del refrigerante: lectura fuera de rango|temp
P0117 Temperatura del refrigerante: señal baja|temp
P0118 Temperatura del refrigerante: señal alta|temp
P0119 Temperatura del refrigerante: falla intermitente|temp
P0120 Posición de mariposa, sensor A: circuito|mariposa
P0121 Posición de mariposa, sensor A: lectura fuera de rango|mariposa
P0122 Posición de mariposa, sensor A: señal baja|mariposa
P0123 Posición de mariposa, sensor A: señal alta|mariposa
P0124 Posición de mariposa, sensor A: falla intermitente|mariposa
P0125 El motor no llega a la temperatura para regular la mezcla|termostato
P0128 El refrigerante no llega a la temperatura del termostato|termostato
P0130 Sonda lambda, banco 1 sensor 1: circuito|lambda
P0131 Sonda lambda, banco 1 sensor 1: señal baja|lambda
P0132 Sonda lambda, banco 1 sensor 1: señal alta|lambda
P0133 Sonda lambda, banco 1 sensor 1: respuesta lenta|lambda
P0134 Sonda lambda, banco 1 sensor 1: sin actividad|lambda
P0135 Sonda lambda, banco 1 sensor 1: calefactor|calefactor
P0136 Sonda lambda, banco 1 sensor 2: circuito|lambda
P0137 Sonda lambda, banco 1 sensor 2: señal baja|lambda
P0138 Sonda lambda, banco 1 sensor 2: señal alta|lambda
P0139 Sonda lambda, banco 1 sensor 2: respuesta lenta|lambda
P0140 Sonda lambda, banco 1 sensor 2: sin actividad|lambda
P0141 Sonda lambda, banco 1 sensor 2: calefactor|calefactor
P0150 Sonda lambda, banco 2 sensor 1: circuito|lambda
P0151 Sonda lambda, banco 2 sensor 1: señal baja|lambda
P0152 Sonda lambda, banco 2 sensor 1: señal alta|lambda
P0153 Sonda lambda, banco 2 sensor 1: respuesta lenta|lambda
P0154 Sonda lambda, banco 2 sensor 1: sin actividad|lambda
P0155 Sonda lambda, banco 2 sensor 1: calefactor|calefactor
P0156 Sonda lambda, banco 2 sensor 2: circuito|lambda
P0157 Sonda lambda, banco 2 sensor 2: señal baja|lambda
P0158 Sonda lambda, banco 2 sensor 2: señal alta|lambda
P0159 Sonda lambda, banco 2 sensor 2: respuesta lenta|lambda
P0160 Sonda lambda, banco 2 sensor 2: sin actividad|lambda
P0161 Sonda lambda, banco 2 sensor 2: calefactor|calefactor
P0170 Ajuste de mezcla, banco 1|pobre
P0171 Mezcla pobre, banco 1|pobre
P0172 Mezcla rica, banco 1|rica
P0173 Ajuste de mezcla, banco 2|pobre
P0174 Mezcla pobre, banco 2|pobre
P0175 Mezcla rica, banco 2|rica
P0180 Temperatura del combustible, sensor A: circuito|temp
P0181 Temperatura del combustible, sensor A: lectura fuera de rango|temp
P0182 Temperatura del combustible, sensor A: señal baja|temp
P0183 Temperatura del combustible, sensor A: señal alta|temp
P0190 Sensor de presión del riel: circuito|riel
P0191 Sensor de presión del riel: lectura fuera de rango|riel
P0192 Sensor de presión del riel: señal baja|riel
P0193 Sensor de presión del riel: señal alta|riel
P0194 Sensor de presión del riel: falla intermitente|riel
P0200 Inyectores: circuito|inyector
P0217 Motor recalentado|recalienta
P0220 Posición de mariposa o pedal, sensor B: circuito|mariposa
P0221 Posición de mariposa o pedal, sensor B: lectura fuera de rango|mariposa
P0222 Posición de mariposa o pedal, sensor B: señal baja|mariposa
P0223 Posición de mariposa o pedal, sensor B: señal alta|mariposa
P0230 Bomba de combustible: circuito primario|bomba
P0231 Bomba de combustible: circuito secundario con señal baja|bomba
P0232 Bomba de combustible: circuito secundario con señal alta|bomba
P0234 Turbo con exceso de presión|turbo
P0235 Sensor de presión del turbo A: circuito|turbo
P0236 Sensor de presión del turbo A: lectura fuera de rango|turbo
P0237 Sensor de presión del turbo A: señal baja|turbo
P0238 Sensor de presión del turbo A: señal alta|turbo
P0243 Válvula de control del turbo A: circuito|turbo
P0244 Válvula de control del turbo A: rendimiento|turbo
P0245 Válvula de control del turbo A: señal baja|turbo
P0246 Válvula de control del turbo A: señal alta|turbo
P0299 Turbo con poca presión|turbo
P0300 Fallas de encendido en varios cilindros|encendido
P0313 Fallas de encendido con poco combustible|encendido
P0315 Variación del cigüeñal sin aprender|giro
P0320 Señal de régimen del encendido: circuito|giro
P0325 Sensor de detonación 1: circuito|detonacion
P0326 Sensor de detonación 1: lectura fuera de rango|detonacion
P0327 Sensor de detonación 1: señal baja|detonacion
P0328 Sensor de detonación 1: señal alta|detonacion
P0330 Sensor de detonación 2: circuito|detonacion
P0335 Sensor de cigüeñal (CKP): circuito|giro
P0336 Sensor de cigüeñal (CKP): lectura fuera de rango|giro
P0337 Sensor de cigüeñal (CKP): señal baja|giro
P0338 Sensor de cigüeñal (CKP): señal alta|giro
P0339 Sensor de cigüeñal (CKP): falla intermitente|giro
P0340 Sensor de árbol de levas (CMP), banco 1: circuito|giro
P0341 Sensor de árbol de levas (CMP), banco 1: lectura fuera de rango|giro
P0342 Sensor de árbol de levas (CMP), banco 1: señal baja|giro
P0343 Sensor de árbol de levas (CMP), banco 1: señal alta|giro
P0344 Sensor de árbol de levas (CMP), banco 1: falla intermitente|giro
P0345 Sensor de árbol de levas (CMP), banco 2: circuito|giro
P0365 Sensor de árbol de levas B, banco 1: circuito|giro
P0380 Bujías de precalentamiento: circuito|precalentamiento
P0381 Testigo de precalentamiento: circuito|precalentamiento
P0400 EGR: caudal|egr
P0401 EGR: caudal insuficiente|egr
P0402 EGR: caudal excesivo|egr
P0403 EGR: circuito de control|egr
P0404 EGR: rendimiento del control|egr
P0405 EGR, sensor A: señal baja|egr
P0406 EGR, sensor A: señal alta|egr
P0410 Inyección de aire secundario|aire2
P0411 Inyección de aire secundario: caudal incorrecto|aire2
P0420 Catalizador con baja eficiencia, banco 1|cata
P0421 Catalizador con baja eficiencia al calentar, banco 1|cata
P0430 Catalizador con baja eficiencia, banco 2|cata
P0440 Sistema de vapores de nafta (EVAP)|evap
P0441 EVAP: caudal de purga incorrecto|evap
P0442 EVAP: pérdida chica|evap
P0443 EVAP, válvula de purga: circuito|evap
P0444 EVAP, válvula de purga: circuito abierto|evap
P0445 EVAP, válvula de purga: en corto|evap
P0446 EVAP, control de venteo: circuito|evap
P0450 EVAP, sensor de presión: circuito|evap
P0451 EVAP, sensor de presión: lectura fuera de rango|evap
P0452 EVAP, sensor de presión: señal baja|evap
P0453 EVAP, sensor de presión: señal alta|evap
P0455 EVAP: pérdida grande|evap
P0456 EVAP: pérdida muy chica|evap
P0457 EVAP: pérdida, tapa de combustible floja|evap
P0460 Nivel de combustible, sensor A: circuito|nivel
P0461 Nivel de combustible, sensor A: lectura fuera de rango|nivel
P0462 Nivel de combustible, sensor A: señal baja|nivel
P0463 Nivel de combustible, sensor A: señal alta|nivel
P0464 Nivel de combustible, sensor A: falla intermitente|nivel
P0470 Sensor de presión de escape: circuito|dpf
P0480 Electroventilador 1: circuito de control|ventilador
P0481 Electroventilador 2: circuito de control|ventilador
P0482 Electroventilador 3: circuito de control|ventilador
P0500 Sensor de velocidad del vehículo|rueda
P0501 Sensor de velocidad del vehículo: lectura fuera de rango|rueda
P0502 Sensor de velocidad del vehículo: señal baja|rueda
P0503 Sensor de velocidad del vehículo: intermitente o alta|rueda
P0504 Interruptores de freno A y B no coinciden|freno
P0505 Control de marcha lenta|ralenti
P0506 Marcha lenta por debajo de lo esperado|ralenti
P0507 Marcha lenta por encima de lo esperado|ralenti
P0513 Llave incorrecta para el inmovilizador|inmo
P0520 Presión de aceite, sensor: circuito|aceite
P0521 Presión de aceite, sensor: lectura fuera de rango|aceite
P0522 Presión de aceite, sensor: señal baja|aceite
P0523 Presión de aceite, sensor: señal alta|aceite
P0524 Presión de aceite demasiado baja|aceite
P0530 Presión del aire acondicionado, sensor: circuito|ac
P0531 Presión del aire acondicionado, sensor: lectura fuera de rango|ac
P0532 Presión del aire acondicionado, sensor: señal baja|ac
P0533 Presión del aire acondicionado, sensor: señal alta|ac
P0544 Temperatura de gases de escape, banco 1 sensor 1: circuito|temp
P0545 Temperatura de gases de escape, banco 1 sensor 1: señal baja|temp
P0546 Temperatura de gases de escape, banco 1 sensor 1: señal alta|temp
P0560 Tensión del sistema|carga
P0561 Tensión del sistema inestable|carga
P0562 Tensión del sistema baja|carga
P0563 Tensión del sistema alta|carga
P0571 Interruptor de freno A: circuito|freno
P0600 Comunicación interna de la computadora|ecu
P0601 Computadora de motor: error de memoria|ecu
P0602 Computadora de motor: falta programación|ecu
P0603 Computadora de motor: memoria de aprendizaje|ecu
P0604 Computadora de motor: memoria RAM|ecu
P0605 Computadora de motor: memoria ROM|ecu
P0606 Computadora de motor: procesador|ecu
P0607 Módulo de control: rendimiento|ecu
P0615 Relé de arranque: circuito|arranque
P0616 Relé de arranque: señal baja|arranque
P0617 Relé de arranque: señal alta|arranque
P0620 Control del alternador: circuito|carga
P0621 Testigo de carga (L): circuito|carga
P0622 Campo del alternador (F): circuito|carga
P0627 Control de la bomba de combustible A: circuito abierto|bomba
P0628 Control de la bomba de combustible A: señal baja|bomba
P0629 Control de la bomba de combustible A: señal alta|bomba
P0633 Llave sin programar en la computadora|inmo
P0638 Actuador de mariposa, banco 1: rendimiento|mariposa
P0641 Referencia de 5 V, circuito A: abierto|ref5
P0642 Referencia de 5 V, circuito A: tensión baja|ref5
P0643 Referencia de 5 V, circuito A: tensión alta|ref5
P0645 Relé del aire acondicionado: circuito|ac
P0650 Testigo de falla (Check Engine): circuito|ecu
P0651 Referencia de 5 V, circuito B: abierto|ref5
P0670 Módulo de bujías de precalentamiento: circuito|precalentamiento
P0685 Relé principal de la computadora: circuito|bomba
P0700 La caja automática registró una falla propia|caja
P0705 Sensor de posición de la palanca: circuito|caja
P0706 Sensor de posición de la palanca: lectura fuera de rango|caja
P0710 Temperatura del aceite de caja, sensor A: circuito|caja
P0711 Temperatura del aceite de caja, sensor A: lectura fuera de rango|caja
P0712 Temperatura del aceite de caja, sensor A: señal baja|caja
P0713 Temperatura del aceite de caja, sensor A: señal alta|caja
P0715 Sensor de velocidad de entrada de caja: circuito|caja
P0716 Sensor de velocidad de entrada de caja: lectura fuera de rango|caja
P0717 Sensor de velocidad de entrada de caja: sin señal|caja
P0720 Sensor de velocidad de salida de caja: circuito|caja
P0721 Sensor de velocidad de salida de caja: lectura fuera de rango|caja
P0722 Sensor de velocidad de salida de caja: sin señal|caja
P0730 Relación de marcha incorrecta|caja
P0731 Relación incorrecta en 1.ª|caja
P0732 Relación incorrecta en 2.ª|caja
P0733 Relación incorrecta en 3.ª|caja
P0734 Relación incorrecta en 4.ª|caja
P0735 Relación incorrecta en 5.ª|caja
P0736 Relación incorrecta en marcha atrás|caja
P0740 Embrague del convertidor: circuito|caja
P0741 Embrague del convertidor: no acopla|caja
P0742 Embrague del convertidor: trabado acoplado|caja
P0750 Solenoide de cambios A|caja
P0755 Solenoide de cambios B|caja
P0760 Solenoide de cambios C|caja
P0765 Solenoide de cambios D|caja
P0770 Solenoide de cambios E|caja
P2002 Filtro de partículas con baja eficiencia, banco 1|dpf
P2096 Mezcla pobre después del catalizador, banco 1|pobre
P2097 Mezcla rica después del catalizador, banco 1|rica
P2100 Motor de la mariposa: circuito abierto|mariposa
P2101 Motor de la mariposa: rendimiento|mariposa
P2106 Potencia limitada por falla de mariposa|mariposa
P2111 Mariposa trabada abierta|mariposa
P2112 Mariposa trabada cerrada|mariposa
P2119 Cuerpo de mariposa: rendimiento|mariposa
P2122 Pedal del acelerador, sensor D: señal baja|pedal
P2123 Pedal del acelerador, sensor D: señal alta|pedal
P2127 Pedal del acelerador, sensor E: señal baja|pedal
P2128 Pedal del acelerador, sensor E: señal alta|pedal
P2135 Los sensores A y B de mariposa no coinciden|mariposa
P2138 Los sensores D y E del pedal no coinciden|pedal
P2177 Mezcla pobre fuera de marcha lenta, banco 1|pobre
P2178 Mezcla rica fuera de marcha lenta, banco 1|rica
P2187 Mezcla pobre en marcha lenta, banco 1|pobre
P2188 Mezcla rica en marcha lenta, banco 1|rica
P2195 Sonda lambda trabada en pobre, banco 1 sensor 1|lambda
P2196 Sonda lambda trabada en rica, banco 1 sensor 1|lambda
P2263 Presión del turbo: rendimiento|turbo
P2270 Sonda lambda trabada en pobre, banco 1 sensor 2|lambda
P2271 Sonda lambda trabada en rica, banco 1 sensor 2|lambda
P2279 Entrada de aire en la admisión|pobre
P242F Filtro de partículas tapado con ceniza|dpf
P2452 Presión diferencial del filtro de partículas: circuito|dpf
P2453 Presión diferencial del filtro de partículas: lectura fuera de rango|dpf
P2454 Presión diferencial del filtro de partículas: señal baja|dpf
P2455 Presión diferencial del filtro de partículas: señal alta|dpf
P2463 Filtro de partículas con demasiado hollín|dpf
P2562 Posición del turbo, sensor: circuito|turbo
P2563 Posición del turbo, sensor: lectura fuera de rango|turbo
C0035 Sensor de rueda delantera izquierda|rueda
C0040 Sensor de rueda delantera derecha|rueda
C0045 Sensor de rueda trasera izquierda|rueda
C0050 Sensor de rueda trasera derecha|rueda
U0001 Red CAN de alta velocidad|red
U0073 Red de comunicación A cortada|red
U0100 Sin comunicación con la computadora de motor|red
U0101 Sin comunicación con la caja|red
U0121 Sin comunicación con el ABS|red
U0131 Sin comunicación con la dirección asistida|red
U0140 Sin comunicación con el módulo de carrocería|red
U0151 Sin comunicación con el airbag|red
U0155 Sin comunicación con el tablero|red`;

// Qué mirar, de lo más simple y barato a lo más caro. "e" es el esquema que ayuda.
const QUE_MIRAR = {
  vvt: { m: ['Nivel, estado y tipo de aceite', 'Electroválvula del variador: filtro tapado o trabada', 'Ficha y cable de la electroválvula', 'Distribución estirada o fuera de punto', 'Variador gastado'] },
  punto: { m: ['Si se tocó la distribución hace poco, controlar el punto', 'Cadena o correa estirada, tensor', 'Fichas de los sensores de cigüeñal y de levas', 'Rueda fónica dañada o corrida', 'Variador trabado'], e: 'sensor' },
  calefactor: { m: ['Fusible de las sondas', 'Alimentación de 12 V en la ficha con contacto', 'Resistencia del calefactor de la sonda', 'Cable tocando el escape', 'Sonda'], e: 'lambda' },
  riel: { m: ['Filtro de combustible', 'Presión y caudal de la bomba', 'Entrada de aire o pérdidas en cañerías', 'Ficha del sensor y del regulador', 'Retorno de inyectores en diésel', 'Regulador o bomba de alta'], e: 'sensor', ojo: 'En common rail la presión puede superar los 1000 bar: nunca aflojes un caño con el motor en marcha.' },
  maf: { m: ['Filtro de aire y su caja', 'Mangueras flojas o rotas después del caudalímetro', 'Ficha: alimentación, masa y señal', 'Limpiar el sensor con limpiador específico', 'Reemplazar el caudalímetro'], e: 'sensor' },
  map: { m: ['Manguera de vacío o toma tapada', 'Ficha: 5 V, masa y señal', 'Con contacto y motor parado, comparar con la presión atmosférica', 'Entradas de aire', 'Reemplazar el sensor'], e: 'sensor' },
  temp: { m: ['Comparar la lectura en frío con la temperatura ambiente', 'Ficha sulfatada o cable cortado', 'Desenchufar el sensor: la lectura tiene que cambiar', 'Resistencia del sensor en frío y en caliente', 'Reemplazar el sensor'] },
  mariposa: { m: ['Limpiar el cuerpo de mariposa', 'Ficha: 5 V, masa y las señales', 'Hacer el aprendizaje de mariposa', 'Que no haya nada trabando el giro', 'Cuerpo de mariposa'], e: 'sensor' },
  pedal: { m: ['Ficha del pedal', '5 V y masas en la ficha', 'Ver con el escáner que las dos señales suban parejas', 'Cableado hasta la computadora', 'Reemplazar el pedal'], e: 'sensor' },
  termostato: { m: ['Nivel de refrigerante', 'Termostato trabado abierto', 'Electroventilador siempre prendido', 'Sensor de temperatura'] },
  lambda: { m: ['Pérdidas en el escape antes de la sonda', 'Ficha y cables cerca del escape', 'Ver la señal con el motor caliente', 'Mezcla rica o pobre por otra causa', 'Reemplazar la sonda'], e: 'lambda' },
  pobre: { m: ['Entradas de aire: mangueras, junta de admisión, vapores de aceite', 'Caudalímetro sucio', 'Presión de combustible y filtro', 'Inyectores tapados', 'Pérdida en el escape antes de la sonda'], e: 'lambda' },
  rica: { m: ['Filtro de aire tapado', 'Presión de combustible alta', 'Inyector que gotea', 'Válvula de purga trabada abierta', 'Caudalímetro o sensor de temperatura con lectura falsa'], e: 'lambda' },
  inyector: { m: ['Ficha del inyector', 'Alimentación en la ficha con contacto', 'Comparar la resistencia con otro inyector', 'Pulso de la computadora', 'Cableado hasta la computadora', 'Reemplazar el inyector'], ojo: 'En diésel common rail e inyección directa hay tensión peligrosa en los inyectores: no los pruebes con el motor en marcha.' },
  recalienta: { m: ['Nivel y pérdidas de refrigerante', 'Electroventilador, relé y fusible', 'Termostato', 'Radiador tapado', 'Bomba de agua', 'Junta de tapa de cilindros'], e: 'rele', ojo: 'No abras el circuito en caliente.' },
  bomba: { m: ['Fusible y relé', 'Tensión y masa en la ficha de la bomba', 'Corte de combustible por choque, si tiene', 'Cableado hasta la computadora', 'Bomba'], e: 'rele' },
  turbo: { m: ['Mangueras y abrazaderas entre turbo, intercooler y admisión', 'Mangueras de vacío y electroválvula', 'Filtro de aire', 'Que la varilla o la geometría se mueva libre', 'Sensor de presión', 'Juego del eje del turbo'], e: 'sensor' },
  encendido: { m: ['Bujías', 'Cambiar la bobina de cilindro y ver si la falla se muda', 'Cables y fichas de bobina', 'Inyector de ese cilindro', 'Entradas de aire', 'Compresión'], ojo: 'Si el testigo de falla parpadea, no conviene seguir andando: se puede quemar el catalizador.' },
  bobina: { m: ['Ficha de la bobina', 'Alimentación con contacto y masa', 'Cambiar la bobina de cilindro y ver si la falla se muda', 'Cableado hasta la computadora', 'Bobina'] },
  detonacion: { m: ['Ficha y cable del sensor', 'Torque del tornillo del sensor', 'Combustible de mala calidad', 'Ruidos mecánicos del motor', 'Sensor'] },
  giro: { m: ['Ficha y cable del sensor', 'Distancia del sensor a la rueda y limaduras pegadas', 'Rueda fónica golpeada', 'Alimentación y señal con osciloscopio', 'Reemplazar el sensor'], e: 'sensor' },
  precalentamiento: { m: ['Fusible y relé o módulo', 'Tensión en las bujías al dar contacto', 'Resistencia de cada bujía', 'Cableado', 'Módulo de precalentamiento'], e: 'rele' },
  egr: { m: ['Válvula y conductos con carbón', 'Ficha de la válvula', 'Mangueras de vacío, si es neumática', 'Moverla con el escáner', 'Reemplazar la válvula'] },
  aire2: { m: ['Fusible y relé de la bomba de aire', 'Mangueras', 'Válvula de paso', 'Bomba de aire'], e: 'rele' },
  cata: { m: ['Resolver primero fallas de encendido o de mezcla', 'Pérdidas en el escape', 'Comparar las señales de las dos sondas', 'Sonda después del catalizador', 'Catalizador'], e: 'lambda' },
  evap: { m: ['Tapa del tanque', 'Mangueras del sistema', 'Válvula de purga: no tiene que pasar aire sin alimentación', 'Cánister', 'Prueba de humo'] },
  nivel: { m: ['Ficha en la tapa del aforador', 'Masa del aforador', 'Flotante trabado', 'Resistencia del aforador de vacío a lleno'] },
  dpf: { m: ['Mangueras del sensor de presión diferencial', 'Sensor de presión diferencial', 'Por qué no regenera: EGR, turbo, inyectores, recorridos cortos', 'Regenerar con el escáner', 'Limpiar o reemplazar el filtro'], e: 'sensor', ojo: 'Al regenerar, el escape se pone muy caliente: afuera y lejos de cualquier cosa que prenda.' },
  ventilador: { m: ['Fusible y relé', 'Alimentar el ventilador directo', 'Resistencia o módulo de velocidades', 'Cableado'], e: 'rele' },
  rueda: { m: ['Ficha y cable del sensor', 'Limaduras o suciedad en el sensor', 'Corona dentada o rodamiento con imán', 'Juego en la maza', 'Reemplazar el sensor'], e: 'sensor' },
  freno: { m: ['Luces de freno: que prendan y se apaguen', 'Regulación del interruptor del pedal', 'Fusible', 'Ficha', 'Interruptor'] },
  ralenti: { m: ['Limpiar mariposa y paso de aire', 'Entradas de aire', 'Hacer el aprendizaje de marcha lenta', 'Válvula de marcha lenta, si tiene', 'Válvula de purga'] },
  inmo: { m: ['Probar con otra llave', 'Alejar otras llaves con chip', 'Antena del tambor y su ficha', 'Tensión de batería', 'Programar la llave'] },
  aceite: { m: ['Nivel y estado del aceite', 'Medir la presión con manómetro', 'Ficha y sensor', 'Filtro de aceite', 'Bomba o cojinetes'], ojo: 'Si la presión es baja de verdad, no sigas usando el motor.' },
  ac: { m: ['Carga de gas', 'Ficha del sensor de presión', 'Relé y fusible', 'Electroventilador', 'Sensor'], e: 'rele' },
  carga: { m: ['Bornes y masas', 'Estado de la batería', 'Tensión de carga en marcha', 'Correa del alternador', 'Alternador o regulador'], e: 'carga' },
  arranque: { m: ['Batería y bornes', 'Relé y fusible', 'Interruptor de embrague o de posición de palanca', 'Señal en el solenoide', 'Burro de arranque'], e: 'carga' },
  ecu: { m: ['Batería y tensión de carga', 'Alimentaciones y masas de la computadora', 'Agua o sulfato en la ficha', 'Borrar y ver si vuelve', 'Reprogramar o reparar la computadora'] },
  ref5: { m: ['Desenchufar de a uno los sensores de 5 V hasta que vuelva la tensión', 'Cables pelados o en corto', 'Agua en alguna ficha', 'Computadora'], e: 'sensor' },
  caja: { m: ['Nivel y estado del aceite de caja', 'Leer los códigos propios de la caja', 'Ficha de la caja, con aceite o agua', 'Cableado y sensores', 'Solenoides o cuerpo de válvulas'] },
  red: { m: ['Batería y fusibles del módulo que no responde', 'Medir la red en el conector OBD', 'Alimentación y masa del módulo', 'Desenchufar módulos de a uno', 'Cables de red en puertas y zonas con agua'], e: 'can' },
};

const CODIGOS = new Map(LISTA.trim().split('\n').map(l => { const [t, g] = l.split('|'); return [t.slice(0, 5), { titulo: t.slice(6), grupo: g }]; }));
const cod = n => `P${String(n).padStart(4, '0')}`;
for (let c = 1; c <= 12; c++) {
  CODIGOS.set(cod(200 + c), { titulo: `Inyector del cilindro ${c}: circuito`, grupo: 'inyector' });
  CODIGOS.set(cod(300 + c), { titulo: `Fallas de encendido en el cilindro ${c}`, grupo: 'encendido' });
  CODIGOS.set(cod(350 + c), { titulo: `Bobina ${c}: circuito primario o secundario`, grupo: 'bobina' });
  CODIGOS.set(cod(258 + c * 3), { titulo: `Inyector del cilindro ${c}: señal baja`, grupo: 'inyector' });
  CODIGOS.set(cod(259 + c * 3), { titulo: `Inyector del cilindro ${c}: señal alta`, grupo: 'inyector' });
  CODIGOS.set(cod(260 + c * 3), { titulo: `Cilindro ${c}: aporta distinto que los demás`, grupo: 'inyector' });
  if (c <= 8) CODIGOS.set(cod(670 + c), { titulo: `Bujía de precalentamiento del cilindro ${c}: circuito`, grupo: 'precalentamiento' });
}

export const leerCodigo = t => { const c = String(t || '').toUpperCase().replace(/[\s-]/g, '').replace(/^([PCBU])O/, '$10'); return /^[PCBU][0-3][0-9A-F]{3}$/.test(c) ? c : ''; };

const LETRA = { P: 'Motor y caja', C: 'Chasis: frenos, dirección y suspensión', B: 'Carrocería: airbag, confort y luces', U: 'Comunicación entre módulos' };
const ZONA = { 0: 'combustible, aire y emisiones', 1: 'combustible y aire', 2: 'combustible y aire, inyectores', 3: 'encendido', 4: 'emisiones', 5: 'velocidad, marcha lenta y entradas auxiliares', 6: 'computadora y sus salidas', 7: 'caja', 8: 'caja', 9: 'caja' };
const deMarca = c => (c[0] === 'P' ? c[1] === '1' || (c[1] === '3' && /[0-3]/.test(c[2])) : /[12]/.test(c[1]));

export function explicar(codigo) {
  const k = CODIGOS.get(codigo);
  if (k) return { codigo, conocido: true, titulo: k.titulo, zona: LETRA[codigo[0]], grupo: k.grupo, ...QUE_MIRAR[k.grupo] };
  const zona = codigo[0] === 'P' && /[01]/.test(codigo[1]) && ZONA[codigo[2]] ? `${LETRA.P}: ${ZONA[codigo[2]]}` : LETRA[codigo[0]];
  return { codigo, conocido: false, marca: deMarca(codigo), titulo: deMarca(codigo) ? 'Código propio de la marca' : 'Código genérico que no está en la lista', zona, m: [] };
}

const llano = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function buscarCodigos(q) {
  const exacto = leerCodigo(q), p = llano(q).split(/\s+/).filter(Boolean);
  if (exacto) return [explicar(exacto)];
  return [...CODIGOS].filter(([c, k]) => { const t = llano(`${c} ${k.titulo}`); return p.every(x => t.includes(x)); }).sort((a, b) => a[0].localeCompare(b[0])).map(([c]) => explicar(c));
}

// Lo que el propio taller ya resolvió con ese código, lo más nuevo primero.
export const casosDe = (codigo, repairs, menos) => repairs.filter(r => r.id !== menos && (r.fallas || []).some(f => f.codigo === codigo))
  .map(r => ({ r, solucion: r.fallas.find(f => f.codigo === codigo).solucion || '' }))
  .sort((a, b) => !!b.solucion - !!a.solucion || aFecha(b.r.date) - aFecha(a.r.date));

const palabra = t => llano(t || '').trim();
export const diagramasPara = (diagramas, v) => (!v ? [] : diagramas.filter(d => palabra(d.marca) === palabra(v.make) && (!palabra(d.modelo) || palabra(v.model).includes(palabra(d.modelo)))));
export const buscarEnWeb = (...t) => `https://www.google.com/search?q=${encodeURIComponent(t.filter(Boolean).join(' '))}`;
