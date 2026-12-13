import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, del, get, post, put } from './api-client';

interface EventSummary {
  id: string;
  name: string;
}

function response(
  body: string,
  status = 200,
  contentType = 'application/json',
): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': contentType },
  });
}

describe('API client', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns a typed JSON response from GET', async () => {
    const events: EventSummary[] = [{ id: 'event-1', name: 'Live show' }];
    fetchMock.mockResolvedValue(response(JSON.stringify(events)));

    const result = await get<EventSummary[]>('/events');

    expect(result).toEqual(events);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/events',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('serializes POST bodies as JSON', async () => {
    fetchMock.mockResolvedValue(response('{"id":"created"}', 201));
    const payload = { name: 'Live show' };

    await post<{ id: string }, typeof payload>('/events', payload);

    const [, init] = fetchMock.mock.calls[0];
    expect(init?.method).toBe('POST');
    expect(init?.headers).toBeInstanceOf(Headers);
    expect(new Headers(init?.headers).get('Content-Type')).toBe(
      'application/json',
    );
    expect(init?.body).toBe(JSON.stringify(payload));
  });

  it('attaches an optional bearer token', async () => {
    fetchMock.mockResolvedValue(response('{"id":"event-1"}'));

    await get<EventSummary>('/events', { token: 'access-token-value' });

    const [, init] = fetchMock.mock.calls[0];
    expect(new Headers(init?.headers).get('Authorization')).toBe(
      'Bearer access-token-value',
    );
  });

  it('sends public requests without an Authorization header', async () => {
    fetchMock.mockResolvedValue(response('{"ok":true}'));

    await get<{ ok: boolean }>('/public');

    const [, init] = fetchMock.mock.calls[0];
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
  });

  it('converts an authenticated 401 response into a typed API error', async () => {
    fetchMock.mockResolvedValue(
      response('{"statusCode":401,"message":"Unauthorized"}', 401),
    );

    const error = await get('/events', { token: 'expired-token' }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 401,
      message: 'Unauthorized',
    });
  });

  it('converts a backend string message into a typed API error', async () => {
    fetchMock.mockResolvedValue(
      response('{"statusCode":409,"message":"Email already registered"}', 409),
    );

    const error = await get('/conflict').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      message: 'Email already registered',
    });
  });

  it('preserves multiple Nest validation messages', async () => {
    fetchMock.mockResolvedValue(
      response(
        JSON.stringify({
          statusCode: 400,
          message: ['email must be an email', 'password is too short'],
          error: 'Bad Request',
        }),
        400,
      ),
    );

    const error = await post('/auth/register', {}).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      messages: ['email must be an email', 'password is too short'],
    });
    expect((error as Error).message).toContain('email must be an email');
    expect((error as Error).message).toContain('password is too short');
  });

  it('converts network failures into a status-zero API error', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await get('/offline').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0 });
    expect((error as Error).message.length).toBeGreaterThan(0);
  });

  it('resolves empty 204 responses as undefined', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(del<void>('/events/event-1')).resolves.toBeUndefined();
  });

  it('handles non-JSON error responses safely', async () => {
    fetchMock.mockResolvedValue(
      response('Service temporarily unavailable', 503, 'text/plain'),
    );

    const error = await get('/outage').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 503,
      message: 'Service temporarily unavailable',
    });
  });

  it('preserves authentication failure status without global logout behavior', async () => {
    fetchMock.mockResolvedValue(
      response('{"statusCode":401,"message":"Invalid email or password"}', 401),
    );

    const error = await post('/auth/login', {
      email: 'person@example.com',
      password: 'not-a-real-password',
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('supports PUT, DELETE, custom headers, and query strings', async () => {
    fetchMock.mockResolvedValueOnce(response('{"name":"Updated"}'));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await put(
      '/events/event-1?source=preview',
      { name: 'Updated' },
      {
        headers: { 'X-Request-Source': 'design-preview' },
      },
    );
    await del('/events/event-1', {
      headers: { 'X-Request-Source': 'cleanup' },
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost:3000/api/events/event-1?source=preview',
    );
    expect(fetchMock.mock.calls[0][1]?.method).toBe('PUT');
    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get('X-Request-Source'),
    ).toBe('design-preview');
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE');
  });

  it('forwards AbortSignal so callers can cancel a request', async () => {
    fetchMock.mockImplementation(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Request aborted', 'AbortError')),
            { once: true },
          );
        }),
    );
    const controller = new AbortController();
    const pending = get('/events/search', { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
  });
});
