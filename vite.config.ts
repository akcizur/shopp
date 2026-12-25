import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isGitHubPagesBuild =
  process.env.GITHUB_ACTIONS === 'true' &&
  process.env.GITHUB_REPOSITORY?.toLowerCase() === 'akcizur/shopp';

export default defineConfig({
  // Local development stays at "/", while GitHub Pages serves this project at "/shopp/".
  base: isGitHubPagesBuild ? '/shopp/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});
