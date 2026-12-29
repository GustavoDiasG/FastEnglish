import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from './app';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function observeAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName.trim();
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  return credential.user;
}

export async function loginWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function getFriendlyAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'E-mail ou senha incorretos. Verifique os dados e tente novamente.';
      case 'auth/invalid-email':
        return 'Digite um endereço de e-mail válido.';
      case 'auth/email-already-in-use':
        return 'Este e-mail já possui uma conta cadastrada. Tente entrar na aba Login.';
      case 'auth/weak-password':
        return 'A senha deve ter pelo menos 6 caracteres.';
      case 'auth/too-many-requests':
        return 'Muitas tentativas seguidas. Aguarde alguns instantes ou redefina sua senha.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'A janela de login com Google foi fechada antes de concluir.';
      case 'auth/popup-blocked':
        return 'O navegador bloqueou o pop-up do Google. Permita pop-ups para este site e tente novamente.';
      case 'auth/operation-not-allowed':
        return 'Este método de login ainda não foi ativado no console do Firebase (Authentication → Sign-in method).';
      case 'auth/unauthorized-domain':
        return 'Este domínio ainda não está autorizado no Firebase Console (Authentication → Settings → Authorized domains).';
      case 'auth/network-request-failed':
        return 'Falha de conexão com a rede. Verifique sua internet.';
      default:
        return `Não foi possível autenticar (${error.code}).`;
    }
  }
  return 'Ocorreu um erro inesperado na autenticação. Tente novamente.';
}
