# FastEnglish

Plataforma de estudos de inglês (plano de aulas, gramática, glossário, exercícios e anotações)
com login e progresso salvo por aluno.
Site: https://gustavodiasg.github.io/FastEnglish/

## Stack
Vite · TypeScript · Tailwind CSS · Firebase (Authentication + Firestore) · GitHub Pages

## Desenvolvimento
```bash
npm install
npm run dev        # servidor local com hot reload
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o build localmente
```

## Estrutura
```
index.html              página principal (cabeçalho, modal de login, abas)
firestore.rules         regras de segurança do Firestore
src/main.ts             ponto de entrada
src/session.ts          orquestra login, painel admin e troca de conta
src/sections/*.html     conteúdo de cada aba
src/firebase/           app, auth, admin, gravação automática (exercícios e textos)
src/ui/                 abas, acordeões, modal de login, barra do usuário, painel admin
src/utils/              debounce (com flush/cancel) e requireElement
src/styles/             CSS global + Tailwind
```

## Como funciona o login e o admin
- Cada aluno entra com e-mail e senha ou Google e só acessa `users/{uid}`.
- **Admin/Professor** é quem tem um documento em `admins/{uid}`. Nenhum cliente consegue
  criar esse documento: só o Console do Firebase.
  1. Entre no site com a sua conta.
  2. Console do Firebase → Authentication → Usuários: copie o seu **UID**.
  3. Firestore → Iniciar coleção `admins` → ID do documento = o UID (um campo qualquer, ex.: `ativo: true`).
  4. Recarregue o site: aparece o painel "Acessar conta do aluno".

## Publicar o site (GitHub Pages)
O `npm run dev` é só para desenvolver. Em produção não há servidor npm: a cada push na `main`,
o GitHub Actions gera a pasta `dist/` e a envia para a branch `gh-pages`.

Configuração única: Settings → Pages → *Deploy from a branch* → `gh-pages` / `(root)`.
Não aponte o Pages para uma branch de código: o navegador não executa TypeScript sem o build.

## Publicar as regras do Firestore
As regras do repositório (`firestore.rules`) só valem depois de publicadas:
```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project fe-classes
```
Crie o documento `admins/{uid}` **antes** de publicar, senão você perde o acesso de admin.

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