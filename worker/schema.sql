-- Connection Web Database Schema
-- This file contains the database schema for the social network analysis application

-- Users table - stores information about people in the network
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    platform TEXT NOT NULL,
    profile_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Connections table - stores relationships between users
CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    from_user_id TEXT NOT NULL,
    to_user_id TEXT NOT NULL,
    relationship_type TEXT NOT NULL DEFAULT 'friend',
    strength INTEGER NOT NULL DEFAULT 5 CHECK (strength >= 1 AND strength <= 10),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(from_user_id, to_user_id)
);

-- Network metrics table - stores calculated centrality measures
CREATE TABLE IF NOT EXISTS network_metrics (
    user_id TEXT PRIMARY KEY,
    degree_centrality REAL NOT NULL DEFAULT 0,
    betweenness_centrality REAL NOT NULL DEFAULT 0,
    closeness_centrality REAL NOT NULL DEFAULT 0,
    clustering_coefficient REAL NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_connections_from_user ON connections(from_user_id);
CREATE INDEX IF NOT EXISTS idx_connections_to_user ON connections(to_user_id);
CREATE INDEX IF NOT EXISTS idx_connections_strength ON connections(strength);
CREATE INDEX IF NOT EXISTS idx_users_platform ON users(platform);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);
CREATE INDEX IF NOT EXISTS idx_network_metrics_degree ON network_metrics(degree_centrality);
CREATE INDEX IF NOT EXISTS idx_network_metrics_betweenness ON network_metrics(betweenness_centrality);
CREATE INDEX IF NOT EXISTS idx_network_metrics_closeness ON network_metrics(closeness_centrality);

-- Triggers to update the updated_at timestamp
CREATE TRIGGER IF NOT EXISTS update_users_timestamp 
    AFTER UPDATE ON users
    BEGIN
        UPDATE users SET updated_at = datetime('now') WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_connections_timestamp 
    AFTER UPDATE ON connections
    BEGIN
        UPDATE connections SET updated_at = datetime('now') WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_network_metrics_timestamp 
    AFTER UPDATE ON network_metrics
    BEGIN
        UPDATE network_metrics SET updated_at = datetime('now') WHERE user_id = NEW.user_id;
    END;

-- Sample data for testing (optional)
-- Uncomment the following lines to insert sample data

/*
INSERT OR IGNORE INTO users (id, name, platform, profile_url) VALUES
    ('user_001', 'Alice Johnson', 'linkedin', 'https://linkedin.com/in/alice-johnson'),
    ('user_002', 'Bob Smith', 'twitter', 'https://twitter.com/bobsmith'),
    ('user_003', 'Carol Davis', 'facebook', 'https://facebook.com/carol.davis'),
    ('user_004', 'David Wilson', 'instagram', 'https://instagram.com/davidwilson'),
    ('user_005', 'Eve Brown', 'linkedin', 'https://linkedin.com/in/eve-brown');

INSERT OR IGNORE INTO connections (id, from_user_id, to_user_id, relationship_type, strength) VALUES
    ('conn_001', 'user_001', 'user_002', 'colleague', 8),
    ('conn_002', 'user_001', 'user_003', 'friend', 7),
    ('conn_003', 'user_002', 'user_003', 'friend', 6),
    ('conn_004', 'user_002', 'user_004', 'acquaintance', 4),
    ('conn_005', 'user_003', 'user_004', 'friend', 9),
    ('conn_006', 'user_003', 'user_005', 'colleague', 7),
    ('conn_007', 'user_004', 'user_005', 'friend', 8);
*/
