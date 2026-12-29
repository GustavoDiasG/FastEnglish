/**
 * Conta cujos dados estão abertos na tela: o próprio usuário ou, quando o admin
 * inspeciona um aluno, o aluno. Fonte única usada pelos módulos de gravação.
 */
let activeUid: string | null = null;

export function getActiveUid(): string | null {
  return activeUid;
}

export function setActiveUid(uid: string | null): void {
  activeUid = uid;
}
