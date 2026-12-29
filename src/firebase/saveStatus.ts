export type SaveStatus = 'saving' | 'saved' | 'error' | 'loadError';

const LABELS: Record<SaveStatus, string> = {
  saving: 'Salvando...',
  saved: 'Salvo',
  error: 'Erro ao salvar',
  loadError: 'Erro ao carregar seus dados',
};

const HIDE_AFTER_SAVED_MS = 10_000;

let hideTimer: ReturnType<typeof setTimeout> | undefined;

export function updateSaveStatus(status: SaveStatus): void {
  const indicator = document.getElementById('save-status');
  const text = document.getElementById('save-status-text');
  if (!indicator || !text) return;

  clearTimeout(hideTimer);
  text.textContent = LABELS[status];

  indicator.className = 'visible'; // permanece visível enquanto há interação
  if (status === 'saving' || status === 'saved') indicator.classList.add(status);

  if (status === 'saved') {
    hideTimer = setTimeout(() => indicator.classList.remove('visible'), HIDE_AFTER_SAVED_MS);
  }
}
