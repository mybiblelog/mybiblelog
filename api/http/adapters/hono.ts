import { type Context, type Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { createRouteDependencies } from '../dependencies';
import { InvalidRequestError } from '../errors/http-errors';
import { type HttpRequest, type RouteDefinition, type RouteDependencies } from '../types';

/** Reads the request body the way the old Express `json()`/`urlencoded()` parsers did. */
const readBody = async (c: Context): Promise<unknown> => {
  const contentType = c.req.header('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const text = await c.req.text();
    // An empty JSON body parses to `{}`, matching Express's body-parser.
    if (!text) { return {}; }
    try {
      return JSON.parse(text);
    }
    catch {
      throw new InvalidRequestError();
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return c.req.parseBody();
  }
  return undefined;
};

/**
 * Query parameters: a single value is a string and a repeated key is an array
 * (`?filterTags=a&filterTags=b`), as Express's parser produced. Handlers that
 * accept repeated keys check `Array.isArray`.
 */
const readQuery = (c: Context): HttpRequest['query'] => {
  const query: Record<string, string | string[]> = {};
  for (const [key, values = []] of Object.entries(c.req.queries())) {
    query[key] = values.length === 1 ? values[0]! : values;
  }
  return query as HttpRequest['query'];
};

/**
 * Client IP for rate-limit keying. One proxy (Heroku's router) sits in front
 * of the app, so the client address is the rightmost `X-Forwarded-For` entry,
 * the one that proxy appended.
 */
const clientIp = (c: Context): string | undefined => {
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const hops = forwarded.split(',');
    return hops[hops.length - 1]?.trim() || undefined;
  }
  // On Node, @hono/node-server exposes the raw `IncomingMessage` as `env.incoming`.
  // Absent elsewhere (e.g. in-process `app.request()` in tests).
  return c.env?.incoming?.socket?.remoteAddress;
};

/**
 * Hono adapter. Registers a list of framework-neutral `RouteDefinition`s on a
 * Hono app.
 *
 * For each route it: maps the Hono request onto a normalized `HttpRequest`,
 * resolves the production dependencies, invokes the pure handler, and writes the
 * returned `HttpResult`. Thrown errors propagate to `app.onError` (see
 * `api/app.ts`), which produces the standard `{ error }` envelope.
 */
export const registerRoutes = (app: Hono, routes: RouteDefinition[]): void => {
  // Resolve dependencies once, lazily on the first request. Deferring (rather
  // than building them at registration time) avoids triggering a DB connection
  // at import time; memoizing avoids rebuilding them on every request.
  let depsPromise: Promise<RouteDependencies> | undefined;
  const getDeps = (): Promise<RouteDependencies> => (depsPromise ??= createRouteDependencies());

  for (const route of routes) {
    app.on(route.method, route.path, async (c) => {
      const deps = await getDeps();
      const httpReq: HttpRequest = {
        method: c.req.method,
        params: c.req.param() as HttpRequest['params'],
        query: readQuery(c),
        body: await readBody(c),
        headers: c.req.header(),
        ip: clientIp(c),
        path: c.req.path,
      };
      const result = await route.handler(httpReq, deps);
      for (const cookie of result.cookies ?? []) {
        if (cookie.value === null) {
          deleteCookie(c, cookie.name, { path: '/' });
        }
        else {
          const { maxAge, ...options } = cookie.options ?? {};
          setCookie(c, cookie.name, cookie.value, {
            path: '/',
            ...options,
            // `CookieOptions.maxAge` is in milliseconds (the Express convention);
            // the Set-Cookie Max-Age attribute is in seconds.
            ...(maxAge !== undefined && { maxAge: Math.floor(maxAge / 1000) }),
          });
        }
      }
      // A handler returns exactly one of: a redirect, a raw (non-JSON) body,
      // or the standard JSON envelope.
      if (result.redirect !== undefined) {
        return c.redirect(result.redirect, result.status as Parameters<Context['redirect']>[1]);
      }
      if (result.raw !== undefined) {
        // Raw bodies are strings, so declare UTF-8 unless the handler chose a charset.
        const { contentType } = result.raw;
        const header = contentType.includes('charset=') ? contentType : `${contentType}; charset=utf-8`;
        return c.body(result.raw.body, result.status as never, { 'Content-Type': header });
      }
      return c.json(result.body, result.status as never);
    });
  }
};
