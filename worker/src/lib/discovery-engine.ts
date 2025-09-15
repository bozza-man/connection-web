import { nanoid } from 'nanoid';
import {
  SocialConnection,
  DiscoveryJob,
  ConnectionDiscoveryResult,
  SocialMediaAPIError
} from '../types/social';

export interface DiscoveryOptions {
  batch_size?: number;
  max_connections?: number;
  include_metadata?: boolean;
  deduplicate?: boolean;
  strength_threshold?: number;
}

export interface MatchingResult {
  is_match: boolean;
  confidence: number;
  match_type: 'exact' | 'fuzzy_name' | 'profile_url' | 'email' | 'cross_platform';
  existing_user_id?: string;
}

export class ConnectionDiscoveryEngine {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  /**
   * Process discovered connections with intelligent deduplication
   */
  async processDiscoveredConnections(
    userId: string,
    socialAccountId: string,
    connections: SocialConnection[],
    jobId: string,
    options: DiscoveryOptions = {}
  ): Promise<ConnectionDiscoveryResult> {
    const {
      deduplicate = true,
      strength_threshold = 3,
      include_metadata = true
    } = options;

    const result: ConnectionDiscoveryResult = {
      job_id: jobId,
      connections_found: [],
      total_processed: connections.length,
      duplicates_found: 0,
      errors: [],
      rate_limit_hit: false
    };

    let connectionsAdded = 0;
    let duplicatesFound = 0;

    for (const connection of connections) {
      try {
        // Skip low-quality connections
        if (connection.strength < strength_threshold) {
          continue;
        }

        // Find or create user for this connection
        const userMatch = await this.findOrCreateUser(connection, deduplicate);
        
        if (userMatch.is_match && userMatch.existing_user_id) {
          duplicatesFound++;
        }

        const targetUserId = userMatch.existing_user_id || await this.createUserFromConnection(connection);

        // Check if connection already exists
        const existingConnection = await this.findExistingConnection(userId, targetUserId);
        
        if (!existingConnection) {
          // Create new connection
          await this.createConnection(userId, targetUserId, connection, jobId, socialAccountId);
          connectionsAdded++;
          result.connections_found.push(connection);
        } else {
          // Update existing connection if new one has higher strength
          if (connection.strength > existingConnection.strength) {
            await this.updateConnection(existingConnection.id, connection, jobId);
          }
          duplicatesFound++;
        }

      } catch (error) {
        result.errors.push(`Failed to process connection ${connection.name}: ${error.message}`);
      }
    }

    result.duplicates_found = duplicatesFound;

    // Update job statistics
    await this.updateJobStats(jobId, connectionsAdded, connections.length, duplicatesFound);

    return result;
  }

  /**
   * Find existing user or determine if we should create a new one
   */
  private async findOrCreateUser(connection: SocialConnection, deduplicate: boolean): Promise<MatchingResult> {
    if (!deduplicate) {
      return { is_match: false, confidence: 0, match_type: 'exact' };
    }

    // 1. Exact profile URL match
    const exactMatch = await this.db.prepare(`
      SELECT id FROM users WHERE profile_url = ?
    `).bind(connection.profile_url).first();

    if (exactMatch) {
      return {
        is_match: true,
        confidence: 1.0,
        match_type: 'exact',
        existing_user_id: exactMatch.id
      };
    }

    // 2. Cross-platform profile matching
    const crossPlatformMatch = await this.findCrossPlatformMatch(connection);
    if (crossPlatformMatch.is_match) {
      return crossPlatformMatch;
    }

    // 3. Fuzzy name matching
    const fuzzyMatch = await this.findFuzzyNameMatch(connection);
    if (fuzzyMatch.is_match && fuzzyMatch.confidence > 0.8) {
      return fuzzyMatch;
    }

    return { is_match: false, confidence: 0, match_type: 'exact' };
  }

