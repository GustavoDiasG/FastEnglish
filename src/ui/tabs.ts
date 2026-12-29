import { requireElement } from '../utils/dom';

const TABS = [
  'plano',
  'gramatica',
  'glossario',
  'exercicios',
  'anotacoes',
  'links',
  'metodologia',
] as const;

export type TabId = (typeof TABS)[number];

/** Abas pequenas: carregam antes da primeira tela. As demais (centenas de kB de HTML) vêm depois. */
const EAGER_TABS: readonly TabId[] = ['plano', 'anotacoes', 'links', 'metodologia'];
const LAZY_TABS: readonly TabId[] = TABS.filter((tab) => !EAGER_TABS.includes(tab));

type TabLoadedHandler = (tab: TabId, container: HTMLElement) => void;

// Cada seção vira um arquivo (chunk) separado no build; ?raw entrega o HTML como texto.
const sectionLoaders = import.meta.glob<string>('../sections/*.html', {
  query: '?raw',
  import: 'default',
});

const loadingTabs = new Map<TabId, Promise<void>>();
let handleTabLoaded: TabLoadedHandler = () => {};

function isTabId(value: string | undefined): value is TabId {
  return (TABS as readonly string[]).includes(value ?? '');
}

function getTabContainer(tab: TabId): HTMLElement {
  return requireElement(`tab-${tab}`, HTMLElement);
}

function showMessage(container: HTMLElement, text: string, className: string): void {
  const message = document.createElement('p');
  message.className = className;
  message.textContent = text;
  container.replaceChildren(message);
}

/** Coloca o HTML da aba na página. Devolve false se algo deu errado. */
async function injectTab(tab: TabId): Promise<boolean> {
  const container = getTabContainer(tab);
  try {
    const loadHtml = sectionLoaders[`../sections/${tab}.html`];
    if (!loadHtml) throw new Error('arquivo da seção não encontrado');

    container.innerHTML = await loadHtml();
    handleTabLoaded(tab, container);
    return true;
  } catch (error) {
    console.error(`Error loading tab ${tab}:`, error);
    const reason = error instanceof Error ? error.message : String(error);
    showMessage(
      container,
      `Erro ao carregar o conteúdo da aba "${tab}" (${reason}). Clique na aba para tentar de novo.`,
      'p-4 text-red-600 bg-red-50 border border-red-200 rounded',
    );
    return false;
  }
}

/** Carrega a aba uma única vez; se falhar, o próximo clique tenta de novo. */
export function ensureTabLoaded(tab: TabId): Promise<void> {
  let loading = loadingTabs.get(tab);
  if (!loading) {
    loading = injectTab(tab).then((loaded) => {
      if (!loaded) loadingTabs.delete(tab);
    });
    loadingTabs.set(tab, loading);
  }
  return loading;
}

/** Carrega as abas leves e deixa um aviso "Carregando…" nas pesadas. */
export async function loadEagerTabs(): Promise<void> {
  for (const tab of LAZY_TABS) {
    showMessage(getTabContainer(tab), 'Carregando conteúdo…', 'p-6 text-sm text-stone-500');
  }
  await Promise.all(EAGER_TABS.map(ensureTabLoaded));
}

function whenIdle(callback: () => void): void {
  if ('requestIdleCallback' in window) window.requestIdleCallback(callback, { timeout: 3000 });
  else setTimeout(callback, 1500);
}

/** Carrega as abas pesadas, uma por vez, quando o navegador estiver ocioso. */
export function loadLazyTabsWhenIdle(): void {
  const queue = [...LAZY_TABS];
  const loadNext = (): void => {
    const tab = queue.shift();
    if (!tab) return;
    void ensureTabLoaded(tab).finally(() => whenIdle(loadNext));
  };
  whenIdle(loadNext);
}

export function initTabs({ onTabLoaded }: { onTabLoaded: TabLoadedHandler }): void {
  handleTabLoaded = onTabLoaded;

  const nav = requireElement('tabs-nav', HTMLElement);
  const content = requireElement('tabs-content', HTMLElement);

  nav.addEventListener('click', (event) => {
    const button =
      event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.tab-button') : null;
    const tab = button?.dataset.tab;
    if (!button || !isTabId(tab)) return;

    for (const other of nav.children) other.classList.toggle('active', other === button);
    for (const section of content.children) {
      section.classList.toggle('hidden', section.id !== `tab-${tab}`);
    }

    void ensureTabLoaded(tab); // se o clique veio antes da hora ociosa, carrega agora
  });
}
