-- Social Media Integration Schema Extensions
-- This file extends the existing Connection Web database schema with social media integration tables

-- Social Media Accounts table - stores connected social media accounts
CREATE TABLE IF NOT EXISTS social_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    platform_user_id TEXT NOT NULL,
    username TEXT,
    display_name TEXT NOT NULL,
    profile_url TEXT NOT NULL,
    avatar_url TEXT,
    access_token TEXT NOT NULL, -- Will be encrypted
    refresh_token TEXT, -- Will be encrypted
    token_expires_at TEXT NOT NULL, -- ISO datetime string
    last_sync_at TEXT, -- ISO datetime string
    sync_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, platform, platform_user_id)
);

-- Connection Discovery Jobs table - tracks background discovery jobs
CREATE TABLE IF NOT EXISTS discovery_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    social_account_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
    connections_found INTEGER NOT NULL DEFAULT 0,
    total_processed INTEGER NOT NULL DEFAULT 0,
    duplicates_found INTEGER NOT NULL DEFAULT 0,
    progress_percentage REAL NOT NULL DEFAULT 0,
    started_at TEXT,
    completed_at TEXT,
    error_message TEXT,
    rate_limit_hit BOOLEAN NOT NULL DEFAULT false,
    next_sync_allowed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (social_account_id) REFERENCES social_accounts(id) ON DELETE CASCADE
);

-- OAuth States table - temporary storage for OAuth flow states
CREATE TABLE IF NOT EXISTS oauth_states (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    redirect_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Rate Limits table - track API rate limits per user/platform
CREATE TABLE IF NOT EXISTS rate_limits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    request_count INTEGER NOT NULL DEFAULT 0,
    window_start TEXT NOT NULL,
    window_end TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, platform, window_start)
);

-- Extend connections table with social media metadata
ALTER TABLE connections ADD COLUMN platform_source TEXT;
ALTER TABLE connections ADD COLUMN auto_discovered BOOLEAN DEFAULT false;
ALTER TABLE connections ADD COLUMN discovery_job_id TEXT;
ALTER TABLE connections ADD COLUMN social_metadata TEXT; -- JSON string with platform-specific data

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_social_accounts_user_platform ON social_accounts(user_id, platform);
CREATE INDEX IF NOT EXISTS idx_social_accounts_platform_user_id ON social_accounts(platform, platform_user_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_sync_enabled ON social_accounts(sync_enabled);
CREATE INDEX IF NOT EXISTS idx_social_accounts_token_expires ON social_accounts(token_expires_at);

CREATE INDEX IF NOT EXISTS idx_discovery_jobs_user_id ON discovery_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_discovery_jobs_status ON discovery_jobs(status);
CREATE INDEX IF NOT EXISTS idx_discovery_jobs_platform ON discovery_jobs(platform);
CREATE INDEX IF NOT EXISTS idx_discovery_jobs_created_at ON discovery_jobs(created_at);

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON oauth_states(expires_at);
CREATE INDEX IF NOT EXISTS idx_oauth_states_user_platform ON oauth_states(user_id, platform);

CREATE INDEX IF NOT EXISTS idx_rate_limits_user_platform ON rate_limits(user_id, platform);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window_end ON rate_limits(window_end);

CREATE INDEX IF NOT EXISTS idx_connections_platform_source ON connections(platform_source);
CREATE INDEX IF NOT EXISTS idx_connections_auto_discovered ON connections(auto_discovered);
CREATE INDEX IF NOT EXISTS idx_connections_discovery_job ON connections(discovery_job_id);

-- Triggers to update the updated_at timestamp
CREATE TRIGGER IF NOT EXISTS update_social_accounts_timestamp 
    AFTER UPDATE ON social_accounts
    BEGIN
        UPDATE social_accounts SET updated_at = datetime('now') WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_discovery_jobs_timestamp 
    AFTER UPDATE ON discovery_jobs
    BEGIN
        UPDATE discovery_jobs SET updated_at = datetime('now') WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_rate_limits_timestamp 
    AFTER UPDATE ON rate_limits
    BEGIN
        UPDATE rate_limits SET updated_at = datetime('now') WHERE id = NEW.id;
    END;

-- Cleanup trigger for expired OAuth states
CREATE TRIGGER IF NOT EXISTS cleanup_expired_oauth_states
    AFTER INSERT ON oauth_states
    BEGIN
        DELETE FROM oauth_states WHERE expires_at < datetime('now');
    END;

-- Sample LinkedIn credentials configuration (for testing)
-- In production, these would be environment variables
/*
INSERT OR IGNORE INTO oauth_states (id, user_id, platform, expires_at) VALUES
    ('test_state_123', 'test_user', 'linkedin', datetime('now', '+15 minutes'));
*/

-- Views for easier querying

-- Active social accounts view
CREATE VIEW IF NOT EXISTS active_social_accounts AS
SELECT 
    sa.*,
    u.name as user_name,
    CASE 
        WHEN sa.token_expires_at > datetime('now') THEN 'active'
        ELSE 'expired'
    END as token_status
FROM social_accounts sa
JOIN users u ON sa.user_id = u.id
WHERE sa.sync_enabled = true;

-- Recent discovery jobs view
CREATE VIEW IF NOT EXISTS recent_discovery_jobs AS
SELECT 
    dj.*,
    sa.platform,
    sa.display_name as account_name,
    u.name as user_name,
    CASE 
        WHEN dj.status = 'completed' THEN 
            ROUND((julianday(dj.completed_at) - julianday(dj.started_at)) * 24 * 60, 2)
        ELSE NULL
    END as duration_minutes
FROM discovery_jobs dj
JOIN social_accounts sa ON dj.social_account_id = sa.id
JOIN users u ON dj.user_id = u.id
ORDER BY dj.created_at DESC;

-- Connection discovery statistics view
CREATE VIEW IF NOT EXISTS discovery_stats AS
SELECT 
    platform,
    COUNT(*) as total_jobs,
    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_jobs,
    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_jobs,
    SUM(connections_found) as total_connections_found,
    AVG(connections_found) as avg_connections_per_job,
    SUM(duplicates_found) as total_duplicates_found
FROM discovery_jobs
GROUP BY platform;
