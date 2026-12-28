import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, USER_ID } from './app';
import { debounce } from '../utils/debounce';
import { updateSaveStatus } from './saveStatus';

interface TextDoc {
  content?: string;
}

/**
 * Liga um <textarea> ao Firestore: carrega o texto salvo e grava
 * automaticamente (com debounce) a cada alteração.
 */
export async function setupPersistence(docKey: string, elementId: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!(element instanceof HTMLTextAreaElement)) return;

  const ref = doc(db, 'users', USER_ID, 'data', docKey);

  // Bloqueia a digitação até o texto salvo carregar, para não sobrescrevê-lo.
  element.disabled = true;
  let loaded = false;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) element.value = (snap.data() as TextDoc).content ?? '';
    loaded = true;
  } catch (e) {
    console.error(`Error loading ${docKey}:`, e);
    updateSaveStatus('error');
  } finally {
    element.disabled = false;
  }

  const debouncedSave = debounce(async (content: string) => {
    try {
      await setDoc(ref, { content }, { merge: true });
      updateSaveStatus('saved');
    } catch (e) {
      console.error(`Error saving ${docKey}:`, e);
      updateSaveStatus('error');
    }
  }, 1000);

  element.addEventListener('input', () => {
    // Se o carregamento falhou, não grava: evita apagar o que já estava salvo.
    if (!loaded) {
      updateSaveStatus('error');
      return;
    }
    updateSaveStatus('saving');
    debouncedSave(element.value);
  });
}
