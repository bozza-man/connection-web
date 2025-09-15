import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { SocialAuthManager, TokenEncryption, RateLimitManager } from '../lib/social-auth';
import { ConnectionDiscoveryEngine } from '../lib/discovery-engine';
import { getSentryFromContext, captureApiError } from '../lib/sentry';
import type { Env } from '../index';

// Validation schemas
const initiateAuthSchema = z.object({
  platform: z.enum(['linkedin']),
  redirect_url: z.string().url().optional()
});

const callbackSchema = z.object({
  platform: z.enum(['linkedin']),
  code: z.string(),
  state: z.string()
});

const syncConnectionsSchema = z.object({
  social_account_id: z.string(),
  options: z.object({
    limit: z.number().min(1).max(500).optional(),
    include_metadata: z.boolean().optional()
  }).optional()
});

export const socialRouter = new Hono<{ Bindings: Env }>();

// Initialize managers (these would be configured with actual credentials in production)
const getAuthManager = (env: Env) => {
  return new SocialAuthManager({
    linkedin: {
      clientId: env.LINKEDIN_CLIENT_ID || 'demo_client_id',
      clientSecret: env.LINKEDIN_CLIENT_SECRET || 'demo_client_secret',
      scopes: ['r_liteprofile', 'r_emailaddress', 'w_member_social']
    }
  });
};

const rateLimitManager = new RateLimitManager();

// GET /social/accounts - List user's connected social accounts
socialRouter.get('/accounts', async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    // In a real app, you'd get user_id from authentication
    const user_id = c.req.query('user_id') || 'demo_user';
    
    const stmt = c.env.DB.prepare(`
      SELECT 
        id, platform, platform_user_id, username, display_name, 
        profile_url, avatar_url, token_expires_at, last_sync_at, 
        sync_enabled, created_at, updated_at,
        CASE 
          WHEN token_expires_at > datetime('now') THEN 'active'
          ELSE 'expired'
        END as token_status
      FROM social_accounts 
      WHERE user_id = ? 
      ORDER BY created_at DESC
    `);
    
    const result = await stmt.bind(user_id).all();
    
    return c.json({
      success: true,
      data: result.results || [],
      count: result.results?.length || 0
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/accounts',
        method: 'GET'
      });
    }
    
    return c.json({
      success: false,
      error: 'Failed to fetch social accounts'
    }, 500);
  }
});

// POST /social/auth/initiate - Start OAuth flow
socialRouter.post('/auth/initiate', zValidator('json', initiateAuthSchema), async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    const { platform, redirect_url } = c.req.valid('json');
    // In a real app, you'd get user_id from authentication
    const user_id = c.req.query('user_id') || 'demo_user';
    
    const authManager = getAuthManager(c.env);
    const redirectUri = `${new URL(c.req.url).origin}/api/social/auth/callback`;
    
    const { authUrl, state } = await authManager.initiateAuth(
      platform,
      user_id,
      redirectUri,
      redirect_url
    );
    
    // Store state in database for persistence
    const stateId = nanoid();
    await c.env.DB.prepare(`
      INSERT INTO oauth_states (id, user_id, platform, redirect_url, expires_at)
      VALUES (?, ?, ?, ?, datetime('now', '+15 minutes'))
    `).bind(stateId, user_id, platform, redirect_url || null).run();
    
    return c.json({
      success: true,
      data: {
        auth_url: authUrl,
        state: state,
        platform: platform,
        expires_in: 900 // 15 minutes
      }
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/auth/initiate',
        method: 'POST'
      });
    }
    
    return c.json({
      success: false,
      error: error.message || 'Failed to initiate authentication'
    }, 500);
  }
});

