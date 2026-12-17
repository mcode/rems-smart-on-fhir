const { readFileSync, writeFileSync } = require('node:fs');
const { parse } = require('dotenv');
const defaults = parse(readFileSync('.env'));
const publicKeys = [
  'REACT_APP_CLIENT_SCOPES',
  'REACT_APP_DEFAULT_CLIENT_ID',
  'REACT_APP_DEFAULT_ISS',
  'REACT_APP_CLIENT_ID_MAP',
  'REACT_APP_REDIRECT_URI',
  'REACT_APP_ROUTER_BASENAME',
  'REACT_APP_VITE_BASE',
  'REACT_APP_DEVELOPER_MODE',
  'REACT_APP_EPIC_SUPPORTED_QUERIES',
  'REACT_APP_ETASU_STATUS_ENABLED',
  'REACT_APP_PHARMACY_STATUS_ENABLED',
  'REACT_APP_EHR_STORES_QUESTIONNAIRE_RESPONSES',
  'REACT_APP_REMS_ADMIN_SERVER_BASE',
  'REACT_APP_SEND_FHIR_AUTH_ENABLED',
  'INTERMEDIARY_SERVER_BASE',
  'USE_INTERMEDIARY'
];
writeFileSync('public-defaults.json', JSON.stringify(
  Object.fromEntries(publicKeys.map(key => [key, defaults[key] ?? null]))
));
