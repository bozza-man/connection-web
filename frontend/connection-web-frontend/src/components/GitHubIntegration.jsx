import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Github, 
  Users, 
  GitBranch, 
  Star, 
  GitFork, 
  Building, 
  Code, 
  TrendingUp,
  ExternalLink,
  RefreshCw,
  Unlink
} from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const API_BASE = 'https://connection-web-api.bruteforce.workers.dev/api';

export default function GitHubIntegration({ userId }) {
  const [account, setAccount] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (userId) {
      fetchAccount();
    }
  }, [userId]);

  const fetchAccount = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE}/github/account?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setAccount(data.data);
        await fetchAnalytics();
      } else {
        setAccount(null);
      }
    } catch (error) {
      console.error('Failed to fetch GitHub account:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`${API_BASE}/github/analytics?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setAnalytics(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch GitHub analytics:', error);
    }
  };

  const connectGitHub = async () => {
    try {
      setIsConnecting(true);
      
      const response = await fetch(`${API_BASE}/github/auth/initiate?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          platform: 'github',
          redirect_url: window.location.href
        })
      });

      const data = await response.json();
      
      if (data.success) {
        // Open OAuth popup
        const popup = window.open(
          data.data.auth_url,
          'github-oauth',
          'width=600,height=700,scrollbars=yes,resizable=yes'
        );

        // Listen for OAuth completion
        const checkClosed = setInterval(() => {
          if (popup.closed) {
            clearInterval(checkClosed);
            setIsConnecting(false);
            // Refresh account data
            setTimeout(() => {
              fetchAccount();
            }, 1000);
          }
        }, 1000);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('GitHub connection failed:', error);
      toast.error('Failed to connect GitHub account');
      setIsConnecting(false);
    }
  };

  const syncGitHub = async (syncType = 'all') => {
    try {
      setIsSyncing(true);
      
      const response = await fetch(`${API_BASE}/github/sync?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sync_type: syncType,
          force_refresh: true
        })
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success(`GitHub sync completed! Found ${data.data.results.followers} followers, ${data.data.results.repositories} repositories, ${data.data.results.collaborations} collaborations`);
        await fetchAccount();
        await fetchAnalytics();
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('GitHub sync failed:', error);
      toast.error('Failed to sync GitHub data');
    } finally {
      setIsSyncing(false);
    }
  };

  const disconnectGitHub = async () => {
    try {
      const response = await fetch(`${API_BASE}/github/disconnect?user_id=${userId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success('GitHub account disconnected');
        setAccount(null);
        setAnalytics(null);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('GitHub disconnect failed:', error);
      toast.error('Failed to disconnect GitHub account');
    }
  };

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num?.toString() || '0';
  };

  const getLanguageColor = (language) => {
    const colors = {
      JavaScript: '#f1e05a',
      TypeScript: '#2b7489',
      Python: '#3572A5',
      Java: '#b07219',
      'C++': '#f34b7d',
      C: '#555555',
      Go: '#00ADD8',
      Rust: '#dea584',
      PHP: '#4F5D95',
      Ruby: '#701516',
      Swift: '#ffac45',
      Kotlin: '#F18E33'
    };
    return colors[language] || '#8884d8';
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Github className="h-5 w-5" />
            GitHub Integration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!account) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Github className="h-5 w-5" />
            GitHub Integration
          </CardTitle>
          <CardDescription>
            Connect your GitHub account to analyze your developer network, repository collaborations, and open source contributions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <h4 className="font-medium mb-2">What you'll get:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Developer network mapping through followers and collaborators</li>
              <li>• Repository collaboration analysis</li>
              <li>• Organization membership insights</li>
              <li>• Open source contribution tracking</li>
              <li>• Developer influence scoring</li>
            </ul>
          </div>
          
          <Button 
            onClick={connectGitHub} 
            disabled={isConnecting}
            className="w-full"
          >
            {isConnecting ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Github className="mr-2 h-4 w-4" />
                Connect GitHub Account
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Account Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img 
                  src={account.avatar_url} 
                  alt={account.display_name}
                  className="w-12 h-12 rounded-full"
                />
                <Github className="absolute -bottom-1 -right-1 h-5 w-5 bg-background rounded-full p-1" />
              </div>
              <div>
                <CardTitle className="flex items-center gap-2">
                  {account.display_name}
                  <Badge variant="secondary">@{account.login}</Badge>
                </CardTitle>
                <CardDescription>
                  {account.bio || 'GitHub Developer'}
                  {account.company && ` • ${account.company}`}
                  {account.location && ` • ${account.location}`}
                </CardDescription>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => syncGitHub()}
                disabled={isSyncing}
              >
                {isSyncing ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={disconnectGitHub}
              >
                <Unlink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{formatNumber(account.followers_count)}</div>
              <div className="text-sm text-muted-foreground">Followers</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{formatNumber(account.following_count)}</div>
              <div className="text-sm text-muted-foreground">Following</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{formatNumber(account.public_repos)}</div>
              <div className="text-sm text-muted-foreground">Repositories</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{formatNumber(account.public_gists)}</div>
              <div className="text-sm text-muted-foreground">Gists</div>
            </div>
          </div>
          
          {account.blog && (
            <div className="mt-4 pt-4 border-t">
              <a 
                href={account.blog} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline flex items-center gap-1"
              >
                {account.blog}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Analytics Dashboard */}
      {analytics && (
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="repositories">Repositories</TabsTrigger>
            <TabsTrigger value="collaborations">Collaborations</TabsTrigger>
            <TabsTrigger value="network">Network</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Repository Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm">Total Repos</span>
                      <span className="font-medium">{analytics.repository_stats?.total_repos || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Total Stars</span>
                      <span className="font-medium">{formatNumber(analytics.repository_stats?.total_stars || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Total Forks</span>
                      <span className="font-medium">{formatNumber(analytics.repository_stats?.total_forks || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Top Language</span>
                      <Badge variant="outline" style={{ backgroundColor: getLanguageColor(analytics.repository_stats?.top_language) + '20' }}>
                        {analytics.repository_stats?.top_language || 'N/A'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Collaboration Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm">Collaborated Repos</span>
                      <span className="font-medium">{analytics.collaboration_stats?.collaborated_repos || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Total Collaborations</span>
                      <span className="font-medium">{analytics.collaboration_stats?.total_collaborations || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Unique Collaborators</span>
                      <span className="font-medium">{analytics.collaboration_stats?.unique_collaborators || 0}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Network Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm">Organizations</span>
                      <span className="font-medium">{analytics.organization_stats?.organization_count || 0}</span>
                    </div>
                    {analytics.connection_stats?.map((stat, index) => (
                      <div key={index} className="flex justify-between">
                        <span className="text-sm capitalize">{stat.connection_type.replace('_', ' ')}</span>
                        <span className="font-medium">{stat.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="repositories" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Repository Overview</CardTitle>
                <CardDescription>Your public repositories and their performance</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <GitBranch className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Repository details will be displayed here</p>
                  <p className="text-sm">Sync your GitHub data to see repository analytics</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="collaborations" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Collaboration Network</CardTitle>
                <CardDescription>Your repository collaborations and team connections</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Collaboration network will be displayed here</p>
                  <p className="text-sm">Sync your GitHub data to see collaboration analytics</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="network" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Developer Network</CardTitle>
                <CardDescription>Your connections in the developer community</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Network analysis will be displayed here</p>
                  <p className="text-sm">Sync your GitHub data to see network insights</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Sync Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Sync Options</CardTitle>
          <CardDescription>
            Choose what data to sync from your GitHub account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncGitHub('followers')}
              disabled={isSyncing}
            >
              <Users className="mr-2 h-4 w-4" />
              Followers
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncGitHub('repositories')}
              disabled={isSyncing}
            >
              <GitBranch className="mr-2 h-4 w-4" />
              Repositories
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncGitHub('organizations')}
              disabled={isSyncing}
            >
              <Building className="mr-2 h-4 w-4" />
              Organizations
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncGitHub('all')}
              disabled={isSyncing}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Sync All
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
