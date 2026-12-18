const publicKeys = [
  'INTERMEDIARY_SERVER_BASE',
  'REACT_APP_CLIENT_ID_MAP',
  'REACT_APP_CLIENT_SCOPES',
  'REACT_APP_DEFAULT_CLIENT_ID',
  'REACT_APP_DEFAULT_ISS',
  'REACT_APP_DEVELOPER_MODE',
  'REACT_APP_EHR_STORES_QUESTIONNAIRE_RESPONSES',
  'REACT_APP_EPIC_SUPPORTED_QUERIES',
  'REACT_APP_ETASU_STATUS_ENABLED',
  'REACT_APP_PHARMACY_STATUS_ENABLED',
  'REACT_APP_REDIRECT_URI',
  'REACT_APP_REMS_ADMIN_SERVER_BASE',
  'REACT_APP_ROUTER_BASENAME',
  'REACT_APP_SEND_FHIR_AUTH_ENABLED',
  'REACT_APP_VITE_BASE',
  'USE_INTERMEDIARY'
];

export function publicSettings(defaults, overrides = {}) {
  return Object.fromEntries(
    publicKeys.flatMap(key => {
      const value = overrides[key] ?? defaults[key];
      return value === undefined ? [] : [[key, value]];
    })
  );
}
