/**
 * GitHub API Connector
 * Implements OAuth 2.0 for developer network analysis and repository collaboration mapping
 */

import { SocialConnector, UserProfile, Connection, DiscoveryJob } from '../../types/social';

export interface GitHubProfile extends UserProfile {
  github_user_id: number;
  login: string;
  display_name: string;
  bio?: string;
  followers_count: number;
  following_count: number;
  public_repos: number;
  public_gists: number;
  avatar_url?: string;
  location?: string;
  blog?: string;
  company?: string;
  hireable?: boolean;
  created_at: string;
  updated_at: string;
}

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    id: number;
  };
  description?: string;
  language?: string;
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  collaborators?: GitHubCollaborator[];
  created_at: string;
  updated_at: string;
}

export interface GitHubCollaborator {
  id: number;
  login: string;
  avatar_url: string;
  permissions: {
    admin: boolean;
    maintain: boolean;
    push: boolean;
    triage: boolean;
    pull: boolean;
  };
  role_name: string;
}

export interface GitHubOrganization {
  id: number;
  login: string;
  description?: string;
  public_repos: number;
  public_members_count?: number;
  avatar_url: string;
  members?: GitHubProfile[];
}

export class GitHubConnector implements SocialConnector {
  platform = 'github' as const;
  
  private clientId: string;
  private clientSecret: string;
  private baseUrl = 'https://api.github.com';
  
  constructor(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  /**
   * Generate OAuth 2.0 authorization URL
   */
  generateAuthUrl(redirectUri: string, state: string): string {
    const scopes = [
      'user:follow',
      'read:org',
      'repo'
    ].join(' ');

    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: scopes,
      state: state,
      allow_signup: 'true'
    });

