import type { GuidanceResponse } from 'fhir/r4';

export interface etasuStatus {
  color: string;
  display: string | undefined;
}
export function getStatus(etasuResource: GuidanceResponse | null | undefined): etasuStatus {
  let color = '#0c0c0c'; // gray
  let display;
  if (etasuResource?.status === 'success') {
    color = '#5cb85c'; // green
    display = 'Approved';
  } else if (etasuResource?.status === 'data-required') {
    color = '#f0ad4e'; // orange
    display = 'Pending';
  }
  return { color, display };
}
