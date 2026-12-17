const express = require('express');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, 'dist');
const defaults = require('./public-defaults.json');
const settings = Object.fromEntries(
  Object.entries(defaults)
    .map(([key, value]) => [key, process.env[key] ?? value])
    .filter(([, value]) => value !== null)
);

const base = (settings.REACT_APP_VITE_BASE ?? '').replace(/\/+$/, '') + '/';
const htmlEntities = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
const escapedBase = base.replace(/[&"<>]/g, character => htmlEntities[character]);
const index = readFileSync(path.join(dist, 'index.html'), 'utf8')
  .replace('/__rems_base__/', () => escapedBase);
const runtimeConfig = `globalThis.REMS_SMART_CONFIG = ${JSON.stringify(settings)};\n`;

const app = express();
app.disable('x-powered-by');
app.enable('case sensitive routing');
app.enable('strict routing');

const blockedPath = /(^\/@|^\/(?:src|node_modules)(?:\/|$)|\/\.|\.map$)/;
app.use((request, response, next) => {
  let pathname;
  try {
    pathname = decodeURIComponent(request.path);
  } catch {
    response.sendStatus(400);
    return;
  }
  if (blockedPath.test(pathname)) {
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

app.get(['/', '/index.html', '/launch', '/index', '/register', '/help', /^\/help\/.*$/], (_request, response) => {
  response.type('html').send(index);
});

app.use(express.static(dist, { dotfiles: 'ignore', index: false, redirect: false }));
app.use((_request, response) => response.sendStatus(404));

const server = app.listen(4040, '0.0.0.0', () => console.log('SMART on FHIR listening on port 4040'));
process.once('SIGTERM', () => server.close());
process.once('SIGINT', () => server.close());