  /**
   * Find cross-platform matches using various heuristics
   */
  private async findCrossPlatformMatch(connection: SocialConnection): Promise<MatchingResult> {
    // Look for users with similar names and metadata
    const candidates = await this.db.prepare(`
      SELECT id, name, profile_url FROM users 
      WHERE name LIKE ? OR name LIKE ?
      LIMIT 10
    `).bind(
      `%${connection.name.split(' ')[0]}%`, // First name
      `%${connection.name.split(' ').pop()}%`  // Last name
    ).all();

    for (const candidate of candidates.results || []) {
      const similarity = this.calculateNameSimilarity(connection.name, candidate.name);
      
      // Check for additional matching signals
      const additionalSignals = await this.checkAdditionalMatchingSignals(connection, candidate);
      
      const totalConfidence = (similarity * 0.6) + (additionalSignals * 0.4);
      
      if (totalConfidence > 0.75) {
        return {
          is_match: true,
          confidence: totalConfidence,
          match_type: 'cross_platform',
          existing_user_id: candidate.id
        };
      }
    }

    return { is_match: false, confidence: 0, match_type: 'cross_platform' };
  }

  /**
   * Find fuzzy name matches
   */
  private async findFuzzyNameMatch(connection: SocialConnection): Promise<MatchingResult> {
    // Simple fuzzy matching - in production, use more sophisticated algorithms
    const nameVariations = this.generateNameVariations(connection.name);
    
    for (const variation of nameVariations) {
      const match = await this.db.prepare(`
        SELECT id, name FROM users WHERE name = ?
      `).bind(variation).first();

      if (match) {
        const similarity = this.calculateNameSimilarity(connection.name, match.name);
        return {
          is_match: true,
          confidence: similarity,
          match_type: 'fuzzy_name',
          existing_user_id: match.id
        };
      }
    }

    return { is_match: false, confidence: 0, match_type: 'fuzzy_name' };
  }

  /**
   * Calculate name similarity using Levenshtein distance
   */
  private calculateNameSimilarity(name1: string, name2: string): number {
    const normalize = (str: string) => str.toLowerCase().trim().replace(/[^\w\s]/g, '');
    const n1 = normalize(name1);
    const n2 = normalize(name2);

    if (n1 === n2) return 1.0;

    const distance = this.levenshteinDistance(n1, n2);
    const maxLength = Math.max(n1.length, n2.length);
    
    return Math.max(0, 1 - (distance / maxLength));
  }

  /**
   * Levenshtein distance calculation
   */
  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // deletion
          matrix[j - 1][i] + 1,     // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Generate name variations for fuzzy matching
   */
  private generateNameVariations(name: string): string[] {
    const variations = [name];
    const parts = name.split(' ').filter(part => part.length > 0);

    if (parts.length >= 2) {
      // First Last
      variations.push(`${parts[0]} ${parts[parts.length - 1]}`);
      // Last, First
      variations.push(`${parts[parts.length - 1]}, ${parts[0]}`);
      // First Middle Last (if applicable)
      if (parts.length === 3) {
        variations.push(`${parts[0]} ${parts[1]} ${parts[2]}`);
      }
    }

    return [...new Set(variations)]; // Remove duplicates
  }

  /**
   * Check additional matching signals (company, location, etc.)
   */
  private async checkAdditionalMatchingSignals(connection: SocialConnection, candidate: any): Promise<number> {
    let signals = 0;
    let totalChecks = 0;

    // Check if they have connections to the same people
    if (connection.metadata?.mutual_connections && connection.metadata.mutual_connections > 0) {
      totalChecks++;
      // This would require more complex logic to check mutual connections
      // For now, we'll give a small boost if mutual connections exist
      signals += 0.3;
    }

    // Check company/organization overlap
    if (connection.metadata?.company) {
      totalChecks++;
      // Look for other connections from the same company
      const sameCompanyConnections = await this.db.prepare(`
        SELECT COUNT(*) as count FROM connections c
        JOIN users u ON c.to_user_id = u.id
        WHERE c.from_user_id = ? AND c.social_metadata LIKE ?
      `).bind(candidate.id, `%${connection.metadata.company}%`).first();

      if (sameCompanyConnections && sameCompanyConnections.count > 0) {
        signals += 0.4;
      }
    }

    // Check location overlap
    if (connection.metadata?.location) {
      totalChecks++;
      // Similar logic for location matching
      signals += 0.2; // Placeholder
    }

    return totalChecks > 0 ? signals / totalChecks : 0;
  }

