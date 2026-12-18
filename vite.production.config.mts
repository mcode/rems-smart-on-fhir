import { defineConfig } from 'vite';
import config from './vite.config.ts';

export default defineConfig({
  ...config,
  base: './',
  plugins: [
    ...(config.plugins ?? []),
    {
      name: 'smart-production-settings',
      transformIndexHtml: {
        order: 'post',
        handler: () => [
          { tag: 'base', attrs: { href: '/__rems_base__/' }, injectTo: 'head-prepend' },
          { tag: 'script', attrs: { src: './runtime-config.js' }, injectTo: 'head-prepend' }
        ]
      }
    }
  ]
});
