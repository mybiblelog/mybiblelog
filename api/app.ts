import { Hono, type MiddlewareHandler } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { swaggerUI } from '@hono/swagger-ui';
import swaggerSpec, { publicSwaggerSpec } from './config/swagger';
import { getConfig } from './config';
import apiRouter from './http/router';
import { ApiResponse } from './http/response';
import { AppError } from './http/errors/app-error';
import { InternalError } from './http/errors/internal-error';
import { NotFoundError, UnauthorizedError } from './http/errors/http-errors';

const errorBody = (error: AppError): ApiResponse => ({
  error: {
    code: error.code,
    errors: error.details,
  },
});

const buildApp = (): Hono => {
  const config = getConfig();
  const isProduction = config.nodeEnv === 'production';
  const allowedOrigin = new URL(config.siteUrl).origin;
  const app = new Hono();

  app.use(compress());

  // Security headers. The dev-only Swagger UI page loads its assets from a CDN
  // with an inline bootstrap script, which this CSP would block, so it is exempt.
  const securityHeaders = secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
    crossOriginEmbedderPolicy: false, // Disable COEP to avoid issues with external resources
  });
  app.use((c, next) => (!isProduction && c.req.path.startsWith('/api/docs')) ? next() : securityHeaders(c, next));

  // CORS: only allow specific origins.
  const isAllowedOrigin = (origin: string): boolean => {
    // Allow the configured site URL
    if (origin === config.siteUrl) { return true; }
    // In development, allow localhost / 127.0.0.1 with any port
    if (!isProduction && (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))) {
      return true;
    }
    return false;
  };
  // A disallowed Origin fails the request with a 500.
  app.use(async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !isAllowedOrigin(origin)) {
      throw new Error('Not allowed by CORS');
    }
    await next();
  });
  // Requests with no Origin (mobile apps, curl) get no CORS headers.
  app.use(cors({
    origin: (origin) => (origin && isAllowedOrigin(origin) ? origin : null),
    credentials: true,
  }));

  if (config.nodeEnv !== 'test') {
    app.use(logger());
  }

  // Origin-based CSRF protection:
  // Reject state-changing requests when an Origin header is present
  // and does not match our configured site URL.
  const csrfProtection: MiddlewareHandler = async (c, next) => {
    const method = c.req.method.toUpperCase();
    const origin = c.req.header('origin');
    if ((method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') && origin) {
      let requestOrigin: string;
      try {
        requestOrigin = new URL(origin).origin;
      }
      catch {
        throw new UnauthorizedError();
      }

      // Mirror the CORS policy: allow any localhost origin in development.
      const isDevLocalhost = !isProduction && requestOrigin.startsWith('http://localhost:');
      if (!isDevLocalhost && requestOrigin !== allowedOrigin) {
        throw new UnauthorizedError();
      }
    }
    await next();
  };
  app.use(csrfProtection);

  // Redirect insecure requests. One proxy (Heroku's router) sits in front of the
  // app and reports the original scheme in X-Forwarded-Proto.
  if (isProduction && config.siteUrl.includes('https://')) {
    app.use(async (c, next) => {
      const host = c.req.header('host') ?? '';
      const proto = c.req.header('x-forwarded-proto') ?? new URL(c.req.url).protocol.replace(':', '');
      if (proto !== 'https' && !host.includes('localhost')) {
        console.log('Redirecting API request to HTTPS');
        const url = new URL(c.req.url);
        return c.redirect(`https://${host}${url.pathname}${url.search}`);
      }
      await next();
    });
  }

  if (!isProduction) {
    app.get('/api/docs', (c) => c.redirect('/api/docs/', 301));
    // The UI loads the full (non-public) spec, which is only served outside production.
    app.get('/api/docs/', swaggerUI({ url: '/api/docs/openapi.json', title: 'My Bible Log API' }));
    app.get('/api/docs/openapi.json', (c) => c.json(swaggerSpec));
  }
  app.get('/api/openapi.json', (c) => c.json(publicSwaggerSpec));

  // Router
  app.route('/api', apiRouter);

  app.notFound((c) => c.json(errorBody(new NotFoundError()), 404));

  // Handle any other errors
  app.onError((err, c) => {
    const error = err instanceof AppError ? err : new InternalError();
    if (!(err instanceof AppError) && config.nodeEnv !== 'test') {
      console.error(err);
    }
    return c.json(errorBody(error), error.status as never);
  });

  return app;
};

export default buildApp;
