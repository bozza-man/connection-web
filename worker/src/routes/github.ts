/**
 * GitHub API Routes
 * Handles OAuth authentication and developer network analysis
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { GitHubConnector } from '../lib/connectors/github';
import { DiscoveryEngine } from '../lib/discovery-engine';

const github = new Hono();

// Validation schemas
const githubAuthSchema = z.object({
  platform: z.literal('github'),
  redirect_url: z.string().url().optional()
});

const githubCallbackSchema = z.object({
  code: z.string(),
  state: z.string()
});

const githubSyncSchema = z.object({
  sync_type: z.enum(['followers', 'repositories', 'organizations', 'all']).default('all'),
  force_refresh: z.boolean().default(false)
});

/**
 * Initiate GitHub OAuth flow
 */
github.post(
  '/auth/initiate',
  zValidator('json', githubAuthSchema),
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

      const connector = new GitHubConnector(
        c.env.GITHUB_CLIENT_ID,
        c.env.GITHUB_CLIENT_SECRET
      );

      // Generate OAuth state
      const state = `github_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store OAuth state in database
      await c.env.DB.prepare(`
        INSERT INTO oauth_states (id, user_id, platform, redirect_url, expires_at)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        state,
        user_id,
        'github',
        redirect_url,
        new Date(Date.now() + 15 * 60 * 1000).toISOString()
      ).run();

      const authUrl = connector.generateAuthUrl(
        `${new URL(c.req.url).origin}/api/github/auth/callback`,
        state
      );

      return c.json({
        success: true,
        data: {
          auth_url: authUrl,
          state: state,
          platform: 'github',
          expires_in: 900 // 15 minutes
        }
      });

    } catch (error) {
      console.error('GitHub OAuth initiation error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth initiation failed'
      }, 500);
    }
  }
);

/**
 * Handle GitHub OAuth callback
 */