// GET /social/auth/callback - Handle OAuth callback
socialRouter.get('/auth/callback', zValidator('query', callbackSchema), async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    const { platform, code, state } = c.req.valid('query');
    const authManager = getAuthManager(c.env);
    const redirectUri = `${new URL(c.req.url).origin}/api/social/auth/callback`;
    
    // Exchange code for token
    const { token, userId, redirectUrl } = await authManager.handleCallback(
      platform,
      code,
      state,
      redirectUri
    );
    
    // Get user profile from the platform
    const profile = await authManager.getUserProfile(platform, token);
    
    // Encrypt tokens before storing
    const encryptedAccessToken = await TokenEncryption.encrypt(token.access_token, 'demo_key');
    const encryptedRefreshToken = token.refresh_token ? 
      await TokenEncryption.encrypt(token.refresh_token, 'demo_key') : null;
    
    // Store or update social account
    const accountId = nanoid();
    await c.env.DB.prepare(`
      INSERT OR REPLACE INTO social_accounts (
        id, user_id, platform, platform_user_id, username, display_name,
        profile_url, avatar_url, access_token, refresh_token, token_expires_at,
        sync_enabled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, true, datetime('now'), datetime('now'))
    `).bind(
      accountId,
      userId,
      platform,
      profile.id,
      profile.username || null,
      profile.name,
      profile.profile_url,
      profile.avatar_url || null,
      encryptedAccessToken,
      encryptedRefreshToken,
      new Date(token.expires_at).toISOString()
    ).run();
    
    // Clean up OAuth state
    await c.env.DB.prepare(`DELETE FROM oauth_states WHERE id = ?`).bind(state).run();
    
    // Redirect to success page or return JSON
    if (redirectUrl) {
      return c.redirect(`${redirectUrl}?success=true&platform=${platform}&account_id=${accountId}`);
    }
    
    return c.json({
      success: true,
      data: {
        account_id: accountId,
        platform: platform,
        profile: profile,
        message: 'Account connected successfully'
      }
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/auth/callback',
        method: 'GET'
      });
    }
    
    // Redirect to error page or return JSON
    const errorUrl = c.req.query('redirect_url');
    if (errorUrl) {
      return c.redirect(`${errorUrl}?error=true&message=${encodeURIComponent(error.message)}`);
    }
    
    return c.json({
      success: false,
      error: error.message || 'Authentication failed'
    }, 500);
  }
});

// POST /social/sync - Sync connections from a social account
socialRouter.post('/sync', zValidator('json', syncConnectionsSchema), async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    const { social_account_id, options = {} } = c.req.valid('json');
    
    // Get social account details
    const accountResult = await c.env.DB.prepare(`
      SELECT * FROM social_accounts WHERE id = ? AND sync_enabled = true
    `).bind(social_account_id).first();
    
    if (!accountResult) {
      return c.json({
        success: false,
        error: 'Social account not found or sync disabled'
      }, 404);
    }
    
    // Check rate limits
    const canProceed = await rateLimitManager.checkLimit(
      accountResult.platform,
      accountResult.user_id,
      100, // 100 requests per hour
      3600000 // 1 hour window
    );
    
    if (!canProceed) {
      const resetTime = await rateLimitManager.getResetTime(accountResult.platform, accountResult.user_id);
      return c.json({
        success: false,
        error: 'Rate limit exceeded',
        rate_limit: {
          reset_time: resetTime?.toISOString(),
          remaining: 0
        }
      }, 429);
    }
    
    // Create discovery job
    const jobId = nanoid();
    await c.env.DB.prepare(`
      INSERT INTO discovery_jobs (
        id, user_id, social_account_id, platform, status, created_at
      ) VALUES (?, ?, ?, ?, 'pending', datetime('now'))
    `).bind(jobId, accountResult.user_id, social_account_id, accountResult.platform).run();
    
    // Start background sync using the discovery engine
    try {
      await c.env.DB.prepare(`
        UPDATE discovery_jobs SET status = 'running', started_at = datetime('now') WHERE id = ?
      `).bind(jobId).run();
      
      const authManager = getAuthManager(c.env);
      const discoveryEngine = new ConnectionDiscoveryEngine(c.env.DB);
      
      // Decrypt token
      const decryptedToken = await TokenEncryption.decrypt(accountResult.access_token, 'demo_key');
      const token = {
        access_token: decryptedToken,
        refresh_token: accountResult.refresh_token ? 
          await TokenEncryption.decrypt(accountResult.refresh_token, 'demo_key') : undefined,
        expires_at: new Date(accountResult.token_expires_at).getTime(),
        expires_in: Math.max(0, Math.floor((new Date(accountResult.token_expires_at).getTime() - Date.now()) / 1000)),
        token_type: 'Bearer',
        scope: 'r_liteprofile'
      };
      
      // Get connections from platform
      const connections = await authManager.getConnections(accountResult.platform, token, options);
      
      // Process connections with intelligent deduplication
      const discoveryResult = await discoveryEngine.processDiscoveredConnections(
        accountResult.user_id,
        social_account_id,
        connections,
        jobId,
        {
          deduplicate: true,
          strength_threshold: 3,
          include_metadata: true
        }
      );
      
      // Update last sync time
      await c.env.DB.prepare(`
        UPDATE social_accounts SET last_sync_at = datetime('now') WHERE id = ?
      `).bind(social_account_id).run();
      
      return c.json({
        success: true,
        data: {
          job_id: jobId,
          connections_found: discoveryResult.connections_found.length,
          total_processed: discoveryResult.total_processed,
          duplicates_found: discoveryResult.duplicates_found,
          errors: discoveryResult.errors,
          status: 'completed'
        }
      });
      
    } catch (syncError) {
      // Update job status to failed
      await c.env.DB.prepare(`
        UPDATE discovery_jobs SET 
          status = 'failed',
          error_message = ?,
          completed_at = datetime('now')
        WHERE id = ?
      `).bind(syncError.message, jobId).run();
      
      throw syncError;
    }
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/sync',
        method: 'POST'
      });
    }
    
    return c.json({
      success: false,
      error: error.message || 'Failed to sync connections'
    }, 500);
  }
});

