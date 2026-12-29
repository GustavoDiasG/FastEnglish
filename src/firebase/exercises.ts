import { collection, doc, getDocs, writeBatch, type QuerySnapshot } from 'firebase/firestore';
import { db } from './app';
import { getActiveUid } from './activeUser';
import { registerFlusher } from './pendingSaves';
import { updateSaveStatus } from './saveStatus';
import { debounce } from '../utils/debounce';

/** { [índice do campo]: texto digitado } */
type Answers = Record<string, string>;
/** { [id do exercício]: respostas } */
type AnswersByExercise = Record<string, Answers>;

const SAVE_DELAY_MS = 1500;

/** Respostas salvas da conta aberta. Também servem para preencher abas carregadas depois. */
let savedAnswers: AnswersByExercise = {};
let inputsEnabled = false;

/** Alterações digitadas e ainda não gravadas, e a conta a quem elas pertencem. */
let pending: AnswersByExercise = {};
let pendingUid: string | null = null;

let listenerRegistered = false;

function readAnswers(snapshot: QuerySnapshot): AnswersByExercise {
  const result: AnswersByExercise = {};
  snapshot.forEach((exerciseDoc) => {
    const answers = exerciseDoc.data().answers as Answers | undefined;
    if (answers) result[exerciseDoc.id] = answers;
  });
  return result;
}

/**
 * Preenche (e libera ou bloqueia) os campos de exercício dentro de `root`.
 * Chamada ao trocar de conta e sempre que uma aba com exercícios termina de carregar.
 */
export function refreshExerciseInputs(root: ParentNode = document): void {
  root.querySelectorAll<HTMLInputElement>('.exercise-input').forEach((input) => {
    const { exerciseId, inputIndex } = input.dataset;
    const saved = exerciseId && inputIndex !== undefined ? savedAnswers[exerciseId]?.[inputIndex] : undefined;
    input.disabled = !inputsEnabled;
    input.value = saved ?? '';
  });
}

function discardPending(): void {
  saveDebounced.cancel();
  pending = {};
  pendingUid = null;
}

/** Devolve à fila o que não foi gravado, para tentar de novo no próximo envio. */
function requeue(uid: string, failed: AnswersByExercise): void {
  if (pendingUid && pendingUid !== uid) return; // já há edições de outra conta: não misturar
  pendingUid = uid;
  for (const [exerciseId, answers] of Object.entries(failed)) {
    pending[exerciseId] = { ...answers, ...pending[exerciseId] };
  }
}

async function commitPending(): Promise<void> {
  const uid = pendingUid;
  const changes = pending;
  pending = {};
  pendingUid = null;
  if (!uid || Object.keys(changes).length === 0) return;

  const exercisesCol = collection(db, 'users', uid, 'exercises');
  const batch = writeBatch(db);
  for (const [exerciseId, answers] of Object.entries(changes)) {
    // merge: true preserva as respostas já salvas dos outros campos do exercício
    batch.set(doc(exercisesCol, exerciseId), { answers }, { merge: true });
  }

  try {
    await batch.commit();
    updateSaveStatus('saved');
  } catch (e) {
    console.error('Error saving exercises:', e);
    requeue(uid, changes);
    updateSaveStatus('error');
  }
}

const saveDebounced = debounce(commitPending, SAVE_DELAY_MS);

async function flushExercises(): Promise<void> {
  saveDebounced.cancel();
  await commitPending();
}

function queueChange(uid: string, exerciseId: string, inputIndex: string, value: string): void {
  if (pendingUid && pendingUid !== uid) void commitPending(); // envia antes o que era da conta anterior
  pendingUid = uid;
  (pending[exerciseId] ??= {})[inputIndex] = value;
  updateSaveStatus('saving');
  saveDebounced();
}

export function initExercisesListener(): void {
  if (listenerRegistered) return;
  listenerRegistered = true;
  registerFlusher(flushExercises);

  // Delegação de eventos: um único listener cobre todos os campos, mesmo os de abas carregadas depois
  document.body.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('.exercise-input')) return;

    const uid = getActiveUid();
    const { exerciseId, inputIndex } = input.dataset;
    if (!uid || !inputsEnabled || !exerciseId || inputIndex === undefined) return;

    queueChange(uid, exerciseId, inputIndex, input.value);
  });
}

/** Carrega as respostas da conta `uid` (ou bloqueia e limpa os campos quando `uid` é null). */
export async function loadExercisesForUser(uid: string | null): Promise<void> {
  savedAnswers = {};
  inputsEnabled = false;
  refreshExerciseInputs();

  if (!uid) {
    discardPending(); // sem login não há para onde enviar
    return;
  }

  try {
    const snapshot = await getDocs(collection(db, 'users', uid, 'exercises'));
    if (getActiveUid() !== uid) return; // a conta já mudou durante a espera

    savedAnswers = readAnswers(snapshot);
    inputsEnabled = true;
    refreshExerciseInputs();
  } catch (e) {
    console.error('Error loading exercises:', e);
    // Os campos continuam bloqueados: digitar agora poderia sobrescrever respostas já salvas.
    updateSaveStatus('loadError');
  }
}
