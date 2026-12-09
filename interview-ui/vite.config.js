import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-router-dom': path.resolve(__dirname, 'src/shims/react-router-dom.js'),
      'pdfjs-dist/build/pdf.js': 'pdfjs-dist/build/pdf.mjs',
      '@mediapipe/tasks-vision': path.resolve(__dirname, 'src/shims/empty.js')
    }
  },
  build: {
    outDir: path.resolve(__dirname, '../frontend/interview-app'),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/main.jsx'),
      output: {
        entryFileNames: 'interview-app.js',
        chunkFileNames: 'interview-chunk-[name].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.css')) {
            return 'interview-app.css';
          }
          return 'assets/[name][extname]';
        }
      }
    }
  }
});
