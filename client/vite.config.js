import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api and uploaded images are proxied to the Express server, so cookies stay same-origin.
const api = 'http://localhost:5000';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': api, '/uploads': api, '/placeholder.svg': api } },
});
