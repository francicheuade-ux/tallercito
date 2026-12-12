/* eslint-disable react-refresh/only-export-components -- proveedor y sus hooks van juntos */
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, writeBatch, runTransaction, serverTimestamp, doc } from 'firebase/firestore';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { db, auth, col, docDe, configRef } from './firebase';
import { totalItems, totalDe, pagadoDe, totalACobrar } from './util';

const Datos = createContext(null);
export const useDatos = () => useContext(Datos);

const COLECCIONES = ['repairs', 'budgets', 'clients', 'vehicles', 'inventory', 'categories', 'stock_history'];

// Usuarios por defecto de la app anterior, solo si en la base no hay ninguno cargado.
// Se reemplaza por ingreso con Google/correo en la etapa de seguridad.
const USUARIOS_INICIALES = [{ id: '1', name: 'Francisco', username: 'francisco', password: 'taller123', role: 'admin' }];

const limpio = obj => JSON.parse(JSON.stringify(obj, (k, v) => (v === undefined ? null : v)));

export function DatosProvider({ children }) {
  const [conectado, setConectado] = useState(false);
  const [datos, setDatos] = useState({ repairs: [], budgets: [], clients: [], vehicles: [], inventory: [], categories: [], stock_history: [] });
  const [config, setConfig] = useState({ tallerConfig: { nombre: 'Mi taller', empresas: [] }, tallerUsers: [] });
  const [cargado, setCargado] = useState({});
  const [usuario, setUsuario] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tm_session')) || null; } catch { return null; }
  });

  useEffect(() => {
    signInAnonymously(auth).catch(console.error);
    return onAuthStateChanged(auth, u => setConectado(!!u));
  }, []);

  useEffect(() => {
    if (!conectado) return;
    const subs = COLECCIONES.map(nombre =>
      onSnapshot(col(nombre), snap => {
        setDatos(d => ({ ...d, [nombre]: snap.docs.map(x => ({ id: x.id, ...x.data() })) }));
        setCargado(c => ({ ...c, [nombre]: true }));
      }, console.error));
    subs.push(onSnapshot(configRef, snap => {
      if (snap.exists()) setConfig(c => ({ ...c, ...snap.data() }));
      setCargado(c => ({ ...c, config: true }));
    }, () => setCargado(c => ({ ...c, config: true }))));
    return () => subs.forEach(u => u());
  }, [conectado]);

  const listo = conectado && cargado.config && cargado.repairs;
  const quien = usuario?.name || '';

  const ingresar = useCallback((nombreUsuario, clave, recordar) => {
    const lista = config.tallerUsers?.length ? config.tallerUsers : USUARIOS_INICIALES;
    const u = lista.find(x => x.username?.toLowerCase() === nombreUsuario.toLowerCase().trim() && x.password === clave.trim());
    if (!u) return false;
    const sesion = { id: u.id, name: u.name, username: u.username, role: u.role };
    setUsuario(sesion);
    if (recordar) localStorage.setItem('tm_session', JSON.stringify(sesion)); else localStorage.removeItem('tm_session');
    return true;
  }, [config.tallerUsers]);

  const salir = useCallback(() => { setUsuario(null); localStorage.removeItem('tm_session'); }, []);

  const acciones = useMemo(() => {
    const siguiente = async campo => {
      return runTransaction(db, async tx => {
        const snap = await tx.get(configRef);
        const n = ((snap.exists() && snap.data()[campo]) || 0) + 1;
        if (snap.exists()) tx.update(configRef, { [campo]: n }); else tx.set(configRef, { [campo]: n });
        return n;
      });
    };

    const registrarStock = (batch, item, delta, motivo) => {
      if (!item?.id || !delta) return;
      const prod = datos.inventory.find(p => p.id === item.id);
      if (!prod) return;
      batch.update(docDe('inventory', prod.id), { quantity: Math.max(0, (Number(prod.quantity) || 0) + delta) });
      batch.set(doc(col('stock_history')), { productId: prod.id, productName: prod.name, delta, reason: motivo, date: serverTimestamp(), user: quien || 'Sistema' });
    };

    // Diferencia de cantidades por producto entre dos listas de repuestos.
    const diferencias = (antes = [], despues = []) => {
      const m = {};
      antes.forEach(it => { if (it.id) m[it.id] = (m[it.id] || 0) - (Number(it.qty) || 0); });
      despues.forEach(it => { if (it.id) m[it.id] = (m[it.id] || 0) + (Number(it.qty) || 0); });
      return m;
    };

    const crearTrabajo = async t => {
      const n = await siguiente('orderCounter');
      const orderNumber = `ORD-${String(n).padStart(4, '0')}`;
      const partsUsed = t.partsUsed || [];
      const ref = doc(col('repairs'));
      const batch = writeBatch(db);
      batch.set(ref, limpio({
        vehicle: '', plate: '', km: '', clientId: '', clientName: '', description: '', notes: '', imageUrl: '',
        status: 'pendiente', payments: [], ...t,
        partsUsed, laborCost: Number(t.laborCost) || 0,
        partsCost: totalItems(partsUsed), totalCost: totalDe(t),
        paymentStatus: 'debe', orderNumber, createdBy: quien,
      }));
      batch.update(ref, { date: serverTimestamp() });
      partsUsed.forEach(it => registrarStock(batch, it, -(Number(it.qty) || 0), `Orden ${orderNumber}`));
      await batch.commit();
      return { id: ref.id, orderNumber };
    };

    const actualizarTrabajo = async (id, cambios) => {
      const viejo = datos.repairs.find(r => r.id === id) || {};
      const nuevo = { ...viejo, ...cambios };
      const batch = writeBatch(db);
      const extra = {};
      if (cambios.partsUsed || 'laborCost' in cambios) {
        extra.partsCost = totalItems(nuevo.partsUsed);
        extra.totalCost = totalDe(nuevo);
        Object.entries(diferencias(viejo.partsUsed, nuevo.partsUsed)).forEach(([pid, d]) =>
          registrarStock(batch, { id: pid }, -d, `Orden ${viejo.orderNumber || ''} editada`));
      }
      batch.update(docDe('repairs', id), limpio({ ...cambios, ...extra, updatedBy: quien }));
      await batch.commit();
    };

    const agregarPago = async (id, pago) => {
      const r = datos.repairs.find(x => x.id === id);
      if (!r) return;
      const payments = [...(r.payments || []), limpio({ ...pago, amount: Number(pago.amount) || 0, retenciones: Number(pago.retenciones) || 0, date: new Date().toISOString(), user: quien })];
      const total = totalACobrar(r);
      const pagado = pagadoDe({ payments });
      await updateDoc(docDe('repairs', id), { payments, paymentStatus: pagado >= total ? 'pagado' : pagado > 0 ? 'señado' : 'debe' });
      if (r.budgetId && pagado >= total) await updateDoc(docDe('budgets', r.budgetId), { estado: 'cobrado' });
    };

    const crearPresupuesto = async p => {
      const n = await siguiente('budgetCounter');
      const partsUsed = p.partsUsed || [];
      const ref = await addDoc(col('budgets'), limpio({
        clientId: '', clientName: '', clientPhone: '', vehicle: '', plate: '', km: '', description: '', notes: '',
        date: new Date().toISOString().slice(0, 10), empresaId: '1', estado: 'enviado', ...p,
        partsUsed, laborCost: Number(p.laborCost) || 0, partsCost: totalItems(partsUsed), totalCost: totalDe(p),
        budgetNumber: String(n).padStart(4, '0'), createdBy: quien,
      }));
      await updateDoc(ref, { createdAt: serverTimestamp() });
      return ref.id;
    };

    const actualizarPresupuesto = async (id, cambios) => {
      const viejo = datos.budgets.find(b => b.id === id) || {};
      const nuevo = { ...viejo, ...cambios };
      const extra = (cambios.partsUsed || 'laborCost' in cambios) ? { partsCost: totalItems(nuevo.partsUsed), totalCost: totalDe(nuevo) } : {};
      await updateDoc(docDe('budgets', id), limpio({ ...cambios, ...extra, updatedBy: quien }));
    };

    const pasarATrabajo = async b => {
      const { id: repairId, orderNumber } = await crearTrabajo({
        vehicle: b.vehicle, plate: b.plate, km: b.km, clientId: b.clientId, clientName: b.clientName,
        vehicleId: b.vehicleId || '', interno: b.interno || '', dependencia: b.dependencia || '',
        description: b.description, notes: b.notes, partsUsed: b.partsUsed, laborCost: b.laborCost,
        budgetId: b.id, budgetNumber: b.budgetNumber, oc: b.oc || null,
        // La factura sale por el monto de la orden de compra, si hay.
        ...(b.oc?.monto ? { montoOC: Number(b.oc.monto) } : {}),
      });
      await updateDoc(docDe('budgets', b.id), { estado: 'trabajo', repairId, orderNumber });
      return repairId;
    };

    const registrarFactura = async (repairId, factura) => {
      const r = datos.repairs.find(x => x.id === repairId);
      await updateDoc(docDe('repairs', repairId), { factura: limpio({ ...factura, cargadaPor: quien }) });
      if (r?.budgetId) await updateDoc(docDe('budgets', r.budgetId), { estado: 'facturado', factura: limpio(factura) });
    };

    const guardarCliente = async c => {
      if (c.id) { const { id, ...resto } = c; await updateDoc(docDe('clients', id), limpio({ ...resto, updatedBy: quien })); return id; }
      const ref = await addDoc(col('clients'), limpio({ name: '', phone: '', email: '', tipo: 'particular', ...c, createdBy: quien }));
      await updateDoc(ref, { createdAt: serverTimestamp() });
      return ref.id;
    };

    const guardarVehiculo = async v => {
      if (v.id) { const { id, ...resto } = v; await updateDoc(docDe('vehicles', id), limpio(resto)); return id; }
      const ref = await addDoc(col('vehicles'), limpio({ make: '', model: '', year: '', plate: '', km: '', clientId: '', clientName: '', interno: '', dependencia: '', ...v }));
      await updateDoc(ref, { createdAt: serverTimestamp() });
      return ref.id;
    };

    const guardarProducto = async p => {
      const datosP = limpio({ ...p, quantity: Number(p.quantity) || 0, minStock: Number(p.minStock) || 0, cost: Number(p.cost) || 0, salePrice: Number(p.salePrice) || 0 });
      if (p.id) { const { id, ...resto } = datosP; await updateDoc(docDe('inventory', id), { ...resto, updatedBy: quien }); return id; }
      const ref = await addDoc(col('inventory'), { name: '', sku: '', barcode: '', location: '', categoryId: '', supplier: '', ...datosP, createdBy: quien });
      await updateDoc(ref, { createdAt: serverTimestamp() });
      return ref.id;
    };

    const ajustarStock = async (id, delta, motivo) => {
      const batch = writeBatch(db);
      registrarStock(batch, { id }, delta, motivo);
      await batch.commit();
    };

    const ajustarVarios = async (cambios, motivo) => {
      const batch = writeBatch(db);
      cambios.forEach(({ id, delta }) => registrarStock(batch, { id }, delta, motivo));
      await batch.commit();
    };

    const crearCategoria = async nombre => (await addDoc(col('categories'), { name: nombre, createdAt: serverTimestamp() })).id;

    const borrar = async (coleccion, id) => deleteDoc(docDe(coleccion, id));

    const guardarConfig = async cambios => setDoc(configRef, limpio(cambios), { merge: true });

    return { crearTrabajo, actualizarTrabajo, agregarPago, crearPresupuesto, actualizarPresupuesto, pasarATrabajo, registrarFactura,
      guardarCliente, guardarVehiculo, guardarProducto, ajustarStock, ajustarVarios, crearCategoria, borrar, guardarConfig };
  }, [datos, quien]);

  const valor = { ...datos, config, taller: config.tallerConfig || {}, listo, usuario, ingresar, salir, ...acciones };
  return <Datos.Provider value={valor}>{children}</Datos.Provider>;
}
