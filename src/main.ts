import '@fontsource-variable/inter';
import './styles/style.css';
import { registerPersistentTextarea } from './firebase/persistence';
import { initExercisesListener } from './firebase/exercises';
import { initTabs, loadTabsContent } from './ui/tabs';
import { initAccordion } from './ui/accordion';
import { initAuthUI } from './ui/authUI';

async function main(): Promise<void> {
  // 1. Injeta o HTML das abas (precisa vir antes de tudo que procura elementos no DOM)
  await loadTabsContent();

  // 2. Prepara listeners de exercícios, anotações e links (os dados carregam por UID após o login)
  initExercisesListener();
  registerPersistentTextarea('notes', 'notes-textarea');
  registerPersistentTextarea('links', 'links-textarea');

  // 3. Interações da interface e autenticação Firebase
  initTabs();
  initAccordion();
  initAuthUI();
}

void main();
