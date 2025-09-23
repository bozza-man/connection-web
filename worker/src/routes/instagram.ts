/**
 * Instagram Business API Routes
 * Handles Facebook Login OAuth and Instagram Business/Creator account analysis
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { InstagramConnector } from '../lib/connectors/instagram';

const instagram = new Hono();

// Validation schemas
const instagramAuthSchema = z.object({
  platform: z.literal('instagram'),
  redirect_url: z.string().url().optional()
});

const instagramCallbackSchema = z.object({
  code: z.string(),
  state: z.string()
});

const instagramSyncSchema = z.object({
  sync_type: z.enum(['profile', 'media', 'insights', 'discovery', 'all']).default('all'),
  force_refresh: z.boolean().default(false),
  discovery_usernames: z.array(z.string()).optional()
});

const businessDiscoverySchema = z.object({
  usernames: z.array(z.string()).min(1).max(10)
});

/**
 * Initiate Instagram OAuth flow (via Facebook Login)
 */
instagram.post(
  '/auth/initiate',
  zValidator('json', instagramAuthSchema),
  async (c) => {
    try {
      const { redirect_url } = c.req.valid('json');
      const user_id = c.req.query('user_id');

      if (!user_id) {
        return c.json({
          success: false,
          error: 'User ID is required'
        }, 400);
      }

      const connector = new InstagramConnector(
        c.env.INSTAGRAM_APP_ID,
        c.env.INSTAGRAM_APP_SECRET
      );

      // Generate OAuth state
      const state = `instagram_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store OAuth state in database
      await c.env.DB.prepare(`
        INSERT INTO oauth_states (id, user_id, platform, redirect_url, expires_at)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        state,
        user_id,
        'instagram',
        redirect_url,
        new Date(Date.now() + 15 * 60 * 1000).toISOString()
      ).run();

      const authUrl = connector.generateAuthUrl(
        `${new URL(c.req.url).origin}/api/instagram/auth/callback`,
        state
      );

      return c.json({
        success: true,
        data: {
          auth_url: authUrl,
          state: state,
          platform: 'instagram',
          expires_in: 900, // 15 minutes
          note: 'This will redirect to Facebook Login. You need an Instagram Business or Creator account linked to a Facebook Page.'
        }
      });

    } catch (error) {
      console.error('Instagram OAuth initiation error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth initiation failed'
      }, 500);
    }
  }
);

/**
 * Handle Instagram OAuth callback
 */
instagram.post(
  '/auth/callback',
  zValidator('json', instagramCallbackSchema),
  async (c) => {
    try {
      const { code, state } = c.req.valid('json');

      // Validate OAuth state
      const stateResult = await c.env.DB.prepare(`
        SELECT user_id, redirect_url, expires_at 
        FROM oauth_states 
        WHERE id = ? AND platform = 'instagram'
      `).bind(state).first();

      if (!stateResult) {
        return c.json({
          success: false,
          error: 'Invalid or expired state parameter'
        }, 400);
      }

      if (new Date(stateResult.expires_at as string) < new Date()) {
        return c.json({
          success: false,
          error: 'OAuth state has expired'
        }, 400);
      }

      const connector = new InstagramConnector(
        c.env.INSTAGRAM_APP_ID,
        c.env.INSTAGRAM_APP_SECRET
      );

      // Exchange code for token
      const tokenData = await connector.exchangeCodeForToken(
        code,
        `${new URL(c.req.url).origin}/api/instagram/auth/callback`,
        state
      );

      // Get long-lived token
      const longLivedToken = await connector.getLongLivedToken(tokenData.access_token);

      // Get user's Facebook pages to find Instagram Business accounts
      const pages = await connector.getUserPages(longLivedToken.access_token);
      const pageWithInstagram = pages.find(page => page.instagram_business_account);

      if (!pageWithInstagram) {
        return c.json({
          success: false,
          error: 'No Instagram Business Account found. Please connect an Instagram Business or Creator account to a Facebook Page.',
          help_url: 'https://business.facebook.com/help/898752960195806'
        }, 400);
      }

      // Get Instagram account details
      const instagramAccount = await connector.getInstagramAccount(
        pageWithInstagram.access_token,
        pageWithInstagram.id
      );

      if (!instagramAccount) {
        return c.json({
          success: false,
          error: 'Failed to retrieve Instagram account details'
        }, 400);
      }

      // Get full profile information
      const profile = await connector.getUserProfile(
        pageWithInstagram.access_token,
        instagramAccount.id
      );

      // Store or update Instagram account
      await c.env.DB.prepare(`
        INSERT OR REPLACE INTO instagram_accounts (
          user_id, instagram_user_id, username, display_name, account_type,
          biography, website, followers_count, follows_count, media_count,
          profile_picture_url, facebook_page_id, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        stateResult.user_id,
        profile.instagram_user_id,
        profile.username,
        profile.name,
        profile.account_type,
        profile.biography,
        profile.website,
        profile.followers_count,
        profile.follows_count,
        profile.media_count,
        profile.profile_picture_url,
        pageWithInstagram.id,
        new Date().toISOString()
      ).run();

      // Store access token securely (use page access token for Instagram API calls)
      await c.env.DB.prepare(`
        INSERT OR REPLACE INTO social_accounts (
          user_id, platform, platform_user_id, username, display_name,
          access_token, token_expires_at, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        stateResult.user_id,
        'instagram',
        profile.platform_user_id,
        profile.username,
        profile.name,
        pageWithInstagram.access_token,
        longLivedToken.expires_in ? new Date(Date.now() + longLivedToken.expires_in * 1000).toISOString() : null,
        new Date().toISOString()
      ).run();

      // Clean up OAuth state
      await c.env.DB.prepare(`
        DELETE FROM oauth_states WHERE id = ?
      `).bind(state).run();

      return c.json({
        success: true,
        data: {
          platform: 'instagram',
          user_id: stateResult.user_id,
          profile: profile,
          facebook_page: {
            id: pageWithInstagram.id,
            name: pageWithInstagram.name
          },
          redirect_url: stateResult.redirect_url
        }
      });

    } catch (error) {
      console.error('Instagram OAuth callback error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth callback failed'
      }, 500);
    }
  }
);

