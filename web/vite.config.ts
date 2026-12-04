import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const port = Number(process.env.CLOUDTASK_WEB_PORT ?? 8788);
const proxy = { '/api': `http://127.0.0.1:${process.env.CLOUDTASK_API_PORT ?? 3000}` };
export default defineConfig({
  plugins: [react()],
  server: { port, proxy },
  preview: { port, proxy },
});
