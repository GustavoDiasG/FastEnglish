import '@fontsource-variable/inter';
import './styles/style.css';
import { setupPersistence } from './firebase/persistence';
import { initExercises } from './firebase/exercises';
import { initTabs, loadTabsContent } from './ui/tabs';
import { initAccordion } from './ui/accordion';

async function main(): Promise<void> {
  // 1. Injeta o HTML das abas (precisa vir antes de tudo que procura elementos)
  await loadTabsContent();

  // 2. Carrega e salva respostas dos exercícios, anotações e links
  initExercises();
  void setupPersistence('notes', 'notes-textarea');
  void setupPersistence('links', 'links-textarea');

  // 3. Interações da interface
  initTabs();
  initAccordion();
}

void main();