// GET /social/jobs - List discovery jobs
socialRouter.get('/jobs', async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    // In a real app, you'd get user_id from authentication
    const user_id = c.req.query('user_id') || 'demo_user';
    const limit = parseInt(c.req.query('limit') || '20');
    const offset = parseInt(c.req.query('offset') || '0');
    
    const stmt = c.env.DB.prepare(`
      SELECT 
        dj.*,
        sa.platform,
        sa.display_name as account_name
      FROM discovery_jobs dj
      JOIN social_accounts sa ON dj.social_account_id = sa.id
      WHERE dj.user_id = ?
      ORDER BY dj.created_at DESC
      LIMIT ? OFFSET ?
    `);
    
    const result = await stmt.bind(user_id, limit, offset).all();
    
    return c.json({
      success: true,
      data: result.results || [],
      pagination: {
        limit,
        offset,
        count: result.results?.length || 0
      }
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/jobs',
        method: 'GET'
      });
    }
    
    return c.json({
      success: false,
      error: 'Failed to fetch discovery jobs'
    }, 500);
  }
});

// DELETE /social/accounts/:id - Disconnect social account
socialRouter.delete('/accounts/:id', async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    const accountId = c.req.param('id');
    // In a real app, you'd get user_id from authentication and verify ownership
    
    // Delete the social account (cascade will handle related records)
    const result = await c.env.DB.prepare(`
      DELETE FROM social_accounts WHERE id = ?
    `).bind(accountId).run();
    
    if (result.changes === 0) {
      return c.json({
        success: false,
        error: 'Social account not found'
      }, 404);
    }
    
    return c.json({
      success: true,
      message: 'Social account disconnected successfully'
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: `/social/accounts/${c.req.param('id')}`,
        method: 'DELETE'
      });
    }
    
    return c.json({
      success: false,
      error: 'Failed to disconnect social account'
    }, 500);
  }
});

// GET /social/stats - Get social media integration statistics
socialRouter.get('/stats', async (c) => {
  const sentry = getSentryFromContext(c);
  
  try {
    // In a real app, you'd get user_id from authentication
    const user_id = c.req.query('user_id') || 'demo_user';
    
    // Get account stats
    const accountStats = await c.env.DB.prepare(`
      SELECT 
        platform,
        COUNT(*) as account_count,
        SUM(CASE WHEN sync_enabled THEN 1 ELSE 0 END) as active_accounts,
        SUM(CASE WHEN token_expires_at > datetime('now') THEN 1 ELSE 0 END) as valid_tokens
      FROM social_accounts 
      WHERE user_id = ?
      GROUP BY platform
    `).bind(user_id).all();
    
    // Get discovery stats
    const discoveryStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_jobs,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_jobs,
        SUM(connections_found) as total_connections_discovered,
        AVG(connections_found) as avg_connections_per_job
      FROM discovery_jobs 
      WHERE user_id = ?
    `).bind(user_id).first();
    
    // Get auto-discovered connections count
    const autoConnections = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM connections 
      WHERE from_user_id = ? AND auto_discovered = true
    `).bind(user_id).first();
    
    return c.json({
      success: true,
      data: {
        accounts: {
          by_platform: accountStats.results || [],
          total_accounts: accountStats.results?.reduce((sum, stat) => sum + stat.account_count, 0) || 0,
          active_accounts: accountStats.results?.reduce((sum, stat) => sum + stat.active_accounts, 0) || 0
        },
        discovery: {
          total_jobs: discoveryStats?.total_jobs || 0,
          completed_jobs: discoveryStats?.completed_jobs || 0,
          total_connections_discovered: discoveryStats?.total_connections_discovered || 0,
          avg_connections_per_job: Math.round((discoveryStats?.avg_connections_per_job || 0) * 10) / 10
        },
        connections: {
          auto_discovered_count: autoConnections?.count || 0
        }
      }
    });
    
  } catch (error) {
    if (sentry) {
      captureApiError(sentry, error, {
        endpoint: '/social/stats',
        method: 'GET'
      });
    }
    
    return c.json({
      success: false,
      error: 'Failed to fetch social media statistics'
    }, 500);
  }
});

export default socialRouter;
