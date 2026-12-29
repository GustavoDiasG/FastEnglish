import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from './app';
import { debounce } from '../utils/debounce';
import { updateSaveStatus } from './saveStatus';

/** { [índice do campo]: texto digitado } */
type Answers = Record<string, string>;

let activeUid: string | null = null;
let listenerRegistered = false;

// Alterações aguardando gravação: { exerciseId: { inputIndex: valor } }
const pending: Record<string, Answers> = {};

function setInputsDisabled(disabled: boolean, clearValues = false): void {
  document.querySelectorAll<HTMLInputElement>('.exercise-input').forEach((input) => {
    input.disabled = disabled;
    if (clearValues) input.value = '';
  });
}

async function commitPendingForUid(uid: string | null): Promise<void> {
  if (!uid) return;

  const exercisesCol = collection(db, 'users', uid, 'exercises');
  const batch = writeBatch(db);
  let hasUpdates = false;

  for (const [exerciseId, updates] of Object.entries(pending)) {
    if (Object.keys(updates).length === 0) continue;
    batch.set(doc(exercisesCol, exerciseId), { answers: updates }, { merge: true });
    hasUpdates = true;
  }

  const snapshotOfPending = structuredClone(pending);
  for (const key of Object.keys(pending)) delete pending[key];

  if (!hasUpdates) return;
  try {
    await batch.commit();
    updateSaveStatus('saved');
  } catch (e) {
    console.error('Error saving exercises:', e);
    if (activeUid === uid) {
      for (const [id, updates] of Object.entries(snapshotOfPending)) {
        pending[id] = { ...updates, ...pending[id] };
      }
    }
    updateSaveStatus('error');
  }
}

const saveDebounced = debounce(() => {
  void commitPendingForUid(activeUid);
}, 1500);

export function initExercisesListener(): void {
  if (listenerRegistered) return;
  listenerRegistered = true;

  // Inicia desabilitado até o login confirmar o usuário
  setInputsDisabled(true);

  // Delegação de eventos: um único listener cobre todos os campos de exercício
  document.body.addEventListener('input', (e) => {
    if (!activeUid) return;
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || !target.matches('.exercise-input')) return;

    const { exerciseId, inputIndex } = target.dataset;
    if (!exerciseId || inputIndex === undefined) return;

    (pending[exerciseId] ??= {})[inputIndex] = target.value;
    updateSaveStatus('saving');
    saveDebounced();
  });
}

export async function syncExercisesForUser(uid: string | null): Promise<void> {
  // Garante que alterações pendentes da conta anterior (ex.: ao trocar de aluno no modo Admin) sejam salvas antes da troca
  if (activeUid && activeUid !== uid && Object.keys(pending).length > 0) {
    await commitPendingForUid(activeUid);
  }
  activeUid = uid;
  for (const key of Object.keys(pending)) delete pending[key];

  if (!uid) {
    setInputsDisabled(true, true);
    return;
  }

  setInputsDisabled(true, true);

  try {
    const exercisesCol = collection(db, 'users', uid, 'exercises');
    const snapshot = await getDocs(exercisesCol);
    if (activeUid !== uid) return;

    const allAnswers: Record<string, Answers | undefined> = {};
    snapshot.forEach((d) => {
      allAnswers[d.id] = d.data().answers as Answers | undefined;
    });

    document.querySelectorAll<HTMLInputElement>('.exercise-input').forEach((input) => {
      input.disabled = false;
      const { exerciseId, inputIndex } = input.dataset;
      if (!exerciseId || inputIndex === undefined) return;
      const value = allAnswers[exerciseId]?.[inputIndex];
      if (value !== undefined) input.value = value;
    });
  } catch (e) {
    console.error('Error loading exercises:', e);
    setInputsDisabled(false);
    updateSaveStatus('error');
  }
}
