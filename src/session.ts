import type { User } from 'firebase/auth';
import { isAdmin, listStudentProfiles, saveUserProfile } from './firebase/admin';
import { setActiveUid } from './firebase/activeUser';
import { logoutUser, observeAuthState } from './firebase/auth';
import { loadExercisesForUser } from './firebase/exercises';
import { flushAllPendingSaves, flushPendingSavesWhenPageHides } from './firebase/pendingSaves';
import { loadTextareasForUser } from './firebase/persistence';
import { initAdminPanel } from './ui/adminPanel';
import { initAuthModal } from './ui/authModal';
import { initUserBar } from './ui/userBar';

/**
 * Orquestra o login: observa o Firebase Auth e mantém barra do usuário, painel admin
 * e dados de estudo (exercícios e anotações) sempre da conta certa.
 */
export function initSession(): void {
  let currentUser: User | null = null;
  let isCurrentUserAdmin = false;
  /** Conta aberta na tela: a própria ou, quando o admin inspeciona um aluno, a do aluno. */
  let inspectedUid: string | null = null;
  let hasHandledFirstAuthState = false;
  /** Permite ignorar respostas atrasadas quando o login muda no meio de uma espera. */
  let latestAuthChange = 0;

  const authModal = initAuthModal({ onRegistered: handleRegistered });
  const userBar = initUserBar({
    onLoginClick: () => authModal.open('login'),
    onLogoutClick: () => void handleLogout(),
  });
  const adminPanel = initAdminPanel({
    onSelectStudent: handleSelectStudent,
    onRefresh: () => void refreshStudentList(),
  });

  flushPendingSavesWhenPageHides();
  observeAuthState((user) => void handleAuthChange(user));

  function isInspectingAnotherAccount(): boolean {
    return Boolean(currentUser && isCurrentUserAdmin && inspectedUid && inspectedUid !== currentUser.uid);
  }

  async function switchInspectedAccount(uid: string | null): Promise<void> {
    await flushAllPendingSaves(); // grava o que foi digitado na conta anterior antes de trocar
    inspectedUid = uid;
    setActiveUid(uid);
    adminPanel.showViewing(isInspectingAnotherAccount() ? uid : null);
    await Promise.all([loadTextareasForUser(uid), loadExercisesForUser(uid)]);
  }

  async function refreshStudentList(): Promise<void> {
    if (!currentUser || !isCurrentUserAdmin) return;

    adminPanel.setRefreshing(true);
    try {
      const students = await listStudentProfiles(currentUser.uid);
      adminPanel.renderStudents(students, isInspectingAnotherAccount() ? inspectedUid : null);
    } catch (error) {
      console.error('Error listing students for admin:', error);
      adminPanel.showListError();
    } finally {
      adminPanel.setRefreshing(false);
    }
  }

  function handleSelectStudent(uid: string | null): void {
    if (!currentUser || !isCurrentUserAdmin) return;
    void switchInspectedAccount(uid ?? currentUser.uid);
  }

  async function saveProfileSafely(user: User): Promise<void> {
    try {
      await saveUserProfile(user);
    } catch (error) {
      console.warn('Could not save user profile:', error);
    }
  }

  async function checkAdminSafely(uid: string): Promise<boolean> {
    try {
      return await isAdmin(uid);
    } catch (error) {
      console.error('Could not verify admin role:', error);
      return false;
    }
  }

  /** O nome só existe depois do cadastro terminar, então o perfil é gravado de novo aqui. */
  async function handleRegistered(user: User): Promise<void> {
    await saveProfileSafely(user);
    userBar.render(user, isCurrentUserAdmin);
  }

  async function handleLogout(): Promise<void> {
    try {
      await flushAllPendingSaves(); // depois de sair, o Firestore não aceitaria mais a gravação
      await logoutUser();
    } catch (error) {
      console.error('Logout error:', error);
    }
  }

  async function handleAuthChange(user: User | null): Promise<void> {
    const thisChange = ++latestAuthChange;
    const isOutdated = (): boolean => thisChange !== latestAuthChange;

    currentUser = user;
    isCurrentUserAdmin = false;

    if (!user) {
      userBar.render(null, false);
      adminPanel.setVisible(false);
      await switchInspectedAccount(null);

      if (!hasHandledFirstAuthState) {
        hasHandledFirstAuthState = true;
        authModal.open('login');
      }
      return;
    }

    hasHandledFirstAuthState = true;
    authModal.close();
    userBar.render(user, false);

    // Perfil, papel de admin e dados de estudo carregam ao mesmo tempo
    const [admin] = await Promise.all([
      checkAdminSafely(user.uid),
      saveProfileSafely(user),
      switchInspectedAccount(user.uid),
    ]);
    if (isOutdated()) return; // o usuário saiu ou trocou de conta durante a espera

    isCurrentUserAdmin = admin;
    userBar.render(user, admin);
    adminPanel.setVisible(admin);
    if (admin) await refreshStudentList();
  }
}
