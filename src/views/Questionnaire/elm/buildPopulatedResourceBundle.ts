import Client from 'fhirclient/lib/Client';
import { LogType, OrderResource } from '../SmartApp';
import { Bundle, FhirResource } from 'fhir/r4';
import * as env from 'env-var';

interface Queries {
  [key: string]: string;
}

const getPerformer = (request: OrderResource): string | undefined => {
  if (request.resourceType === 'DeviceRequest') {
    return request.performer?.reference;
  } else if (request.resourceType === 'ServiceRequest') {
    return request.performer?.[0]?.reference;
  } else if (request.resourceType === 'MedicationRequest') {
    return request.requester?.reference;
  } else if (request.resourceType === 'MedicationDispense') {
    return request.performer?.[0]?.actor.reference;
  }
  return undefined;
};

function getLocalPharmacyReference(smart: Client, reference?: string) {
  const base = `${smart.state.serverUrl.replace(/\/+$/, '')}/`;
  const path = reference?.startsWith(base) ? reference.slice(base.length) : reference;
  return path &&
    /^(HealthcareService|Organization|Location)\/(?!\.{1,2}$)[A-Za-z0-9.-]{1,64}$/.test(path)
    ? path
    : undefined;
}

async function fetchPharmacyResources(
  smart: Client,
  request: OrderResource
): Promise<{ resources: FhirResource[]; error?: Error }> {
  const performer =
    request.resourceType === 'MedicationRequest' ? request.dispenseRequest?.performer : undefined;
  const reference = getLocalPharmacyReference(smart, performer?.reference);
  if (!reference || reference.startsWith('Location/')) {
    return { resources: [] };
  }

  const pharmacy = await smart.request<FhirResource>(reference);
  if (pharmacy?.resourceType !== 'HealthcareService') {
    return { resources: pharmacy?.resourceType === 'Organization' ? [pharmacy] : [] };
  }

  const references = [
    pharmacy.providedBy?.reference,
    ...(pharmacy.location ?? []).map(location => location.reference)
  ];
  const related = await Promise.allSettled(
    references.flatMap(reference => {
      const path = getLocalPharmacyReference(smart, reference);
      return path ? [smart.request<FhirResource>(path)] : [];
    })
  );
  const resources = related.flatMap(result =>
    result.status === 'fulfilled' ? [result.value] : []
  );
  const failure = related.find(result => result.status === 'rejected');
  return { resources: [pharmacy, ...resources], error: failure?.reason };
}

function doSearch(
  smart: Client,
  type: string,
  fhirVersion: string,
  request: OrderResource,
  callback: (n: FhirResource[] | null, e?: Error) => void
) {
  const epicQueries = env.get('REACT_APP_EPIC_SUPPORTED_QUERIES').asBool();
  if (epicQueries && type === 'MedicationStatement') {
    callback([]);
    return;
  }

  const q: Queries = {};
  let usePatient = true;
  // setup the query for Practitioner and Coverage
  // TODO - handle other resource not associated with Patient?
  const performer = getPerformer(request);
  const practitionerId = performer?.match(/(?:^|\/)Practitioner\/([^/]+)/)?.[1];
  switch (type) {
    case 'HealthcareService':
      // Pharmacy is selected by the order, rather than by a patient search.
      fetchPharmacyResources(smart, request).then(
        ({ resources, error }) => callback(resources, error),
        processError(smart, callback)
      );
      return;
    case 'PractitionerRole':
    case 'Practitioner':
      usePatient = false;
      if (epicQueries) {
        if (type === 'PractitionerRole') {
          if (!practitionerId) {
            callback([]);
            return;
          }
          smart
            .request(`PractitionerRole?practitioner=${practitionerId}`, {
              resolveReferences: ['location', 'organization'],
              flat: true,
              graph: false
            })
            .then(
              result => {
                const roles: FhirResource[] = result?.data ?? [];
                const references: Record<string, FhirResource> = result?.references ?? {};
                callback([...roles, ...Object.values(references)]);
              },
              processError(smart, callback)
            );
          return;
        }

        if (performer?.includes('PractitionerRole/')) {
          smart.request(performer, { resolveReferences: 'practitioner', flat: true }).then(
            result => {
              const practitioner = result?.practitioner;
              callback(practitioner?.resourceType === 'Practitioner' ? [practitioner] : []);
            },
            processError(smart, callback)
          );
          return;
        }

        q._id = practitionerId ?? '';
        break;
      }

      q._id = performer || '';
      if (type === 'PractitionerRole') {
        smart
          .request(`PractitionerRole?practitioner=${performer}`, {
            resolveReferences: ['location', 'organization'],
            flat: true,
            graph: false
          })
          .then(result => {
            console.log(result);
            const finalResult = [];
            if (result && result.data) {
              finalResult.push(result.data[0]);
              if (result.references) {
                Object.keys(result.references).forEach(e => {
                  finalResult.push(result.references[e]);
                });
              }
              callback(finalResult);
            }
          }, console.error);
      } else if (performer) {
        if (performer.includes('PractitionerRole')) {
          q._id = ''; // Not implemented
        } else if (performer.includes('Practitioner')) {
          q._id = performer.split('/')[1];
        }
        smart.request(performer, { resolveReferences: 'practitioner', flat: true }).then(result => {
          if (result && result.practitioner) {
            request.performer = { reference: 'Practitioner/' + result.practitioner.id };
            callback([result.practitioner]);
          }
        }, console.error);
      }

      console.log(q._id);
      break;
    case 'Coverage':
      switch (fhirVersion.toUpperCase()) {
        case 'STU3':
          if (request.extension) {
            if (request.extension.length > 0) {
              q._id =
                (request.extension[0] &&
                  request.extension[0].valueReference &&
                  request.extension[0].valueReference.reference) ||
                '';
              console.log(q._id);
            } else {
              console.log('No extension/coverage found!');
            }
          }
          break;
        case 'R4':
          if (
            (request.resourceType === 'DeviceRequest' ||
              request.resourceType === 'MedicationRequest' ||
              request.resourceType === 'ServiceRequest') &&
            request.insurance
          ) {
            if (request.insurance.length > 0) {
              q._id = (request.insurance[0] && request.insurance[0].reference) || '';
              console.log(q._id);
            } else {
              console.log('No insurance/coverage found!');
            }
          }
          break;
        default:
          // unknown version
          break;
      }
      break;
    case 'MedicationStatement':
      smart
        .request(`${type}?patient=${smart.patient.id}`, {
          resolveReferences: 'medicationReference',
          flat: true,
          graph: false
        })
        .then(result => {
          const finalResult: FhirResource[] = [];
          // TODO: This system should be untangled, reference resolution and resource gathering shouldn't be done separately
          if (result && result.data) {
            if (result.references) {
              Object.keys(result.references).forEach(e => {
                finalResult.push(result.references[e]);
              });
            }
            callback(finalResult);
          }
        }, console.error);
      break;
  }

  // If this is for Epic, there are some specific modifications needed for the queries to work properly
  if (epicQueries) {
    switch (type) {
      case 'Observation':
        // Epic requires you to specify a category or code search parameter, so search on all categories
        q.category = [
          'social-history',
          'vital-signs',
          'imaging',
          'laboratory',
          'procedure',
          'survey',
          'exam',
          'therapy'
        ].join(',');
        break;
      case 'MedicationOrder':
        // Epic returns only active meds by default, so we need to specifically ask for other types
        q.status = ['active', 'completed', 'stopped', 'on-hold', 'draft', 'entered-in-error'].join(
          ','
        );
        break;
      default:
      //nothing
    }
  }
  const query = new URLSearchParams();
  Object.keys(q).forEach(parameter => {
    query.set(parameter, q[parameter]);
  });

  if (usePatient) {
    smart
      .request(`${type}?patient=${smart.patient.id}&${query}`)
      .then(processSuccess(smart, [], callback), processError(smart, callback));
  } else if (q._id) {
    smart
      .request(`${type}?${query}`)
      .then(processSuccess(smart, [], callback), processError(smart, callback));
  } else {
    // No valid ID to search with (e.g., missing coverage) - call callback with empty results
    console.log(`No valid identifier for ${type}, skipping fetch`);
    callback([]);
  }
}

