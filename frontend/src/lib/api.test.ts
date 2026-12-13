import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from './api';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefixes the base URL and parses JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ events: [] }));
    const client = new ApiClient('http://api.test');

    await expect(client.get('/events')).resolves.toEqual({ events: [] });
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/events', expect.any(Object));
  });

  it('sends the bearer token when one is set', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    const client = new ApiClient('http://api.test');
    client.setToken('token-123');

    await client.get('/auth/me');

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('serialises a JSON body and sets the content type', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    const client = new ApiClient('http://api.test');

    await client.post('/auth/login', { email: 'ada@example.com' });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ email: 'ada@example.com' }));
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
  });

  it('turns an error envelope into ApiError with field errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details: [{ field: 'email', message: 'Enter a valid email' }],
          },
        },
        400,
      ),
    );
    const client = new ApiClient('http://api.test');

    const error = await client.post('/auth/register', {}).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect((error as ApiError).fieldErrors).toEqual({ email: 'Enter a valid email' });
  });

  it('falls back to a readable message when the body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>bad gateway</html>', { status: 502 }));
    const client = new ApiClient('http://api.test');

    const error = await client.get('/events').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain('502');
  });

  it('returns undefined for 204 responses', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const client = new ApiClient('http://api.test');

    await expect(client.request('/events/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('exposes DELETE for destructive actions', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const client = new ApiClient('http://api.test');

    await expect(client.delete('/events/1')).resolves.toBeUndefined();

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('DELETE');
  });

  it('reports a network failure instead of leaking the TypeError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const client = new ApiClient('http://api.test');

    const error = await client.get('/events').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('NETWORK_ERROR');
  });

  it('calls the unauthorized handler on an authenticated 401', async () => {
    const onUnauthorized = vi.fn();
    const client = new ApiClient('http://api.test');
    client.setToken('expired');
    client.setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } }, 401),
    );

    await expect(client.get('/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not treat a failed login as an expired session', async () => {
    const onUnauthorized = vi.fn();
    const client = new ApiClient('http://api.test');
    client.setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }, 401),
    );

    await expect(client.post('/auth/login', {})).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
