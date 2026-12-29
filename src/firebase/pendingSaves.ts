type Flusher = () => Promise<void>;

const flushers: Flusher[] = [];

/** Cada módulo de gravação registra aqui como enviar o que ainda está esperando o debounce. */
export function registerFlusher(flusher: Flusher): void {
  flushers.push(flusher);
}

/** Grava agora tudo o que foi digitado e ainda não foi enviado ao Firestore. */
export async function flushAllPendingSaves(): Promise<void> {
  await Promise.allSettled(flushers.map((flush) => flush()));
}

/** Envia o que estiver pendente quando a aba é fechada, minimizada ou trocada. */
export function flushPendingSavesWhenPageHides(): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushAllPendingSaves();
  });
  window.addEventListener('pagehide', () => void flushAllPendingSaves());
}
