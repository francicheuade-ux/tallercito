import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// Configuración web de Firebase: es pública por diseño, la seguridad va en las reglas.
const firebaseConfig = {
  apiKey: 'AIzaSyA9hkOhPuuNjl93J5Xbhjc601TfiL_S13U',
  authDomain: 'tallercito-f1050.firebaseapp.com',
  projectId: 'tallercito-f1050',
  storageBucket: 'tallercito-f1050.firebasestorage.app',
  messagingSenderId: '1071883330624',
  appId: '1:1071883330624:web:428d9add626f9a90dd6ba5',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Misma ruta de datos que usaba la app anterior, para no perder nada.
const APP_ID = 'tallercito-francisco';
export const col = nombre => collection(db, 'artifacts', APP_ID, 'public', 'data', nombre);
export const docDe = (nombre, id) => doc(db, 'artifacts', APP_ID, 'public', 'data', nombre, id);
export const configRef = doc(db, 'artifacts', APP_ID, 'public', 'appconfig');
