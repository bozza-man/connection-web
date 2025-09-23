/**
 * Twitter/X API Routes
 * Handles Twitter-specific social media integration endpoints
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { TwitterConnector } from '../lib/connectors/twitter';
import { SocialAuthManager } from '../lib/social-auth';
import { ConnectionDiscoveryEngine } from '../lib/discovery-engine';

type Env = {
  DB: D1Database;
  TWITTER_CLIENT_ID: string;
  TWITTER_CLIENT_SECRET: string;
  SENTRY_DSN: string;
};

const twitter = new Hono<{ Bindings: Env }>();

// Validation schemas
const twitterAuthSchema = z.object({
  platform: z.literal('twitter'),
  redirect_url: z.string().url()
});

const twitterCallbackSchema = z.object({
  code: z.string(),
  state: z.string(),
  code_verifier: z.string()
});

const twitterSyncSchema = z.object({
  analysis_type: z.enum(['interactions', 'mentions', 'hashtags', 'conversations']).optional().default('interactions'),
  max_tweets: z.number().min(1).max(100).optional().default(50)
});

/**
 * Initiate Twitter OAuth flow
 */
twitter.post(
  '/auth/initiate',
  zValidator('query', z.object({ user_id: z.string() })),
  zValidator('json', twitterAuthSchema),
  async (c) => {
    try {
      const { user_id } = c.req.valid('query');
      const { redirect_url } = c.req.valid('json');

      const connector = new TwitterConnector(
        c.env.TWITTER_CLIENT_ID,
        c.env.TWITTER_CLIENT_SECRET
      );

      // Generate OAuth state and PKCE parameters
      const state = `twitter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const codeVerifier = connector.generateCodeVerifier();
      const codeChallenge = await connector.generateCodeChallenge(codeVerifier);
      
      // Store OAuth state in database
      await c.env.DB.prepare(`
        INSERT INTO oauth_states (id, user_id, platform, redirect_url, expires_at)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        state,
        user_id,
        'twitter',
        redirect_url,
        new Date(Date.now() + 15 * 60 * 1000).toISOString()
      ).run();
      
      // Store code verifier separately (in production, use secure storage)
      // For now, we'll include it in the state for simplicity

      const authUrl = connector.generateAuthUrl(
        `${new URL(c.req.url).origin}/api/twitter/auth/callback`,
        state,
        codeChallenge
      );

      return c.json({
        success: true,
        data: {
          auth_url: authUrl,
          state: state,
          platform: 'twitter',
          expires_in: 900 // 15 minutes
        }
      });

    } catch (error) {
      console.error('Twitter OAuth initiation error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth initiation failed'
      }, 500);
    }
  }
);

/**
 * Handle Twitter OAuth callback
 */
