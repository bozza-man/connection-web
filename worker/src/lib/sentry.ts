import { Toucan } from 'toucan-js';
import { Context } from 'hono';

export interface SentryEnv {
  SENTRY_DSN?: string;
  ENVIRONMENT?: string;
}

export function initSentry(request: Request, env: SentryEnv, ctx: ExecutionContext): Toucan {
  const sentry = new Toucan({
    dsn: env.SENTRY_DSN || 'https://96efbf6ec1e26fd21c2c3d8b071ed675@o4509974110732288.ingest.us.sentry.io/4510024923217920',
    context: ctx,
    request,
    environment: env.ENVIRONMENT || 'development',
    release: env.API_VERSION || '1.0.0',
    beforeSend(event) {
      // Filter out sensitive information
      if (event.request?.headers) {
        delete event.request.headers['authorization'];
        delete event.request.headers['cookie'];
      }
      return event;
    },
  });

  // Set user context if available
  sentry.setUser({
    ip_address: request.headers.get('cf-connecting-ip') || 'unknown',
  });

  // Set additional context
  sentry.setTag('worker', 'connection-web-api');
  sentry.setContext('cloudflare', {
    colo: request.cf?.colo,
    country: request.cf?.country,
    city: request.cf?.city,
  });

  return sentry;
}

export function withSentry<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  sentry: Toucan,
  operation: string
) {
  return async (...args: T): Promise<R> => {
    const transaction = sentry.startTransaction({
      name: operation,
      op: 'function',
    });

    try {
      const result = await fn(...args);
      transaction.setStatus('ok');
      return result;
    } catch (error) {
      transaction.setStatus('internal_error');
      sentry.captureException(error);
      throw error;
    } finally {
      transaction.finish();
    }
  };
}

export function captureApiError(
  sentry: Toucan,
  error: unknown,
  context: {
    endpoint?: string;
    method?: string;
    userId?: string;
    additionalData?: Record<string, any>;
  }
) {
  sentry.setContext('api_error', {
    endpoint: context.endpoint,
    method: context.method,
    userId: context.userId,
    ...context.additionalData,
  });

  if (error instanceof Error) {
    sentry.captureException(error);
  } else {
    sentry.captureMessage(`API Error: ${String(error)}`, 'error');
  }
}

export function addSentryToContext(c: Context, sentry: Toucan) {
  c.set('sentry', sentry);
}

export function getSentryFromContext(c: Context): Toucan | undefined {
  return c.get('sentry');
}
