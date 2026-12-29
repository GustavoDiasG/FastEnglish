import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './app';

export interface StudentProfile {
  uid: string;
  email: string;
  displayName: string;
}

/**
 * Admin = existe o documento `admins/{uid}`.
 * Ele só é criado pelo Console do Firebase (veja firestore.rules e o README).
 */
export async function isAdmin(uid: string): Promise<boolean> {
  const snapshot = await getDoc(doc(db, 'admins', uid));
  return snapshot.exists();
}

/**
 * Grava/atualiza os dados básicos do usuário em `users/{uid}` a cada login,
 * para o painel Admin conseguir listar os alunos.
 * O nome só é enviado quando existe, para nunca apagar um nome já salvo.
 */
export async function saveUserProfile(user: User): Promise<void> {
  await setDoc(
    doc(db, 'users', user.uid),
    {
      uid: user.uid,
      email: user.email ?? '',
      ...(user.displayName ? { displayName: user.displayName } : {}),
      lastLoginAt: serverTimestamp(),
    },
    { merge: true },
  );
}

function profileLabel(profile: StudentProfile): string {
  return (profile.displayName || profile.email || profile.uid).toLowerCase();
}

/** Lista os perfis de todos os alunos, em ordem alfabética, sem incluir o próprio admin. */
export async function listStudentProfiles(excludeUid: string): Promise<StudentProfile[]> {
  const snapshot = await getDocs(collection(db, 'users'));

  return snapshot.docs
    .filter((docSnap) => docSnap.id !== excludeUid)
    .map((docSnap): StudentProfile => {
      const data = docSnap.data();
      return {
        uid: docSnap.id,
        email: typeof data.email === 'string' ? data.email : '',
        displayName: typeof data.displayName === 'string' ? data.displayName : '',
      };
    })
    .sort((a, b) => profileLabel(a).localeCompare(profileLabel(b), 'pt-BR'));
}
