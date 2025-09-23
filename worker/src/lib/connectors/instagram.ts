/**
 * Instagram Business API Connector
 * Implements Facebook Login OAuth for Instagram Business/Creator accounts
 * Focuses on business discovery and engagement-based network analysis
 */

import { SocialConnector, UserProfile, Connection, DiscoveryJob } from '../../types/social';

export interface InstagramProfile extends UserProfile {
  instagram_user_id: string;
  username: string;
  account_type: 'BUSINESS' | 'CREATOR' | 'PERSONAL';
  followers_count: number;
  follows_count: number;
  media_count: number;
  profile_picture_url?: string;
  biography?: string;
  website?: string;
  is_verified: boolean;
  is_verified_by_mv4b: boolean;
}

export interface InstagramMedia {
  id: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_url: string;
  permalink: string;
  caption?: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
  insights?: {
    impressions?: number;
    reach?: number;
    engagement?: number;
  };
}

export interface InstagramBusinessDiscovery {
  id: string;
  username: string;
  name?: string;
  biography?: string;
  website?: string;
  followers_count: number;
  follows_count: number;
  media_count: number;
  profile_picture_url?: string;
  media?: InstagramMedia[];
}

export interface InstagramEngagement {
  source_user_id: string;
  target_user_id: string;
  engagement_type: 'like' | 'comment' | 'mention' | 'tag';
  media_id?: string;
  content?: string;
  timestamp: string;
}

export class InstagramConnector implements SocialConnector {
  platform = 'instagram' as const;
  
  private appId: string;
  private appSecret: string;
  private baseUrl = 'https://graph.facebook.com/v18.0';
  
  constructor(appId: string, appSecret: string) {
    this.appId = appId;
    this.appSecret = appSecret;
  }

