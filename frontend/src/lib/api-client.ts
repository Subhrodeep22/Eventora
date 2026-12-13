export interface ApiRequestOptions {
  token?: string | null;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

const DEFAULT_API_BASE_URL = 'http://localhost:3000/api';
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly messages?: string[];

  constructor(message: string, status: number, messages?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
  }
}

function makeUrl(path: string): string {
  return new URL(path.replace(/^\/+/, ''), `${API_BASE_URL}/`).toString();
}

function getErrorDetails(
  text: string,
  status: number,
): { message: string; messages?: string[] } {
  const fallbackMessage = `Request failed with status ${status}`;

  if (!text.trim()) {
    return { message: fallbackMessage };
  }

  try {
    const body: unknown = JSON.parse(text);

    if (typeof body === 'string') {
      return { message: body };
    }

    if (body && typeof body === 'object' && 'message' in body) {
      const message = body.message;

      if (typeof message === 'string' && message.trim()) {
        return { message };
      }

      if (Array.isArray(message)) {
        const messages = message.filter(
          (item): item is string => typeof item === 'string' && item.length > 0,
        );

        if (messages.length > 0) {
          return { message: messages.join('. '), messages };
        }
      }
    }

    if (body && typeof body === 'object' && 'error' in body) {
      const error = body.error;
      if (typeof error === 'string' && error.trim()) {
        return { message: error };
      }
    }
  } catch {
    const plainText = text.trim();
    if (plainText.length <= 500 && !/<\/?[a-z][\s\S]*>/i.test(plainText)) {
      return { message: plainText };
    }
  }

  return { message: fallbackMessage };
}

async function request<TResponse>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  let response: Response;
  try {
    response = await fetch(makeUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
    });
  } catch (error) {
    if (
      options.signal?.aborted ||
      (error instanceof Error && error.name === 'AbortError')
    ) {
      throw error;
    }

    throw new ApiError(
      'Unable to connect to the server. Check your connection and try again.',
      0,
    );
  }

  let responseText: string;
  try {
    responseText = await response.text();
  } catch (error) {
    if (
      options.signal?.aborted ||
      (error instanceof Error && error.name === 'AbortError')
    ) {
      throw error;
    }

    throw new ApiError(
      'The server response could not be read. Please try again.',
      response.status,
    );
  }

  if (!response.ok) {
    const details = getErrorDetails(responseText, response.status);
    throw new ApiError(details.message, response.status, details.messages);
  }

  if (response.status === 204 || responseText.trim() === '') {
    return undefined as TResponse;
  }

  try {
    return JSON.parse(responseText) as TResponse;
  } catch {
    throw new ApiError(
      'The server returned an invalid JSON response.',
      response.status,
    );
  }
}

export function get<TResponse>(
  path: string,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  return request<TResponse>('GET', path, undefined, options);
}

export function post<TResponse, TBody = unknown>(
  path: string,
  body?: TBody,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  return request<TResponse>('POST', path, body, options);
}

export function put<TResponse, TBody = unknown>(
  path: string,
  body?: TBody,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  return request<TResponse>('PUT', path, body, options);
}

export function del<TResponse = void>(
  path: string,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  return request<TResponse>('DELETE', path, undefined, options);
}
