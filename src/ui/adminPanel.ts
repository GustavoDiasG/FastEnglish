import type { StudentProfile } from '../firebase/admin';
import { requireElement } from '../utils/dom';

interface AdminPanelOptions {
  /** `null` significa voltar para a própria conta do admin. */
  onSelectStudent(uid: string | null): void;
  onRefresh(): void;
}

export interface AdminPanel {
  setVisible(visible: boolean): void;
  setRefreshing(refreshing: boolean): void;
  renderStudents(students: StudentProfile[], selectedUid: string | null): void;
  showListError(): void;
  /** Mostra o aviso "você está editando outro aluno"; `null` esconde o aviso. */
  showViewing(uid: string | null): void;
}

function formatStudentLabel(profile: StudentProfile): string {
  if (profile.displayName && profile.email) return `${profile.displayName} (${profile.email})`;
  return profile.displayName || profile.email || `UID: ${profile.uid}`;
}

function createOption(value: string, text: string): HTMLOptionElement {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = text;
  return option;
}

export function initAdminPanel({ onSelectStudent, onRefresh }: AdminPanelOptions): AdminPanel {
  const panel = requireElement('admin-panel', HTMLElement);
  const select = requireElement('admin-student-select', HTMLSelectElement);
  const refreshBtn = requireElement('admin-refresh-btn', HTMLButtonElement);
  const countLabel = requireElement('admin-students-count', HTMLElement);
  const banner = requireElement('admin-viewing-banner', HTMLElement);
  const bannerName = requireElement('admin-viewing-name', HTMLElement);

  let students: StudentProfile[] = [];

  select.addEventListener('change', () => onSelectStudent(select.value || null));
  refreshBtn.addEventListener('click', onRefresh);
  requireElement('admin-back-self-btn', HTMLElement).addEventListener('click', () => {
    select.value = '';
    onSelectStudent(null);
  });

  return {
    setVisible(visible) {
      panel.classList.toggle('hidden', !visible);
      if (!visible) banner.classList.add('hidden');
    },

    setRefreshing(refreshing) {
      refreshBtn.disabled = refreshing;
    },

    renderStudents(newStudents, selectedUid) {
      students = newStudents;
      const options = students.map((student) => createOption(student.uid, `🎓 ${formatStudentLabel(student)}`));
      select.replaceChildren(createOption('', '👤 Minha própria conta (Professor / Admin)'), ...options);
      select.value = students.some((student) => student.uid === selectedUid) ? (selectedUid ?? '') : '';
      countLabel.textContent = `${students.length} perfil(is) disponível(is)`;
    },

    showListError() {
      countLabel.textContent = 'Erro ao carregar alunos (verifique firestore.rules)';
    },

    showViewing(uid) {
      if (!uid) {
        banner.classList.add('hidden');
        return;
      }
      const student = students.find((candidate) => candidate.uid === uid);
      bannerName.textContent = student ? formatStudentLabel(student) : uid;
      banner.classList.remove('hidden');
    },
  };
}