  /**
   * Generate Facebook Login authorization URL for Instagram Business API
   */
  generateAuthUrl(redirectUri: string, state: string): string {
    const scopes = [
      'instagram_basic',
      'instagram_manage_insights',
      'pages_show_list',
      'pages_read_engagement',
      'business_management'
    ].join(',');

    const params = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: redirectUri,
      scope: scopes,
      response_type: 'code',
      state: state
    });

    return `https://www.facebook.com/v18.0/dialog/oauth?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(
    code: string,
    redirectUri: string,
    state: string
  ): Promise<{
    access_token: string;
    token_type: string;
    expires_in?: number;
  }> {
    const response = await fetch(`${this.baseUrl}/oauth/access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        client_id: this.appId,
        client_secret: this.appSecret,
        redirect_uri: redirectUri,
        code: code
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Instagram token exchange failed: ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Instagram OAuth error: ${data.error.message || data.error}`);
    }

    return data;
  }

  /**
   * Get long-lived access token
   */
  async getLongLivedToken(shortLivedToken: string): Promise<{
    access_token: string;
    token_type: string;
    expires_in: number;
  }> {
    const response = await fetch(`${this.baseUrl}/oauth/access_token?` + new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: this.appId,
      client_secret: this.appSecret,
      fb_exchange_token: shortLivedToken
    }));

    if (!response.ok) {
      throw new Error(`Failed to get long-lived token: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Get user's Facebook pages (required for Instagram Business API)
   */
  async getUserPages(accessToken: string): Promise<Array<{
    id: string;
    name: string;
    access_token: string;
    instagram_business_account?: {
      id: string;
    };
  }>> {
    const response = await this.makeRequest(
      `/me/accounts?fields=id,name,access_token,instagram_business_account`,
      accessToken
    );

    return response.data || [];
  }

  /**
   * Get Instagram Business Account from Facebook Page
   */
  async getInstagramAccount(pageAccessToken: string, pageId: string): Promise<{
    id: string;
    username: string;
    name?: string;
  } | null> {
    try {
      const response = await this.makeRequest(
        `/${pageId}?fields=instagram_business_account{id,username,name}`,
        pageAccessToken
      );

      return response.instagram_business_account || null;
    } catch (error) {
      console.warn('No Instagram Business Account found for page:', pageId);
      return null;
    }
  }

  /**
   * Get Instagram Business Account profile
   */
  async getUserProfile(accessToken: string, instagramAccountId?: string): Promise<InstagramProfile> {
    // If no Instagram account ID provided, try to find one
    if (!instagramAccountId) {
      const pages = await this.getUserPages(accessToken);
      const pageWithInstagram = pages.find(page => page.instagram_business_account);
      
      if (!pageWithInstagram) {
        throw new Error('No Instagram Business Account found. Please connect an Instagram Business or Creator account to a Facebook Page.');
      }

      instagramAccountId = pageWithInstagram.instagram_business_account!.id;
      accessToken = pageWithInstagram.access_token;
    }

    const response = await this.makeRequest(
      `/${instagramAccountId}?fields=id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url,account_type`,
      accessToken
    );

    return {
      platform: 'instagram',
      platform_user_id: response.id,
      instagram_user_id: response.id,
      username: response.username,
      account_type: response.account_type || 'BUSINESS',
      followers_count: response.followers_count || 0,
      follows_count: response.follows_count || 0,
      media_count: response.media_count || 0,
      profile_picture_url: response.profile_picture_url,
      biography: response.biography,
      website: response.website,
      is_verified: false, // Not available in current API
      is_verified_by_mv4b: false,
      name: response.name || response.username,
      profile_url: `https://instagram.com/${response.username}`
    };
  }

  /**
   * Get Instagram media for the account
   */
  async getMedia(
    accessToken: string, 
    instagramAccountId: string, 
    limit: number = 25
  ): Promise<InstagramMedia[]> {
    const response = await this.makeRequest(
      `/${instagramAccountId}/media?fields=id,media_type,media_url,permalink,caption,timestamp,like_count,comments_count&limit=${limit}`,
      accessToken
    );

    return (response.data || []).map((media: any) => ({
      id: media.id,
      media_type: media.media_type,
      media_url: media.media_url,
      permalink: media.permalink,
      caption: media.caption,
      timestamp: media.timestamp,
      like_count: media.like_count,
      comments_count: media.comments_count
    }));
  }

  /**
   * Business Discovery - Get information about other Instagram Business accounts
   */
  async businessDiscovery(
    accessToken: string,
    instagramAccountId: string,
    targetUsername: string
  ): Promise<InstagramBusinessDiscovery | null> {
    try {
      const response = await this.makeRequest(
        `/${instagramAccountId}?fields=business_discovery.username(${targetUsername}){id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url,media{id,media_type,permalink,caption,timestamp,like_count,comments_count}}`,
        accessToken
      );

      if (!response.business_discovery) {
        return null;
      }

      const discovery = response.business_discovery;
      return {
        id: discovery.id,
        username: discovery.username,
        name: discovery.name,
        biography: discovery.biography,
        website: discovery.website,
        followers_count: discovery.followers_count || 0,
        follows_count: discovery.follows_count || 0,
        media_count: discovery.media_count || 0,
        profile_picture_url: discovery.profile_picture_url,
        media: discovery.media?.data || []
      };
    } catch (error) {
      console.warn(`Business discovery failed for ${targetUsername}:`, error);
      return null;
    }
  }

  /**
   * Get account insights (for own account only)
   */
  async getInsights(
    accessToken: string,
    instagramAccountId: string,
    metrics: string[] = ['impressions', 'reach', 'profile_views'],
    period: 'day' | 'week' | 'days_28' = 'days_28'
  ): Promise<any> {
    try {
      const response = await this.makeRequest(
        `/${instagramAccountId}/insights?metric=${metrics.join(',')}&period=${period}`,
        accessToken
      );

      return response.data || [];
    } catch (error) {
      console.warn('Failed to get Instagram insights:', error);
      return [];
    }
  }

  /**
   * Discover connections through Instagram Business API
   * Limited to business discovery and engagement analysis
   */
  async discoverConnections(
    accessToken: string,
    instagramAccountId: string,
    targetUsernames: string[] = []
  ): Promise<Connection[]> {
    const connections: Connection[] = [];

    try {
      // Get own media to analyze engagement patterns
      const media = await this.getMedia(accessToken, instagramAccountId, 50);

      // Analyze engagement patterns from media
      for (const mediaItem of media) {
        // Extract mentions from captions
        if (mediaItem.caption) {
          const mentions = this.extractMentions(mediaItem.caption);
          
          mentions.forEach(mention => {
            connections.push({
              platform: 'instagram',
              source_user_id: instagramAccountId,
              target_user_id: mention,
              connection_type: 'mention',
              strength: 0.6,
              context: {
                type: 'instagram_mention',
                media_id: mediaItem.id,
                media_type: mediaItem.media_type,
                timestamp: mediaItem.timestamp,
                likes: mediaItem.like_count,
                comments: mediaItem.comments_count
              }
            });
          });
        }
      }

      // Business discovery for specific target accounts
      for (const username of targetUsernames) {
        const discovery = await this.businessDiscovery(accessToken, instagramAccountId, username);
        
        if (discovery) {
          connections.push({
            platform: 'instagram',
            source_user_id: instagramAccountId,
            target_user_id: discovery.id,
            connection_type: 'business_discovery',
            strength: this.calculateBusinessConnectionStrength(discovery),
            context: {
              type: 'instagram_business_discovery',
              username: discovery.username,
              followers_count: discovery.followers_count,
              media_count: discovery.media_count,
              engagement_estimate: this.estimateEngagement(discovery)
            }
          });
        }
      }

    } catch (error) {
      console.error('Error discovering Instagram connections:', error);
    }

    return connections;
  }

  /**
   * Extract @mentions from Instagram captions
   */
  private extractMentions(caption: string): string[] {
    const mentionRegex = /@([a-zA-Z0-9_.]+)/g;
    const mentions: string[] = [];
    let match;

    while ((match = mentionRegex.exec(caption)) !== null) {
      mentions.push(match[1]);
    }

    return mentions;
  }

  /**
   * Calculate business connection strength based on account metrics
   */
  private calculateBusinessConnectionStrength(discovery: InstagramBusinessDiscovery): number {
    let strength = 0.5; // Base strength for business discovery

    // Increase strength based on follower count
    if (discovery.followers_count > 10000) strength += 0.1;
    if (discovery.followers_count > 100000) strength += 0.1;
    if (discovery.followers_count > 1000000) strength += 0.1;

    // Increase strength based on media activity
    if (discovery.media_count > 100) strength += 0.1;
    if (discovery.media_count > 1000) strength += 0.1;

    return Math.min(strength, 1.0);
  }

  /**
   * Estimate engagement rate from available data
   */
  private estimateEngagement(discovery: InstagramBusinessDiscovery): number {
    if (!discovery.media || discovery.media.length === 0) {
      return 0;
    }

    const totalEngagement = discovery.media.reduce((sum, media) => {
      return sum + (media.like_count || 0) + (media.comments_count || 0);
    }, 0);

    const avgEngagementPerPost = totalEngagement / discovery.media.length;
    const engagementRate = discovery.followers_count > 0 
      ? (avgEngagementPerPost / discovery.followers_count) * 100 
      : 0;

    return Math.round(engagementRate * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Make authenticated request to Instagram Graph API
   */
  private async makeRequest(endpoint: string, accessToken: string): Promise<any> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    const separator = url.includes('?') ? '&' : '?';
    
    const response = await fetch(`${url}${separator}access_token=${accessToken}`);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Instagram API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Instagram API error: ${data.error.message || data.error}`);
    }

    return data;
  }

  /**
   * Get rate limit information
   */
  async getRateLimit(accessToken: string): Promise<{
    app_id: string;
    application: string;
    call_count: number;
    total_cputime: number;
    total_time: number;
  }> {
    try {
      const response = await this.makeRequest('/me?fields=id', accessToken);
      // Instagram API doesn't provide explicit rate limit headers like Twitter
      // Rate limits are enforced at 200 calls per hour per user
      return {
        app_id: this.appId,
        application: 'Instagram Business API',
        call_count: 0, // Not available
        total_cputime: 0, // Not available
        total_time: 0 // Not available
      };
    } catch (error) {
      throw new Error(`Failed to get rate limit info: ${error}`);
    }
  }

  /**
   * Validate access token
   */
  async validateToken(accessToken: string): Promise<boolean> {
    try {
      await this.makeRequest('/me?fields=id', accessToken);
      return true;
    } catch (error) {
      return false;
    }
  }
}
