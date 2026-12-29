import '@fontsource-variable/inter';
import './styles/style.css';
import { registerPersistentTextarea } from './firebase/persistence';
import { initExercisesListener, refreshExerciseInputs } from './firebase/exercises';
import { initSession } from './session';
import { initAccordion, syncAccordionAria } from './ui/accordion';
import { initTabs, loadEagerTabs, loadLazyTabsWhenIdle } from './ui/tabs';
import { requireElement } from './utils/dom';

async function main(): Promise<void> {
  // 1. Abas: toda aba que termina de carregar recebe acordeões e campos de exercício no estado certo
  initTabs({
    onTabLoaded: (_tab, container) => {
      syncAccordionAria(container);
      refreshExerciseInputs(container);
    },
  });
  await loadEagerTabs(); // precisa vir antes de tudo que procura elementos das abas leves

  // 2. Prepara listeners de exercícios, anotações e links (os dados carregam por UID após o login)
  initExercisesListener();
  registerPersistentTextarea('notes', 'notes-textarea');
  registerPersistentTextarea('links', 'links-textarea');

  // 3. Interações da interface e login
  initAccordion(requireElement('tabs-content', HTMLElement));
  initSession();

  // 4. Abas pesadas (gramática, glossário, exercícios) carregam quando o navegador estiver ocioso
  loadLazyTabsWhenIdle();
}

void main();
