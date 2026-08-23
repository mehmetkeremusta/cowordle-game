import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Multiplayer cannot work offline. A generated PWA service worker only
  // risks keeping an obsolete socket URL/browser bundle alive, so Legacy is
  // intentionally shipped as a normal web app.
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    open: false
  }
});
