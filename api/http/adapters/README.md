# HTTP adapters

The route handlers in `api/http/handlers/` are **framework-agnostic**. Each one is a pure
function of `(req: HttpRequest, deps: RouteDependencies) => Promise<HttpResult>` that throws
`AppError` subclasses on failure. An *adapter* is the only framework-specific layer: it maps
a native request onto `HttpRequest`, invokes the handler, and writes the `HttpResult`.

The live adapter is Hono (`hono.ts`). Hono was chosen because one app runs on Node (the
Heroku single-process launcher, via `@hono/node-server`) and on fetch-based runtimes such
as Cloudflare Workers, and because `app.request()` drives the whole app in-process. The
HTTP integration tests rely on that to run without a server (see `api/test/helpers.ts`).
What still blocks a Workers deployment is tracked as `cloudflare-workers-blockers` in
`docs/tech-debt.md`.

Errors thrown by handlers propagate to `app.onError` in `api/app.ts`, which turns them into
the standard `{ error: { code, errors } }` response.

## Adding another adapter

Another framework only needs its own version of `registerRoutes`. For example, the same
route tables could be served by **H3** (the Nuxt nitro server):

```ts
import { createRouter, defineEventHandler, getRouterParams, getQuery, readBody, setResponseStatus } from 'h3';
import { logEntryRoutes } from '../routes/log-entries';
import { createRouteDependencies } from '../dependencies';
import { type HttpRequest } from '../types';

export const createH3Router = () => {
  const router = createRouter();

  for (const route of logEntryRoutes) {
    // H3 uses ':param' segments too, so route.path can be used directly.
    const handler = defineEventHandler(async (event) => {
      const httpReq: HttpRequest = {
        method: event.method,
        params: getRouterParams(event),
        query: getQuery(event) as HttpRequest['query'],
        body: ['POST', 'PUT', 'PATCH'].includes(event.method)
          ? await readBody(event).catch(() => undefined)
          : undefined,
        headers: Object.fromEntries(event.headers),
      };

      const deps = await createRouteDependencies();
      const result = await route.handler(httpReq, deps);
      setResponseStatus(event, result.status);
      return result.body;
    });

    const method = route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    router[method](route.path, handler);
  }

  return router;
};
```

A real adapter must also apply `result.cookies` (`maxAge` is in milliseconds), handle
`result.redirect` and `result.raw`, and translate thrown `AppError`s, as `hono.ts` and
`api/app.ts` do.
