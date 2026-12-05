// Use the storefront origin in production so HttpOnly session cookies are first-party.
export function browserApiBase(hostname: string | undefined, configured?: string): string {
  if (hostname === 'jamebouquets.in' || hostname === 'www.jamebouquets.in') return '/backend';
  return (configured || (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1'
    ? 'https://jame-bouquets.onrender.com'
    : 'http://localhost:3000')).replace(/\/$/, '');
}

export const API_URL = browserApiBase(
  typeof window === 'undefined' ? undefined : window.location.hostname,
  import.meta.env?.VITE_API_URL,
);
