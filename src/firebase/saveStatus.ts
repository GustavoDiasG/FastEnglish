export type SaveStatus = 'saving' | 'saved' | 'error';

export function updateSaveStatus(status: SaveStatus): void {
  const el = document.getElementById('save-status');
  const text = document.getElementById('save-status-text');
  if (!el || !text) return;

  el.className = 'visible'; // sempre visível enquanto há interação

  if (status === 'saving') {
    el.classList.add('saving');
    text.textContent = 'Saving...';
  } else if (status === 'saved') {
    el.classList.add('saved');
    text.textContent = 'Saved';
    // some após 10 segundos
    setTimeout(() => {
      if (text.textContent === 'Saved') el.classList.remove('visible');
    }, 10_000);
  } else {
    text.textContent = 'Error saving';
  }
}
