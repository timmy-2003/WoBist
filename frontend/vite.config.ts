import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendUrl = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    // Auch im lokalen Netz erreichbar, damit andere Geräte mitspielen können
    host: true,
    port: 5173,
    proxy: {
      '/api': backendUrl,
      '/socket.io': { target: backendUrl, ws: true },
    },
  },
});
