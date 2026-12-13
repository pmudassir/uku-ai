import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `--mode phone` serves over self-signed HTTPS: phones only allow getUserMedia in secure contexts.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
}));
