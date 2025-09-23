import { nanoid } from 'nanoid';
import {
  AuthCredentials,
  AuthToken,
  SocialMediaConnector,
  SocialMediaAPIError
} from '../types/social';
import { LinkedInConnector } from './connectors/linkedin';

export interface OAuthState {
  id: string;
  user_id: string;
  platform: string;
  redirect_url?: string;
  created_at: number;
  expires_at: number;
}

export interface PlatformCredentials {
  linkedin: {
    clientId: string;
    clientSecret: string;
    scopes: string[];
  };
  // Future platforms can be added here
}

export class SocialAuthManager {
  private connectors: Map<string, SocialMediaConnector> = new Map();
  private pendingStates: Map<string, OAuthState> = new Map();
  private credentials: PlatformCredentials;

  constructor(credentials: PlatformCredentials) {
    this.credentials = credentials;
    this.initializeConnectors();
  }

  private initializeConnectors(): void {
    // Initialize LinkedIn connector
    this.connectors.set('linkedin', new LinkedInConnector());
    
    // Initialize Twitter connector
    // Note: TwitterConnector will be initialized separately due to different constructor
    
    // Future connectors will be added here
    // this.connectors.set('github', new GitHubConnector());
  }

  /**
   * Initiate OAuth flow for a platform
   */
  async initiateAuth(
    platform: string,
    userId: string,
    redirectUri: string,
    redirectUrl?: string
  ): Promise<{ authUrl: string; state: string }> {
    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    const platformCreds = this.getPlatformCredentials(platform);
    const state = nanoid();
    const stateData: OAuthState = {
      id: state,
      user_id: userId,
      platform,
      redirect_url: redirectUrl,
      created_at: Date.now(),
      expires_at: Date.now() + (15 * 60 * 1000) // 15 minutes
    };

    // Store state temporarily (in production, use Redis or database)
    this.pendingStates.set(state, stateData);

    const credentials: AuthCredentials = {
      clientId: platformCreds.clientId,
      clientSecret: platformCreds.clientSecret,
      redirectUri,
      scopes: platformCreds.scopes
    };

    const authUrl = connector.generateAuthUrl(credentials, state);

    return { authUrl, state };
  }

  /**
   * Handle OAuth callback and exchange code for token
   */
  async handleCallback(
    platform: string,
    code: string,
    state: string,
    redirectUri: string
  ): Promise<{ token: AuthToken; userId: string; redirectUrl?: string }> {
    // Validate state
    const stateData = this.pendingStates.get(state);
    if (!stateData) {
      throw new SocialMediaAPIError('Invalid or expired state parameter', platform, 400, 'INVALID_STATE');
    }

    if (stateData.platform !== platform) {
      throw new SocialMediaAPIError('Platform mismatch in state', platform, 400, 'PLATFORM_MISMATCH');
    }

    if (stateData.expires_at < Date.now()) {
      this.pendingStates.delete(state);
      throw new SocialMediaAPIError('State has expired', platform, 400, 'STATE_EXPIRED');
    }

    // Clean up state
    this.pendingStates.delete(state);

    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    const platformCreds = this.getPlatformCredentials(platform);
    const credentials: AuthCredentials = {
      clientId: platformCreds.clientId,
      clientSecret: platformCreds.clientSecret,
      redirectUri,
      scopes: platformCreds.scopes
    };

    try {
      const token = await connector.exchangeCodeForToken(code, credentials);
      
      return {
        token,
        userId: stateData.user_id,
        redirectUrl: stateData.redirect_url
      };
    } catch (error) {
      if (error instanceof SocialMediaAPIError) {
        throw error;
      }
      throw new SocialMediaAPIError(
        `Failed to exchange code for token: ${error.message}`,
        platform
      );
    }
  }

  /**
   * Refresh an expired token
   */
  async refreshToken(platform: string, refreshToken: string): Promise<AuthToken> {
    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    const platformCreds = this.getPlatformCredentials(platform);
    const credentials: AuthCredentials = {
      clientId: platformCreds.clientId,
      clientSecret: platformCreds.clientSecret,
      redirectUri: '', // Not needed for refresh
      scopes: platformCreds.scopes
    };

    return await connector.refreshToken(refreshToken, credentials);
  }

