import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import * as Sentry from '@sentry/cloudflare';

// Import route handlers
import { usersRouter } from './routes/users';
import { connectionsRouter } from './routes/connections';
import { analysisRouter } from './routes/analysis';

// Environment interface
interface Env {
  DB: D1Database;
  SENTRY_DSN?: string;
  ENVIRONMENT?: string;
}

// Initialize Hono app
const app = new Hono<{ Bindings: Env }>();

// Middleware
app.use('*', logger());
app.use('*', prettyJSON());
app.use('*', cors({
  origin: ['http://localhost:3000', 'https://connection-web.pages.dev'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// Initialize Sentry
app.use('*', async (c, next) => {
  if (c.env.SENTRY_DSN) {
    Sentry.init({
      dsn: c.env.SENTRY_DSN,
      environment: c.env.ENVIRONMENT || 'development',
    });
  }
  await next();
});

// Health check endpoint
app.get('/', (c) => {
  return c.json({
    message: 'Connection Web API',
    version: '1.0.0',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.route('/api/users', usersRouter);
app.route('/api/connections', connectionsRouter);
app.route('/api/analysis', analysisRouter);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('API Error:', err);
  
  if (c.env.SENTRY_DSN) {
    Sentry.captureException(err);
  }
  
  return c.json({
    error: 'Internal Server Error',
    message: err.message,
  }, 500);
});

export default app;
