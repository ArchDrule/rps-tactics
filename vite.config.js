import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite собирает проект, плагин react понимает JSX.
// Блок `test` — настройки Vitest: тесты движка запускаются в Node, без браузера.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});
