-- Instagram Business API integration schema for Connection Web
-- Extends the existing social media schema with Instagram-specific tables

-- Instagram Business accounts table
CREATE TABLE IF NOT EXISTS instagram_accounts (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  user_id TEXT NOT NULL,
  instagram_user_id TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT,
  account_type TEXT CHECK (account_type IN ('BUSINESS', 'CREATOR', 'PERSONAL')) DEFAULT 'BUSINESS',
  biography TEXT,
  website TEXT,
  followers_count INTEGER DEFAULT 0,
  follows_count INTEGER DEFAULT 0,
  media_count INTEGER DEFAULT 0,
  profile_picture_url TEXT,
  is_verified BOOLEAN DEFAULT FALSE,
  is_verified_by_mv4b BOOLEAN DEFAULT FALSE,
  facebook_page_id TEXT, -- Associated Facebook Page ID
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Instagram media table
CREATE TABLE IF NOT EXISTS instagram_media (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  instagram_media_id TEXT UNIQUE NOT NULL,
  instagram_account_id TEXT NOT NULL,
  media_type TEXT CHECK (media_type IN ('IMAGE', 'VIDEO', 'CAROUSEL_ALBUM')) NOT NULL,
  media_url TEXT,
  permalink TEXT,
  caption TEXT,
  like_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  timestamp TEXT,
  insights TEXT, -- JSON string for insights data
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (instagram_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE
);

-- Instagram business discovery table (for discovered accounts)
CREATE TABLE IF NOT EXISTS instagram_business_discovery (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  discoverer_account_id TEXT NOT NULL,
  target_instagram_id TEXT NOT NULL,
  target_username TEXT NOT NULL,
  target_name TEXT,
  target_biography TEXT,
  target_website TEXT,
  target_followers_count INTEGER DEFAULT 0,
  target_follows_count INTEGER DEFAULT 0,
  target_media_count INTEGER DEFAULT 0,
  target_profile_picture_url TEXT,
  engagement_rate REAL DEFAULT 0.0,
  discovery_context TEXT, -- JSON string for discovery context
  discovered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (discoverer_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE
);

-- Instagram mentions and tags table
CREATE TABLE IF NOT EXISTS instagram_mentions (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  source_account_id TEXT NOT NULL,
  target_username TEXT NOT NULL,
  mention_type TEXT CHECK (mention_type IN ('mention', 'tag', 'caption_mention')) NOT NULL,
  media_id TEXT,
  content TEXT,
  timestamp TEXT,
  context TEXT, -- JSON string for additional context
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (media_id) REFERENCES instagram_media(id) ON DELETE SET NULL
);

-- Instagram influencer metrics table
CREATE TABLE IF NOT EXISTS instagram_influencer_metrics (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  instagram_account_id TEXT NOT NULL,
  influence_score REAL DEFAULT 0.0,
  engagement_rate REAL DEFAULT 0.0,
  brand_affinity_score REAL DEFAULT 0.0,
  content_quality_score REAL DEFAULT 0.0,
  audience_authenticity_score REAL DEFAULT 0.0,
  avg_likes_per_post REAL DEFAULT 0.0,
  avg_comments_per_post REAL DEFAULT 0.0,
  posting_frequency REAL DEFAULT 0.0, -- posts per week
  top_hashtags TEXT, -- JSON array of most used hashtags
  content_categories TEXT, -- JSON array of content categories
  calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (instagram_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE
);

-- Instagram brand collaborations table
CREATE TABLE IF NOT EXISTS instagram_brand_collaborations (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  influencer_account_id TEXT NOT NULL,
  brand_account_id TEXT,
  brand_username TEXT,
  collaboration_type TEXT CHECK (collaboration_type IN ('sponsored_post', 'brand_mention', 'product_tag', 'partnership')) NOT NULL,
  media_id TEXT,
  detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  confidence_score REAL DEFAULT 0.0,
  context TEXT, -- JSON string for collaboration details
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (influencer_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (brand_account_id) REFERENCES instagram_accounts(id) ON DELETE SET NULL,
  FOREIGN KEY (media_id) REFERENCES instagram_media(id) ON DELETE SET NULL
);

-- Instagram hashtag usage table
CREATE TABLE IF NOT EXISTS instagram_hashtag_usage (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  instagram_account_id TEXT NOT NULL,
  hashtag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  first_used_at TIMESTAMP,
  last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  avg_engagement REAL DEFAULT 0.0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (instagram_account_id) REFERENCES instagram_accounts(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_user_id ON instagram_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_instagram_user_id ON instagram_accounts(instagram_user_id);
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_username ON instagram_accounts(username);
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_account_type ON instagram_accounts(account_type);

CREATE INDEX IF NOT EXISTS idx_instagram_media_account_id ON instagram_media(instagram_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_media_instagram_media_id ON instagram_media(instagram_media_id);
CREATE INDEX IF NOT EXISTS idx_instagram_media_type ON instagram_media(media_type);
CREATE INDEX IF NOT EXISTS idx_instagram_media_timestamp ON instagram_media(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_instagram_discovery_discoverer ON instagram_business_discovery(discoverer_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_discovery_target ON instagram_business_discovery(target_instagram_id);
CREATE INDEX IF NOT EXISTS idx_instagram_discovery_username ON instagram_business_discovery(target_username);

CREATE INDEX IF NOT EXISTS idx_instagram_mentions_source ON instagram_mentions(source_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_mentions_target ON instagram_mentions(target_username);
CREATE INDEX IF NOT EXISTS idx_instagram_mentions_type ON instagram_mentions(mention_type);

CREATE INDEX IF NOT EXISTS idx_instagram_metrics_account_id ON instagram_influencer_metrics(instagram_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_metrics_influence ON instagram_influencer_metrics(influence_score DESC);
CREATE INDEX IF NOT EXISTS idx_instagram_metrics_engagement ON instagram_influencer_metrics(engagement_rate DESC);

CREATE INDEX IF NOT EXISTS idx_instagram_collaborations_influencer ON instagram_brand_collaborations(influencer_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_collaborations_brand ON instagram_brand_collaborations(brand_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_collaborations_type ON instagram_brand_collaborations(collaboration_type);

CREATE INDEX IF NOT EXISTS idx_instagram_hashtags_account ON instagram_hashtag_usage(instagram_account_id);
CREATE INDEX IF NOT EXISTS idx_instagram_hashtags_tag ON instagram_hashtag_usage(hashtag);
CREATE INDEX IF NOT EXISTS idx_instagram_hashtags_usage ON instagram_hashtag_usage(usage_count DESC);

-- Views for analytics
CREATE VIEW IF NOT EXISTS instagram_influencer_leaderboard AS
SELECT 
  ia.username,
  ia.display_name,
  ia.account_type,
  ia.followers_count,
  ia.media_count,
  iim.influence_score,
  iim.engagement_rate,
  iim.avg_likes_per_post,
  iim.avg_comments_per_post,
  iim.posting_frequency,
  iim.top_hashtags,
  iim.content_categories
FROM instagram_accounts ia
JOIN instagram_influencer_metrics iim ON ia.id = iim.instagram_account_id
WHERE ia.account_type IN ('BUSINESS', 'CREATOR')
ORDER BY iim.influence_score DESC;

CREATE VIEW IF NOT EXISTS instagram_brand_network AS
SELECT 
  ibc.collaboration_type,
  ia_influencer.username as influencer_username,
  ia_influencer.followers_count as influencer_followers,
  ia_brand.username as brand_username,
  ia_brand.followers_count as brand_followers,
  ibc.confidence_score,
  ibc.detected_at,
  im.like_count,
  im.comments_count
FROM instagram_brand_collaborations ibc
JOIN instagram_accounts ia_influencer ON ibc.influencer_account_id = ia_influencer.id
LEFT JOIN instagram_accounts ia_brand ON ibc.brand_account_id = ia_brand.id
LEFT JOIN instagram_media im ON ibc.media_id = im.id
ORDER BY ibc.detected_at DESC;

CREATE VIEW IF NOT EXISTS instagram_hashtag_trends AS
SELECT 
  ihu.hashtag,
  COUNT(DISTINCT ihu.instagram_account_id) as unique_users,
  SUM(ihu.usage_count) as total_usage,
  AVG(ihu.avg_engagement) as avg_engagement,
  MAX(ihu.last_used_at) as last_used
FROM instagram_hashtag_usage ihu
GROUP BY ihu.hashtag
HAVING unique_users >= 2
ORDER BY total_usage DESC, avg_engagement DESC;

CREATE VIEW IF NOT EXISTS instagram_engagement_analysis AS
SELECT 
  ia.username,
  ia.followers_count,
  COUNT(im.id) as total_posts,
  AVG(im.like_count) as avg_likes,
  AVG(im.comments_count) as avg_comments,
  (AVG(im.like_count) + AVG(im.comments_count)) / NULLIF(ia.followers_count, 0) * 100 as engagement_rate,
  COUNT(DISTINCT DATE(im.timestamp)) as active_days
FROM instagram_accounts ia
LEFT JOIN instagram_media im ON ia.id = im.instagram_account_id
WHERE ia.followers_count > 0
GROUP BY ia.id, ia.username, ia.followers_count
ORDER BY engagement_rate DESC;

-- Triggers for automatic updates
CREATE TRIGGER IF NOT EXISTS update_instagram_account_timestamp
AFTER UPDATE ON instagram_accounts
BEGIN
  UPDATE instagram_accounts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_instagram_media_timestamp
AFTER UPDATE ON instagram_media
BEGIN
  UPDATE instagram_media SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_instagram_metrics_timestamp
AFTER UPDATE ON instagram_influencer_metrics
BEGIN
  UPDATE instagram_influencer_metrics SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_hashtag_usage_timestamp
AFTER UPDATE ON instagram_hashtag_usage
BEGIN
  UPDATE instagram_hashtag_usage SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

-- Trigger to automatically update hashtag usage when media is inserted
CREATE TRIGGER IF NOT EXISTS extract_hashtags_from_media
AFTER INSERT ON instagram_media
WHEN NEW.caption IS NOT NULL
BEGIN
  -- This is a simplified version - in production, you'd want to implement
  -- proper hashtag extraction in the application layer
  INSERT OR IGNORE INTO instagram_hashtag_usage (
    instagram_account_id, 
    hashtag, 
    first_used_at, 
    last_used_at
  )
  SELECT 
    NEW.instagram_account_id,
    TRIM(SUBSTR(NEW.caption, INSTR(NEW.caption, '#') + 1, 
                CASE 
                  WHEN INSTR(SUBSTR(NEW.caption, INSTR(NEW.caption, '#') + 1), ' ') > 0 
                  THEN INSTR(SUBSTR(NEW.caption, INSTR(NEW.caption, '#') + 1), ' ') - 1
                  ELSE LENGTH(SUBSTR(NEW.caption, INSTR(NEW.caption, '#') + 1))
                END)) as hashtag,
    NEW.timestamp,
    NEW.timestamp
  WHERE INSTR(NEW.caption, '#') > 0;
END;

-- Function to calculate Instagram influence score (implemented as a view)
CREATE VIEW IF NOT EXISTS instagram_influence_calculation AS
SELECT 
  ia.id as instagram_account_id,
  ia.username,
  ia.followers_count,
  ia.media_count,
  COUNT(im.id) as analyzed_posts,
  AVG(im.like_count) as avg_likes,
  AVG(im.comments_count) as avg_comments,
  
  -- Engagement rate calculation
  CASE 
    WHEN ia.followers_count > 0 
    THEN (AVG(im.like_count) + AVG(im.comments_count)) / ia.followers_count * 100
    ELSE 0 
  END as engagement_rate,
  
  -- Influence score calculation
  (
    (LOG(CASE WHEN ia.followers_count > 0 THEN ia.followers_count ELSE 1 END) * 0.3) +
    (CASE WHEN ia.followers_count > 0 THEN (AVG(im.like_count) + AVG(im.comments_count)) / ia.followers_count * 100 ELSE 0 END * 0.4) +
    (LOG(CASE WHEN ia.media_count > 0 THEN ia.media_count ELSE 1 END) * 0.2) +
    (CASE WHEN ia.account_type = 'CREATOR' THEN 0.1 ELSE 0 END * 0.1)
  ) as calculated_influence_score
  
FROM instagram_accounts ia
LEFT JOIN instagram_media im ON ia.id = im.instagram_account_id
GROUP BY ia.id, ia.username, ia.followers_count, ia.media_count, ia.account_type;
