import type { User } from 'firebase/auth';
import {
  getFriendlyAuthError,
  loginWithEmail,
  loginWithGoogle,
  logoutUser,
  observeAuthState,
  registerWithEmail,
  resetPassword,
} from '../firebase/auth';
import {
  isAdmin,
  listStudentProfiles,
  saveUserProfile,
  type StudentProfile,
} from '../firebase/admin';
import { importLegacyDataToUser } from '../firebase/migrateLegacy';
import { syncExercisesForUser } from '../firebase/exercises';
import { syncTextareasForUser } from '../firebase/persistence';
import { updateSaveStatus } from '../firebase/saveStatus';

type AuthMode = 'login' | 'register';

export function initAuthUI(): void {
  const modal = document.getElementById('auth-modal');
  const guestBar = document.getElementById('auth-guest-bar');
  const userBar = document.getElementById('auth-user-bar');
  const userAvatar = document.getElementById('auth-user-avatar');
  const userLabel = document.getElementById('auth-user-label');
  const adminRoleBadge = document.getElementById('admin-role-badge');

  // Controles do painel Admin
  const adminPanel = document.getElementById('admin-panel');
  const adminSelect = document.getElementById('admin-student-select') as HTMLSelectElement | null;
  const adminRefreshBtn = document.getElementById('admin-refresh-btn') as HTMLButtonElement | null;
  const adminStudentsCount = document.getElementById('admin-students-count');
  const adminViewingBanner = document.getElementById('admin-viewing-banner');
  const adminViewingName = document.getElementById('admin-viewing-name');
  const adminBackSelfBtn = document.getElementById('admin-back-self-btn');

  const openAuthBtn = document.getElementById('open-auth-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const importLegacyBtn = document.getElementById('import-legacy-btn') as HTMLButtonElement | null;
  const skipBtn = document.getElementById('auth-skip-btn');
  const closeBtn = document.getElementById('auth-close-btn');

  const tabLogin = document.getElementById('auth-tab-login');
  const tabRegister = document.getElementById('auth-tab-register');
  const form = document.getElementById('auth-form') as HTMLFormElement | null;
  const nameGroup = document.getElementById('auth-name-group');
  const nameInput = document.getElementById('auth-name') as HTMLInputElement | null;
  const emailInput = document.getElementById('auth-email') as HTMLInputElement | null;
  const passwordInput = document.getElementById('auth-password') as HTMLInputElement | null;
  const submitBtn = document.getElementById('auth-submit-btn') as HTMLButtonElement | null;
  const googleBtn = document.getElementById('auth-google-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('auth-reset-btn') as HTMLButtonElement | null;
  const feedbackEl = document.getElementById('auth-feedback');

  let mode: AuthMode = 'login';
  let currentUser: User | null = null;
  let isCurrentUserAdmin = false;
  /** UID atualmente inspecionado/editado (igual ao `currentUser.uid`, exceto quando o Admin seleciona um aluno) */
  let inspectedUid: string | null = null;
  let cachedStudents: StudentProfile[] = [];
  let initialAuthChecked = false;

  function formatStudentLabel(profile: StudentProfile): string {
    if (profile.displayName && profile.email) {
      return `${profile.displayName} (${profile.email})`;
    }
    return profile.displayName || profile.email || `UID: ${profile.uid}`;
  }

  function showFeedback(message: string, kind: 'error' | 'success'): void {
    if (!feedbackEl) return;
    feedbackEl.textContent = message;
    feedbackEl.className =
      kind === 'error'
        ? 'rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800'
        : 'rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800';
  }

  function clearFeedback(): void {
    if (!feedbackEl) return;
    feedbackEl.textContent = '';
    feedbackEl.className = 'hidden';
  }

  function setLoading(loading: boolean): void {
    if (submitBtn) {
      submitBtn.disabled = loading;
      submitBtn.textContent = loading
        ? mode === 'login'
          ? 'Entrando...'
          : 'Criando conta...'
        : mode === 'login'
          ? 'Entrar na minha conta'
          : 'Criar conta e sincronizar';
    }
    if (googleBtn) googleBtn.disabled = loading;
    if (resetBtn) resetBtn.disabled = loading;
  }

  function setMode(nextMode: AuthMode): void {
    mode = nextMode;
    clearFeedback();
    tabLogin?.classList.toggle('active', mode === 'login');
    tabRegister?.classList.toggle('active', mode === 'register');
    nameGroup?.classList.toggle('hidden', mode === 'login');
    resetBtn?.classList.toggle('hidden', mode === 'register');
    if (passwordInput) {
      passwordInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    }
    setLoading(false);
  }

  function openModal(initialMode: AuthMode = 'login'): void {
    setMode(initialMode);
    modal?.classList.remove('hidden');
    setTimeout(() => {
      if (initialMode === 'register') nameInput?.focus();
      else emailInput?.focus();
    }, 50);
  }

  function closeModal(): void {
    modal?.classList.add('hidden');
    clearFeedback();
  }

  function renderUserHeader(user: User | null, isAdmin: boolean): void {
    if (!user) {
      guestBar?.classList.remove('hidden');
      userBar?.classList.add('hidden');
      adminRoleBadge?.classList.add('hidden');
      adminPanel?.classList.add('hidden');
      adminViewingBanner?.classList.add('hidden');
      return;
    }

    guestBar?.classList.add('hidden');
    userBar?.classList.remove('hidden');
    adminRoleBadge?.classList.toggle('hidden', !isAdmin);
    adminPanel?.classList.toggle('hidden', !isAdmin);

    const label = user.displayName?.trim() || user.email || 'Aluno autenticado';
    if (userLabel) userLabel.textContent = label;

    if (userAvatar) {
      const initials = label
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
      userAvatar.textContent = initials || '👤';
    }
  }

  function updateViewingBanner(): void {
    if (!currentUser || !isCurrentUserAdmin || !inspectedUid || inspectedUid === currentUser.uid) {
      adminViewingBanner?.classList.add('hidden');
      return;
    }

    const found = cachedStudents.find((s) => s.uid === inspectedUid);
    if (adminViewingName) {
      adminViewingName.textContent = found ? formatStudentLabel(found) : inspectedUid;
    }
    adminViewingBanner?.classList.remove('hidden');
  }

  async function switchInspectedAccount(targetUid: string | null): Promise<void> {
    inspectedUid = targetUid;
    updateViewingBanner();
    await Promise.all([
      syncTextareasForUser(targetUid),
      syncExercisesForUser(targetUid),
    ]);
  }

  async function refreshAdminStudentList(): Promise<void> {
    if (!currentUser || !isCurrentUserAdmin || !adminSelect) return;

    if (adminRefreshBtn) adminRefreshBtn.disabled = true;
    try {
      cachedStudents = await listStudentProfiles(currentUser.uid);
      const previousSelection = inspectedUid && inspectedUid !== currentUser.uid ? inspectedUid : '';

      adminSelect.innerHTML = '';

      const selfOption = document.createElement('option');
      selfOption.value = '';
      selfOption.textContent = '👤 Minha própria conta (Professor / Admin)';
      adminSelect.appendChild(selfOption);

      for (const student of cachedStudents) {
        const opt = document.createElement('option');
        opt.value = student.uid;
        opt.textContent = `🎓 ${formatStudentLabel(student)}`;
        adminSelect.appendChild(opt);
      }

      if (previousSelection && cachedStudents.some((s) => s.uid === previousSelection)) {
        adminSelect.value = previousSelection;
      } else {
        adminSelect.value = '';
      }

      if (adminStudentsCount) {
        adminStudentsCount.textContent = `${cachedStudents.length} perfil(is) disponível(is)`;
      }
    } catch (err) {
      console.error('Error listing students for admin:', err);
      if (adminStudentsCount) {
        adminStudentsCount.textContent = 'Erro ao carregar alunos (verifique firestore.rules)';
      }
    } finally {
      if (adminRefreshBtn) adminRefreshBtn.disabled = false;
    }
  }

  // Troca de aluno pelo dropdown do Admin
  adminSelect?.addEventListener('change', () => {
    if (!currentUser || !isCurrentUserAdmin) return;
    const selectedUid = adminSelect.value || currentUser.uid;
    void switchInspectedAccount(selectedUid);
  });

  adminRefreshBtn?.addEventListener('click', () => {
    void refreshAdminStudentList();
  });

  adminBackSelfBtn?.addEventListener('click', () => {
    if (!currentUser || !adminSelect) return;
    adminSelect.value = '';
    void switchInspectedAccount(currentUser.uid);
  });

  // Eventos de abertura / fechamento do modal
  openAuthBtn?.addEventListener('click', () => openModal('login'));
  skipBtn?.addEventListener('click', () => closeModal());
  closeBtn?.addEventListener('click', () => closeModal());

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
      closeModal();
    }
  });

  tabLogin?.addEventListener('click', () => setMode('login'));
  tabRegister?.addEventListener('click', () => setMode('register'));

  // Submit de E-mail + Senha
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFeedback();

    const email = emailInput?.value.trim() ?? '';
    const password = passwordInput?.value ?? '';
    const name = nameInput?.value.trim() ?? '';

    if (!email || !password) {
      showFeedback('Preencha seu e-mail e sua senha.', 'error');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(name, email, password);
      }
      form.reset();
      closeModal();
    } catch (err) {
      showFeedback(getFriendlyAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  });

  // Login social com Google
  googleBtn?.addEventListener('click', async () => {
    clearFeedback();
    setLoading(true);
    try {
      await loginWithGoogle();
      closeModal();
    } catch (err) {
      showFeedback(getFriendlyAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  });

  // Recuperação de senha por e-mail
  resetBtn?.addEventListener('click', async () => {
    clearFeedback();
    const email = emailInput?.value.trim() ?? '';
    if (!email) {
      showFeedback('Digite seu e-mail no campo acima e clique novamente em "Esqueci minha senha".', 'error');
      emailInput?.focus();
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      showFeedback(`Enviamos um link de redefinição de senha para ${email}. Confira sua caixa de entrada.`, 'success');
    } catch (err) {
      showFeedback(getFriendlyAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  });

  // Logout
  logoutBtn?.addEventListener('click', async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.error('Logout error:', err);
    }
  });

  // Importação opcional dos dados legados para a conta atualmente selecionada
  importLegacyBtn?.addEventListener('click', async () => {
    const targetUid = inspectedUid ?? currentUser?.uid;
    if (!targetUid) return;

    const confirmed = window.confirm(
      'Deseja importar as anotações, links e respostas de exercícios salvos antes da criação do login para a conta atualmente aberta?',
    );
    if (!confirmed) return;

    importLegacyBtn.disabled = true;
    const originalText = importLegacyBtn.textContent;
    importLegacyBtn.textContent = 'Importando...';
    updateSaveStatus('saving');

    try {
      const count = await importLegacyDataToUser(targetUid);
      await switchInspectedAccount(targetUid);
      updateSaveStatus('saved');
      window.alert(
        count > 0
          ? `Importação concluída! ${count} bloco(s) de estudo foram sincronizados.`
          : 'Nenhum dado antigo pendente foi encontrado para importar.',
      );
    } catch (err) {
      console.error('Error importing legacy data:', err);
      updateSaveStatus('error');
      window.alert('Não foi possível importar os dados antigos. Verifique as permissões do Firestore.');
    } finally {
      importLegacyBtn.disabled = false;
      importLegacyBtn.textContent = originalText;
    }
  });

  // Observa mudanças de sessão no Firebase Auth
  observeAuthState(async (user) => {
    currentUser = user;
    isCurrentUserAdmin = false;

    if (!user) {
      renderUserHeader(null, false);
      await switchInspectedAccount(null);

      if (!initialAuthChecked) {
        initialAuthChecked = true;
        openModal('login');
      }
      return;
    }

    initialAuthChecked = true;
    closeModal();

    // Registra/atualiza o perfil do usuário em `users/{uid}` e verifica se é Admin (`admins/{uid}`)
    await saveUserProfile(user).catch((err) => console.warn('Could not save user profile:', err));
    isCurrentUserAdmin = await isAdmin(user.uid).catch((err) => {
      console.error('Could not verify admin role:', err);
      return false;
    });
    renderUserHeader(user, isCurrentUserAdmin);

    await switchInspectedAccount(user.uid);

    if (isCurrentUserAdmin) {
      await refreshAdminStudentList();
    }
  });
}
