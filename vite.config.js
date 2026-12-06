import { defineConfig } from 'vite';

export default defineConfig({
  // This repository is a project site (repo name differs from the organization name).
  base: '/medzuslovjansky-academy.github.io/',
  build: { outDir: 'dist', sourcemap: false, emptyOutDir: true },
});
