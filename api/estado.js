// Le dice a la app qué hay activado, para no mostrar botones que no andan.
import { asistenteActivo, modoFactura, responder } from './_lib/taller.js';

export const GET = () => responder({ asistente: asistenteActivo(), factura: modoFactura() });
