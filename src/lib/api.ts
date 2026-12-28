import Constants from 'expo-constants';

import { getSupabase } from '@/lib/supabase';

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/i;
const IP_OR_LOCALHOST = /^(localhost|\d+\.\d+\.\d+\.\d+)$/;

/**
 * Where the Node API is. A deployed (public) EXPO_PUBLIC_API_URL is used as it is. During
 * development the API runs on the same computer as the Expo dev server, so its host is taken from
 * the dev server's address (`devHostUri`, e.g. "192.168.1.113:8081"): when the computer's Wi-Fi
 * address changes, the app follows it without editing .env.local. The protocol and port still come
 * from EXPO_PUBLIC_API_URL (default http and 3000). Tunnel addresses are not the computer, so they
 * are ignored and EXPO_PUBLIC_API_URL is used.
 */
export function resolveApiUrl(configured: string | undefined, devHostUri: string | undefined) {
  const url = configured?.trim().replace(/\/+$/, '') || undefined;
  const parts = url ? /^(https?):\/\/([^/:?#]+)(?::(\d+))?/i.exec(url) : null;
  if (url && (!parts || !LOCAL_HOST.test(parts[2]))) return url; // deployed API, or a value we can't read
  const devHost = devHostUri?.split(':')[0];
  if (!devHost || !IP_OR_LOCALHOST.test(devHost)) return url;
  const port = parts ? parts[3] : '3000';
  return `${parts?.[1] ?? 'http'}://${devHost}${port ? `:${port}` : ''}`;
}

/**
 * The dev server's address. On a phone Expo gives it; in a browser the page itself was served by
 * the dev server, so its address is the page's (e.g. localhost:8081 on the laptop).
 */
function devServerHost() {
  if (typeof window !== 'undefined' && window.location?.host) return window.location.host;
  return Constants?.expoConfig?.hostUri;
}

/** The API address in use; shown in "can't reach the server" messages. */
export const apiBaseUrl = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, devServerHost());
const baseUrl = apiBaseUrl;

/** Sent with an edit: the updated_at the form opened with. The server refuses (409) if it changed since. */
export type Versioned = { expected_updated_at?: string };

/** The server's answer when an edit was based on an older version. */
export const isEditConflict = (cause: unknown) => cause instanceof ApiRequestError && cause.status === 409 && /changed somewhere else/.test(cause.message);

export class ApiRequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

/**
 * The message to show for a failed answer. The API's "Invalid request." alone tells the user
 * nothing, so its first field problem is added; a page that isn't JSON at all (a proxy's 502 page,
 * a server that is starting) gets a plain sentence instead of "Unexpected token <".
 */
async function failure(response: Response) {
  const result = await response.json().catch(() => null);
  if (typeof result?.error !== 'string') {
    return new ApiRequestError(response.status >= 500
      ? 'The Wanderly server had a problem. Please try again in a moment.'
      : `The request failed (${response.status}). Please try again.`, response.status);
  }
  const detail = Array.isArray(result.details) ? result.details[0] : null;
  if (detail?.message) {
    const field = typeof detail.field === 'string' && detail.field ? `${detail.field.replace(/_/g, ' ')}: ` : '';
    return new ApiRequestError(`${field}${detail.message}`, response.status);
  }
  return new ApiRequestError(result.error, response.status);
}

/** `timeoutMs`: how long to wait for the API (AI answers can take up to a minute). */
export async function apiRequest<T>(path: string, method = 'GET', body?: unknown, { timeoutMs = 15000 } = {}): Promise<T> {
  if (!baseUrl) throw new Error('Add EXPO_PUBLIC_API_URL to .env.local and reload the app.');
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  if (!data.session) throw new ApiRequestError('Sign in to access your travel data.', 401);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    if (!response.ok) throw await failure(response);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

/** A request that needs no sign-in (public share-link pages). Never sends a token. */
export async function publicRequest<T>(path: string): Promise<T> {
  if (!baseUrl) throw new Error('Add EXPO_PUBLIC_API_URL to .env.local and reload the app.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseUrl}${path}`, { signal: controller.signal });
    if (!response.ok) throw await failure(response);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}
