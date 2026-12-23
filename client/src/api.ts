/** An error whose message is plain English and safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The full JSON error from the server, for errors that carry extra details. */
    readonly data: unknown = null,
  ) {
    super(message);
  }
}

/** Calls the backend and returns its JSON. Throws an ApiError if anything goes wrong. */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  // Files are sent as FormData, and the browser sets the right header for those itself.
  const isJson = options.body !== undefined && !(options.body instanceof FormData);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
      body: isJson ? JSON.stringify(options.body) : (options.body as FormData | undefined),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error ?? 'Something went wrong. Please try again in a moment.', response.status, data);
  }
  return data as T;
}
