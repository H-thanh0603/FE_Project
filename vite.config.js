import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@reduxjs/toolkit') || id.includes('react-redux') || id.includes('immer') || id.includes('redux')) {
            return 'redux-vendor';
          }
          if (id.includes('react-router') || id.includes('@remix-run/router')) {
            return 'router-vendor';
          }
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
