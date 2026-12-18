import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { publicSettings } from './settings.mjs';

const defaults = JSON.parse(
  readFileSync(new URL('./public-defaults.json', import.meta.url), 'utf8')
);
const settings = publicSettings(defaults, process.env);
const base = (settings.REACT_APP_VITE_BASE || '/').replace(/\/+$/, '') + '/';
const entities = { '&': '&amp;', '"': '&quot;', '>': '&gt;', '<': '&lt;' };
const index = readFileSync(new URL('./dist/index.html', import.meta.url), 'utf8').replace(
  '/__rems_base__/',
  () => base.replace(/[&"<>]/g, character => entities[character])
);
const runtimeConfig = `globalThis.REMS_SMART_CONFIG = ${JSON.stringify(settings)};\n`;

const app = express();
app.disable('x-powered-by');
app.enable('strict routing');
app.enable('case sensitive routing');

app.use((request, response, next) => {
  let pathname;
  try {
    pathname = decodeURIComponent(request.path);
  } catch {
    response.sendStatus(400);
    return;
  }
  if (/(^\/@|^\/(?:src|node_modules)(?:\/|$)|\/\.|\.map$)/i.test(pathname)) {
    response.sendStatus(404);
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.set('Allow', 'GET, HEAD').sendStatus(405);
    return;
  }
  next();
});

app.get('/runtime-config.js', (_request, response) => {
  response.set('Cache-Control', 'no-store').type('application/javascript').send(runtimeConfig);
});

app.get(
  ['/', '/index.html', '/launch', '/index', '/register', '/help', /^\/help\//],
  (_request, response) => {
    response.type('html').send(index);
  }
);

app.use(
  express.static(fileURLToPath(new URL('./dist', import.meta.url)), {
    dotfiles: 'ignore',
    index: false,
    redirect: false
  })
);
app.use((_request, response) => response.sendStatus(404));

const server = app.listen(4040, '0.0.0.0', () =>
  console.log('SMART on FHIR listening on port 4040')
);
process.once('SIGTERM', () => server.close());
process.once('SIGINT', () => server.close());
