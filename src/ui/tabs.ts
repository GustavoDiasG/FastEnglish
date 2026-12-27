const TABS = [
  'plano',
  'gramatica',
  'glossario',
  'exercicios',
  'anotacoes',
  'links',
  'metodologia',
] as const;

// Cada seção vira um arquivo (chunk) separado no build; ?raw entrega o HTML como texto.
const sections = import.meta.glob<string>('../sections/*.html', {
  query: '?raw',
  import: 'default',
});

export async function loadTabsContent(): Promise<void> {
  await Promise.all(
    TABS.map(async (tab) => {
      const container = document.getElementById(`tab-${tab}`);
      if (!container) return;
      try {
        const loader = sections[`../sections/${tab}.html`];
        if (!loader) throw new Error('arquivo da seção não encontrado');
        container.innerHTML = await loader();
      } catch (e) {
        console.error(`Error loading tab ${tab}:`, e);
        const message = e instanceof Error ? e.message : String(e);
        container.innerHTML = `<div class="p-4 text-red-600 bg-red-50 border border-red-200 rounded">
          Erro ao carregar conteúdo da aba <b>${tab}</b>.<br>
          Erro técnico: ${message}
        </div>`;
      }
    }),
  );
}

export function initTabs(): void {
  const nav = document.getElementById('tabs-nav');
  const content = document.getElementById('tabs-content');
  if (!nav || !content) return;

  nav.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.tab-button');
    if (!btn) return;

    for (const b of Array.from(nav.children)) b.classList.toggle('active', b === btn);

    const targetId = `tab-${btn.dataset.tab}`;
    for (const section of Array.from(content.children)) {
      section.classList.toggle('hidden', section.id !== targetId);
    }
  });
}
