import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Estas chaves são públicas por design no Firebase Web.
// A proteção dos dados por aluno vem do Firebase Authentication + Regras de Segurança (firestore.rules).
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
export const auth = getAuth(app);
export const db = getFirestore(app);

// ID legado da Fase 1 (mantido apenas para permitir migração opcional dos dados antigos para a conta logada).
export const LEGACY_USER_ID = 'aluno_fe_classes_global';
