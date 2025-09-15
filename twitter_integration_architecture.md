# Twitter/X Integration Architecture Design

## Executive Summary

Due to Twitter API v2 Enterprise access requirements for direct follower/following data, we will implement an **interaction-based network analysis** approach that leverages publicly available data to infer connections and build influence networks.

## Core Strategy: Interaction-Based Network Mapping

### 1. Profile Discovery & Analysis
- **User Profile Collection**: Gather comprehensive user profiles with follower/following counts
- **Cross-Platform Matching**: Link Twitter profiles to LinkedIn and other platforms
- **Influence Scoring**: Calculate influence based on profile metrics and engagement

### 2. Interaction Network Analysis
- **Mention Networks**: Track @mentions to identify communication patterns
- **Reply Chains**: Analyze conversation threads to map relationships
- **Retweet Analysis**: Identify content amplification networks
- **Like Patterns**: Track engagement to infer interest alignment

### 3. Content-Based Connection Inference
- **Hashtag Co-occurrence**: Find users who frequently use similar hashtags
- **Topic Clustering**: Group users by content themes and interests
- **Conversation Participation**: Identify users who engage in similar discussions
- **Collaborative Content**: Detect coordinated content creation

## Technical Implementation

### Phase 1: Core Twitter Connector (Week 2)

#### OAuth 2.0 Implementation
```typescript
interface TwitterConnector extends SocialConnector {
  platform: 'twitter';
  authMethod: 'oauth2_pkce';
  scopes: [
    'tweet.read',
    'users.read', 
    'offline.access'
  ];
}
```

#### Available API Endpoints
- `GET /2/users/by/username/{username}` - User profile data
- `GET /2/users/{id}` - User by ID
- `GET /2/users/{id}/tweets` - User's tweets
- `GET /2/users/{id}/mentions` - User's mentions
- `GET /2/tweets/search/recent` - Search tweets
- `GET /2/tweets/{id}/liking_users` - Users who liked a tweet
- `GET /2/tweets/{id}/retweeted_by` - Users who retweeted

#### Rate Limits (Free Tier)
- User lookup: 3 requests/15min
- Tweet search: 1 request/15min  
- Mentions: 1 request/15min
- Likes/Retweets: 1 request/15min

### Phase 2: Interaction Analysis Engine

#### Mention Network Builder
```typescript
interface MentionNetwork {
  sourceUser: string;
  mentionedUsers: string[];
  tweetId: string;
  timestamp: Date;
  context: 'reply' | 'mention' | 'quote';
}
```

#### Conversation Thread Analyzer
```typescript
interface ConversationThread {
  conversationId: string;
  participants: string[];
  tweetCount: number;
  interactionScore: number;
  topics: string[];
}
```

#### Engagement Pattern Tracker
```typescript
interface EngagementPattern {
  userId: string;
  targetUserId: string;
  interactions: {
    likes: number;
    retweets: number;
    replies: number;
    mentions: number;
  };
  timeframe: DateRange;
  strength: number; // 0-1 connection strength
}
```

### Phase 3: Content-Based Analysis

#### Hashtag Co-occurrence Matrix
```typescript
interface HashtagCooccurrence {
  user1: string;
  user2: string;
  sharedHashtags: string[];
  cooccurrenceScore: number;
  timeframe: DateRange;
}
```

#### Topic Clustering
```typescript
interface TopicCluster {
  clusterId: string;
  topic: string;
  users: string[];
  keywords: string[];
  coherenceScore: number;
}
```

## Database Schema Extensions

### Twitter-Specific Tables

```sql
-- Twitter accounts
CREATE TABLE twitter_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  twitter_user_id TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT,
  bio TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  tweet_count INTEGER DEFAULT 0,
  verified BOOLEAN DEFAULT FALSE,
  profile_image_url TEXT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Interaction tracking
CREATE TABLE twitter_interactions (
  id TEXT PRIMARY KEY,
  source_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  interaction_type TEXT NOT NULL, -- 'mention', 'reply', 'retweet', 'like'
  tweet_id TEXT,
  content TEXT,
  timestamp TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_source_target (source_user_id, target_user_id),
  INDEX idx_timestamp (timestamp),
  INDEX idx_type (interaction_type)
);

-- Conversation threads
CREATE TABLE twitter_conversations (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  participants TEXT NOT NULL, -- JSON array of user IDs
  tweet_count INTEGER DEFAULT 0,
  start_time TIMESTAMP,
  last_activity TIMESTAMP,
  topics TEXT, -- JSON array of topics/hashtags
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_conversation_id (conversation_id),
  INDEX idx_participants (participants)
);

-- Hashtag usage tracking
CREATE TABLE twitter_hashtag_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  hashtag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  first_used TIMESTAMP,
  last_used TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_hashtag (user_id, hashtag),
  INDEX idx_hashtag (hashtag)
);
```

