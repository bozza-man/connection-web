import {
  SocialMediaConnector,
  AuthCredentials,
  AuthToken,
  UserProfile,
  SocialConnection,
  RateLimit,
  ConnectionOptions,
  LinkedInProfile,
  LinkedInConnection,
  SocialMediaAPIError,
  RateLimitExceededError,
  TokenExpiredError,
  InsufficientPermissionsError
} from '../../types/social';

export class LinkedInConnector implements SocialMediaConnector {
  platform = 'linkedin';
  private baseUrl = 'https://api.linkedin.com/v2';
  private authUrl = 'https://www.linkedin.com/oauth/v2/authorization';
  private tokenUrl = 'https://www.linkedin.com/oauth/v2/accessToken';

  generateAuthUrl(credentials: AuthCredentials, state: string): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: credentials.clientId,
      redirect_uri: credentials.redirectUri,
      state: state,
      scope: credentials.scopes.join(' ')
    });

    return `${this.authUrl}?${params.toString()}`;
  }

  async exchangeCodeForToken(code: string, credentials: AuthCredentials): Promise<AuthToken> {
    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        redirect_uri: credentials.redirectUri,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new SocialMediaAPIError(
        `Failed to exchange code for token: ${error.error_description || error.error}`,
        this.platform,
        response.status,
        error.error
      );
    }

    const data = await response.json();
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      expires_at: Date.now() + (data.expires_in * 1000),
      token_type: data.token_type,
      scope: data.scope || credentials.scopes.join(' ')
    };
  }

  async refreshToken(refreshToken: string, credentials: AuthCredentials): Promise<AuthToken> {
    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new SocialMediaAPIError(
        `Failed to refresh token: ${error.error_description || error.error}`,
        this.platform,
        response.status,
        error.error
      );
    }

    const data = await response.json();
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || refreshToken,
      expires_in: data.expires_in,
      expires_at: Date.now() + (data.expires_in * 1000),
      token_type: data.token_type,
      scope: data.scope
    };
  }

  async getUserProfile(token: AuthToken): Promise<LinkedInProfile> {
    const response = await this.makeAuthenticatedRequest(
      '/people/~:(id,firstName,lastName,headline,industry,location,numConnections,publicProfileUrl,profilePicture(displayImage~:playableStreams))',
      token
    );

    const profile = response.data;
    
    return {
      id: profile.id,
      name: `${profile.firstName?.localized?.en_US || ''} ${profile.lastName?.localized?.en_US || ''}`.trim(),
      profile_url: profile.publicProfileUrl || `https://linkedin.com/in/${profile.id}`,
      platform: this.platform,
      headline: profile.headline?.localized?.en_US,
      industry: profile.industry?.localized?.en_US,
      location: profile.location?.name,
      num_connections: profile.numConnections,
      public_profile_url: profile.publicProfileUrl,
      avatar_url: this.extractProfilePicture(profile.profilePicture),
      verified: true // LinkedIn profiles are generally verified
    };
  }

  async getConnections(token: AuthToken, options: ConnectionOptions = {}): Promise<LinkedInConnection[]> {
    const limit = Math.min(options.limit || 100, 500); // LinkedIn max is 500
    const start = options.offset || 0;

    try {
      // Get connections list
      const connectionsResponse = await this.makeAuthenticatedRequest(
        `/people/~/connections:(id,firstName,lastName,headline,industry,location,publicProfileUrl,profilePicture(displayImage~:playableStreams))?start=${start}&count=${limit}`,
        token
      );

      const connections = connectionsResponse.data.values || [];
      
      // Process each connection
      const processedConnections: LinkedInConnection[] = await Promise.all(
        connections.map(async (conn: any) => {
          const connection: LinkedInConnection = {
            id: conn.id,
            name: `${conn.firstName?.localized?.en_US || ''} ${conn.lastName?.localized?.en_US || ''}`.trim(),
            platform: this.platform,
            profile_url: conn.publicProfileUrl || `https://linkedin.com/in/${conn.id}`,
            avatar_url: this.extractProfilePicture(conn.profilePicture),
            connection_type: 'colleague',
            strength: await this.calculateConnectionStrength(conn, token),
            metadata: {
              headline: conn.headline?.localized?.en_US,
              industry: conn.industry?.localized?.en_US,
              location: conn.location?.name,
              current_company: this.extractCurrentCompany(conn.headline?.localized?.en_US),
            }
          };

          return connection;
        })
      );

      return processedConnections;
    } catch (error) {
      if (error instanceof SocialMediaAPIError) {
        throw error;
      }
      throw new SocialMediaAPIError(
        `Failed to fetch connections: ${error.message}`,
        this.platform
      );
    }
  }

  async getRateLimitStatus(token: AuthToken): Promise<RateLimit> {
    // LinkedIn doesn't provide a dedicated rate limit endpoint
    // We'll track this based on response headers from actual requests
    try {
      const response = await fetch(`${this.baseUrl}/people/~`, {
        headers: {
          'Authorization': `Bearer ${token.access_token}`,
          'X-Restli-Protocol-Version': '2.0.0'
        }
      });

      const remaining = parseInt(response.headers.get('X-RateLimit-Remaining') || '100');
      const limit = parseInt(response.headers.get('X-RateLimit-Limit') || '500');
      const reset = parseInt(response.headers.get('X-RateLimit-Reset') || String(Date.now() + 3600000));

      return {
        limit,
        remaining,
        reset,
        resetTime: new Date(reset * 1000)
      };
    } catch (error) {
      // Return conservative defaults if we can't get rate limit info
      return {
        limit: 500,
        remaining: 100,
        reset: Math.floor((Date.now() + 3600000) / 1000),
        resetTime: new Date(Date.now() + 3600000)
      };
    }
  }

  async validateToken(token: AuthToken): Promise<boolean> {
    try {
      if (token.expires_at && token.expires_at < Date.now()) {
        return false;
      }

      const response = await this.makeAuthenticatedRequest('/people/~:(id)', token);
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  private async makeAuthenticatedRequest(endpoint: string, token: AuthToken): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token.access_token}`,
        'X-Restli-Protocol-Version': '2.0.0',
        'Accept': 'application/json'
      }
    });

    // Handle rate limiting
    if (response.status === 429) {
      const resetTime = new Date(Date.now() + 3600000); // Default 1 hour
      const resetHeader = response.headers.get('X-RateLimit-Reset');
      if (resetHeader) {
        resetTime.setTime(parseInt(resetHeader) * 1000);
      }
      throw new RateLimitExceededError(this.platform, resetTime);
    }

    // Handle token expiration
    if (response.status === 401) {
      throw new TokenExpiredError(this.platform);
    }

    // Handle insufficient permissions
    if (response.status === 403) {
      const errorData = await response.json().catch(() => ({}));
      throw new InsufficientPermissionsError(
        this.platform,
        errorData.message || 'Unknown permission error'
      );
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new SocialMediaAPIError(
        `LinkedIn API error: ${errorData.message || response.statusText}`,
        this.platform,
        response.status,
        errorData.serviceErrorCode
      );
    }

    return {
      data: await response.json(),
      status: response.status,
      headers: response.headers
    };
  }

  private extractProfilePicture(profilePicture: any): string | undefined {
    if (!profilePicture?.displayImage) return undefined;
    
    const streams = profilePicture.displayImage['~']?.playableStreams;
    if (!streams || streams.length === 0) return undefined;
    
    // Get the highest quality image
    const sortedStreams = streams.sort((a: any, b: any) => (b.width || 0) - (a.width || 0));
    return sortedStreams[0]?.url;
  }

  private extractCurrentCompany(headline: string | undefined): string | undefined {
    if (!headline) return undefined;
    
    // Simple extraction - look for "at Company" pattern
    const atMatch = headline.match(/\bat\s+([^,|]+)/i);
    if (atMatch) return atMatch[1].trim();
    
    // Look for "Company Name" at the beginning
    const companyMatch = headline.match(/^([^,|]+?)(?:\s+[-|]|\s+at\s+|$)/);
    if (companyMatch) return companyMatch[1].trim();
    
    return undefined;
  }

  private async calculateConnectionStrength(connection: any, token: AuthToken): Promise<number> {
    // Base strength calculation for LinkedIn connections
    let strength = 6; // Base strength for LinkedIn connections (professional network)
    
    try {
      // Bonus for having a headline (active profile)
      if (connection.headline?.localized?.en_US) {
        strength += 1;
      }
      
      // Bonus for having location info
      if (connection.location?.name) {
        strength += 0.5;
      }
      
      // Bonus for having profile picture
      if (connection.profilePicture) {
        strength += 0.5;
      }
      
      // Could add more sophisticated analysis here:
      // - Mutual connections count
      // - Interaction history
      // - Company/industry overlap
      
    } catch (error) {
      // If we can't calculate enhanced strength, return base
      console.warn('Failed to calculate enhanced connection strength:', error);
    }
    
    return Math.min(Math.round(strength * 10) / 10, 10); // Round to 1 decimal, max 10
  }

  // Helper method to get mutual connections (if available)
  async getMutualConnections(token: AuthToken, connectionId: string): Promise<any[]> {
    try {
      // Note: This endpoint may require special permissions
      const response = await this.makeAuthenticatedRequest(
        `/people/~/connections:(id,firstName,lastName)?q=mutual&person=${connectionId}`,
        token
      );
      return response.data.values || [];
    } catch (error) {
      // Mutual connections might not be available, return empty array
      return [];
    }
  }
}
