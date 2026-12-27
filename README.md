# FastEnglish

Plataforma de estudos de inglês (plano de aulas, gramática, glossário, exercícios e anotações).
Site: https://gustavodiasg.github.io/FastEnglish/

## Stack
Vite · TypeScript · Tailwind CSS · Firebase (Firestore) · GitHub Pages

## Desenvolvimento
```bash
npm install
npm run dev        # servidor local com hot reload
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o build localmente
```

## Estrutura
```
index.html           página principal
src/main.ts          ponto de entrada
src/sections/*.html  conteúdo de cada aba
src/firebase/        conexão e persistência (Firestore)
src/ui/              abas e acordeões
src/styles/          CSS global + Tailwind
```

---
## Histórico de atualizações
Update 28/12 -> 
-- Adicionados:
+25 exercicios Rev 2
Present cotinuous ( +20 verb+prep+verb-ing / +20 futuro)
+20 exercicios  Semana  6
+8 dialogos
-- Atualizado:
tabela de verbos (movida para aba Glossário) +  verbos + tabela participio
observação one (substantivo repetido) - movida para  Glossario ->  Prep,Conj
Contagem  - adicionada  na tabela  Glossario  ->  numeros ordinais
Vocabulário Animais
Gramatica Semanas 3 + 6 + 8 (atualizadas)
-- Nova Aba Links 
Dialogos e videos para listening e shadowing

patch-test-2 -> 
abas particionadas
iframes da aba links estilizados (falta título a direita)

tab-content -> padding-top: 1.5rem; alterado para 1rem