github.post(
  '/auth/callback',
  zValidator('json', githubCallbackSchema),
  async (c) => {
    try {
      const { code, state } = c.req.valid('json');

      // Validate OAuth state
      const stateResult = await c.env.DB.prepare(`
        SELECT user_id, redirect_url, expires_at 
        FROM oauth_states 
        WHERE id = ? AND platform = 'github'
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

      const connector = new GitHubConnector(
        c.env.GITHUB_CLIENT_ID,
        c.env.GITHUB_CLIENT_SECRET
      );

      // Exchange code for token
      const tokenData = await connector.exchangeCodeForToken(
        code,
        `${new URL(c.req.url).origin}/api/github/auth/callback`,
        state
      );

      // Get user profile
      const profile = await connector.getUserProfile(tokenData.access_token);

      // Store or update GitHub account
      await c.env.DB.prepare(`
        INSERT OR REPLACE INTO github_accounts (
          user_id, github_user_id, login, display_name, bio,
          followers_count, following_count, public_repos, public_gists,
          avatar_url, location, blog, company, hireable,
          github_created_at, github_updated_at, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        stateResult.user_id,
        profile.github_user_id,
        profile.login,
        profile.display_name,
        profile.bio,
        profile.followers_count,
        profile.following_count,
        profile.public_repos,
        profile.public_gists,
        profile.avatar_url,
        profile.location,
        profile.blog,
        profile.company,
        profile.hireable,
        profile.created_at,
        profile.updated_at,
        new Date().toISOString()
      ).run();

      // Store access token securely (in production, encrypt this)
      await c.env.DB.prepare(`
        INSERT OR REPLACE INTO social_accounts (
          user_id, platform, platform_user_id, username, display_name,
          access_token, token_expires_at, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        stateResult.user_id,
        'github',
        profile.platform_user_id,
        profile.login,
        profile.display_name,
        tokenData.access_token,
        null, // GitHub tokens don't expire
        new Date().toISOString()
      ).run();

      // Clean up OAuth state
      await c.env.DB.prepare(`
        DELETE FROM oauth_states WHERE id = ?
      `).bind(state).run();

      return c.json({
        success: true,
        data: {
          platform: 'github',
          user_id: stateResult.user_id,
          profile: profile,
          redirect_url: stateResult.redirect_url
        }
      });

    } catch (error) {
      console.error('GitHub OAuth callback error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'OAuth callback failed'
      }, 500);
    }
  }
);

/**
 * Sync GitHub data for authenticated user
 */
github.post(
  '/sync',
  zValidator('json', githubSyncSchema),
  async (c) => {
    try {
      const { sync_type, force_refresh } = c.req.valid('json');
      const user_id = c.req.query('user_id');

      if (!user_id) {
        return c.json({
          success: false,
          error: 'User ID is required'
        }, 400);
      }

      // Get GitHub account and access token
      const accountResult = await c.env.DB.prepare(`
        SELECT sa.access_token, ga.id as github_account_id, ga.login
        FROM social_accounts sa
        JOIN github_accounts ga ON sa.platform_user_id = ga.github_user_id::text
        WHERE sa.user_id = ? AND sa.platform = 'github'
      `).bind(user_id).first();

      if (!accountResult) {
        return c.json({
          success: false,
          error: 'GitHub account not connected'
        }, 400);
      }

      const connector = new GitHubConnector(
        c.env.GITHUB_CLIENT_ID,
        c.env.GITHUB_CLIENT_SECRET
      );

      const results = {
        followers: 0,
        following: 0,
        repositories: 0,
        collaborations: 0,
        organizations: 0,
        members: 0
      };

      // Sync followers and following
      if (sync_type === 'followers' || sync_type === 'all') {
        const [followers, following] = await Promise.all([
          connector.getFollowers(accountResult.access_token as string),
          connector.getFollowing(accountResult.access_token as string)
        ]);

        results.followers = followers.length;
        results.following = following.length;

        // Store connections in the database
        // Note: This is a simplified version - in production, you'd want to handle duplicates and updates
        for (const follower of followers) {
          await c.env.DB.prepare(`
            INSERT OR IGNORE INTO connections (
              user_id, platform, source_user_id, target_user_id,
              connection_type, strength, context
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            user_id,
            'github',
            follower.platform_user_id,
            accountResult.github_account_id,
            'follower',
            0.7,
            JSON.stringify({
              type: 'github_follower',
              login: follower.login,
              avatar_url: follower.avatar_url
            })
          ).run();
        }

        for (const followed of following) {
          await c.env.DB.prepare(`
            INSERT OR IGNORE INTO connections (
              user_id, platform, source_user_id, target_user_id,
              connection_type, strength, context
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            user_id,
            'github',
            accountResult.github_account_id,
            followed.platform_user_id,
            'following',
            0.8,
            JSON.stringify({
              type: 'github_following',
              login: followed.login,
              avatar_url: followed.avatar_url
            })
          ).run();
        }
      }

      // Sync repositories and collaborations
      if (sync_type === 'repositories' || sync_type === 'all') {
        const repositories = await connector.getRepositories(accountResult.access_token as string);
        results.repositories = repositories.length;

        for (const repo of repositories) {
          // Store repository
          const repoResult = await c.env.DB.prepare(`
            INSERT OR REPLACE INTO github_repositories (
              github_repo_id, github_account_id, name, full_name, description,
              language, stargazers_count, forks_count, watchers_count,
              github_created_at, github_updated_at, last_synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            repo.id,
            accountResult.github_account_id,
            repo.name,
            repo.full_name,
            repo.description,
            repo.language,
            repo.stargazers_count,
            repo.forks_count,
            repo.watchers_count,
            repo.created_at,
            repo.updated_at,
            new Date().toISOString()
          ).run();

          // Get collaborators for this repository
          const collaborators = await connector.getRepositoryCollaborators(
            accountResult.access_token as string,
            repo.owner.login,
            repo.name
          );

          for (const collaborator of collaborators) {
            await c.env.DB.prepare(`
              INSERT OR REPLACE INTO github_collaborations (
                repository_id, collaborator_github_id, collaborator_login,
                role_name, permissions, avatar_url
              ) VALUES (?, ?, ?, ?, ?, ?)
            `).bind(
              repoResult.meta.last_row_id,
              collaborator.id,
              collaborator.login,
              collaborator.role_name,
              JSON.stringify(collaborator.permissions),
              collaborator.avatar_url
            ).run();

            results.collaborations++;

            // Create connection for collaboration
            await c.env.DB.prepare(`
              INSERT OR IGNORE INTO connections (
                user_id, platform, source_user_id, target_user_id,
                connection_type, strength, context
              ) VALUES (?, ?, ?, ?, ?, ?, ?)
            `).bind(
              user_id,
              'github',
              accountResult.github_account_id,
              collaborator.id.toString(),
              'collaboration',
              0.9,
              JSON.stringify({
                type: 'github_collaboration',
                repository: repo.full_name,
                role: collaborator.role_name,
                stars: repo.stargazers_count,
                language: repo.language
              })
            ).run();
          }
        }
      }

      // Sync organizations
      if (sync_type === 'organizations' || sync_type === 'all') {
        const organizations = await connector.getOrganizations(accountResult.access_token as string);
        results.organizations = organizations.length;

        for (const org of organizations) {
          // Store organization
          const orgResult = await c.env.DB.prepare(`
            INSERT OR REPLACE INTO github_organizations (
              github_org_id, login, description, public_repos,
              avatar_url, last_synced_at
            ) VALUES (?, ?, ?, ?, ?, ?)
          `).bind(
            org.id,
            org.login,
            org.description,
            org.public_repos,
            org.avatar_url,
            new Date().toISOString()
          ).run();

          // Store membership
          await c.env.DB.prepare(`
            INSERT OR REPLACE INTO github_organization_memberships (
              github_account_id, organization_id
            ) VALUES (?, ?)
          `).bind(
            accountResult.github_account_id,
            orgResult.meta.last_row_id
          ).run();

          // Get organization members
          const members = await connector.getOrganizationMembers(
            accountResult.access_token as string,
            org.login
          );

          results.members += members.length;

          for (const member of members) {
            // Create connection for organization membership
            await c.env.DB.prepare(`
              INSERT OR IGNORE INTO connections (
                user_id, platform, source_user_id, target_user_id,
                connection_type, strength, context
              ) VALUES (?, ?, ?, ?, ?, ?, ?)
            `).bind(
              user_id,
              'github',
              accountResult.github_account_id,
              member.platform_user_id,
              'organization',
              0.6,
              JSON.stringify({
                type: 'github_organization',
                organization: org.login,
                login: member.login,
                avatar_url: member.avatar_url
              })
            ).run();
          }
        }
      }

      // Update last sync time
      await c.env.DB.prepare(`
        UPDATE github_accounts 
        SET last_synced_at = ? 
        WHERE id = ?
      `).bind(
        new Date().toISOString(),
        accountResult.github_account_id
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
      console.error('GitHub sync error:', error);
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed'
      }, 500);
    }
  }
);

