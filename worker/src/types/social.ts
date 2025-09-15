// Social Media Integration Types
// Defines interfaces and types for social media API integration

export interface AuthCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
}

export interface AuthToken {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  expires_at: number;
  token_type: string;
  scope: string;
}

export interface RateLimit {
  limit: number;
  remaining: number;
  reset: number;
  resetTime: Date;
}

export interface UserProfile {
  id: string;
  name: string;
  username?: string;
  email?: string;
  profile_url: string;
  avatar_url?: string;
  platform: string;
  verified?: boolean;
  follower_count?: number;
  following_count?: number;
}

export interface SocialConnection {
  id: string;
  name: string;
  username?: string;
  platform: string;
  profile_url: string;
  avatar_url?: string;
  connection_type: 'follower' | 'following' | 'mutual' | 'colleague' | 'friend';
  strength: number; // 1-10 calculated based on interaction
  metadata: {
    mutual_connections?: number;
    interaction_frequency?: number;
    last_interaction?: Date;
    company?: string;
    position?: string;
    location?: string;
  };
}

export interface DiscoveryJob {
  id: string;
  user_id: string;
  platform: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  connections_found: number;
  total_processed: number;
  started_at: Date;
  completed_at?: Date;
  error_message?: string;
  progress_percentage: number;
}

export interface SocialMediaConnector {
  platform: string;
  
  // Authentication methods
  generateAuthUrl(credentials: AuthCredentials, state: string): string;
  exchangeCodeForToken(code: string, credentials: AuthCredentials): Promise<AuthToken>;
  refreshToken(refreshToken: string, credentials: AuthCredentials): Promise<AuthToken>;
  
  // Data retrieval methods
  getUserProfile(token: AuthToken): Promise<UserProfile>;
  getConnections(token: AuthToken, options?: ConnectionOptions): Promise<SocialConnection[]>;
  
  // Rate limiting and status
  getRateLimitStatus(token: AuthToken): Promise<RateLimit>;
  
  // Validation
  validateToken(token: AuthToken): Promise<boolean>;
}

export interface ConnectionOptions {
  limit?: number;
  offset?: number;
  connection_type?: string;
  include_metadata?: boolean;
}

export interface SocialAccount {
  id: string;
  user_id: string;
  platform: string;
  platform_user_id: string;
  username?: string;
  display_name: string;
  profile_url: string;
  avatar_url?: string;
  access_token: string; // Will be encrypted
  refresh_token?: string; // Will be encrypted
  token_expires_at: Date;
  last_sync_at?: Date;
  sync_enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ConnectionDiscoveryResult {
  job_id: string;
  connections_found: SocialConnection[];
  total_processed: number;
  duplicates_found: number;
  errors: string[];
  rate_limit_hit: boolean;
  next_sync_allowed_at?: Date;
}

// LinkedIn specific types
export interface LinkedInProfile extends UserProfile {
  headline?: string;
  industry?: string;
  location?: string;
  num_connections?: number;
  public_profile_url?: string;
}

export interface LinkedInConnection extends SocialConnection {
  metadata: SocialConnection['metadata'] & {
    headline?: string;
    industry?: string;
    current_company?: string;
    shared_connections?: number;
  };
}

// Error types
export class SocialMediaAPIError extends Error {
  constructor(
    message: string,
    public platform: string,
    public statusCode?: number,
    public errorCode?: string,
    public rateLimitReset?: Date
  ) {
    super(message);
    this.name = 'SocialMediaAPIError';
  }
}

export class RateLimitExceededError extends SocialMediaAPIError {
  constructor(platform: string, resetTime: Date) {
    super(`Rate limit exceeded for ${platform}`, platform, 429, 'RATE_LIMIT_EXCEEDED', resetTime);
    this.name = 'RateLimitExceededError';
  }
}

export class TokenExpiredError extends SocialMediaAPIError {
  constructor(platform: string) {
    super(`Access token expired for ${platform}`, platform, 401, 'TOKEN_EXPIRED');
    this.name = 'TokenExpiredError';
  }
}

export class InsufficientPermissionsError extends SocialMediaAPIError {
  constructor(platform: string, requiredScope: string) {
    super(`Insufficient permissions for ${platform}. Required scope: ${requiredScope}`, platform, 403, 'INSUFFICIENT_PERMISSIONS');
    this.name = 'InsufficientPermissionsError';
  }
}
