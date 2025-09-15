-- Twitter/X Integration Schema Extensions
-- Extends the existing social media schema with Twitter-specific tables

-- Twitter accounts table
CREATE TABLE IF NOT EXISTS twitter_accounts (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  user_id TEXT NOT NULL,
  twitter_user_id TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT,
  bio TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  tweet_count INTEGER DEFAULT 0,
  verified BOOLEAN DEFAULT FALSE,
  profile_image_url TEXT,
  location TEXT,
  website TEXT,
  twitter_created_at TEXT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Twitter interactions tracking
CREATE TABLE IF NOT EXISTS twitter_interactions (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  source_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('mention', 'reply', 'retweet', 'like', 'quote')),
  tweet_id TEXT,
  content TEXT,
  timestamp TIMESTAMP NOT NULL,
  context TEXT, -- JSON string for additional context
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Twitter conversation threads
CREATE TABLE IF NOT EXISTS twitter_conversations (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  conversation_id TEXT NOT NULL,
  participants TEXT NOT NULL, -- JSON array of user IDs
  tweet_count INTEGER DEFAULT 0,
  start_time TIMESTAMP,
  last_activity TIMESTAMP,
  topics TEXT, -- JSON array of topics/hashtags
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Twitter hashtag usage tracking
CREATE TABLE IF NOT EXISTS twitter_hashtag_usage (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  user_id TEXT NOT NULL,
  hashtag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  first_used TIMESTAMP,
  last_used TIMESTAMP,
  tweets TEXT, -- JSON array of tweet IDs
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Twitter rate limiting tracking
CREATE TABLE IF NOT EXISTS twitter_rate_limits (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  requests_made INTEGER DEFAULT 0,
  requests_remaining INTEGER DEFAULT 0,
  reset_time TIMESTAMP,
  window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Twitter discovery jobs (extends social_discovery_jobs)
CREATE TABLE IF NOT EXISTS twitter_discovery_jobs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  job_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  job_type TEXT NOT NULL CHECK (job_type IN ('interaction_analysis', 'mention_tracking', 'hashtag_analysis', 'conversation_mapping')),
  parameters TEXT, -- JSON string for job parameters
  tweets_analyzed INTEGER DEFAULT 0,
  interactions_found INTEGER DEFAULT 0,
  connections_discovered INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  error_message TEXT,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (job_id) REFERENCES social_discovery_jobs(id) ON DELETE CASCADE
);

-- Indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_twitter_accounts_user_id ON twitter_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_twitter_accounts_twitter_user_id ON twitter_accounts(twitter_user_id);
CREATE INDEX IF NOT EXISTS idx_twitter_accounts_username ON twitter_accounts(username);

CREATE INDEX IF NOT EXISTS idx_twitter_interactions_source_target ON twitter_interactions(source_user_id, target_user_id);
CREATE INDEX IF NOT EXISTS idx_twitter_interactions_timestamp ON twitter_interactions(timestamp);
CREATE INDEX IF NOT EXISTS idx_twitter_interactions_type ON twitter_interactions(interaction_type);
CREATE INDEX IF NOT EXISTS idx_twitter_interactions_tweet_id ON twitter_interactions(tweet_id);

CREATE INDEX IF NOT EXISTS idx_twitter_conversations_conversation_id ON twitter_conversations(conversation_id);
CREATE INDEX IF NOT EXISTS idx_twitter_conversations_participants ON twitter_conversations(participants);
CREATE INDEX IF NOT EXISTS idx_twitter_conversations_last_activity ON twitter_conversations(last_activity);

CREATE INDEX IF NOT EXISTS idx_twitter_hashtag_usage_user_hashtag ON twitter_hashtag_usage(user_id, hashtag);
CREATE INDEX IF NOT EXISTS idx_twitter_hashtag_usage_hashtag ON twitter_hashtag_usage(hashtag);
CREATE INDEX IF NOT EXISTS idx_twitter_hashtag_usage_last_used ON twitter_hashtag_usage(last_used);

CREATE INDEX IF NOT EXISTS idx_twitter_rate_limits_user_endpoint ON twitter_rate_limits(user_id, endpoint);
CREATE INDEX IF NOT EXISTS idx_twitter_rate_limits_reset_time ON twitter_rate_limits(reset_time);

CREATE INDEX IF NOT EXISTS idx_twitter_discovery_jobs_job_id ON twitter_discovery_jobs(job_id);
CREATE INDEX IF NOT EXISTS idx_twitter_discovery_jobs_user_id ON twitter_discovery_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_twitter_discovery_jobs_status ON twitter_discovery_jobs(status);

-- Triggers for updated_at timestamps
CREATE TRIGGER IF NOT EXISTS twitter_accounts_updated_at 
  AFTER UPDATE ON twitter_accounts
  BEGIN
    UPDATE twitter_accounts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;

CREATE TRIGGER IF NOT EXISTS twitter_conversations_updated_at 
  AFTER UPDATE ON twitter_conversations
  BEGIN
    UPDATE twitter_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;

CREATE TRIGGER IF NOT EXISTS twitter_hashtag_usage_updated_at 
  AFTER UPDATE ON twitter_hashtag_usage
  BEGIN
    UPDATE twitter_hashtag_usage SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;

CREATE TRIGGER IF NOT EXISTS twitter_rate_limits_updated_at 
  AFTER UPDATE ON twitter_rate_limits
  BEGIN
    UPDATE twitter_rate_limits SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;

-- Views for common queries
CREATE VIEW IF NOT EXISTS twitter_user_stats AS
SELECT 
  ta.user_id,
  ta.username,
  ta.display_name,
  ta.followers_count,
  ta.following_count,
  ta.tweet_count,
  ta.verified,
  COUNT(DISTINCT ti.id) as total_interactions,
  COUNT(DISTINCT CASE WHEN ti.source_user_id = ta.twitter_user_id THEN ti.target_user_id END) as outbound_connections,
  COUNT(DISTINCT CASE WHEN ti.target_user_id = ta.twitter_user_id THEN ti.source_user_id END) as inbound_connections,
  MAX(ti.timestamp) as last_interaction
FROM twitter_accounts ta
LEFT JOIN twitter_interactions ti ON (ti.source_user_id = ta.twitter_user_id OR ti.target_user_id = ta.twitter_user_id)
GROUP BY ta.user_id, ta.username, ta.display_name, ta.followers_count, ta.following_count, ta.tweet_count, ta.verified;

CREATE VIEW IF NOT EXISTS twitter_interaction_summary AS
SELECT 
  source_user_id,
  target_user_id,
  COUNT(*) as total_interactions,
  COUNT(DISTINCT interaction_type) as interaction_types,
  MAX(timestamp) as last_interaction,
  MIN(timestamp) as first_interaction,
  GROUP_CONCAT(DISTINCT interaction_type) as types_list
FROM twitter_interactions
GROUP BY source_user_id, target_user_id;

CREATE VIEW IF NOT EXISTS twitter_hashtag_trends AS
SELECT 
  hashtag,
  COUNT(DISTINCT user_id) as unique_users,
  SUM(usage_count) as total_usage,
  MAX(last_used) as most_recent_use,
  MIN(first_used) as first_use
FROM twitter_hashtag_usage
GROUP BY hashtag
ORDER BY total_usage DESC;
