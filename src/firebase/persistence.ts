import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './app';
import { debounce } from '../utils/debounce';
import { updateSaveStatus } from './saveStatus';

interface TextDoc {
  content?: string;
}

interface BoundField {
  docKey: string;
  element: HTMLTextAreaElement;
  loadedForUid: string | null;
}

const boundFields: BoundField[] = [];
let activeUid: string | null = null;

/**
 * Registra um <textarea> para sincronização com o Firestore do usuário autenticado.
 * O listener de digitação é adicionado uma única vez.
 */
export function registerPersistentTextarea(docKey: string, elementId: string): void {
  const element = document.getElementById(elementId);
  if (!(element instanceof HTMLTextAreaElement)) return;

  const field: BoundField = { docKey, element, loadedForUid: null };
  boundFields.push(field);

  // Inicia bloqueado até que um usuário faça login e seus dados carreguem
  element.disabled = true;

  const debouncedSave = debounce(async (uid: string, content: string) => {
    try {
      const ref = doc(db, 'users', uid, 'data', docKey);
      await setDoc(ref, { content }, { merge: true });
      updateSaveStatus('saved');
    } catch (e) {
      console.error(`Error saving ${docKey}:`, e);
      updateSaveStatus('error');
    }
  }, 1000);

  element.addEventListener('input', () => {
    if (!activeUid || field.loadedForUid !== activeUid) {
      updateSaveStatus('error');
      return;
    }
    updateSaveStatus('saving');
    debouncedSave(activeUid, element.value);
  });
}

/**
 * Atualiza o usuário ativo das áreas de texto (carrega dados no login ou limpa no logout).
 */
export async function syncTextareasForUser(uid: string | null): Promise<void> {
  activeUid = uid;

  if (!uid) {
    for (const field of boundFields) {
      field.loadedForUid = null;
      field.element.value = '';
      field.element.disabled = true;
    }
    return;
  }

  await Promise.all(
    boundFields.map(async (field) => {
      field.element.disabled = true;
      field.loadedForUid = null;
      try {
        const ref = doc(db, 'users', uid, 'data', field.docKey);
        const snap = await getDoc(ref);
        if (activeUid !== uid) return;
        field.element.value = snap.exists() ? ((snap.data() as TextDoc).content ?? '') : '';
        field.loadedForUid = uid;
        field.element.disabled = false;
      } catch (e) {
        console.error(`Error loading ${field.docKey}:`, e);
        updateSaveStatus('error');
      }
    }),
  );
}
