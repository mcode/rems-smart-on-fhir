import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import inject from '@rollup/plugin-inject';
import dotenv from 'dotenv';

const require = createRequire(import.meta.url);

dotenv.config(); // load env vars from .env
export default defineConfig({
  plugins: [react(), inject({ Buffer: ['buffer/', 'Buffer'], process: 'process/browser.js' })],
  // Keep the browser shims used by CQL and XML parsing.
  resolve: {
    alias: [
      { find: /^(node:)?buffer$/, replacement: require.resolve('buffer/') },
      { find: /^(node:)?events$/, replacement: require.resolve('events/') },
      { find: /^(node:)?stream$/, replacement: require.resolve('stream-browserify') },
      { find: /^(node:)?timers$/, replacement: require.resolve('timers-browserify') },
      { find: /^(node:)?util$/, replacement: require.resolve('util/') }
    ]
  },
  // Preserve MUI 5's CommonJS imports until they support Vite 8's import behavior.
  legacy: { inconsistentCjsInterop: true },
  envPrefix: 'REACT_APP_',
  preview: {
    allowedHosts: ['.mitre.org', '.elb.us-east-1.amazonaws.com']
  },
  define: {
    global: 'globalThis',
    'import.meta.env.INTERMEDIARY_SERVER_BASE': JSON.stringify(
      process.env.INTERMEDIARY_SERVER_BASE
    ),
    'import.meta.env.USE_INTERMEDIARY': JSON.stringify(process.env.USE_INTERMEDIARY)
  },
  // depending on your application, base can also be "/"
  base: process.env.REACT_APP_VITE_BASE || '/',
  server: {
    port: parseInt(process.env.PORT!),
    open: false,
    host: true,
    allowedHosts: ['.mitre.org', '.elb.us-east-1.amazonaws.com']
  }
});
