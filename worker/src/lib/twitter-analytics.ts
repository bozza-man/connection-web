/**
 * Twitter Analytics Engine
 * Advanced algorithms for interaction analysis, influence scoring, and network insights
 */

export interface InteractionMetrics {
  userId: string;
  totalInteractions: number;
  interactionTypes: Record<string, number>;
  uniqueConnections: number;
  averageInteractionStrength: number;
  timespan: {
    firstInteraction: string;
    lastInteraction: string;
    activeDays: number;
  };
}

export interface InfluenceScore {
  userId: string;
  overallScore: number; // 0-100
  components: {
    reach: number; // How many people they interact with
    authority: number; // How many people interact with them
    engagement: number; // Quality of interactions
    consistency: number; // Regular activity pattern
    diversity: number; // Variety of interaction types
  };
  ranking: {
    percentile: number;
    category: 'low' | 'moderate' | 'high' | 'very_high';
  };
}

export interface NetworkInsights {
  userId: string;
  communityDetection: {
    clusters: Array<{
      id: string;
      members: string[];
      strength: number;
      topics: string[];
    }>;
    bridgeUsers: string[]; // Users who connect different clusters
  };
  influenceFlow: {
    inbound: Array<{ userId: string; strength: number }>;
    outbound: Array<{ userId: string; strength: number }>;
  };
  topicAnalysis: {
    primaryTopics: string[];
    topicInfluence: Record<string, number>;
    trendingHashtags: Array<{ hashtag: string; momentum: number }>;
  };
}

export class TwitterAnalytics {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  /**
   * Calculate comprehensive interaction metrics for a user
   */
  async calculateInteractionMetrics(userId: string, timeframeDays: number = 30): Promise<InteractionMetrics> {
    const cutoffDate = new Date(Date.now() - timeframeDays * 24 * 60 * 60 * 1000).toISOString();

    // Get all interactions for the user
    const interactions = await this.db.prepare(`
      SELECT 
        interaction_type,
        target_user_id,
        source_user_id,
        timestamp,
        content
      FROM twitter_interactions 
      WHERE (source_user_id = ? OR target_user_id = ?) 
        AND timestamp >= ?
      ORDER BY timestamp DESC
    `).bind(userId, userId, cutoffDate).all();

    if (!interactions.results || interactions.results.length === 0) {
      return {
        userId,
        totalInteractions: 0,
        interactionTypes: {},
        uniqueConnections: 0,
        averageInteractionStrength: 0,
        timespan: {
          firstInteraction: '',
          lastInteraction: '',
          activeDays: 0
        }
      };
    }

    const interactionData = interactions.results as any[];

    // Calculate interaction type distribution
    const interactionTypes: Record<string, number> = {};
    const uniqueConnections = new Set<string>();
    const interactionStrengths: number[] = [];
    const activeDates = new Set<string>();

    interactionData.forEach(interaction => {
      // Count interaction types
      interactionTypes[interaction.interaction_type] = 
        (interactionTypes[interaction.interaction_type] || 0) + 1;

      // Track unique connections
      const otherUserId = interaction.source_user_id === userId 
        ? interaction.target_user_id 
        : interaction.source_user_id;
      uniqueConnections.add(otherUserId);

      // Calculate interaction strength
      const strength = this.calculateSingleInteractionStrength(interaction);
      interactionStrengths.push(strength);

      // Track active dates
      const date = new Date(interaction.timestamp).toISOString().split('T')[0];
      activeDates.add(date);
    });

    const averageInteractionStrength = interactionStrengths.length > 0
      ? interactionStrengths.reduce((sum, strength) => sum + strength, 0) / interactionStrengths.length
      : 0;

    const timestamps = interactionData.map(i => i.timestamp).sort();

    return {
      userId,
      totalInteractions: interactionData.length,
      interactionTypes,
      uniqueConnections: uniqueConnections.size,
      averageInteractionStrength,
      timespan: {
        firstInteraction: timestamps[0] || '',
        lastInteraction: timestamps[timestamps.length - 1] || '',
        activeDays: activeDates.size
      }
    };
  }

