export interface FieldError {
  field?: string;
  message: string;
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: FieldError[];
  };
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** First message per field, ready to drop next to an input. */
  get fieldErrors(): Record<string, string> {
    return this.details.reduce<Record<string, string>>((fields, detail) => {
      if (detail.field && !fields[detail.field]) {
        fields[detail.field] = detail.message;
      }
      return fields;
    }, {});
  }
}

export type UnauthorizedHandler = () => void;

const DEFAULT_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

/**
 * Thin, typed wrapper over fetch.
 *
 * It owns three things and nothing else: the base URL, the bearer token, and
 * turning every failure into one `ApiError` shape. Components never look at
 * HTTP status codes directly.
 */
export class ApiClient {
  private token: string | null = null;
  private unauthorizedHandler: UnauthorizedHandler | null = null;

  constructor(private readonly baseUrl: string = DEFAULT_BASE_URL) {}

  setToken(token: string | null): void {
    this.token = token;
  }

  setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
    this.unauthorizedHandler = handler;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);

    if (init.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Could not reach the server. Check your connection and try again.',
      );
    }

    // Only an authenticated 401 means the session died; a failed login is not
    // an expired session.
    if (response.status === 401 && this.token) {
      this.unauthorizedHandler?.();
    }

    if (!response.ok) {
      throw await toApiError(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  }

  delete<T = void>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let envelope: ErrorEnvelope = {};
  try {
    envelope = (await response.json()) as ErrorEnvelope;
  } catch {
    // A proxy or crash can return HTML; the status still tells the story.
  }

  return new ApiError(
    response.status,
    envelope.error?.code ?? 'UNKNOWN_ERROR',
    envelope.error?.message ?? `Request failed with status ${response.status}`,
    envelope.error?.details,
  );
}

/** Shared instance used by the app; tests construct their own. */
export const api = new ApiClient();