/**
 * Get GitHub account information
 */
github.get('/account', async (c) => {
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
        ga.*,
        sa.last_synced_at as token_last_synced
      FROM github_accounts ga
      JOIN social_accounts sa ON ga.github_user_id::text = sa.platform_user_id
      WHERE ga.user_id = ? AND sa.platform = 'github'
    `).bind(user_id).first();

    if (!account) {
      return c.json({
        success: false,
        error: 'GitHub account not found'
      }, 404);
    }

    return c.json({
      success: true,
      data: account
    });

  } catch (error) {
    console.error('GitHub account fetch error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch account'
    }, 500);
  }
});

/**
 * Get GitHub developer metrics and analytics
 */
github.get('/analytics', async (c) => {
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
      SELECT * FROM github_accounts WHERE user_id = ?
    `).bind(user_id).first();

    if (!account) {
      return c.json({
        success: false,
        error: 'GitHub account not found'
      }, 404);
    }

    // Get repository statistics
    const repoStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_repos,
        SUM(stargazers_count) as total_stars,
        SUM(forks_count) as total_forks,
        COUNT(DISTINCT language) as languages_used,
        language as top_language
      FROM github_repositories 
      WHERE github_account_id = ?
      GROUP BY language
      ORDER BY COUNT(*) DESC
      LIMIT 1
    `).bind(account.id).first();

    // Get collaboration statistics
    const collabStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(DISTINCT gc.repository_id) as collaborated_repos,
        COUNT(*) as total_collaborations,
        COUNT(DISTINCT gc.collaborator_github_id) as unique_collaborators
      FROM github_collaborations gc
      JOIN github_repositories gr ON gc.repository_id = gr.id
      WHERE gr.github_account_id = ?
    `).bind(account.id).first();

    // Get organization statistics
    const orgStats = await c.env.DB.prepare(`
      SELECT COUNT(*) as organization_count
      FROM github_organization_memberships
      WHERE github_account_id = ?
    `).bind(account.id).first();

    // Get connection statistics
    const connectionStats = await c.env.DB.prepare(`
      SELECT 
        connection_type,
        COUNT(*) as count
      FROM connections
      WHERE user_id = ? AND platform = 'github'
      GROUP BY connection_type
    `).bind(user_id).all();

    return c.json({
      success: true,
      data: {
        account: account,
        repository_stats: repoStats,
        collaboration_stats: collabStats,
        organization_stats: orgStats,
        connection_stats: connectionStats,
        calculated_at: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('GitHub analytics error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch analytics'
    }, 500);
  }
});

/**
 * Disconnect GitHub account
 */
github.delete('/disconnect', async (c) => {
  try {
    const user_id = c.req.query('user_id');

    if (!user_id) {
      return c.json({
        success: false,
        error: 'User ID is required'
      }, 400);
    }

    // Remove from social_accounts (this will cascade to remove tokens)
    await c.env.DB.prepare(`
      DELETE FROM social_accounts 
      WHERE user_id = ? AND platform = 'github'
    `).bind(user_id).run();

    // Remove GitHub-specific data
    await c.env.DB.prepare(`
      DELETE FROM github_accounts WHERE user_id = ?
    `).bind(user_id).run();

    // Remove GitHub connections
    await c.env.DB.prepare(`
      DELETE FROM connections 
      WHERE user_id = ? AND platform = 'github'
    `).bind(user_id).run();

    return c.json({
      success: true,
      message: 'GitHub account disconnected successfully'
    });

  } catch (error) {
    console.error('GitHub disconnect error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to disconnect account'
    }, 500);
  }
});

export { github };