  /**
   * Calculate influence score using multiple factors
   */
  async calculateInfluenceScore(userId: string): Promise<InfluenceScore> {
    const metrics = await this.calculateInteractionMetrics(userId);
    
    // Get user's Twitter profile data
    const profile = await this.db.prepare(`
      SELECT followers_count, following_count, tweet_count, verified
      FROM twitter_accounts 
      WHERE twitter_user_id = ?
    `).bind(userId).first();

    if (!profile) {
      throw new Error('Twitter profile not found');
    }

    // Calculate component scores (0-100)
    const reach = this.calculateReachScore(metrics, profile);
    const authority = this.calculateAuthorityScore(metrics, profile);
    const engagement = this.calculateEngagementScore(metrics);
    const consistency = this.calculateConsistencyScore(metrics);
    const diversity = this.calculateDiversityScore(metrics);

    // Weighted overall score
    const weights = {
      reach: 0.25,
      authority: 0.30,
      engagement: 0.25,
      consistency: 0.10,
      diversity: 0.10
    };

    const overallScore = Math.round(
      reach * weights.reach +
      authority * weights.authority +
      engagement * weights.engagement +
      consistency * weights.consistency +
      diversity * weights.diversity
    );

    // Determine category and percentile
    const category = this.categorizeInfluence(overallScore);
    const percentile = await this.calculatePercentile(userId, overallScore);

    return {
      userId,
      overallScore,
      components: {
        reach,
        authority,
        engagement,
        consistency,
        diversity
      },
      ranking: {
        percentile,
        category
      }
    };
  }

  /**
   * Generate comprehensive network insights
   */
  async generateNetworkInsights(userId: string): Promise<NetworkInsights> {
    // Get user's interaction network
    const networkData = await this.db.prepare(`
      SELECT 
        CASE 
          WHEN source_user_id = ? THEN target_user_id 
          ELSE source_user_id 
        END as connected_user,
        COUNT(*) as interaction_count,
        GROUP_CONCAT(DISTINCT interaction_type) as interaction_types,
        MAX(timestamp) as last_interaction
      FROM twitter_interactions 
      WHERE source_user_id = ? OR target_user_id = ?
      GROUP BY connected_user
      HAVING interaction_count >= 2
      ORDER BY interaction_count DESC
    `).bind(userId, userId, userId).all();

    const connections = networkData.results as any[] || [];

    // Detect communities using simple clustering
    const clusters = await this.detectCommunities(userId, connections);

    // Calculate influence flow
    const influenceFlow = await this.calculateInfluenceFlow(userId);

    // Analyze topics and hashtags
    const topicAnalysis = await this.analyzeTopics(userId);

    return {
      userId,
      communityDetection: {
        clusters,
        bridgeUsers: this.identifyBridgeUsers(clusters)
      },
      influenceFlow,
      topicAnalysis
    };
  }

  /**
   * Calculate strength of a single interaction
   */
  private calculateSingleInteractionStrength(interaction: any): number {
    const weights = {
      mention: 0.3,
      reply: 0.4,
      retweet: 0.2,
      like: 0.1,
      quote: 0.3
    };

    const baseStrength = weights[interaction.interaction_type as keyof typeof weights] || 0.1;

    // Apply time decay (more recent = higher strength)
    const now = new Date();
    const interactionTime = new Date(interaction.timestamp);
    const daysDiff = (now.getTime() - interactionTime.getTime()) / (1000 * 60 * 60 * 24);
    const timeDecay = Math.exp(-daysDiff / 30); // 30-day half-life

    // Apply content quality factor (longer content = higher strength)
    const contentLength = interaction.content?.length || 0;
    const contentFactor = Math.min(1.5, 1 + contentLength / 1000);

    return baseStrength * timeDecay * contentFactor;
  }

  /**
   * Calculate reach score (0-100)
   */
  private calculateReachScore(metrics: InteractionMetrics, profile: any): number {
    const followingCount = profile.following_count || 0;
    const uniqueConnections = metrics.uniqueConnections;
    
    // Normalize based on typical Twitter usage patterns
    const followingScore = Math.min(100, (followingCount / 1000) * 50);
    const connectionScore = Math.min(100, (uniqueConnections / 100) * 50);
    
    return Math.round((followingScore + connectionScore) / 2);
  }

