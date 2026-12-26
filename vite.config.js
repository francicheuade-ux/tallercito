import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // La app y, aparte, la página que abre el cliente para aprobar su presupuesto.
  build: { rolldownOptions: { input: ['index.html', 'presupuesto.html'] } },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web', 'zxing-wasm'] },
});
