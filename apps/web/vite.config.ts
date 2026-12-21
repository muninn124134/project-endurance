import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Same-origin in development: the refresh cookie stays first-party and SameSite=Strict works.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
