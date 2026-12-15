/**
 * A small supertest-style client for the API integration suites.
 *
 * It sends standard `Request`s through a fetch-like transport, so the same test
 * code runs in two modes (see `API_TEST_MODE` in `helpers.ts`):
 *  - in-process: the transport is the Hono app's `app.request()`, which calls
 *    the app's fetch handler directly — no server, no socket, no port.
 *  - live: the transport is global `fetch` against a running API.
 *
 * Only the subset of supertest's API the suites use is implemented.
 */

export type Transport = (path: string, init: RequestInit) => Promise<Response>;

export interface TestResponse {
  status: number;
  statusCode: number;
  /** Parsed JSON body; `{}` for non-JSON responses (as with supertest). */
  body: any;
  text: string;
  /** Lowercase header names. `set-cookie` is an array when present. */
  headers: Record<string, any>;
}

const toTestResponse = async (response: Response): Promise<TestResponse> => {
  const text = await response.text();
  const contentType = response.headers.get('content-type') ?? '';
  let body: unknown = {};
  if (contentType.includes('json') && text) {
    body = JSON.parse(text);
  }

  const headers: Record<string, any> = {};
  response.headers.forEach((value, name) => {
    headers[name] = value;
  });
  const setCookies = response.headers.getSetCookie();
  if (setCookies.length > 0) {
    headers['set-cookie'] = setCookies;
  }
  else {
    delete headers['set-cookie'];
  }

  return { status: response.status, statusCode: response.status, body, text, headers };
};

class TestRequest implements PromiseLike<TestResponse> {
  private readonly headers = new Headers();
  private readonly searchParams = new URLSearchParams();
  private payload: string | undefined;

  constructor(
    private readonly transport: Transport,
    private readonly method: string,
    private readonly path: string,
  ) {}

  set(name: string | Record<string, string>, value?: string): this {
    if (typeof name === 'string') {
      this.headers.set(name, value ?? '');
    }
    else {
      for (const [key, val] of Object.entries(name)) {
        this.headers.set(key, val);
      }
    }
    return this;
  }

  query(params: Record<string, string | number | boolean> | string): this {
    const entries = typeof params === 'string' ?
      new URLSearchParams(params) :
      Object.entries(params).map(([key, value]) => [key, String(value)] as const);
    for (const [key, value] of entries) {
      this.searchParams.append(key, value);
    }
    return this;
  }

  send(data: unknown): this {
    if (typeof data === 'string') {
      // supertest sends bare strings as form data unless told otherwise.
      if (!this.headers.has('content-type')) {
        this.headers.set('content-type', 'application/x-www-form-urlencoded');
      }
      this.payload = data;
    }
    else {
      if (!this.headers.has('content-type')) {
        this.headers.set('content-type', 'application/json');
      }
      this.payload = JSON.stringify(data);
    }
    return this;
  }

  private async execute(): Promise<TestResponse> {
    const query = this.searchParams.toString();
    const separator = this.path.includes('?') ? '&' : '?';
    const path = query ? `${this.path}${separator}${query}` : this.path;
    const response = await this.transport(path, {
      method: this.method,
      headers: this.headers,
      body: this.payload,
      redirect: 'manual',
    });
    return toTestResponse(response);
  }

  then<TResult1 = TestResponse, TResult2 = never>(
    onfulfilled?: ((value: TestResponse) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export const createTestClient = (transport: Transport) => ({
  get: (path: string) => new TestRequest(transport, 'GET', path),
  post: (path: string) => new TestRequest(transport, 'POST', path),
  put: (path: string) => new TestRequest(transport, 'PUT', path),
  patch: (path: string) => new TestRequest(transport, 'PATCH', path),
  delete: (path: string) => new TestRequest(transport, 'DELETE', path),
});

export type TestClient = ReturnType<typeof createTestClient>;