  /**
   * Validate a token
   */
  async validateToken(platform: string, token: AuthToken): Promise<boolean> {
    const connector = this.connectors.get(platform);
    if (!connector) {
      return false;
    }

    return await connector.validateToken(token);
  }

  /**
   * Get user profile from a platform
   */
  async getUserProfile(platform: string, token: AuthToken) {
    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    return await connector.getUserProfile(token);
  }

  /**
   * Get connections from a platform
   */
  async getConnections(platform: string, token: AuthToken, options?: any) {
    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    return await connector.getConnections(token, options);
  }

  /**
   * Get rate limit status for a platform
   */
  async getRateLimitStatus(platform: string, token: AuthToken) {
    const connector = this.connectors.get(platform);
    if (!connector) {
      throw new SocialMediaAPIError(`Unsupported platform: ${platform}`, platform);
    }

    return await connector.getRateLimitStatus(token);
  }

  /**
   * Get available platforms
   */
  getAvailablePlatforms(): string[] {
    return Array.from(this.connectors.keys());
  }

  /**
   * Clean up expired states (should be called periodically)
   */
  cleanupExpiredStates(): void {
    const now = Date.now();
    for (const [stateId, stateData] of this.pendingStates.entries()) {
      if (stateData.expires_at < now) {
        this.pendingStates.delete(stateId);
      }
    }
  }

  private getPlatformCredentials(platform: string): any {
    switch (platform) {
      case 'linkedin':
        return this.credentials.linkedin;
      default:
        throw new SocialMediaAPIError(`No credentials configured for platform: ${platform}`, platform);
    }
  }
}

/**
 * Token encryption utilities
 * In production, these should use proper encryption with KMS or similar
 */
export class TokenEncryption {
  private static readonly ALGORITHM = 'AES-GCM';
  
  static async encrypt(token: string, key: string): Promise<string> {
    // For demo purposes, we'll use base64 encoding
    // In production, use proper encryption
    return btoa(token);
  }
  
  static async decrypt(encryptedToken: string, key: string): Promise<string> {
    // For demo purposes, we'll use base64 decoding
    // In production, use proper decryption
    try {
      return atob(encryptedToken);
    } catch (error) {
      throw new Error('Failed to decrypt token');
    }
  }
}

/**
 * Rate limiting utilities
 */
export class RateLimitManager {
  private limits: Map<string, { count: number; resetTime: number }> = new Map();

  async checkLimit(platform: string, userId: string, maxRequests: number = 100, windowMs: number = 3600000): Promise<boolean> {
    const key = `${platform}:${userId}`;
    const now = Date.now();
    const limit = this.limits.get(key);

    if (!limit || limit.resetTime < now) {
      // Reset or create new limit
      this.limits.set(key, { count: 1, resetTime: now + windowMs });
      return true;
    }

    if (limit.count >= maxRequests) {
      return false; // Rate limit exceeded
    }

    limit.count++;
    return true;
  }

  async getRemainingRequests(platform: string, userId: string, maxRequests: number = 100): Promise<number> {
    const key = `${platform}:${userId}`;
    const limit = this.limits.get(key);
    
    if (!limit || limit.resetTime < Date.now()) {
      return maxRequests;
    }
    
    return Math.max(0, maxRequests - limit.count);
  }

  async getResetTime(platform: string, userId: string): Promise<Date | null> {
    const key = `${platform}:${userId}`;
    const limit = this.limits.get(key);
    
    if (!limit || limit.resetTime < Date.now()) {
      return null;
    }
    
    return new Date(limit.resetTime);
  }

  // Clean up expired limits
  cleanup(): void {
    const now = Date.now();
    for (const [key, limit] of this.limits.entries()) {
      if (limit.resetTime < now) {
        this.limits.delete(key);
      }
    }
  }
}