twitter.post(
  '/auth/callback',
  zValidator('json', twitterCallbackSchema),
  async (c) => {
    try {
      const { code, state, code_verifier } = c.req.valid('json');

      const authManager = new SocialAuthManager(c.env.DB);
      const oauthState = await authManager.validateOAuthState(state, 'twitter');

      if (!oauthState) {
        return c.json({
          success: false,
          error: 'Invalid or expired OAuth state'
        }, 400);
      }

      const connector = new TwitterConnector(
        c.env.TWITTER_CLIENT_ID,
        c.env.TWITTER_CLIENT_SECRET
      );

      // Exchange code for tokens
      const tokenData = await connector.exchangeCodeForToken(
        code,
        oauthState.redirect_url,
        code_verifier
      );

      // Get user profile
      const profile = await connector.getUserProfile(
        'me', // Will need to get actual username from token
        tokenData.access_token
      );

      // Store account and tokens
      const accountId = await authManager.storeAccount(
        oauthState.user_id,
        'twitter',
        profile,
        tokenData.access_token,
        tokenData.refresh_token,
        tokenData.expires_in
      );

      // Store Twitter-specific profile data
      await c.env.DB.prepare(`
        INSERT OR REPLACE INTO twitter_accounts (
          user_id, twitter_user_id, username, display_name, bio,
          followers_count, following_count, tweet_count, verified,
          profile_image_url, location, website, twitter_created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        oauthState.user_id,
        profile.twitter_user_id,
        profile.username,
        profile.display_name,
        profile.bio || null,
        profile.followers_count,
        profile.following_count,
        profile.tweet_count,
        profile.verified,
        profile.profile_image_url || null,
        profile.location || null,
        profile.website || null,
        profile.created_at
      ).run();

      // Clean up OAuth state
      await authManager.cleanupOAuthState(state);

      return c.json({
        success: true,
        data: {
          account_id: accountId,
          profile: profile,
          platform: 'twitter'
        }
      });

    } catch (error) {
      console.error('Twitter OAuth callback error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth callback failed'
      }, 500);
    }
  }
);

/**
 * Sync Twitter connections and interactions
 */
twitter.post(
  '/sync',
  zValidator('query', z.object({ user_id: z.string() })),
  zValidator('json', twitterSyncSchema),
  async (c) => {
    try {
      const { user_id } = c.req.valid('query');
      const { analysis_type, max_tweets } = c.req.valid('json');

      // Get Twitter account
      const account = await c.env.DB.prepare(`
        SELECT sa.*, ta.twitter_user_id, ta.username
        FROM social_accounts sa
        JOIN twitter_accounts ta ON sa.user_id = ta.user_id
        WHERE sa.user_id = ? AND sa.platform = 'twitter' AND sa.is_active = 1
      `).bind(user_id).first();

      if (!account) {
        return c.json({
          success: false,
          error: 'No active Twitter account found'
        }, 404);
      }

      const connector = new TwitterConnector(
        c.env.TWITTER_CLIENT_ID,
        c.env.TWITTER_CLIENT_SECRET
      );

      // Create discovery job
      const discoveryEngine = new ConnectionDiscoveryEngine(c.env.DB);
      const jobId = `twitter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Start background analysis
      const result = await performTwitterAnalysis(
        connector,
        account,
        analysis_type,
        max_tweets,
        c.env.DB
      );

      // Job completed successfully

      return c.json({
        success: true,
        data: {
          job_id: jobId,
          analysis_type,
          connections_discovered: result.connections_discovered,
          interactions_analyzed: result.total_interactions,
          tweets_processed: result.tweets_processed,
          status: 'completed'
        }
      });

    } catch (error) {
      console.error('Twitter sync error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed'
      }, 500);
    }
  }
);

/**
 * Get Twitter account details
 */
twitter.get(
  '/account',
  zValidator('query', z.object({ user_id: z.string() })),
  async (c) => {
    try {
      const { user_id } = c.req.valid('query');

      const account = await c.env.DB.prepare(`
        SELECT 
          ta.*,
          sa.is_active,
          sa.last_sync_at,
          sa.created_at as account_created_at
        FROM twitter_accounts ta
        JOIN social_accounts sa ON ta.user_id = sa.user_id AND sa.platform = 'twitter'
        WHERE ta.user_id = ?
      `).bind(user_id).first();

      if (!account) {
        return c.json({
          success: false,
          error: 'Twitter account not found'
        }, 404);
      }

      return c.json({
        success: true,
        data: account
      });

    } catch (error) {
      console.error('Get Twitter account error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get account'
      }, 500);
    }
  }
);

/**
 * Get Twitter interaction analytics
 */
