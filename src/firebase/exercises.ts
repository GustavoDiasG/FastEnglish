import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { db, USER_ID } from './app';
import { debounce } from '../utils/debounce';
import { updateSaveStatus } from './saveStatus';

/** { [índice do campo]: texto digitado } */
type Answers = Record<string, string>;

const exercisesCol = collection(db, 'users', USER_ID, 'exercises');

export async function loadExerciseAnswers(): Promise<void> {
  try {
    const snapshot = await getDocs(exercisesCol);
    const allAnswers: Record<string, Answers | undefined> = {};
    snapshot.forEach((d) => {
      allAnswers[d.id] = d.data().answers as Answers | undefined;
    });

    document.querySelectorAll<HTMLInputElement>('.exercise-input').forEach((input) => {
      const { exerciseId, inputIndex } = input.dataset;
      if (!exerciseId || inputIndex === undefined) return;
      const value = allAnswers[exerciseId]?.[inputIndex];
      if (value !== undefined) input.value = value;
    });
  } catch (e) {
    console.error('Error loading exercises:', e);
    updateSaveStatus('error');
  }
}

// Alterações aguardando gravação: { exerciseId: { inputIndex: valor } }
const pending: Record<string, Answers> = {};

const saveDebounced = debounce(async () => {
  const batch = writeBatch(db);
  let hasUpdates = false;

  for (const [exerciseId, updates] of Object.entries(pending)) {
    if (Object.keys(updates).length === 0) continue;
    // merge: true faz merge profundo nos mapas, preservando respostas já salvas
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
    // devolve para a fila: as respostas não se perdem e vão no próximo envio
    for (const [id, updates] of Object.entries(snapshotOfPending)) {
      pending[id] = { ...updates, ...pending[id] };
    }
    updateSaveStatus('error');
  }
}, 1500);

export function initExercises(): void {
  // Delegação de eventos: um único listener cobre os ~630 campos
  document.body.addEventListener('input', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || !target.matches('.exercise-input')) return;

    const { exerciseId, inputIndex } = target.dataset;
    if (!exerciseId || inputIndex === undefined) return;

    (pending[exerciseId] ??= {})[inputIndex] = target.value;
    updateSaveStatus('saving');
    saveDebounced();
  });

  void loadExerciseAnswers();
}
