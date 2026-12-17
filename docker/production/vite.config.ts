import { defineConfig } from 'vite';
import config from '../../vite.config';

export default defineConfig({
  ...config,
  base: './',
  plugins: [
    ...(config.plugins ?? []),
    {
      name: 'rems-container-config',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/env.ts')) {
          return code.replace('from(import.meta.env)', 'from(globalThis.REMS_SMART_CONFIG)');
        }
        if (id.endsWith('/src/index.tsx')) {
          return code.replace(
            'process.env.REACT_APP_ROUTER_BASENAME',
            'globalThis.REMS_SMART_CONFIG.REACT_APP_ROUTER_BASENAME'
          );
        }
      },
      transformIndexHtml: {
        order: 'post',
        handler() {
          return [
            { tag: 'base', attrs: { href: '/__rems_base__/' }, injectTo: 'head-prepend' },
            { tag: 'script', attrs: { src: './runtime-config.js' }, injectTo: 'head-prepend' }
          ];
        }
      }
    }
  ]
});