    return `https://github.com/login/oauth/authorize?${params.toString()}`;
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
    scope: string;
  }> {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: code,
        redirect_uri: redirectUri,
        state: state
      })
    });

    if (!response.ok) {
      throw new Error(`GitHub token exchange failed: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`GitHub OAuth error: ${data.error_description || data.error}`);
    }

    return data;
  }

  /**
   * Get authenticated user's profile
   */
  async getUserProfile(accessToken: string): Promise<GitHubProfile> {
    const response = await this.makeRequest('/user', accessToken);
    
    return {
      platform: 'github',
      platform_user_id: response.id.toString(),
      github_user_id: response.id,
      login: response.login,
      display_name: response.name || response.login,
      bio: response.bio,
      followers_count: response.followers,
      following_count: response.following,
      public_repos: response.public_repos,
      public_gists: response.public_gists,
      avatar_url: response.avatar_url,
      location: response.location,
      blog: response.blog,
      company: response.company,
      hireable: response.hireable,
      created_at: response.created_at,
      updated_at: response.updated_at,
      name: response.name || response.login,
      profile_url: response.html_url
    };
  }

  /**
   * Get user's followers
   */
  async getFollowers(accessToken: string, page: number = 1, perPage: number = 100): Promise<GitHubProfile[]> {
    const response = await this.makeRequest(`/user/followers?page=${page}&per_page=${perPage}`, accessToken);
    
    return response.map((follower: any) => ({
      platform: 'github',
      platform_user_id: follower.id.toString(),
      github_user_id: follower.id,
      login: follower.login,
      display_name: follower.login,
      name: follower.login,
      profile_url: follower.html_url,
      avatar_url: follower.avatar_url,
      followers_count: 0,
      following_count: 0,
      public_repos: 0,
      public_gists: 0,
      created_at: '',
      updated_at: ''
    }));
  }

  /**
   * Get users that the authenticated user follows
   */
  async getFollowing(accessToken: string, page: number = 1, perPage: number = 100): Promise<GitHubProfile[]> {
    const response = await this.makeRequest(`/user/following?page=${page}&per_page=${perPage}`, accessToken);
    
    return response.map((following: any) => ({
      platform: 'github',
      platform_user_id: following.id.toString(),
      github_user_id: following.id,
      login: following.login,
      display_name: following.login,
      name: following.login,
      profile_url: following.html_url,
      avatar_url: following.avatar_url,
      followers_count: 0,
      following_count: 0,
      public_repos: 0,
      public_gists: 0,
      created_at: '',
      updated_at: ''
    }));
  }

  /**
   * Get user's repositories
   */
  async getRepositories(accessToken: string, page: number = 1, perPage: number = 100): Promise<GitHubRepository[]> {
    const response = await this.makeRequest(`/user/repos?page=${page}&per_page=${perPage}&sort=updated`, accessToken);
    
    return response.map((repo: any) => ({
      id: repo.id,
      name: repo.name,
      full_name: repo.full_name,
      owner: {
        login: repo.owner.login,
        id: repo.owner.id
      },
      description: repo.description,
      language: repo.language,
      stargazers_count: repo.stargazers_count,
      forks_count: repo.forks_count,
      watchers_count: repo.watchers_count,
      created_at: repo.created_at,
      updated_at: repo.updated_at
    }));
  }

  /**
   * Get repository collaborators
   */
  async getRepositoryCollaborators(
    accessToken: string, 
    owner: string, 
    repo: string
  ): Promise<GitHubCollaborator[]> {
    try {
      const response = await this.makeRequest(`/repos/${owner}/${repo}/collaborators`, accessToken);
      
      return response.map((collaborator: any) => ({
        id: collaborator.id,
        login: collaborator.login,
        avatar_url: collaborator.avatar_url,
        permissions: collaborator.permissions || {
          admin: false,
          maintain: false,
          push: false,
          triage: false,
          pull: true
        },
        role_name: collaborator.role_name || 'collaborator'
      }));
    } catch (error) {
      // Repository might be private or user might not have access
      console.warn(`Could not fetch collaborators for ${owner}/${repo}:`, error);
      return [];
    }
  }

  /**
   * Get user's organizations
   */
  async getOrganizations(accessToken: string): Promise<GitHubOrganization[]> {
    const response = await this.makeRequest('/user/orgs', accessToken);
    
    return response.map((org: any) => ({
      id: org.id,
      login: org.login,
      description: org.description,
      public_repos: org.public_repos,
      avatar_url: org.avatar_url
    }));
  }

  /**
   * Get organization members (if user has access)
   */
  async getOrganizationMembers(
    accessToken: string, 
    org: string, 
    page: number = 1, 
    perPage: number = 100
  ): Promise<GitHubProfile[]> {
    try {
      const response = await this.makeRequest(`/orgs/${org}/members?page=${page}&per_page=${perPage}`, accessToken);
      
      return response.map((member: any) => ({
        platform: 'github',
        platform_user_id: member.id.toString(),
        github_user_id: member.id,
        login: member.login,
        display_name: member.login,
        name: member.login,
        profile_url: member.html_url,
        avatar_url: member.avatar_url,
        followers_count: 0,
        following_count: 0,
        public_repos: 0,
        public_gists: 0,
        created_at: '',
        updated_at: ''
      }));
    } catch (error) {
      // Organization might be private or user might not have access
      console.warn(`Could not fetch members for org ${org}:`, error);
      return [];
    }
  }

  /**
   * Discover connections through GitHub network
   */
  async discoverConnections(accessToken: string): Promise<Connection[]> {
    const connections: Connection[] = [];
    
    try {
      // Get followers and following
      const [followers, following] = await Promise.all([
        this.getFollowers(accessToken),
        this.getFollowing(accessToken)
      ]);

      // Create connections for followers
      followers.forEach(follower => {
        connections.push({
          platform: 'github',
          source_user_id: follower.platform_user_id,
          target_user_id: 'current_user', // Will be replaced with actual user ID
          connection_type: 'follower',
          strength: 0.7,
          context: {
            type: 'github_follower',
            follower_count: follower.followers_count,
            public_repos: follower.public_repos
          }
        });
      });

      // Create connections for following
      following.forEach(followed => {
        connections.push({
          platform: 'github',
          source_user_id: 'current_user', // Will be replaced with actual user ID
          target_user_id: followed.platform_user_id,
          connection_type: 'following',
          strength: 0.8,
          context: {
            type: 'github_following',
            follower_count: followed.followers_count,
            public_repos: followed.public_repos
          }
        });
      });

      // Get repository collaborations
      const repositories = await this.getRepositories(accessToken);
      
      for (const repo of repositories.slice(0, 10)) { // Limit to avoid rate limits
        const collaborators = await this.getRepositoryCollaborators(
          accessToken, 
          repo.owner.login, 
          repo.name
        );
        
        collaborators.forEach(collaborator => {
          if (collaborator.login !== repo.owner.login) {
            connections.push({
              platform: 'github',
              source_user_id: 'current_user',
              target_user_id: collaborator.id.toString(),
              connection_type: 'collaboration',
              strength: this.calculateCollaborationStrength(collaborator.permissions, repo),
              context: {
                type: 'github_collaboration',
                repository: repo.full_name,
                role: collaborator.role_name,
                stars: repo.stargazers_count,
                language: repo.language
              }
            });
          }
        });
      }

      // Get organization connections
      const organizations = await this.getOrganizations(accessToken);
      
      for (const org of organizations.slice(0, 5)) { // Limit to avoid rate limits
        const members = await this.getOrganizationMembers(accessToken, org.login);
        
        members.forEach(member => {
          connections.push({
            platform: 'github',
            source_user_id: 'current_user',
            target_user_id: member.platform_user_id,
            connection_type: 'organization',
            strength: 0.6,
            context: {
              type: 'github_organization',
              organization: org.login,
              public_repos: org.public_repos
            }
          });
        });
      }

    } catch (error) {
      console.error('Error discovering GitHub connections:', error);
    }

    return connections;
  }

  /**
   * Calculate collaboration strength based on permissions and repository metrics
   */
  private calculateCollaborationStrength(
    permissions: GitHubCollaborator['permissions'], 
    repo: GitHubRepository
  ): number {
    let strength = 0.5; // Base collaboration strength

    // Increase strength based on permissions
    if (permissions.admin) strength += 0.3;
    else if (permissions.maintain) strength += 0.2;
    else if (permissions.push) strength += 0.1;

    // Increase strength based on repository popularity
    if (repo.stargazers_count > 1000) strength += 0.1;
    if (repo.stargazers_count > 10000) strength += 0.1;

    // Cap at 1.0
    return Math.min(strength, 1.0);
  }

  /**
   * Make authenticated request to GitHub API
   */
  private async makeRequest(endpoint: string, accessToken: string): Promise<any> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Connection-Web/1.0'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GitHub API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  /**
   * Check rate limit status
   */
  async getRateLimit(accessToken: string): Promise<{
    limit: number;
    remaining: number;
    reset: number;
    used: number;
  }> {
    const response = await this.makeRequest('/rate_limit', accessToken);
    return response.rate;
  }
}
