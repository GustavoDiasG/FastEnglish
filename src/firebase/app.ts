import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Estas chaves são públicas por design no Firebase Web.
// A proteção dos dados vem das Regras de Segurança do Firestore (e do login, na fase 2).
const firebaseConfig = {
  apiKey: 'AIzaSyAEab4hyNrsX-VOvl9M_egOpBe7C5l19tI',
  authDomain: 'fe-classes.firebaseapp.com',
  projectId: 'fe-classes',
  storageBucket: 'fe-classes.firebasestorage.app',
  messagingSenderId: '935342192138',
  appId: '1:935342192138:web:fd01edfb42cb812ff091f3',
  measurementId: 'G-7C3LWVYKL2',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// ID fixo (temporário): na fase 2 será substituído pelo uid do usuário logado.
export const USER_ID = 'aluno_fe_classes_global';
