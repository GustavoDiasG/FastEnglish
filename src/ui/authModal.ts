import type { User } from 'firebase/auth';
import {
  getFriendlyAuthError,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  resetPassword,
} from '../firebase/auth';
import { requireElement } from '../utils/dom';

type AuthMode = 'login' | 'register';
type FeedbackKind = 'error' | 'success';

const SUBMIT_LABEL = {
  login: { idle: 'Entrar na minha conta', busy: 'Entrando...' },
  register: { idle: 'Criar conta e sincronizar', busy: 'Criando conta...' },
} as const;

const FEEDBACK_CLASSES: Record<FeedbackKind, string> = {
  error: 'rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800',
  success:
    'rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800',
};

export interface AuthModal {
  open(mode?: AuthMode): void;
  close(): void;
}

interface AuthModalOptions {
  /** Chamada depois que uma conta nova é criada (e o nome já foi gravado no perfil de login). */
  onRegistered(user: User): Promise<void> | void;
}

export function initAuthModal({ onRegistered }: AuthModalOptions): AuthModal {
  const modal = requireElement('auth-modal', HTMLElement);
  const tabLogin = requireElement('auth-tab-login', HTMLElement);
  const tabRegister = requireElement('auth-tab-register', HTMLElement);
  const form = requireElement('auth-form', HTMLFormElement);
  const nameGroup = requireElement('auth-name-group', HTMLElement);
  const nameInput = requireElement('auth-name', HTMLInputElement);
  const emailInput = requireElement('auth-email', HTMLInputElement);
  const passwordInput = requireElement('auth-password', HTMLInputElement);
  const submitBtn = requireElement('auth-submit-btn', HTMLButtonElement);
  const googleBtn = requireElement('auth-google-btn', HTMLButtonElement);
  const resetBtn = requireElement('auth-reset-btn', HTMLButtonElement);
  const feedbackEl = requireElement('auth-feedback', HTMLElement);

  let mode: AuthMode = 'login';

  function showFeedback(message: string, kind: FeedbackKind): void {
    feedbackEl.textContent = message;
    feedbackEl.className = FEEDBACK_CLASSES[kind];
  }

  function clearFeedback(): void {
    feedbackEl.textContent = '';
    feedbackEl.className = 'hidden';
  }

  function setLoading(loading: boolean): void {
    submitBtn.disabled = loading;
    submitBtn.textContent = SUBMIT_LABEL[mode][loading ? 'busy' : 'idle'];
    googleBtn.disabled = loading;
    resetBtn.disabled = loading;
  }

  function setMode(nextMode: AuthMode): void {
    mode = nextMode;
    clearFeedback();
    tabLogin.classList.toggle('active', mode === 'login');
    tabRegister.classList.toggle('active', mode === 'register');
    nameGroup.classList.toggle('hidden', mode === 'login');
    resetBtn.classList.toggle('hidden', mode === 'register');
    passwordInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    setLoading(false);
  }

  function open(initialMode: AuthMode = 'login'): void {
    setMode(initialMode);
    modal.classList.remove('hidden');
    const firstField = initialMode === 'register' ? nameInput : emailInput;
    setTimeout(() => firstField.focus(), 50);
  }

  function close(): void {
    modal.classList.add('hidden');
    clearFeedback();
  }

  /** Mostra "carregando", executa a ação e traduz qualquer erro do Firebase para o aluno. */
  async function runAuthAction(action: () => Promise<void>): Promise<void> {
    clearFeedback();
    setLoading(true);
    try {
      await action();
    } catch (error) {
      showFeedback(getFriendlyAuthError(error), 'error');
    } finally {
      setLoading(false);
    }
  }

  // Abrir e fechar
  requireElement('auth-skip-btn', HTMLElement).addEventListener('click', close);
  requireElement('auth-close-btn', HTMLElement).addEventListener('click', close);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) close();
  });

  tabLogin.addEventListener('click', () => setMode('login'));
  tabRegister.addEventListener('click', () => setMode('register'));

  // E-mail + senha
  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      showFeedback('Preencha seu e-mail e sua senha.', 'error');
      return;
    }

    void runAuthAction(async () => {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        const user = await registerWithEmail(nameInput.value, email, password);
        await onRegistered(user);
      }
      form.reset();
      close();
    });
  });

  // Google
  googleBtn.addEventListener('click', () => {
    void runAuthAction(async () => {
      await loginWithGoogle();
      close();
    });
  });

  // Recuperação de senha
  resetBtn.addEventListener('click', () => {
    const email = emailInput.value.trim();
    if (!email) {
      showFeedback('Digite seu e-mail no campo acima e clique novamente em "Esqueci minha senha".', 'error');
      emailInput.focus();
      return;
    }

    void runAuthAction(async () => {
      await resetPassword(email);
      showFeedback(
        `Enviamos um link de redefinição de senha para ${email}. Confira sua caixa de entrada.`,
        'success',
      );
    });
  });

  return { open, close };
}
