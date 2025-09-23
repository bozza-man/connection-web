import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Instagram, 
  Users, 
  Image, 
  Heart, 
  MessageCircle, 
  TrendingUp,
  ExternalLink,
  RefreshCw,
  Unlink,
  Search,
  Camera,
  Play,
  Grid3X3
} from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';

const API_BASE = 'https://connection-web-api.bruteforce.workers.dev/api';

export default function InstagramIntegration({ userId }) {
  const [account, setAccount] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [discoveryUsernames, setDiscoveryUsernames] = useState('');
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveries, setDiscoveries] = useState([]);

  useEffect(() => {
    if (userId) {
      fetchAccount();
    }
  }, [userId]);

  const fetchAccount = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE}/instagram/account?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setAccount(data.data);
        await fetchAnalytics();
      } else {
        setAccount(null);
      }
    } catch (error) {
      console.error('Failed to fetch Instagram account:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`${API_BASE}/instagram/analytics?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setAnalytics(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch Instagram analytics:', error);
    }
  };

  const connectInstagram = async () => {
    try {
      setIsConnecting(true);
      
      const response = await fetch(`${API_BASE}/instagram/auth/initiate?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          platform: 'instagram',
          redirect_url: window.location.href
        })
      });

      const data = await response.json();
      
      if (data.success) {
        // Open OAuth popup
        const popup = window.open(
          data.data.auth_url,
          'instagram-oauth',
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
      console.error('Instagram connection failed:', error);
      toast.error('Failed to connect Instagram account');
      setIsConnecting(false);
    }
  };

  const syncInstagram = async (syncType = 'all') => {
    try {
      setIsSyncing(true);
      
      const discoveryList = discoveryUsernames
        .split(',')
        .map(u => u.trim())
        .filter(u => u.length > 0);

      const response = await fetch(`${API_BASE}/instagram/sync?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sync_type: syncType,
          force_refresh: true,
          discovery_usernames: discoveryList.length > 0 ? discoveryList : undefined
        })
      });

      const data = await response.json();
      
      if (data.success) {
        const results = data.data.results;
        toast.success(`Instagram sync completed! ${results.media_synced} media synced, ${results.discoveries_made} accounts discovered`);
        await fetchAccount();
        await fetchAnalytics();
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Instagram sync failed:', error);
      toast.error('Failed to sync Instagram data');
    } finally {
      setIsSyncing(false);
    }
  };

  const businessDiscovery = async () => {
    try {
      setIsDiscovering(true);
      
      const usernames = discoveryUsernames
        .split(',')
        .map(u => u.trim())
        .filter(u => u.length > 0);

      if (usernames.length === 0) {
        toast.error('Please enter at least one username');
        return;
      }

      const response = await fetch(`${API_BASE}/instagram/business-discovery?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          usernames: usernames
        })
      });

      const data = await response.json();
      
      if (data.success) {
        setDiscoveries(data.data.discoveries);
        toast.success(`Business discovery completed! Found ${data.data.successful_discoveries} accounts`);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Business discovery failed:', error);
      toast.error('Failed to discover Instagram accounts');
    } finally {
      setIsDiscovering(false);
    }
  };

  const disconnectInstagram = async () => {
    try {
      const response = await fetch(`${API_BASE}/instagram/disconnect?user_id=${userId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success('Instagram account disconnected');
        setAccount(null);
        setAnalytics(null);
        setDiscoveries([]);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Instagram disconnect failed:', error);
      toast.error('Failed to disconnect Instagram account');
    }
  };

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num?.toString() || '0';
  };

  const getAccountTypeColor = (type) => {
    switch (type) {
      case 'BUSINESS': return 'bg-blue-100 text-blue-800';
      case 'CREATOR': return 'bg-purple-100 text-purple-800';
      case 'PERSONAL': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getEngagementColor = (rate) => {
    if (rate >= 6) return 'text-green-600';
    if (rate >= 3) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5" />
            Instagram Integration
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
            <Instagram className="h-5 w-5" />
            Instagram Business Integration
          </CardTitle>
          <CardDescription>
            Connect your Instagram Business or Creator account to analyze influencer networks, brand collaborations, and engagement patterns.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h4 className="font-medium text-yellow-800 mb-2">Requirements:</h4>
            <ul className="text-sm text-yellow-700 space-y-1">
              <li>• Instagram Business or Creator account</li>
              <li>• Account must be linked to a Facebook Page</li>
              <li>• Facebook Business Manager access</li>
            </ul>
          </div>

          <div className="bg-muted/50 rounded-lg p-4">
            <h4 className="font-medium mb-2">What you'll get:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Business account discovery and competitor analysis</li>
              <li>• Engagement pattern analysis</li>
              <li>• Brand collaboration detection</li>
              <li>• Influencer network mapping</li>
              <li>• Content performance insights</li>
            </ul>
          </div>
          
          <Button 
            onClick={connectInstagram} 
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
                <Instagram className="mr-2 h-4 w-4" />
                Connect Instagram Business Account
              </>
            )}
          </Button>
          
          <p className="text-xs text-muted-foreground text-center">
            This will redirect to Facebook Login to access your Instagram Business account
          </p>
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
                  src={account.profile_picture_url || '/api/placeholder/48/48'} 
                  alt={account.display_name}
                  className="w-12 h-12 rounded-full"
                />
                <Instagram className="absolute -bottom-1 -right-1 h-5 w-5 bg-background rounded-full p-1" />
              </div>
              <div>
                <CardTitle className="flex items-center gap-2">
                  {account.display_name}
                  <Badge variant="secondary">@{account.username}</Badge>
                  <Badge className={getAccountTypeColor(account.account_type)}>
                    {account.account_type}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {account.biography || 'Instagram Business Account'}
                </CardDescription>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => syncInstagram()}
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
                onClick={disconnectInstagram}
              >
                <Unlink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-pink-600">{formatNumber(account.followers_count)}</div>
              <div className="text-sm text-muted-foreground">Followers</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{formatNumber(account.follows_count)}</div>
              <div className="text-sm text-muted-foreground">Following</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{formatNumber(account.media_count)}</div>
              <div className="text-sm text-muted-foreground">Posts</div>
            </div>
          </div>
          
          {analytics && (
            <div className="mt-4 pt-4 border-t">
              <div className="text-center">
                <div className={`text-lg font-bold ${getEngagementColor(analytics.engagement_rate)}`}>
                  {analytics.engagement_rate}%
                </div>
                <div className="text-sm text-muted-foreground">Engagement Rate</div>
              </div>
            </div>
          )}
          
          {account.website && (
            <div className="mt-4 pt-4 border-t">
              <a 
                href={account.website} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline flex items-center gap-1"
              >
                {account.website}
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
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="engagement">Engagement</TabsTrigger>
            <TabsTrigger value="discovery">Discovery</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Content Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {analytics.media_stats?.map((stat, index) => (
                      <div key={index} className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          {stat.media_type === 'IMAGE' && <Image className="h-4 w-4" />}
                          {stat.media_type === 'VIDEO' && <Play className="h-4 w-4" />}
                          {stat.media_type === 'CAROUSEL_ALBUM' && <Grid3X3 className="h-4 w-4" />}
                          <span className="text-sm">{stat.media_type}</span>
                        </div>
                        <span className="font-medium">{stat.count_by_type}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Engagement Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm">Avg Likes</span>
                      <span className="font-medium">{formatNumber(analytics.media_stats?.[0]?.avg_likes || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Avg Comments</span>
                      <span className="font-medium">{formatNumber(analytics.media_stats?.[0]?.avg_comments || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Total Likes</span>
                      <span className="font-medium">{formatNumber(analytics.media_stats?.[0]?.total_likes || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Total Comments</span>
                      <span className="font-medium">{formatNumber(analytics.media_stats?.[0]?.total_comments || 0)}</span>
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
                    {analytics.mention_stats?.map((stat, index) => (
                      <div key={index} className="flex justify-between">
                        <span className="text-sm capitalize">{stat.mention_type.replace('_', ' ')}</span>
                        <span className="font-medium">{stat.count}</span>
                      </div>
                    ))}
                    <div className="flex justify-between">
                      <span className="text-sm">Discoveries</span>
                      <span className="font-medium">{analytics.discovery_stats?.total_discoveries || 0}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="content" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Content Performance</CardTitle>
                <CardDescription>Your Instagram content analytics and performance metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Camera className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Content analytics will be displayed here</p>
                  <p className="text-sm">Sync your Instagram data to see content performance</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="engagement" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Engagement Analysis</CardTitle>
                <CardDescription>Detailed engagement patterns and audience interaction</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Heart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Engagement analysis will be displayed here</p>
                  <p className="text-sm">Sync your Instagram data to see engagement insights</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="discovery" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Business Discovery</CardTitle>
                <CardDescription>Discover and analyze other Instagram Business accounts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Label htmlFor="discovery-usernames">Usernames to discover (comma-separated)</Label>
                    <Input
                      id="discovery-usernames"
                      placeholder="username1, username2, username3"
                      value={discoveryUsernames}
                      onChange={(e) => setDiscoveryUsernames(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={businessDiscovery}
                    disabled={isDiscovering}
                    className="mt-6"
                  >
                    {isDiscovering ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                {discoveries.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium">Discovery Results:</h4>
                    <div className="grid gap-2">
                      {discoveries.map((discovery, index) => (
                        <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                          {discovery.error ? (
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                                <span className="text-red-600 text-xs">!</span>
                              </div>
                              <div>
                                <div className="font-medium">@{discovery.username}</div>
                                <div className="text-sm text-red-600">{discovery.reason}</div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <img 
                                src={discovery.profile_picture_url || '/api/placeholder/32/32'} 
                                alt={discovery.username}
                                className="w-8 h-8 rounded-full"
                              />
                              <div>
                                <div className="font-medium">@{discovery.username}</div>
                                <div className="text-sm text-muted-foreground">
                                  {formatNumber(discovery.followers_count)} followers • {discovery.media_count} posts
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
            Choose what data to sync from your Instagram Business account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncInstagram('profile')}
              disabled={isSyncing}
            >
              <Users className="mr-2 h-4 w-4" />
              Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncInstagram('media')}
              disabled={isSyncing}
            >
              <Image className="mr-2 h-4 w-4" />
              Media
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncInstagram('insights')}
              disabled={isSyncing}
            >
              <TrendingUp className="mr-2 h-4 w-4" />
              Insights
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncInstagram('all')}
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
