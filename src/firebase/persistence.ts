import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './app';
import { getActiveUid } from './activeUser';
import { registerFlusher } from './pendingSaves';
import { updateSaveStatus } from './saveStatus';
import { debounce } from '../utils/debounce';
import { requireElement } from '../utils/dom';

const SAVE_DELAY_MS = 1000;

interface TextDoc {
  content?: string;
}

interface BoundField {
  docKey: string;
  element: HTMLTextAreaElement;
  /** Conta cujo texto está carregado no campo; enquanto for diferente da ativa, não grava. */
  loadedForUid: string | null;
  cancelPendingSave: () => void;
}

const fields: BoundField[] = [];

/**
 * Liga um <textarea> ao Firestore da conta ativa.
 * O listener de digitação é adicionado uma única vez; os dados chegam em loadTextareasForUser.
 */
export function registerPersistentTextarea(docKey: string, elementId: string): void {
  const element = requireElement(elementId, HTMLTextAreaElement);
  element.disabled = true; // bloqueado até um usuário entrar e o texto salvo carregar

  const save = debounce(async (uid: string, content: string) => {
    try {
      await setDoc(doc(db, 'users', uid, 'data', docKey), { content }, { merge: true });
      updateSaveStatus('saved');
    } catch (e) {
      console.error(`Error saving ${docKey}:`, e);
      updateSaveStatus('error');
    }
  }, SAVE_DELAY_MS);

  const field: BoundField = { docKey, element, loadedForUid: null, cancelPendingSave: save.cancel };
  fields.push(field);
  registerFlusher(save.flush);

  element.addEventListener('input', () => {
    const uid = getActiveUid();
    if (!uid || field.loadedForUid !== uid) {
      updateSaveStatus('error');
      return;
    }
    updateSaveStatus('saving');
    save(uid, element.value);
  });
}

async function loadField(field: BoundField, uid: string | null): Promise<void> {
  field.loadedForUid = null;
  field.element.disabled = true;

  if (!uid) {
    field.cancelPendingSave(); // sem login não há para onde enviar
    field.element.value = '';
    return;
  }

  try {
    const snapshot = await getDoc(doc(db, 'users', uid, 'data', field.docKey));
    if (getActiveUid() !== uid) return; // a conta já mudou durante a espera

    field.element.value = snapshot.exists() ? ((snapshot.data() as TextDoc).content ?? '') : '';
    field.loadedForUid = uid;
    field.element.disabled = false;
  } catch (e) {
    console.error(`Error loading ${field.docKey}:`, e);
    updateSaveStatus('loadError'); // o campo continua bloqueado para não sobrescrever o texto salvo
  }
}

/** Carrega os textos da conta `uid` (ou bloqueia e limpa os campos quando `uid` é null). */
export async function loadTextareasForUser(uid: string | null): Promise<void> {
  await Promise.all(fields.map((field) => loadField(field, uid)));
}
