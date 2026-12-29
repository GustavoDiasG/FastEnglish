import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db, LEGACY_USER_ID } from './app';

/**
 * Copia anotações, links e exercícios do perfil legado ('aluno_fe_classes_global')
 * para o documento privado do usuário autenticado (sem sobrescrever respostas já preenchidas na conta nova, usando merge).
 */
export async function importLegacyDataToUser(targetUid: string): Promise<number> {
  const batch = writeBatch(db);
  let importedCount = 0;

  // 1. Copia 'notes' e 'links' se existirem no perfil antigo e o novo estiver vazio
  for (const key of ['notes', 'links'] as const) {
    const [legacySnap, currentSnap] = await Promise.all([
      getDoc(doc(db, 'users', LEGACY_USER_ID, 'data', key)),
      getDoc(doc(db, 'users', targetUid, 'data', key)),
    ]);

    const legacyContent = legacySnap.exists() ? (legacySnap.data().content as string | undefined) : undefined;
    const currentContent = currentSnap.exists() ? (currentSnap.data().content as string | undefined) : undefined;

    if (legacyContent && legacyContent.trim() && (!currentContent || !currentContent.trim())) {
      batch.set(doc(db, 'users', targetUid, 'data', key), { content: legacyContent }, { merge: true });
      importedCount++;
    }
  }

  // 2. Copia exercícios salvos no perfil antigo
  const legacyExercises = await getDocs(collection(db, 'users', LEGACY_USER_ID, 'exercises'));
  legacyExercises.forEach((docSnap) => {
    const data = docSnap.data();
    if (data && typeof data.answers === 'object' && data.answers !== null) {
      batch.set(doc(db, 'users', targetUid, 'exercises', docSnap.id), { answers: data.answers }, { merge: true });
      importedCount++;
    }
  });

  if (importedCount > 0) {
    await batch.commit();
  }

  return importedCount;
}