/**
 * Sync Instagram data for authenticated user
 */
instagram.post(
  '/sync',
  zValidator('json', instagramSyncSchema),
  async (c) => {
    try {
      const { sync_type, force_refresh, discovery_usernames } = c.req.valid('json');
      const user_id = c.req.query('user_id');

      if (!user_id) {
        return c.json({
          success: false,
          error: 'User ID is required'
        }, 400);
      }

      // Get Instagram account and access token
      const accountResult = await c.env.DB.prepare(`
        SELECT 
          sa.access_token, 
          ia.id as instagram_account_id, 
          ia.instagram_user_id,
          ia.username
        FROM social_accounts sa
        JOIN instagram_accounts ia ON sa.platform_user_id = ia.instagram_user_id
        WHERE sa.user_id = ? AND sa.platform = 'instagram'
      `).bind(user_id).first();

      if (!accountResult) {
        return c.json({
          success: false,
          error: 'Instagram account not connected'
        }, 400);
      }

      const connector = new InstagramConnector(
        c.env.INSTAGRAM_APP_ID,
        c.env.INSTAGRAM_APP_SECRET
      );

      const results = {
        profile_updated: false,
        media_synced: 0,
        insights_synced: 0,
        discoveries_made: 0
      };

      // Sync profile information
      if (sync_type === 'profile' || sync_type === 'all') {
        const profile = await connector.getUserProfile(
          accountResult.access_token as string,
          accountResult.instagram_user_id as string
        );

        await c.env.DB.prepare(`
          UPDATE instagram_accounts 
          SET display_name = ?, biography = ?, website = ?, 
              followers_count = ?, follows_count = ?, media_count = ?,
              profile_picture_url = ?, last_synced_at = ?
          WHERE id = ?
        `).bind(
          profile.name,
          profile.biography,
          profile.website,
          profile.followers_count,
          profile.follows_count,
          profile.media_count,
          profile.profile_picture_url,
          new Date().toISOString(),
          accountResult.instagram_account_id
        ).run();

        results.profile_updated = true;
      }

      // Sync media
      if (sync_type === 'media' || sync_type === 'all') {
        const media = await connector.getMedia(
          accountResult.access_token as string,
          accountResult.instagram_user_id as string,
          50
        );

        for (const mediaItem of media) {
          await c.env.DB.prepare(`
            INSERT OR REPLACE INTO instagram_media (
              instagram_media_id, instagram_account_id, media_type, media_url,
              permalink, caption, like_count, comments_count, timestamp, last_synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            mediaItem.id,
            accountResult.instagram_account_id,
            mediaItem.media_type,
            mediaItem.media_url,
            mediaItem.permalink,
            mediaItem.caption,
            mediaItem.like_count,
            mediaItem.comments_count,
            mediaItem.timestamp,
            new Date().toISOString()
          ).run();

          // Extract mentions from captions
          if (mediaItem.caption) {
            const mentions = this.extractMentions(mediaItem.caption);
            for (const mention of mentions) {
              await c.env.DB.prepare(`
                INSERT OR IGNORE INTO instagram_mentions (
                  source_account_id, target_username, mention_type, media_id, content, timestamp
                ) VALUES (?, ?, ?, ?, ?, ?)
              `).bind(
                accountResult.instagram_account_id,
                mention,
                'caption_mention',
                mediaItem.id,
                mediaItem.caption,
                mediaItem.timestamp
              ).run();
            }
          }

          results.media_synced++;
        }
      }

      // Sync insights
      if (sync_type === 'insights' || sync_type === 'all') {
        try {
          const insights = await connector.getInsights(
            accountResult.access_token as string,
            accountResult.instagram_user_id as string
          );

          // Store insights data (simplified - in production you'd want more sophisticated storage)
          if (insights.length > 0) {
            results.insights_synced = insights.length;
          }
        } catch (error) {
          console.warn('Failed to sync insights:', error);
        }
      }

      // Business discovery
      if ((sync_type === 'discovery' || sync_type === 'all') && discovery_usernames) {
        for (const username of discovery_usernames) {
          try {
            const discovery = await connector.businessDiscovery(
              accountResult.access_token as string,
              accountResult.instagram_user_id as string,
              username
            );

            if (discovery) {
              await c.env.DB.prepare(`
                INSERT OR REPLACE INTO instagram_business_discovery (
                  discoverer_account_id, target_instagram_id, target_username,
                  target_name, target_biography, target_website,
                  target_followers_count, target_follows_count, target_media_count,
                  target_profile_picture_url, engagement_rate, last_updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).bind(
                accountResult.instagram_account_id,
                discovery.id,
                discovery.username,
                discovery.name,
                discovery.biography,
                discovery.website,
                discovery.followers_count,
                discovery.follows_count,
                discovery.media_count,
                discovery.profile_picture_url,
                0.0, // Calculate engagement rate from media data
                new Date().toISOString()
              ).run();

              // Create connection
              await c.env.DB.prepare(`
                INSERT OR IGNORE INTO connections (
                  user_id, platform, source_user_id, target_user_id,
                  connection_type, strength, context
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
              `).bind(
                user_id,
                'instagram',
                accountResult.instagram_user_id,
                discovery.id,
                'business_discovery',
                0.6,
                JSON.stringify({
                  type: 'instagram_business_discovery',
                  username: discovery.username,
                  followers_count: discovery.followers_count,
                  media_count: discovery.media_count
                })
              ).run();

              results.discoveries_made++;
            }
          } catch (error) {
            console.warn(`Failed to discover ${username}:`, error);
          }
        }
      }

      // Update last sync time
      await c.env.DB.prepare(`
        UPDATE instagram_accounts 
        SET last_synced_at = ? 
        WHERE id = ?
      `).bind(
        new Date().toISOString(),
        accountResult.instagram_account_id
      ).run();

      return c.json({
        success: true,
        data: {
          sync_type,
          results,
          synced_at: new Date().toISOString()
        }
      });

    } catch (error) {
      console.error('Instagram sync error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed'
      }, 500);
    }
  }
);

