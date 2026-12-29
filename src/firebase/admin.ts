import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, LEGACY_USER_ID } from './app';

/**
 * Lista de e-mails reconhecidos automaticamente como Admin/Professor.
 * Você pode usar 'admin@fastenglish.com' (criando essa conta na tela de Criar Conta)
 * ou adicionar o seu próprio e-mail pessoal aqui (e em firestore.rules).
 * Também é possível tornar qualquer conta admin adicionando o campo `role: "admin"`
 * no documento do usuário na coleção `users/{uid}` no Console do Firebase.
 */
export const ADMIN_EMAILS: readonly string[] = [
  'admin@fastenglish.com',
  'gustavo_gonzaga28@hotmail.com',

];

export interface StudentProfile {
  uid: string;
  email: string;
  displayName: string;
  role?: 'admin' | 'student';
}

export function isEmailInAdminList(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === normalized);
}

/**
 * Salva/atualiza os metadados básicos do usuário em `users/{uid}` a cada login,
 * permitindo que o painel Admin liste todos os alunos cadastrados, e retorna se o usuário é Admin.
 */
export async function syncUserProfileAndCheckAdmin(user: User): Promise<boolean> {
  const userRef = doc(db, 'users', user.uid);
  const emailAdmin = isEmailInAdminList(user.email);

  let firestoreAdmin = false;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists() && snap.data().role === 'admin') {
      firestoreAdmin = true;
    }
  } catch (e) {
    console.warn('Could not read user role from Firestore:', e);
  }

  const isAdmin = emailAdmin || firestoreAdmin;

  try {
    const payload: Record<string, unknown> = {
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName ?? '',
      lastLoginAt: serverTimestamp(),
    };
    if (isAdmin) {
      payload.role = 'admin';
    }
    await setDoc(userRef, payload, { merge: true });
  } catch (e) {
    console.warn('Could not update user profile metadata:', e);
  }

  return isAdmin;
}

/**
 * Lista todos os perfis de alunos registrados na coleção `users`,
 * incluindo também o perfil legado da Fase 1 para consulta/edição.
 */
export async function listAllUserProfiles(currentAdminUid: string): Promise<StudentProfile[]> {
  const snapshot = await getDocs(collection(db, 'users'));
  const profiles: StudentProfile[] = [];
  let hasLegacyDoc = false;

  snapshot.forEach((docSnap) => {
    if (docSnap.id === LEGACY_USER_ID) {
      hasLegacyDoc = true;
    }
    if (docSnap.id === currentAdminUid) return;

    const data = docSnap.data();
    profiles.push({
      uid: docSnap.id,
      email: typeof data.email === 'string' ? data.email : '',
      displayName: typeof data.displayName === 'string' ? data.displayName : '',
      role: data.role === 'admin' ? 'admin' : 'student',
    });
  });

  profiles.sort((a, b) => {
    const labelA = (a.displayName || a.email || a.uid).toLowerCase();
    const labelB = (b.displayName || b.email || b.uid).toLowerCase();
    return labelA.localeCompare(labelB, 'pt-BR');
  });

  if (!hasLegacyDoc) {
    profiles.push({
      uid: LEGACY_USER_ID,
      email: '',
      displayName: 'Perfil Geral Anterior (Fase 1)',
      role: 'student',
    });
  }

  return profiles;
}