  /**
   * Create a new user from a social connection
   */
  private async createUserFromConnection(connection: SocialConnection): Promise<string> {
    const userId = nanoid();
    
    await this.db.prepare(`
      INSERT INTO users (id, name, platform, profile_url, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).bind(userId, connection.name, connection.platform, connection.profile_url).run();

    return userId;
  }

  /**
   * Find existing connection between two users
   */
  private async findExistingConnection(fromUserId: string, toUserId: string): Promise<any> {
    return await this.db.prepare(`
      SELECT id, strength FROM connections 
      WHERE from_user_id = ? AND to_user_id = ?
    `).bind(fromUserId, toUserId).first();
  }

  /**
   * Create a new connection
   */
  private async createConnection(
    fromUserId: string,
    toUserId: string,
    connection: SocialConnection,
    jobId: string,
    socialAccountId: string
  ): Promise<void> {
    const connectionId = nanoid();
    
    await this.db.prepare(`
      INSERT INTO connections (
        id, from_user_id, to_user_id, relationship_type, strength,
        platform_source, auto_discovered, discovery_job_id, social_metadata,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, true, ?, ?, datetime('now'))
    `).bind(
      connectionId,
      fromUserId,
      toUserId,
      connection.connection_type,
      connection.strength,
      connection.platform,
      jobId,
      JSON.stringify(connection.metadata)
    ).run();
  }

  /**
   * Update existing connection with new data
   */
  private async updateConnection(connectionId: string, connection: SocialConnection, jobId: string): Promise<void> {
    await this.db.prepare(`
      UPDATE connections SET
        strength = ?,
        social_metadata = ?,
        discovery_job_id = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      connection.strength,
      JSON.stringify(connection.metadata),
      jobId,
      connectionId
    ).run();
  }

  /**
   * Update job statistics
   */
  private async updateJobStats(
    jobId: string,
    connectionsFound: number,
    totalProcessed: number,
    duplicatesFound: number
  ): Promise<void> {
    await this.db.prepare(`
      UPDATE discovery_jobs SET
        connections_found = ?,
        total_processed = ?,
        duplicates_found = ?,
        progress_percentage = 100,
        status = 'completed',
        completed_at = datetime('now')
      WHERE id = ?
    `).bind(connectionsFound, totalProcessed, duplicatesFound, jobId).run();
  }

  /**
   * Get discovery job status
   */
  async getJobStatus(jobId: string): Promise<DiscoveryJob | null> {
    const job = await this.db.prepare(`
      SELECT * FROM discovery_jobs WHERE id = ?
    `).bind(jobId).first();

    if (!job) return null;

    return {
      id: job.id,
      user_id: job.user_id,
      platform: job.platform,
      status: job.status,
      connections_found: job.connections_found,
      total_processed: job.total_processed,
      started_at: new Date(job.started_at),
      completed_at: job.completed_at ? new Date(job.completed_at) : undefined,
      error_message: job.error_message,
      progress_percentage: job.progress_percentage
    };
  }

  /**
   * Cancel a running discovery job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const result = await this.db.prepare(`
      UPDATE discovery_jobs SET
        status = 'cancelled',
        completed_at = datetime('now')
      WHERE id = ? AND status IN ('pending', 'running')
    `).bind(jobId).run();

    return result.changes > 0;
  }

  /**
   * Clean up old discovery jobs
   */
  async cleanupOldJobs(daysOld: number = 30): Promise<number> {
    const result = await this.db.prepare(`
      DELETE FROM discovery_jobs 
      WHERE created_at < datetime('now', '-${daysOld} days')
      AND status IN ('completed', 'failed', 'cancelled')
    `).run();

    return result.changes;
  }

  /**
   * Get discovery statistics for a user
   */
  async getDiscoveryStats(userId: string): Promise<any> {
    const stats = await this.db.prepare(`
      SELECT 
        platform,
        COUNT(*) as total_jobs,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_jobs,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_jobs,
        SUM(connections_found) as total_connections_found,
        AVG(connections_found) as avg_connections_per_job,
        MAX(created_at) as last_discovery
      FROM discovery_jobs
      WHERE user_id = ?
      GROUP BY platform
    `).bind(userId).all();

    return stats.results || [];
  }
}
