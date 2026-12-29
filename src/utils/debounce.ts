export interface Debounced<Args extends unknown[]> {
  (...args: Args): void;
  /** Executa agora a chamada agendada (se houver) e espera ela terminar. */
  flush(): Promise<void>;
  /** Descarta a chamada agendada sem executá-la. */
  cancel(): void;
}

/**
 * Adia a execução de `fn` até que passem `wait` ms sem nova chamada.
 * Útil para não gravar no banco a cada tecla digitada.
 * Use `flush()` antes de sair da página ou trocar de conta, para não perder o último texto.
 */
export function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void | Promise<void>,
  wait: number,
): Debounced<Args> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scheduledArgs: Args | undefined;

  async function flush(): Promise<void> {
    clearTimeout(timer);
    if (!scheduledArgs) return;
    const args = scheduledArgs;
    scheduledArgs = undefined;
    await fn(...args);
  }

  function cancel(): void {
    clearTimeout(timer);
    scheduledArgs = undefined;
  }

  const debounced = (...args: Args): void => {
    scheduledArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), wait);
  };

  return Object.assign(debounced, { flush, cancel });
}
