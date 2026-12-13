export interface ApiRequestOptions {
  token?: string | null;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly messages?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function notImplemented<T>(): Promise<T> {
  return Promise.reject(new ApiError('API client is not implemented', 501));
}

export function get<TResponse>(
  path: string,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  void path;
  void options;
  return notImplemented<TResponse>();
}

export function post<TResponse, TBody = unknown>(
  path: string,
  body?: TBody,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  void path;
  void body;
  void options;
  return notImplemented<TResponse>();
}

export function put<TResponse, TBody = unknown>(
  path: string,
  body?: TBody,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  void path;
  void body;
  void options;
  return notImplemented<TResponse>();
}

export function del<TResponse = void>(
  path: string,
  options?: ApiRequestOptions,
): Promise<TResponse> {
  void path;
  void options;
  return notImplemented<TResponse>();
}