/**
 * Business Discovery endpoint
 */
instagram.post(
  '/business-discovery',
  zValidator('json', businessDiscoverySchema),
  async (c) => {
    try {
      const { usernames } = c.req.valid('json');
      const user_id = c.req.query('user_id');

      if (!user_id) {
        return c.json({
          success: false,
          error: 'User ID is required'
        }, 400);
      }

      const accountResult = await c.env.DB.prepare(`
        SELECT sa.access_token, ia.instagram_user_id
        FROM social_accounts sa
        JOIN instagram_accounts ia ON sa.platform_user_id = ia.instagram_user_id
        WHERE sa.user_id = ? AND sa.platform = 'instagram'
      `).bind(user_id).first();

      if (!accountResult) {
        return c.json({
          success: false,
          error: 'Instagram account not connected'
        }, 400);
      }

      const connector = new InstagramConnector(
        c.env.INSTAGRAM_APP_ID,
        c.env.INSTAGRAM_APP_SECRET
      );

      const discoveries = [];

      for (const username of usernames) {
        try {
          const discovery = await connector.businessDiscovery(
            accountResult.access_token as string,
            accountResult.instagram_user_id as string,
            username
          );

          if (discovery) {
            discoveries.push(discovery);
          }
        } catch (error) {
          console.warn(`Failed to discover ${username}:`, error);
          discoveries.push({
            username,
            error: 'Discovery failed',
            reason: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return c.json({
        success: true,
        data: {
          discoveries,
          total_requested: usernames.length,
          successful_discoveries: discoveries.filter(d => !d.error).length
        }
      });

    } catch (error) {
      console.error('Instagram business discovery error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Business discovery failed'
      }, 500);
    }
  }
);

/**
 * Get Instagram account information
 */
instagram.get('/account', async (c) => {
  try {
    const user_id = c.req.query('user_id');

    if (!user_id) {
      return c.json({
        success: false,
        error: 'User ID is required'
      }, 400);
    }

    const account = await c.env.DB.prepare(`
      SELECT 
        ia.*,
        sa.last_synced_at as token_last_synced
      FROM instagram_accounts ia
      JOIN social_accounts sa ON ia.instagram_user_id = sa.platform_user_id
      WHERE ia.user_id = ? AND sa.platform = 'instagram'
    `).bind(user_id).first();

    if (!account) {
      return c.json({
        success: false,
        error: 'Instagram account not found'
      }, 404);
    }

    return c.json({
      success: true,
      data: account
    });

  } catch (error) {
    console.error('Instagram account fetch error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch account'
    }, 500);
  }
});

/**
 * Get Instagram analytics and metrics
 */
instagram.get('/analytics', async (c) => {
  try {
    const user_id = c.req.query('user_id');

    if (!user_id) {
      return c.json({
        success: false,
        error: 'User ID is required'
      }, 400);
    }

    // Get basic account info
    const account = await c.env.DB.prepare(`
      SELECT * FROM instagram_accounts WHERE user_id = ?
    `).bind(user_id).first();

    if (!account) {
      return c.json({
        success: false,
        error: 'Instagram account not found'
      }, 404);
    }

    // Get media statistics
    const mediaStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_media,
        AVG(like_count) as avg_likes,
        AVG(comments_count) as avg_comments,
        SUM(like_count) as total_likes,
        SUM(comments_count) as total_comments,
        media_type,
        COUNT(*) as count_by_type
      FROM instagram_media 
      WHERE instagram_account_id = ?
      GROUP BY media_type
    `).bind(account.id).all();

    // Get mention statistics
    const mentionStats = await c.env.DB.prepare(`
      SELECT 
        mention_type,
        COUNT(*) as count
      FROM instagram_mentions
      WHERE source_account_id = ?
      GROUP BY mention_type
    `).bind(account.id).all();

    // Get business discovery statistics
    const discoveryStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_discoveries,
        AVG(target_followers_count) as avg_discovered_followers
      FROM instagram_business_discovery
      WHERE discoverer_account_id = ?
    `).bind(account.id).first();

    // Calculate engagement rate
    const totalMedia = mediaStats.reduce((sum, stat) => sum + stat.count_by_type, 0);
    const totalEngagement = mediaStats.reduce((sum, stat) => sum + (stat.avg_likes + stat.avg_comments) * stat.count_by_type, 0);
    const engagementRate = account.followers_count > 0 && totalMedia > 0 
      ? (totalEngagement / totalMedia / account.followers_count) * 100 
      : 0;

    return c.json({
      success: true,
      data: {
        account: account,
        media_stats: mediaStats,
        mention_stats: mentionStats,
        discovery_stats: discoveryStats,
        engagement_rate: Math.round(engagementRate * 100) / 100,
        calculated_at: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Instagram analytics error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch analytics'
    }, 500);
  }
});

/**
 * Disconnect Instagram account
 */
instagram.delete('/disconnect', async (c) => {
  try {
    const user_id = c.req.query('user_id');

    if (!user_id) {
      return c.json({
        success: false,
        error: 'User ID is required'
      }, 400);
    }

    // Remove from social_accounts
    await c.env.DB.prepare(`
      DELETE FROM social_accounts 
      WHERE user_id = ? AND platform = 'instagram'
    `).bind(user_id).run();

    // Remove Instagram-specific data
    await c.env.DB.prepare(`
      DELETE FROM instagram_accounts WHERE user_id = ?
    `).bind(user_id).run();

    // Remove Instagram connections
    await c.env.DB.prepare(`
      DELETE FROM connections 
      WHERE user_id = ? AND platform = 'instagram'
    `).bind(user_id).run();

    return c.json({
      success: true,
      message: 'Instagram account disconnected successfully'
    });

  } catch (error) {
    console.error('Instagram disconnect error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to disconnect account'
    }, 500);
  }
});

/**
 * Helper function to extract mentions from text
 */
function extractMentions(text: string): string[] {
  const mentionRegex = /@([a-zA-Z0-9_.]+)/g;
  const mentions: string[] = [];
  let match;

  while ((match = mentionRegex.exec(text)) !== null) {
    mentions.push(match[1]);
  }

  return mentions;
}

export { instagram };
