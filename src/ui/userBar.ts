import type { User } from 'firebase/auth';
import { requireElement } from '../utils/dom';

interface UserBarOptions {
  onLoginClick(): void;
  onLogoutClick(): void;
}

export interface UserBar {
  /** Mostra a barra de visitante (user = null) ou a do usuário logado. */
  render(user: User | null, isAdmin: boolean): void;
}

function getDisplayLabel(user: User): string {
  return user.displayName?.trim() || user.email || 'Aluno autenticado';
}

function getInitials(label: string): string {
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return initials || '👤';
}

export function initUserBar({ onLoginClick, onLogoutClick }: UserBarOptions): UserBar {
  const guestBar = requireElement('auth-guest-bar', HTMLElement);
  const userBar = requireElement('auth-user-bar', HTMLElement);
  const avatar = requireElement('auth-user-avatar', HTMLElement);
  const label = requireElement('auth-user-label', HTMLElement);
  const adminBadge = requireElement('admin-role-badge', HTMLElement);

  requireElement('open-auth-btn', HTMLElement).addEventListener('click', onLoginClick);
  requireElement('logout-btn', HTMLElement).addEventListener('click', onLogoutClick);

  function render(user: User | null, isAdmin: boolean): void {
    guestBar.classList.toggle('hidden', user !== null);
    userBar.classList.toggle('hidden', user === null);
    adminBadge.classList.toggle('hidden', !user || !isAdmin);
    if (!user) return;

    const displayLabel = getDisplayLabel(user);
    label.textContent = displayLabel;
    avatar.textContent = getInitials(displayLabel);
  }

  return { render };
}
