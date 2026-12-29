/**
 * Busca um elemento pelo id e confere o tipo. Se algo estiver errado, falha na hora
 * com uma mensagem clara, em vez de deixar uma funcionalidade quebrar em silêncio.
 *
 * Exemplo: const form = requireElement('auth-form', HTMLFormElement);
 */
export function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`Elemento #${id} não encontrado ou não é um ${type.name}.`);
  }
  return element;
}
