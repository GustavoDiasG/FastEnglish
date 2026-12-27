/** @type {import('tailwindcss').Config} */
export default {
  // As seções HTML também usam classes Tailwind, por isso entram no scan
  content: ['./index.html', './src/**/*.{ts,html}'],
  theme: { extend: {} },
  plugins: [],
};
