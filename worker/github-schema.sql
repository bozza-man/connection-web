-- GitHub integration schema for Connection Web
-- Extends the existing social media schema with GitHub-specific tables

-- GitHub accounts table
CREATE TABLE IF NOT EXISTS github_accounts (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  user_id TEXT NOT NULL,
  github_user_id INTEGER UNIQUE NOT NULL,
  login TEXT NOT NULL,
  display_name TEXT,
  bio TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  public_repos INTEGER DEFAULT 0,
  public_gists INTEGER DEFAULT 0,
  avatar_url TEXT,
  location TEXT,
  blog TEXT,
  company TEXT,
  hireable BOOLEAN DEFAULT FALSE,
  github_created_at TEXT,
  github_updated_at TEXT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- GitHub repositories table
CREATE TABLE IF NOT EXISTS github_repositories (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  github_repo_id INTEGER UNIQUE NOT NULL,
  github_account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  description TEXT,
  language TEXT,
  stargazers_count INTEGER DEFAULT 0,
  forks_count INTEGER DEFAULT 0,
  watchers_count INTEGER DEFAULT 0,
  is_private BOOLEAN DEFAULT FALSE,
  github_created_at TEXT,
  github_updated_at TEXT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (github_account_id) REFERENCES github_accounts(id) ON DELETE CASCADE
);

-- GitHub collaborations table
CREATE TABLE IF NOT EXISTS github_collaborations (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  repository_id TEXT NOT NULL,
  collaborator_github_id INTEGER NOT NULL,
  collaborator_login TEXT NOT NULL,
  role_name TEXT DEFAULT 'collaborator',
  permissions TEXT, -- JSON string for permissions object
  avatar_url TEXT,
  discovered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (repository_id) REFERENCES github_repositories(id) ON DELETE CASCADE
);

-- GitHub organizations table
CREATE TABLE IF NOT EXISTS github_organizations (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  github_org_id INTEGER UNIQUE NOT NULL,
  login TEXT NOT NULL,
  description TEXT,
  public_repos INTEGER DEFAULT 0,
  public_members_count INTEGER DEFAULT 0,
  avatar_url TEXT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- GitHub organization memberships table
CREATE TABLE IF NOT EXISTS github_organization_memberships (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  github_account_id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  role TEXT DEFAULT 'member',
  discovered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (github_account_id) REFERENCES github_accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES github_organizations(id) ON DELETE CASCADE,
  UNIQUE(github_account_id, organization_id)
);

-- GitHub developer metrics table
CREATE TABLE IF NOT EXISTS github_developer_metrics (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  github_account_id TEXT NOT NULL,
  influence_score REAL DEFAULT 0.0,
  collaboration_score REAL DEFAULT 0.0,
  repository_score REAL DEFAULT 0.0,
  community_score REAL DEFAULT 0.0,
  total_stars INTEGER DEFAULT 0,
  total_forks INTEGER DEFAULT 0,
  total_collaborations INTEGER DEFAULT 0,
  primary_languages TEXT, -- JSON array of top programming languages
  calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (github_account_id) REFERENCES github_accounts(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_github_accounts_user_id ON github_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_github_accounts_github_user_id ON github_accounts(github_user_id);
CREATE INDEX IF NOT EXISTS idx_github_accounts_login ON github_accounts(login);

CREATE INDEX IF NOT EXISTS idx_github_repositories_account_id ON github_repositories(github_account_id);
CREATE INDEX IF NOT EXISTS idx_github_repositories_github_repo_id ON github_repositories(github_repo_id);
CREATE INDEX IF NOT EXISTS idx_github_repositories_language ON github_repositories(language);
CREATE INDEX IF NOT EXISTS idx_github_repositories_stars ON github_repositories(stargazers_count DESC);

CREATE INDEX IF NOT EXISTS idx_github_collaborations_repo_id ON github_collaborations(repository_id);
CREATE INDEX IF NOT EXISTS idx_github_collaborations_github_id ON github_collaborations(collaborator_github_id);

CREATE INDEX IF NOT EXISTS idx_github_org_memberships_account ON github_organization_memberships(github_account_id);
CREATE INDEX IF NOT EXISTS idx_github_org_memberships_org ON github_organization_memberships(organization_id);

CREATE INDEX IF NOT EXISTS idx_github_metrics_account_id ON github_developer_metrics(github_account_id);
CREATE INDEX IF NOT EXISTS idx_github_metrics_influence ON github_developer_metrics(influence_score DESC);

-- Views for analytics
CREATE VIEW IF NOT EXISTS github_developer_leaderboard AS
SELECT 
  ga.login,
  ga.display_name,
  ga.company,
  ga.location,
  gdm.influence_score,
  gdm.collaboration_score,
  gdm.total_stars,
  gdm.total_forks,
  gdm.total_collaborations,
  ga.followers_count,
  ga.public_repos,
  gdm.primary_languages
FROM github_accounts ga
JOIN github_developer_metrics gdm ON ga.id = gdm.github_account_id
ORDER BY gdm.influence_score DESC;

CREATE VIEW IF NOT EXISTS github_collaboration_network AS
SELECT 
  gc.repository_id,
  gr.full_name as repository_name,
  gr.language,
  gr.stargazers_count,
  gc.collaborator_github_id,
  gc.collaborator_login,
  gc.role_name,
  ga.display_name as owner_name,
  ga.company as owner_company
FROM github_collaborations gc
JOIN github_repositories gr ON gc.repository_id = gr.id
JOIN github_accounts ga ON gr.github_account_id = ga.id
WHERE gr.stargazers_count > 0
ORDER BY gr.stargazers_count DESC;

CREATE VIEW IF NOT EXISTS github_organization_network AS
SELECT 
  go.login as organization,
  go.description,
  go.public_repos,
  COUNT(gom.github_account_id) as member_count,
  GROUP_CONCAT(ga.login, ', ') as members
FROM github_organizations go
LEFT JOIN github_organization_memberships gom ON go.id = gom.organization_id
LEFT JOIN github_accounts ga ON gom.github_account_id = ga.id
GROUP BY go.id, go.login, go.description, go.public_repos
ORDER BY member_count DESC;

-- Triggers for automatic metric updates
CREATE TRIGGER IF NOT EXISTS update_github_account_timestamp
AFTER UPDATE ON github_accounts
BEGIN
  UPDATE github_accounts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_github_repository_timestamp
AFTER UPDATE ON github_repositories
BEGIN
  UPDATE github_repositories SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_github_metrics_timestamp
AFTER UPDATE ON github_developer_metrics
BEGIN
  UPDATE github_developer_metrics SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

-- Function to calculate developer influence score (implemented as a view for now)
CREATE VIEW IF NOT EXISTS github_influence_calculation AS
SELECT 
  ga.id as github_account_id,
  ga.login,
  -- Base metrics
  ga.followers_count,
  ga.public_repos,
  COALESCE(SUM(gr.stargazers_count), 0) as total_stars,
  COALESCE(SUM(gr.forks_count), 0) as total_forks,
  COUNT(DISTINCT gc.repository_id) as collaboration_count,
  COUNT(DISTINCT gom.organization_id) as organization_count,
  
  -- Calculated influence score
  (
    (ga.followers_count * 0.3) +
    (COALESCE(SUM(gr.stargazers_count), 0) * 0.4) +
    (COALESCE(SUM(gr.forks_count), 0) * 0.2) +
    (COUNT(DISTINCT gc.repository_id) * 10 * 0.1)
  ) / 100.0 as calculated_influence_score
  
FROM github_accounts ga
LEFT JOIN github_repositories gr ON ga.id = gr.github_account_id
LEFT JOIN github_collaborations gc ON gr.id = gc.repository_id
LEFT JOIN github_organization_memberships gom ON ga.id = gom.github_account_id
GROUP BY ga.id, ga.login, ga.followers_count, ga.public_repos;
