import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// La demo se genera como un único index.html para poder compartirla sin servidor.
export default defineConfig({ plugins: [react(), viteSingleFile()] });