## Connection Discovery Algorithms

### 1. Interaction Strength Calculator
```typescript
function calculateInteractionStrength(
  interactions: TwitterInteraction[]
): number {
  const weights = {
    mention: 0.3,
    reply: 0.4,
    retweet: 0.2,
    like: 0.1
  };
  
  const totalScore = interactions.reduce((score, interaction) => {
    return score + (weights[interaction.type] || 0);
  }, 0);
  
  // Normalize by time decay and frequency
  const timeDecay = calculateTimeDecay(interactions);
  const frequency = interactions.length;
  
  return Math.min(1, (totalScore * timeDecay * Math.log(frequency + 1)) / 10);
}
```

### 2. Topic Similarity Scorer
```typescript
function calculateTopicSimilarity(
  user1Topics: string[],
  user2Topics: string[]
): number {
  const intersection = user1Topics.filter(topic => 
    user2Topics.includes(topic)
  );
  const union = [...new Set([...user1Topics, ...user2Topics])];
  
  return intersection.length / union.length; // Jaccard similarity
}
```

### 3. Network Influence Calculator
```typescript
function calculateNetworkInfluence(
  userId: string,
  interactions: TwitterInteraction[]
): InfluenceMetrics {
  const inbound = interactions.filter(i => i.target_user_id === userId);
  const outbound = interactions.filter(i => i.source_user_id === userId);
  
  return {
    reach: outbound.length, // How many people they interact with
    authority: inbound.length, // How many people interact with them
    engagement: calculateEngagementRate(interactions),
    influence: calculatePageRankScore(userId, interactions)
  };
}
```

## API Integration Points

### 1. User Discovery Flow
```typescript
async function discoverTwitterConnections(userId: string): Promise<Connection[]> {
  // 1. Get user's Twitter account
  const twitterAccount = await getTwitterAccount(userId);
  
  // 2. Analyze recent tweets for mentions
  const mentions = await analyzeMentions(twitterAccount.twitter_user_id);
  
  // 3. Analyze replies and conversations
  const conversations = await analyzeConversations(twitterAccount.twitter_user_id);
  
  // 4. Find hashtag co-occurrence patterns
  const topicConnections = await findTopicConnections(twitterAccount.twitter_user_id);
  
  // 5. Calculate connection strengths
  const connections = await calculateConnectionStrengths([
    ...mentions,
    ...conversations,
    ...topicConnections
  ]);
  
  return connections;
}
```

### 2. Real-time Interaction Tracking
```typescript
async function trackInteractions(userId: string): Promise<void> {
  // Monitor mentions of the user
  const mentions = await searchMentions(userId);
  
  // Track user's recent activity
  const userTweets = await getUserTweets(userId);
  
  // Analyze engagement patterns
  await analyzeEngagementPatterns(mentions, userTweets);
  
  // Update interaction database
  await updateInteractionDatabase(userId, mentions, userTweets);
}
```

## UI Components

### 1. Twitter Integration Dashboard
- Account connection status
- Interaction analytics
- Network visualization
- Topic analysis
- Influence metrics

### 2. Connection Discovery Interface
- Real-time discovery progress
- Interaction strength indicators
- Topic-based filtering
- Cross-platform matching suggestions

### 3. Analytics Widgets
- Engagement timeline
- Mention network graph
- Topic cloud visualization
- Influence ranking

## Performance Optimizations

### 1. Rate Limit Management
- Intelligent request queuing
- Priority-based API calls
- Exponential backoff
- Multi-account rotation (if available)

### 2. Data Caching
- Profile data caching (24 hours)
- Interaction data caching (1 hour)
- Topic analysis caching (6 hours)
- Network calculations caching (12 hours)

### 3. Background Processing
- Async interaction analysis
- Batch connection discovery
- Scheduled profile updates
- Incremental network building

## Success Metrics

### 1. Discovery Effectiveness
- Connections discovered per API call
- Accuracy of inferred relationships
- Cross-platform match rate
- User engagement with suggestions

### 2. Network Quality
- Connection strength distribution
- Network density metrics
- Influence calculation accuracy
- Topic clustering coherence

### 3. System Performance
- API rate limit utilization
- Response time metrics
- Cache hit rates
- Background job completion rates

## Future Enhancements

### 1. Machine Learning Integration
- Connection prediction models
- Influence forecasting
- Topic trend analysis
- Anomaly detection

### 2. Advanced Analytics
- Community detection algorithms
- Viral content tracking
- Sentiment analysis integration
- Temporal network evolution

### 3. Enterprise Upgrade Path
- Direct follower/following integration
- Enhanced rate limits
- Real-time streaming
- Advanced analytics features

This architecture provides a robust foundation for Twitter integration that works within API limitations while delivering valuable network analysis capabilities.
