/**
 * Cross-Platform Profile Matcher
 * Advanced algorithms for matching profiles across different social media platforms
 */

export interface ProfileMatch {
  confidence: number; // 0-1 confidence score
  platform1: string;
  platform2: string;
  userId1: string;
  userId2: string;
  matchingFactors: {
    nameMatch: number;
    usernameMatch: number;
    bioMatch: number;
    locationMatch: number;
    websiteMatch: number;
    profileImageMatch: number;
    networkOverlap: number;
    temporalAlignment: number;
  };
  evidence: string[];
}

export interface CrossPlatformProfile {
  primaryUserId: string;
  platforms: Array<{
    platform: string;
    userId: string;
    username: string;
    displayName: string;
    profileUrl: string;
    confidence: number;
  }>;
  consolidatedData: {
    name: string;
    bio: string;
    location: string;
    website: string;
    totalFollowers: number;
    totalConnections: number;
    verifiedPlatforms: string[];
  };
}

export class CrossPlatformMatcher {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  /**
   * Find potential matches for a user across platforms
   */
  async findCrossPlatformMatches(userId: string, platform: string): Promise<ProfileMatch[]> {
    // Get the user's profile data
    const sourceProfile = await this.getProfileData(userId, platform);
    if (!sourceProfile) {
      throw new Error('Source profile not found');
    }

    // Get all profiles from other platforms
    const otherPlatforms = ['linkedin', 'twitter', 'github'].filter(p => p !== platform);
    const potentialMatches: ProfileMatch[] = [];

    for (const targetPlatform of otherPlatforms) {
      const candidates = await this.getCandidateProfiles(sourceProfile, targetPlatform);
      
      for (const candidate of candidates) {
        const match = await this.calculateProfileMatch(sourceProfile, candidate, platform, targetPlatform);
        if (match.confidence > 0.3) { // Only include matches with reasonable confidence
          potentialMatches.push(match);
        }
      }
    }

    return potentialMatches.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Create consolidated cross-platform profile
   */
  async createConsolidatedProfile(matches: ProfileMatch[], primaryUserId: string): Promise<CrossPlatformProfile> {
    const platforms: Array<{
      platform: string;
      userId: string;
      username: string;
      displayName: string;
      profileUrl: string;
      confidence: number;
    }> = [];

    let totalFollowers = 0;
    let totalConnections = 0;
    const verifiedPlatforms: string[] = [];
    const names: string[] = [];
    const bios: string[] = [];
    const locations: string[] = [];
    const websites: string[] = [];

    // Process each matched platform
    for (const match of matches) {
      const profile1 = await this.getProfileData(match.userId1, match.platform1);
      const profile2 = await this.getProfileData(match.userId2, match.platform2);

      [profile1, profile2].forEach(profile => {
        if (profile) {
          platforms.push({
            platform: profile.platform,
            userId: profile.userId,
            username: profile.username || '',
            displayName: profile.displayName || '',
            profileUrl: profile.profileUrl || '',
            confidence: match.confidence
          });

          // Aggregate data
          totalFollowers += profile.followersCount || 0;
          totalConnections += profile.connectionsCount || 0;
          
          if (profile.verified) {
            verifiedPlatforms.push(profile.platform);
          }

          if (profile.displayName) names.push(profile.displayName);
          if (profile.bio) bios.push(profile.bio);
          if (profile.location) locations.push(profile.location);
          if (profile.website) websites.push(profile.website);
        }
      });
    }

    // Consolidate data using frequency and confidence
    const consolidatedData = {
      name: this.getMostFrequent(names),
      bio: this.getLongestString(bios),
      location: this.getMostFrequent(locations),
      website: this.getMostFrequent(websites),
      totalFollowers,
      totalConnections,
      verifiedPlatforms: [...new Set(verifiedPlatforms)]
    };

    return {
      primaryUserId,
      platforms: this.deduplicatePlatforms(platforms),
      consolidatedData
    };
  }

  /**
   * Calculate similarity between two profiles
   */
  private async calculateProfileMatch(
    profile1: any,
    profile2: any,
    platform1: string,
    platform2: string
  ): Promise<ProfileMatch> {
    const matchingFactors = {
      nameMatch: this.calculateNameSimilarity(profile1.displayName, profile2.displayName),
      usernameMatch: this.calculateUsernameSimilarity(profile1.username, profile2.username),
      bioMatch: this.calculateTextSimilarity(profile1.bio, profile2.bio),
      locationMatch: this.calculateLocationSimilarity(profile1.location, profile2.location),
      websiteMatch: this.calculateWebsiteSimilarity(profile1.website, profile2.website),
      profileImageMatch: 0, // Would require image comparison
      networkOverlap: await this.calculateNetworkOverlap(profile1.userId, profile2.userId, platform1, platform2),
      temporalAlignment: this.calculateTemporalAlignment(profile1, profile2)
    };

    // Calculate weighted confidence score
    const weights = {
      nameMatch: 0.25,
      usernameMatch: 0.20,
      bioMatch: 0.15,
      locationMatch: 0.10,
      websiteMatch: 0.15,
      profileImageMatch: 0.05,
      networkOverlap: 0.20,
      temporalAlignment: 0.05
    };

    const confidence = Object.entries(matchingFactors).reduce((sum, [factor, score]) => {
      return sum + score * weights[factor as keyof typeof weights];
    }, 0);

    // Generate evidence
    const evidence = this.generateEvidence(matchingFactors, profile1, profile2);

    return {
      confidence,
      platform1,
      platform2,
      userId1: profile1.userId,
      userId2: profile2.userId,
      matchingFactors,
      evidence
    };
  }

  /**
   * Get profile data for a user on a specific platform
   */
  private async getProfileData(userId: string, platform: string): Promise<any> {
    switch (platform) {
      case 'linkedin':
        return await this.db.prepare(`
          SELECT 
            la.user_id as userId,
            la.linkedin_user_id,
            la.first_name,
            la.last_name,
            la.first_name || ' ' || la.last_name as displayName,
            la.headline as bio,
            la.location,
            la.profile_url as profileUrl,
            la.connections_count as connectionsCount,
            0 as followersCount,
            'linkedin' as platform,
            FALSE as verified,
            NULL as username,
            NULL as website
          FROM linkedin_accounts la
          WHERE la.user_id = ?
        `).bind(userId).first();

      case 'twitter':
        return await this.db.prepare(`
          SELECT 
            ta.user_id as userId,
            ta.twitter_user_id,
            ta.username,
            ta.display_name as displayName,
            ta.bio,
            ta.location,
            ta.website,
            'https://x.com/' || ta.username as profileUrl,
            ta.followers_count as followersCount,
            ta.following_count as connectionsCount,
            'twitter' as platform,
            ta.verified
          FROM twitter_accounts ta
          WHERE ta.user_id = ?
        `).bind(userId).first();

      default:
        return null;
    }
  }

  /**
   * Get candidate profiles for matching
   */
  private async getCandidateProfiles(sourceProfile: any, targetPlatform: string): Promise<any[]> {
    // Use name and username for initial filtering
    const nameTokens = this.tokenizeName(sourceProfile.displayName);
    const usernameTokens = this.tokenizeUsername(sourceProfile.username);

    let query = '';
    let params: any[] = [];

    switch (targetPlatform) {
      case 'linkedin':
        query = `
          SELECT 
            la.user_id as userId,
            la.linkedin_user_id,
            la.first_name,
            la.last_name,
            la.first_name || ' ' || la.last_name as displayName,
            la.headline as bio,
            la.location,
            la.profile_url as profileUrl,
            la.connections_count as connectionsCount,
            0 as followersCount,
            'linkedin' as platform,
            FALSE as verified,
            NULL as username,
            NULL as website
          FROM linkedin_accounts la
          WHERE (
            LOWER(la.first_name) LIKE ? OR 
            LOWER(la.last_name) LIKE ? OR
            LOWER(la.headline) LIKE ?
          )
          LIMIT 50
        `;
        const namePattern = `%${nameTokens[0]?.toLowerCase() || ''}%`;
        params = [namePattern, namePattern, namePattern];
        break;

      case 'twitter':
        query = `
          SELECT 
            ta.user_id as userId,
            ta.twitter_user_id,
            ta.username,
            ta.display_name as displayName,
            ta.bio,
            ta.location,
            ta.website,
            'https://x.com/' || ta.username as profileUrl,
            ta.followers_count as followersCount,
            ta.following_count as connectionsCount,
            'twitter' as platform,
            ta.verified
          FROM twitter_accounts ta
          WHERE (
            LOWER(ta.display_name) LIKE ? OR 
            LOWER(ta.username) LIKE ? OR
            LOWER(ta.bio) LIKE ?
          )
          LIMIT 50
        `;
        const twitterPattern = `%${nameTokens[0]?.toLowerCase() || ''}%`;
        params = [twitterPattern, twitterPattern, twitterPattern];
        break;

      default:
        return [];
    }

    const result = await this.db.prepare(query).bind(...params).all();
    return result.results as any[] || [];
  }

  /**
   * Calculate name similarity using fuzzy matching
   */
  private calculateNameSimilarity(name1?: string, name2?: string): number {
    if (!name1 || !name2) return 0;

    const tokens1 = this.tokenizeName(name1.toLowerCase());
    const tokens2 = this.tokenizeName(name2.toLowerCase());

    // Check for exact matches
    const exactMatches = tokens1.filter(token => tokens2.includes(token));
    if (exactMatches.length === Math.max(tokens1.length, tokens2.length)) {
      return 1.0;
    }

    // Calculate Jaccard similarity
    const union = new Set([...tokens1, ...tokens2]);
    const intersection = tokens1.filter(token => tokens2.includes(token));
    
    return intersection.length / union.size;
  }

  /**
   * Calculate username similarity
   */
  private calculateUsernameSimilarity(username1?: string, username2?: string): number {
    if (!username1 || !username2) return 0;

    const u1 = username1.toLowerCase().replace(/[^a-z0-9]/g, '');
    const u2 = username2.toLowerCase().replace(/[^a-z0-9]/g, '');

    // Exact match
    if (u1 === u2) return 1.0;

    // Check if one contains the other
    if (u1.includes(u2) || u2.includes(u1)) {
      return Math.min(u1.length, u2.length) / Math.max(u1.length, u2.length);
    }

    // Levenshtein distance
    return 1 - (this.levenshteinDistance(u1, u2) / Math.max(u1.length, u2.length));
  }

  /**
   * Calculate text similarity for bios
   */
  private calculateTextSimilarity(text1?: string, text2?: string): number {
    if (!text1 || !text2) return 0;

    const words1 = text1.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const words2 = text2.toLowerCase().split(/\s+/).filter(w => w.length > 2);

    if (words1.length === 0 || words2.length === 0) return 0;

    const intersection = words1.filter(word => words2.includes(word));
    const union = new Set([...words1, ...words2]);

    return intersection.length / union.size;
  }

  /**
   * Calculate location similarity
   */
  private calculateLocationSimilarity(loc1?: string, loc2?: string): number {
    if (!loc1 || !loc2) return 0;

    const l1 = loc1.toLowerCase().trim();
    const l2 = loc2.toLowerCase().trim();

    if (l1 === l2) return 1.0;

    // Check if one location contains the other
    if (l1.includes(l2) || l2.includes(l1)) return 0.8;

    // Extract city/country components
    const parts1 = l1.split(/[,\s]+/).filter(p => p.length > 2);
    const parts2 = l2.split(/[,\s]+/).filter(p => p.length > 2);

    const commonParts = parts1.filter(part => parts2.includes(part));
    
    return commonParts.length > 0 ? 0.6 : 0;
  }

  /**
   * Calculate website similarity
   */
  private calculateWebsiteSimilarity(url1?: string, url2?: string): number {
    if (!url1 || !url2) return 0;

    try {
      const domain1 = new URL(url1).hostname.replace('www.', '');
      const domain2 = new URL(url2).hostname.replace('www.', '');
      
      return domain1 === domain2 ? 1.0 : 0;
    } catch {
      return url1.toLowerCase() === url2.toLowerCase() ? 1.0 : 0;
    }
  }

  /**
   * Calculate network overlap between platforms
   */
  private async calculateNetworkOverlap(
    userId1: string,
    userId2: string,
    platform1: string,
    platform2: string
  ): Promise<number> {
    // This would require cross-platform connection analysis
    // For now, return a placeholder based on mutual connections
    
    // Get connections for both users
    const connections1 = await this.db.prepare(`
      SELECT target_user_id FROM connections WHERE source_user_id = ? AND platform = ?
    `).bind(userId1, platform1).all();

    const connections2 = await this.db.prepare(`
      SELECT target_user_id FROM connections WHERE source_user_id = ? AND platform = ?
    `).bind(userId2, platform2).all();

    const set1 = new Set((connections1.results as any[])?.map(c => c.target_user_id) || []);
    const set2 = new Set((connections2.results as any[])?.map(c => c.target_user_id) || []);

    if (set1.size === 0 || set2.size === 0) return 0;

    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return intersection.size / union.size;
  }

  /**
   * Calculate temporal alignment (account creation times, activity patterns)
   */
  private calculateTemporalAlignment(profile1: any, profile2: any): number {
    // This would analyze account creation times and activity patterns
    // For now, return a placeholder
    return 0.5;
  }

  /**
   * Generate evidence for the match
   */
  private generateEvidence(factors: any, profile1: any, profile2: any): string[] {
    const evidence: string[] = [];

    if (factors.nameMatch > 0.8) {
      evidence.push(`Strong name match: "${profile1.displayName}" ↔ "${profile2.displayName}"`);
    }

    if (factors.usernameMatch > 0.7) {
      evidence.push(`Username similarity: "${profile1.username}" ↔ "${profile2.username}"`);
    }

    if (factors.locationMatch > 0.6) {
      evidence.push(`Location match: "${profile1.location}" ↔ "${profile2.location}"`);
    }

    if (factors.websiteMatch > 0.9) {
      evidence.push(`Same website: "${profile1.website}"`);
    }

    if (factors.bioMatch > 0.5) {
      evidence.push('Similar bio/headline content');
    }

    if (factors.networkOverlap > 0.3) {
      evidence.push(`${Math.round(factors.networkOverlap * 100)}% network overlap`);
    }

    return evidence;
  }

  /**
   * Utility functions
   */
  private tokenizeName(name: string): string[] {
    return name.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(token => token.length > 1);
  }

  private tokenizeUsername(username?: string): string[] {
    if (!username) return [];
    return username.toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter(token => token.length > 2);
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  private getMostFrequent(items: string[]): string {
    if (items.length === 0) return '';
    
    const frequency = items.reduce((acc, item) => {
      acc[item] = (acc[item] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(frequency)
      .sort(([, a], [, b]) => b - a)[0][0];
  }

  private getLongestString(items: string[]): string {
    return items.reduce((longest, current) => 
      current.length > longest.length ? current : longest, '');
  }

  private deduplicatePlatforms(platforms: any[]): any[] {
    const seen = new Set<string>();
    return platforms.filter(platform => {
      const key = `${platform.platform}_${platform.userId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
