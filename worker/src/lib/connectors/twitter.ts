/**
 * Twitter/X API v2 Connector
 * Implements OAuth 2.0 with PKCE for user authentication and interaction-based network analysis
 */

import { SocialConnector, UserProfile, Connection, DiscoveryJob } from '../../types/social';

export interface TwitterProfile extends UserProfile {
  twitter_user_id: string;
  username: string;
  display_name: string;
  bio?: string;
  followers_count: number;
  following_count: number;
  tweet_count: number;
  verified: boolean;
  profile_image_url?: string;
  location?: string;
  website?: string;
  created_at: string;
}

export interface TwitterInteraction {
  id: string;
  source_user_id: string;
  target_user_id: string;
  interaction_type: 'mention' | 'reply' | 'retweet' | 'like' | 'quote';
  tweet_id?: string;
  content?: string;
  timestamp: string;
  context?: any;
}

export interface TwitterConversation {
  conversation_id: string;
  participants: string[];
  tweet_count: number;
  start_time: string;
  last_activity: string;
  topics: string[];
}

export class TwitterConnector implements SocialConnector {
  platform = 'twitter' as const;
  
  private clientId: string;
  private clientSecret: string;
  private baseUrl = 'https://api.x.com/2';
  
  constructor(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  /**
   * Generate PKCE code verifier
   */
  generateCodeVerifier(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode.apply(null, Array.from(array)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Generate PKCE code challenge
   */
  async generateCodeChallenge(codeVerifier: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(codeVerifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(digest))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Generate OAuth 2.0 authorization URL with PKCE
   */
  generateAuthUrl(redirectUri: string, state: string, codeChallenge: string): string {
    const scopes = [
      'tweet.read',
      'users.read',
      'offline.access'
    ].join(' ');

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: scopes,
      state: state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    return `https://x.com/i/oauth2/authorize?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(
    code: string,
    redirectUri: string,
    codeVerifier: string
  ): Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    token_type: string;
  }> {
    const response = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${btoa(`${this.clientId}:${this.clientSecret}`)}`
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
        client_id: this.clientId
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    return await response.json();
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    token_type: string;
  }> {
    const response = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${btoa(`${this.clientId}:${this.clientSecret}`)}`
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: this.clientId
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token refresh failed: ${error}`);
    }

    return await response.json();
  }

  /**
   * Get user profile by username
   */
  async getUserProfile(username: string, accessToken: string): Promise<TwitterProfile> {
    const userFields = [
      'id',
      'name',
      'username',
      'description',
      'location',
      'url',
      'verified',
      'profile_image_url',
      'public_metrics',
      'created_at'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/users/by/username/${username}?user.fields=${userFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get user profile: ${error}`);
    }

    const data = await response.json();
    const user = data.data;

    return {
      id: user.id,
      platform: 'twitter',
      platform_user_id: user.id,
      twitter_user_id: user.id,
      username: user.username,
      display_name: user.name,
      bio: user.description,
      followers_count: user.public_metrics?.followers_count || 0,
      following_count: user.public_metrics?.following_count || 0,
      tweet_count: user.public_metrics?.tweet_count || 0,
      verified: user.verified || false,
      profile_image_url: user.profile_image_url,
      location: user.location,
      website: user.url,
      created_at: user.created_at,
      profile_url: `https://x.com/${user.username}`
    };
  }

  /**
   * Get user's recent tweets for interaction analysis
   */
  async getUserTweets(
    userId: string,
    accessToken: string,
    maxResults: number = 10
  ): Promise<any[]> {
    const tweetFields = [
      'id',
      'text',
      'created_at',
      'conversation_id',
      'in_reply_to_user_id',
      'referenced_tweets',
      'entities',
      'public_metrics'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/users/${userId}/tweets?max_results=${maxResults}&tweet.fields=${tweetFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get user tweets: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Get user's mentions for interaction analysis
   */
  async getUserMentions(
    userId: string,
    accessToken: string,
    maxResults: number = 10
  ): Promise<any[]> {
    const tweetFields = [
      'id',
      'text',
      'created_at',
      'conversation_id',
      'author_id',
      'entities',
      'public_metrics'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/users/${userId}/mentions?max_results=${maxResults}&tweet.fields=${tweetFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get user mentions: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Search for tweets containing specific terms
   */
  async searchTweets(
    query: string,
    accessToken: string,
    maxResults: number = 10
  ): Promise<any[]> {
    const tweetFields = [
      'id',
      'text',
      'created_at',
      'conversation_id',
      'author_id',
      'entities',
      'public_metrics'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=${maxResults}&tweet.fields=${tweetFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to search tweets: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Get users who liked a specific tweet
   */
  async getTweetLikers(tweetId: string, accessToken: string): Promise<any[]> {
    const userFields = [
      'id',
      'name',
      'username',
      'public_metrics'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/tweets/${tweetId}/liking_users?user.fields=${userFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get tweet likers: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Get users who retweeted a specific tweet
   */
  async getTweetRetweeters(tweetId: string, accessToken: string): Promise<any[]> {
    const userFields = [
      'id',
      'name',
      'username',
      'public_metrics'
    ].join(',');

    const response = await fetch(
      `${this.baseUrl}/tweets/${tweetId}/retweeted_by?user.fields=${userFields}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get tweet retweeters: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Analyze interactions from tweets and mentions
   */
  analyzeInteractions(tweets: any[], mentions: any[], userId: string): TwitterInteraction[] {
    const interactions: TwitterInteraction[] = [];

    // Analyze outbound interactions from user's tweets
    tweets.forEach(tweet => {
      // Extract mentions from tweet text
      const mentionEntities = tweet.entities?.mentions || [];
      mentionEntities.forEach((mention: any) => {
        interactions.push({
          id: `${tweet.id}_mention_${mention.id}`,
          source_user_id: userId,
          target_user_id: mention.id,
          interaction_type: 'mention',
          tweet_id: tweet.id,
          content: tweet.text,
          timestamp: tweet.created_at,
          context: { mention_username: mention.username }
        });
      });

      // Check if it's a reply
      if (tweet.in_reply_to_user_id) {
        interactions.push({
          id: `${tweet.id}_reply`,
          source_user_id: userId,
          target_user_id: tweet.in_reply_to_user_id,
          interaction_type: 'reply',
          tweet_id: tweet.id,
          content: tweet.text,
          timestamp: tweet.created_at,
          context: { conversation_id: tweet.conversation_id }
        });
      }

      // Check for retweets
      const referencedTweets = tweet.referenced_tweets || [];
      referencedTweets.forEach((ref: any) => {
        if (ref.type === 'retweeted') {
          interactions.push({
            id: `${tweet.id}_retweet`,
            source_user_id: userId,
            target_user_id: ref.author_id || 'unknown',
            interaction_type: 'retweet',
            tweet_id: tweet.id,
            content: tweet.text,
            timestamp: tweet.created_at,
            context: { referenced_tweet_id: ref.id }
          });
        }
      });
    });

    // Analyze inbound interactions from mentions
    mentions.forEach(mention => {
      interactions.push({
        id: `${mention.id}_mentioned`,
        source_user_id: mention.author_id,
        target_user_id: userId,
        interaction_type: 'mention',
        tweet_id: mention.id,
        content: mention.text,
        timestamp: mention.created_at,
        context: { conversation_id: mention.conversation_id }
      });
    });

    return interactions;
  }

  /**
   * Extract hashtags from tweets for topic analysis
   */
  extractHashtags(tweets: any[]): { hashtag: string; count: number; tweets: string[] }[] {
    const hashtagMap = new Map<string, { count: number; tweets: string[] }>();

    tweets.forEach(tweet => {
      const hashtags = tweet.entities?.hashtags || [];
      hashtags.forEach((hashtag: any) => {
        const tag = hashtag.tag.toLowerCase();
        if (!hashtagMap.has(tag)) {
          hashtagMap.set(tag, { count: 0, tweets: [] });
        }
        const entry = hashtagMap.get(tag)!;
        entry.count++;
        entry.tweets.push(tweet.id);
      });
    });

    return Array.from(hashtagMap.entries()).map(([hashtag, data]) => ({
      hashtag,
      count: data.count,
      tweets: data.tweets
    }));
  }

  /**
   * Calculate interaction strength between two users
   */
  calculateInteractionStrength(interactions: TwitterInteraction[]): number {
    const weights = {
      mention: 0.3,
      reply: 0.4,
      retweet: 0.2,
      like: 0.1,
      quote: 0.3
    };

    const totalScore = interactions.reduce((score, interaction) => {
      return score + (weights[interaction.interaction_type] || 0);
    }, 0);

    // Apply time decay (more recent interactions have higher weight)
    const now = new Date();
    const timeDecayScore = interactions.reduce((score, interaction) => {
      const interactionTime = new Date(interaction.timestamp);
      const daysDiff = (now.getTime() - interactionTime.getTime()) / (1000 * 60 * 60 * 24);
      const timeDecay = Math.exp(-daysDiff / 30); // 30-day half-life
      return score + timeDecay;
    }, 0);

    // Normalize by frequency and recency
    const frequency = interactions.length;
    const normalizedScore = (totalScore * timeDecayScore * Math.log(frequency + 1)) / 10;

    return Math.min(1, normalizedScore);
  }

  /**
   * Discover connections through interaction analysis
   */
  async discoverConnections(
    userId: string,
    accessToken: string,
    db: any
  ): Promise<Connection[]> {
    try {
      // Get user's recent activity
      const [tweets, mentions] = await Promise.all([
        this.getUserTweets(userId, accessToken, 50),
        this.getUserMentions(userId, accessToken, 50)
      ]);

      // Analyze interactions
      const interactions = this.analyzeInteractions(tweets, mentions, userId);

      // Group interactions by target user
      const interactionsByUser = new Map<string, TwitterInteraction[]>();
      interactions.forEach(interaction => {
        const targetId = interaction.target_user_id === userId 
          ? interaction.source_user_id 
          : interaction.target_user_id;
        
        if (!interactionsByUser.has(targetId)) {
          interactionsByUser.set(targetId, []);
        }
        interactionsByUser.get(targetId)!.push(interaction);
      });

      // Calculate connection strengths and create connections
      const connections: Connection[] = [];
      for (const [targetUserId, userInteractions] of interactionsByUser) {
        if (targetUserId === userId || targetUserId === 'unknown') continue;

        const strength = this.calculateInteractionStrength(userInteractions);
        
        // Only include connections with meaningful strength
        if (strength > 0.1) {
          connections.push({
            id: `twitter_${userId}_${targetUserId}`,
            source_user_id: userId,
            target_user_id: targetUserId,
            platform: 'twitter',
            strength: strength,
            interaction_count: userInteractions.length,
            last_interaction: userInteractions[0]?.timestamp,
            metadata: {
              interaction_types: [...new Set(userInteractions.map(i => i.interaction_type))],
              recent_interactions: userInteractions.slice(0, 5)
            }
          });
        }
      }

      return connections.sort((a, b) => b.strength - a.strength);

    } catch (error) {
      console.error('Error discovering Twitter connections:', error);
      throw error;
    }
  }

  /**
   * Get rate limit status for monitoring
   */
  async getRateLimitStatus(accessToken: string): Promise<any> {
    // Twitter API v2 doesn't have a dedicated rate limit endpoint
    // Rate limits are returned in response headers
    // This is a placeholder for rate limit tracking
    return {
      user_lookup: { remaining: 3, reset_time: Date.now() + 15 * 60 * 1000 },
      tweet_lookup: { remaining: 1, reset_time: Date.now() + 15 * 60 * 1000 },
      search: { remaining: 1, reset_time: Date.now() + 15 * 60 * 1000 }
    };
  }
}
