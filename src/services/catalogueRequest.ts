import { API_URL } from './apiBase';

// Begin the first read while React loads the storefront bundle. Each consumer
// gets its own response body, including the second mount in development.
let pending: Promise<Response | null> | undefined;
export function warmCatalogue() {
  pending ??= fetch(API_URL + '/api/bouquets').catch(() => null);
}

export async function initialCatalogue() {
  warmCatalogue();
  const request = pending;
  const response = await request;
  if (pending === request) pending = undefined;
  if (!response) throw new Error('Catalogue unavailable');
  return response.clone();
}
