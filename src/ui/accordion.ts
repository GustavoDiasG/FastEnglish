function getHeaderContent(header: HTMLElement): HTMLElement | null {
  const content = header.nextElementSibling;
  return content instanceof HTMLElement ? content : null;
}

/**
 * Um único listener em `root` cobre todos os acordeões, inclusive os de abas carregadas depois.
 * O ícone gira pelo CSS (.accordion-header.open .accordion-icon).
 */
export function initAccordion(root: HTMLElement): void {
  root.addEventListener('click', (event) => {
    const header =
      event.target instanceof Element ? event.target.closest<HTMLElement>('.accordion-header') : null;
    const content = header ? getHeaderContent(header) : null;
    if (!header || !content) return;

    content.classList.toggle('hidden');
    const isOpen = !content.classList.contains('hidden');
    header.classList.toggle('open', isOpen);
    header.setAttribute('aria-expanded', String(isOpen));
  });
}

/** Informa aos leitores de tela o estado inicial (fechado) dos acordeões de `root`. */
export function syncAccordionAria(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('.accordion-header').forEach((header) => {
    const content = getHeaderContent(header);
    header.setAttribute('aria-expanded', String(content ? !content.classList.contains('hidden') : false));
  });
}