  /**
   * Calculate authority score (0-100)
   */
  private calculateAuthorityScore(metrics: InteractionMetrics, profile: any): number {
    const followersCount = profile.followers_count || 0;
    const verified = profile.verified || false;
    
    // Logarithmic scale for followers (diminishing returns)
    const followerScore = Math.min(100, Math.log10(followersCount + 1) * 20);
    
    // Verification bonus
    const verificationBonus = verified ? 20 : 0;
    
    // Interaction quality (being mentioned/replied to)
    const inboundInteractions = Object.entries(metrics.interactionTypes)
      .filter(([type]) => ['mention', 'reply'].includes(type))
      .reduce((sum, [, count]) => sum + count, 0);
    
    const interactionScore = Math.min(30, inboundInteractions * 2);
    
    return Math.round(Math.min(100, followerScore + verificationBonus + interactionScore));
  }

  /**
   * Calculate engagement score (0-100)
   */
  private calculateEngagementScore(metrics: InteractionMetrics): number {
    if (metrics.totalInteractions === 0) return 0;
    
    // Average interaction strength
    const strengthScore = metrics.averageInteractionStrength * 100;
    
    // Interaction frequency
    const frequencyScore = Math.min(50, metrics.totalInteractions / 10);
    
    // Interaction diversity bonus
    const typeCount = Object.keys(metrics.interactionTypes).length;
    const diversityBonus = Math.min(20, typeCount * 5);
    
    return Math.round(Math.min(100, strengthScore + frequencyScore + diversityBonus));
  }

  /**
   * Calculate consistency score (0-100)
   */
  private calculateConsistencyScore(metrics: InteractionMetrics): number {
    if (metrics.timespan.activeDays === 0) return 0;
    
    // Calculate activity consistency over time
    const totalDays = metrics.timespan.firstInteraction && metrics.timespan.lastInteraction
      ? Math.ceil((new Date(metrics.timespan.lastInteraction).getTime() - 
                   new Date(metrics.timespan.firstInteraction).getTime()) / (1000 * 60 * 60 * 24))
      : 1;
    
    const activityRatio = metrics.timespan.activeDays / Math.max(totalDays, 1);
    
    return Math.round(Math.min(100, activityRatio * 100));
  }

  /**
   * Calculate diversity score (0-100)
   */
  private calculateDiversityScore(metrics: InteractionMetrics): number {
    const typeCount = Object.keys(metrics.interactionTypes).length;
    const maxTypes = 5; // mention, reply, retweet, like, quote
    
    // Base diversity score
    const diversityScore = (typeCount / maxTypes) * 70;
    
    // Balance bonus (no single type dominates)
    const totalInteractions = metrics.totalInteractions;
    if (totalInteractions > 0) {
      const typeDistribution = Object.values(metrics.interactionTypes)
        .map(count => count / totalInteractions);
      
      // Calculate entropy (higher = more balanced)
      const entropy = -typeDistribution.reduce((sum, p) => 
        p > 0 ? sum + p * Math.log2(p) : sum, 0);
      
      const maxEntropy = Math.log2(typeCount || 1);
      const balanceBonus = maxEntropy > 0 ? (entropy / maxEntropy) * 30 : 0;
      
      return Math.round(Math.min(100, diversityScore + balanceBonus));
    }
    
    return Math.round(diversityScore);
  }

  /**
   * Categorize influence level
   */
  private categorizeInfluence(score: number): 'low' | 'moderate' | 'high' | 'very_high' {
    if (score >= 80) return 'very_high';
    if (score >= 60) return 'high';
    if (score >= 40) return 'moderate';
    return 'low';
  }

  /**
   * Calculate percentile ranking
   */
  private async calculatePercentile(userId: string, score: number): Promise<number> {
    // This would require calculating scores for all users
    // For now, return a mock percentile based on score
    return Math.min(99, Math.max(1, score));
  }

  /**
   * Detect communities using simple clustering
   */
  private async detectCommunities(userId: string, connections: any[]): Promise<Array<{
    id: string;
    members: string[];
    strength: number;
    topics: string[];
  }>> {
    // Simple clustering based on mutual connections
    // This is a simplified version - real implementation would use more sophisticated algorithms
    
    const clusters: Array<{
      id: string;
      members: string[];
      strength: number;
      topics: string[];
    }> = [];

    // Group connections by interaction strength
    const strongConnections = connections.filter(c => c.interaction_count >= 5);
    const moderateConnections = connections.filter(c => c.interaction_count >= 2 && c.interaction_count < 5);

    if (strongConnections.length > 0) {
      clusters.push({
        id: 'strong_cluster',
        members: strongConnections.map(c => c.connected_user),
        strength: 0.8,
        topics: [] // Would be populated with actual topic analysis
      });
    }

    if (moderateConnections.length > 0) {
      clusters.push({
        id: 'moderate_cluster',
        members: moderateConnections.map(c => c.connected_user),
        strength: 0.5,
        topics: []
      });
    }

    return clusters;
  }

