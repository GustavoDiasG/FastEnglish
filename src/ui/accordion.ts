export function initAccordion(): void {
  document.querySelectorAll<HTMLElement>('.accordion-header').forEach((header) => {
    header.addEventListener('click', () => {
      const content = header.nextElementSibling;
      if (!(content instanceof HTMLElement)) return;

      content.classList.toggle('hidden');
      const isOpen = !content.classList.contains('hidden');
      header.classList.toggle('open', isOpen);

      const icon = header.querySelector<HTMLElement>('.accordion-icon');
      if (icon) icon.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
    });
  });
}