twitter.get(
  '/analytics',
  zValidator('query', z.object({ 
    user_id: z.string(),
    timeframe: z.enum(['7d', '30d', '90d']).optional().default('30d')
  })),
  async (c) => {
    try {
      const { user_id, timeframe } = c.req.valid('query');

      const days = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : 90;
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      // Get Twitter account
      const account = await c.env.DB.prepare(`
        SELECT twitter_user_id FROM twitter_accounts WHERE user_id = ?
      `).bind(user_id).first();

      if (!account) {
        return c.json({
          success: false,
          error: 'Twitter account not found'
        }, 404);
      }

      // Get interaction statistics
      const stats = await c.env.DB.prepare(`
        SELECT 
          interaction_type,
          COUNT(*) as count,
          COUNT(DISTINCT target_user_id) as unique_targets
        FROM twitter_interactions 
        WHERE source_user_id = ? AND timestamp >= ?
        GROUP BY interaction_type
      `).bind(account.twitter_user_id, cutoffDate).all();

      // Get top interactions
      const topInteractions = await c.env.DB.prepare(`
        SELECT 
          target_user_id,
          COUNT(*) as interaction_count,
          GROUP_CONCAT(DISTINCT interaction_type) as interaction_types,
          MAX(timestamp) as last_interaction
        FROM twitter_interactions 
        WHERE source_user_id = ? AND timestamp >= ?
        GROUP BY target_user_id
        ORDER BY interaction_count DESC
        LIMIT 10
      `).bind(account.twitter_user_id, cutoffDate).all();

      // Get hashtag usage
      const hashtags = await c.env.DB.prepare(`
        SELECT hashtag, usage_count, last_used
        FROM twitter_hashtag_usage 
        WHERE user_id = ? AND last_used >= ?
        ORDER BY usage_count DESC
        LIMIT 20
      `).bind(user_id, cutoffDate).all();

      return c.json({
        success: true,
        data: {
          timeframe,
          interaction_stats: stats.results,
          top_interactions: topInteractions.results,
          hashtag_usage: hashtags.results,
          summary: {
            total_interactions: stats.results?.reduce((sum: number, stat: any) => sum + stat.count, 0) || 0,
            unique_connections: new Set(topInteractions.results?.map((i: any) => i.target_user_id)).size,
            active_hashtags: hashtags.results?.length || 0
          }
        }
      });

    } catch (error) {
      console.error('Twitter analytics error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get analytics'
      }, 500);
    }
  }
);

/**
 * Perform Twitter analysis based on type
 */
async function performTwitterAnalysis(
  connector: TwitterConnector,
  account: any,
  analysisType: string,
  maxTweets: number,
  db: D1Database
): Promise<{
  connections_discovered: number;
  total_interactions: number;
  tweets_processed: number;
}> {
  let connectionsDiscovered = 0;
  let totalInteractions = 0;
  let tweetsProcessed = 0;

  try {
    // Get user's recent tweets and mentions
    const [tweets, mentions] = await Promise.all([
      connector.getUserTweets(account.twitter_user_id, account.access_token, maxTweets),
      connector.getUserMentions(account.twitter_user_id, account.access_token, maxTweets)
    ]);

    tweetsProcessed = tweets.length + mentions.length;

    // Analyze interactions
    const interactions = connector.analyzeInteractions(tweets, mentions, account.twitter_user_id);
    totalInteractions = interactions.length;

    // Store interactions in database
    for (const interaction of interactions) {
      await db.prepare(`
        INSERT OR REPLACE INTO twitter_interactions (
          source_user_id, target_user_id, interaction_type, tweet_id,
          content, timestamp, context
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(
        interaction.source_user_id,
        interaction.target_user_id,
        interaction.interaction_type,
        interaction.tweet_id || null,
        interaction.content || null,
        interaction.timestamp,
        JSON.stringify(interaction.context || {})
      ).run();
    }

    // Extract and store hashtags
    if (analysisType === 'hashtags' || analysisType === 'interactions') {
      const hashtags = connector.extractHashtags(tweets);
      
      for (const hashtag of hashtags) {
        await db.prepare(`
          INSERT OR REPLACE INTO twitter_hashtag_usage (
            user_id, hashtag, usage_count, first_used, last_used, tweets
          ) VALUES (?, ?, ?, ?, ?, ?)
        `).bind(
          account.user_id,
          hashtag.hashtag,
          hashtag.count,
          new Date().toISOString(),
          new Date().toISOString(),
          JSON.stringify(hashtag.tweets)
        ).run();
      }
    }

    // Discover connections
    const connections = await connector.discoverConnections(
      account.twitter_user_id,
      account.access_token,
      db
    );

    connectionsDiscovered = connections.length;

    // Store discovered connections
    for (const connection of connections) {
      await db.prepare(`
        INSERT OR REPLACE INTO connections (
          source_user_id, target_user_id, platform, strength,
          interaction_count, last_interaction, metadata, auto_discovered
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `).bind(
        connection.source_user_id,
        connection.target_user_id,
        connection.platform,
        connection.strength,
        connection.interaction_count,
        connection.last_interaction,
        JSON.stringify(connection.metadata || {})
      ).run();
    }

    return {
      connections_discovered: connectionsDiscovered,
      total_interactions: totalInteractions,
      tweets_processed: tweetsProcessed
    };

  } catch (error) {
    console.error('Twitter analysis error:', error);
    throw error;
  }
}

export { twitter };