  /**
   * Identify bridge users who connect different clusters
   */
  private identifyBridgeUsers(clusters: any[]): string[] {
    const userClusterMap = new Map<string, string[]>();
    
    // Map users to their clusters
    clusters.forEach(cluster => {
      cluster.members.forEach((member: string) => {
        if (!userClusterMap.has(member)) {
          userClusterMap.set(member, []);
        }
        userClusterMap.get(member)!.push(cluster.id);
      });
    });

    // Find users who appear in multiple clusters
    return Array.from(userClusterMap.entries())
      .filter(([, clusterIds]) => clusterIds.length > 1)
      .map(([userId]) => userId);
  }

  /**
   * Calculate influence flow (who influences whom)
   */
  private async calculateInfluenceFlow(userId: string): Promise<{
    inbound: Array<{ userId: string; strength: number }>;
    outbound: Array<{ userId: string; strength: number }>;
  }> {
    // Get inbound influence (who influences this user)
    const inbound = await this.db.prepare(`
      SELECT 
        source_user_id as userId,
        COUNT(*) * 1.0 / (SELECT COUNT(*) FROM twitter_interactions WHERE target_user_id = ?) as strength
      FROM twitter_interactions 
      WHERE target_user_id = ? AND interaction_type IN ('mention', 'reply')
      GROUP BY source_user_id
      ORDER BY strength DESC
      LIMIT 10
    `).bind(userId, userId).all();

    // Get outbound influence (whom this user influences)
    const outbound = await this.db.prepare(`
      SELECT 
        target_user_id as userId,
        COUNT(*) * 1.0 / (SELECT COUNT(*) FROM twitter_interactions WHERE source_user_id = ?) as strength
      FROM twitter_interactions 
      WHERE source_user_id = ? AND interaction_type IN ('mention', 'reply')
      GROUP BY target_user_id
      ORDER BY strength DESC
      LIMIT 10
    `).bind(userId, userId).all();

    return {
      inbound: inbound.results as any[] || [],
      outbound: outbound.results as any[] || []
    };
  }

  /**
   * Analyze topics and hashtags
   */
  private async analyzeTopics(userId: string): Promise<{
    primaryTopics: string[];
    topicInfluence: Record<string, number>;
    trendingHashtags: Array<{ hashtag: string; momentum: number }>;
  }> {
    // Get user's hashtag usage
    const hashtags = await this.db.prepare(`
      SELECT hashtag, usage_count, last_used
      FROM twitter_hashtag_usage 
      WHERE user_id = ?
      ORDER BY usage_count DESC
      LIMIT 20
    `).bind(userId).all();

    const hashtagData = hashtags.results as any[] || [];

    // Calculate momentum (recent usage vs historical)
    const trendingHashtags = hashtagData.map(h => ({
      hashtag: h.hashtag,
      momentum: this.calculateHashtagMomentum(h)
    })).sort((a, b) => b.momentum - a.momentum);

    return {
      primaryTopics: hashtagData.slice(0, 5).map(h => h.hashtag),
      topicInfluence: hashtagData.reduce((acc, h) => {
        acc[h.hashtag] = h.usage_count;
        return acc;
      }, {} as Record<string, number>),
      trendingHashtags: trendingHashtags.slice(0, 10)
    };
  }

  /**
   * Calculate hashtag momentum
   */
  private calculateHashtagMomentum(hashtag: any): number {
    const now = new Date();
    const lastUsed = new Date(hashtag.last_used);
    const daysSinceLastUse = (now.getTime() - lastUsed.getTime()) / (1000 * 60 * 60 * 24);
    
    // Recent usage gets higher momentum
    const recencyFactor = Math.exp(-daysSinceLastUse / 7); // 7-day half-life
    
    return hashtag.usage_count * recencyFactor;
  }
}