function processSuccess(
  smart: Client,
  resources: FhirResource[],
  callback: (n: FhirResource[] | null, e?: Error) => void
) {
  return (response: FhirResource) => {
    if (response && response.resourceType === 'Bundle') {
      if (response.entry) {
        response.entry.forEach(function (e) {
          if (e.resource) {
            resources.push(e.resource);
          }
        });
      }
      if (response.link && response.link.some(l => l.relation === 'next' && l.url != null)) {
        // There is a next page, so recursively process that before we do the callback
        const requestUrl = response.link.find(e => {
          return e.relation === 'next';
        });
        if (requestUrl) {
          smart
            .request(requestUrl)
            .then(processSuccess(smart, resources, callback), processError(smart, callback));
        }
      } else {
        callback(resources);
      }
    } else {
      callback(null, new Error('Failed to parse response'));
    }
  };
}

function processError(_smart: Client, callback: (n: FhirResource[] | null, e?: Error) => void) {
  return (error: Error) => {
    callback(null, error);
  };
}

function buildPopulatedResourceBundle(
  smart: Client,
  neededResources: string[],
  fhirVersion: string,
  request: OrderResource,
  consoleLog: (a: string, b: LogType, c?: unknown) => void
) {
  return new Promise<Bundle>(function (resolve, reject) {
    console.log('waiting for patient');
    consoleLog('waiting for patient', 'infoClass');
    if (smart.patient.id) {
      consoleLog(smart.patient.id, 'infoClass');
    }
    smart.patient.read().then(
      pt => {
        console.log('got pt', pt);
        consoleLog('got pt:' + pt, 'infoClass');
        const entryResources: FhirResource[] = [pt];
        const readResources = (neededResources: string[], callback: () => void) => {
          const r = neededResources.pop();
          if (r == null) {
            callback();
          } else if (r === 'Patient') {
            readResources(neededResources, callback);
          } else {
            doSearch(smart, r, fhirVersion, request, (results, error) => {
              if (results) {
                entryResources.push(...results);
              }
              if (error) {
                consoleLog(`Error fetching ${r}`, 'errorClass', error);
              }
              readResources(neededResources, callback);
            });
          }
        };

        // at least grab patient
        if (!neededResources) {
          neededResources = [];
          neededResources.push('Patient');
        }
        readResources(neededResources.slice(), () => {
          const bundle: Bundle = {
            resourceType: 'Bundle',
            type: 'collection',
            entry: entryResources.map(r => ({ resource: r }))
          };
          resolve(bundle);
        });
      },
      error => {
        console.log(error);
        reject(error);
      }
    );
  });
}

export default buildPopulatedResourceBundle;
