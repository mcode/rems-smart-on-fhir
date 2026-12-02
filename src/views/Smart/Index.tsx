import { useState, useEffect } from 'react';
import FHIR from 'fhirclient/browser';
import App from '../../App';
import Client from 'fhirclient/lib/Client';

const Index = () => {
  const [client, setClient] = useState<Client | null>(null);
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error');
  const errorDescription = params.get('error_description');
  useEffect(() => {
    document.title = 'REMS SMART on FHIR app';
    if (error !== null) return;

    FHIR.oauth2.ready().then(client => {
      setClient(client);
    });
  }, [error]);

  if (error !== null) {
    return (
      <div className="loading" role="alert">
        <h1>SMART authorization failed</h1>
        <p>The EHR could not authorize this launch. Reopen the app from the EHR to try again.</p>
        {error && <p>{error}</p>}
        {errorDescription && <p>{errorDescription}</p>}
      </div>
    );
  }

  return (
    <div>
      {client ? (
        <App client={client} />
      ) : (
        <div className="loading">
          <h1>Getting Client...</h1>
        </div>
      )}
    </div>
  );
};

export default Index;
