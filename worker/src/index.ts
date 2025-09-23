import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { initSentry, addSentryToContext, captureApiError } from './lib/sentry';

// Import route handlers
import { usersRouter } from './routes/users';
import { connectionsRouter } from './routes/connections';
import { analysisRouter } from './routes/analysis';
import { socialRouter } from './routes/social';
import { twitter } from './routes/twitter';
import { github } from './routes/github';
import { instagram } from './routes/instagram';

// Environment interface
interface Env {
  DB: D1Database;
  SENTRY_DSN?: string;
  ENVIRONMENT?: string;
  LINKEDIN_CLIENT_ID?: string;
  LINKEDIN_CLIENT_SECRET?: string;
  TWITTER_CLIENT_ID?: string;
  TWITTER_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  INSTAGRAM_CLIENT_ID?: string;
  INSTAGRAM_CLIENT_SECRET?: string;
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
  const sentry = initSentry(c.req.raw, c.env, c.executionCtx);
  addSentryToContext(c, sentry);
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
app.route('/api/social', socialRouter);
app.route('/api/twitter', twitter);
app.route('/api/github', github);
app.route('/api/instagram', instagram);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('API Error:', err);
  
  const sentry = c.get('sentry');
  if (sentry) {
    captureApiError(sentry, err, {
      endpoint: c.req.path,
      method: c.req.method,
    });
  }
  
  return c.json({
    error: 'Internal Server Error',
    message: err.message,
  }, 500);
});

export default app;
