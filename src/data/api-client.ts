/**
 * Calls to the project's own `/api` functions (same origin, relative URLs).
 * Every non-2xx answer becomes an `ApiError` carrying the status and the parsed body,
 * so TanStack Query shows the error state and the page can still read the body.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(path: string, status: number, body: unknown) {
    super(`GET ${path} responded ${String(status)}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

interface ApiGetOptions {
  signal?: AbortSignal;
  /** Access token of the current session, sent as `Authorization: Bearer` (F03 S17). */
  token?: string;
}

/** GET `/api/<path>` and return the JSON body as `unknown` (validate it before use). */
export async function apiGet(
  path: string,
  { signal, token }: ApiGetOptions = {},
): Promise<unknown> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (token !== undefined) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`/api/${path}`, { headers, signal });
  const body = await readBody(response);
  if (!response.ok) throw new ApiError(path, response.status, body);
  return body;
}
