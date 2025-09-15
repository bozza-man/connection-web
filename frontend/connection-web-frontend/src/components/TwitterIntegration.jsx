import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Twitter, 
  Users, 
  MessageCircle, 
  Repeat2, 
  Heart, 
  TrendingUp,
  BarChart3,
  Network,
  Zap,
  CheckCircle,
  AlertCircle,
  Clock,
  Hash
} from 'lucide-react';
import { toast } from 'sonner';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

const API_BASE_URL = 'https://connection-web-api.bruteforce.workers.dev/api';

const TwitterIntegration = ({ userId }) => {
  const [twitterAccount, setTwitterAccount] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [influenceScore, setInfluenceScore] = useState(null);
  const [networkInsights, setNetworkInsights] = useState(null);
  const [crossPlatformMatches, setCrossPlatformMatches] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (userId) {
      loadTwitterAccount();
      loadAnalytics();
    }
  }, [userId]);

  const loadTwitterAccount = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/twitter/account?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setTwitterAccount(data.data);
      }
    } catch (error) {
      console.error('Error loading Twitter account:', error);
    }
  };

  const loadAnalytics = async () => {
    if (!twitterAccount) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/twitter/analytics?user_id=${userId}&timeframe=30d`);
      const data = await response.json();
      
      if (data.success) {
        setAnalytics(data.data);
      }
    } catch (error) {
      console.error('Error loading analytics:', error);
    }
  };

  const connectTwitter = async () => {
    setIsConnecting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/twitter/auth/initiate?user_id=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'twitter',
          redirect_url: window.location.origin
        })
      });

      const data = await response.json();
      
      if (data.success) {
        // Open OAuth popup
        const popup = window.open(
          data.data.auth_url,
          'twitter-oauth',
          'width=600,height=700,scrollbars=yes,resizable=yes'
        );

        // Listen for OAuth completion
        const checkClosed = setInterval(() => {
          if (popup.closed) {
            clearInterval(checkClosed);
            setIsConnecting(false);
            loadTwitterAccount();
            toast.success('Twitter account connected successfully!');
          }
        }, 1000);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Error connecting Twitter:', error);
      toast.error('Failed to connect Twitter account');
      setIsConnecting(false);
    }
  };

  const syncTwitterData = async (analysisType = 'interactions') => {
    setIsSyncing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/twitter/sync?user_id=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis_type: analysisType,
          max_tweets: 50
        })
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success(`Discovered ${data.data.connections_discovered} connections from ${data.data.interactions_analyzed} interactions`);
        loadAnalytics();
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Error syncing Twitter data:', error);
      toast.error('Failed to sync Twitter data');
    } finally {
      setIsSyncing(false);
    }
  };

  const getInteractionTypeIcon = (type) => {
    switch (type) {
      case 'mention': return <MessageCircle className="h-4 w-4" />;
      case 'reply': return <MessageCircle className="h-4 w-4" />;
      case 'retweet': return <Repeat2 className="h-4 w-4" />;
      case 'like': return <Heart className="h-4 w-4" />;
      default: return <MessageCircle className="h-4 w-4" />;
    }
  };

  const getInfluenceColor = (score) => {
    if (score >= 80) return 'text-purple-600';
    if (score >= 60) return 'text-blue-600';
    if (score >= 40) return 'text-green-600';
    return 'text-gray-600';
  };

  const getInfluenceCategory = (score) => {
    if (score >= 80) return 'Very High';
    if (score >= 60) return 'High';
    if (score >= 40) return 'Moderate';
    return 'Low';
  };

  if (!twitterAccount) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Twitter className="h-5 w-5 text-blue-500" />
            Twitter Integration
          </CardTitle>
          <CardDescription>
            Connect your Twitter account to analyze interactions and discover connections
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Twitter className="h-16 w-16 text-blue-500 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold mb-2">Connect Your Twitter Account</h3>
            <p className="text-gray-600 mb-6">
              Analyze your Twitter interactions to discover professional connections and influence patterns
            </p>
            <Button 
              onClick={connectTwitter} 
              disabled={isConnecting}
              className="bg-blue-500 hover:bg-blue-600"
            >
              {isConnecting ? (
                <>
                  <Clock className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Twitter className="h-4 w-4 mr-2" />
                  Connect Twitter
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Account Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Twitter className="h-5 w-5 text-blue-500" />
              Twitter Account
              {twitterAccount.verified && (
                <CheckCircle className="h-4 w-4 text-blue-500" />
              )}
            </div>
            <Button 
              onClick={() => syncTwitterData()} 
              disabled={isSyncing}
              variant="outline"
              size="sm"
            >
              {isSyncing ? (
                <>
                  <Clock className="h-4 w-4 mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" />
                  Sync Data
                </>
              )}
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-4">
            {twitterAccount.profile_image_url && (
              <img 
                src={twitterAccount.profile_image_url} 
                alt="Profile"
                className="w-16 h-16 rounded-full"
              />
            )}
            <div>
              <h3 className="text-lg font-semibold">{twitterAccount.display_name}</h3>
              <p className="text-gray-600">@{twitterAccount.username}</p>
              {twitterAccount.bio && (
                <p className="text-sm text-gray-700 mt-1">{twitterAccount.bio}</p>
              )}
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{twitterAccount.followers_count?.toLocaleString()}</div>
              <div className="text-sm text-gray-600">Followers</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{twitterAccount.following_count?.toLocaleString()}</div>
              <div className="text-sm text-gray-600">Following</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{twitterAccount.tweet_count?.toLocaleString()}</div>
              <div className="text-sm text-gray-600">Tweets</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Analytics Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="interactions">Interactions</TabsTrigger>
          <TabsTrigger value="influence">Influence</TabsTrigger>
          <TabsTrigger value="network">Network</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {analytics && (
            <>
              {/* Summary Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2">
                      <MessageCircle className="h-4 w-4 text-blue-500" />
                      <div className="text-sm text-gray-600">Total Interactions</div>
                    </div>
                    <div className="text-2xl font-bold">{analytics.summary.total_interactions}</div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-green-500" />
                      <div className="text-sm text-gray-600">Unique Connections</div>
                    </div>
                    <div className="text-2xl font-bold">{analytics.summary.unique_connections}</div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2">
                      <Hash className="h-4 w-4 text-purple-500" />
                      <div className="text-sm text-gray-600">Active Hashtags</div>
                    </div>
                    <div className="text-2xl font-bold">{analytics.summary.active_hashtags}</div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-orange-500" />
                      <div className="text-sm text-gray-600">Engagement Rate</div>
                    </div>
                    <div className="text-2xl font-bold">
                      {((analytics.summary.total_interactions / (twitterAccount.tweet_count || 1)) * 100).toFixed(1)}%
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Interaction Types Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Interaction Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={analytics.interaction_stats}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="interaction_type" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#3b82f6" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="interactions" className="space-y-4">
          {analytics && (
            <>
              {/* Top Interactions */}
              <Card>
                <CardHeader>
                  <CardTitle>Top Interactions (Last 30 Days)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {analytics.top_interactions?.slice(0, 10).map((interaction, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-semibold">
                            {index + 1}
                          </div>
                          <div>
                            <div className="font-medium">User {interaction.target_user_id.slice(0, 8)}...</div>
                            <div className="text-sm text-gray-600">
                              {interaction.interaction_types} • {interaction.interaction_count} interactions
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline">
                          {new Date(interaction.last_interaction).toLocaleDateString()}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Hashtag Usage */}
              <Card>
                <CardHeader>
                  <CardTitle>Popular Hashtags</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {analytics.hashtag_usage?.slice(0, 12).map((hashtag, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-purple-50 rounded-lg">
                        <span className="font-medium text-purple-700">#{hashtag.hashtag}</span>
                        <Badge variant="secondary">{hashtag.usage_count}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="influence" className="space-y-4">
          {/* Influence Score Placeholder */}
          <Card>
            <CardHeader>
              <CardTitle>Influence Analysis</CardTitle>
              <CardDescription>
                Advanced influence scoring based on interaction patterns and network position
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <BarChart3 className="h-16 w-16 text-blue-500 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">Influence Analysis Coming Soon</h3>
                <p className="text-gray-600 mb-4">
                  We're calculating your influence score based on reach, authority, engagement, and network position.
                </p>
                <Button onClick={() => syncTwitterData('interactions')} variant="outline">
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Calculate Influence Score
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="network" className="space-y-4">
          {/* Network Insights Placeholder */}
          <Card>
            <CardHeader>
              <CardTitle>Network Analysis</CardTitle>
              <CardDescription>
                Discover communities, bridge connections, and network patterns
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Network className="h-16 w-16 text-green-500 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">Network Analysis Coming Soon</h3>
                <p className="text-gray-600 mb-4">
                  We're analyzing your network to identify communities, influential connections, and collaboration patterns.
                </p>
                <Button onClick={() => syncTwitterData('conversations')} variant="outline">
                  <Network className="h-4 w-4 mr-2" />
                  Analyze Network
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Sync Options */}
      <Card>
        <CardHeader>
          <CardTitle>Data Synchronization</CardTitle>
          <CardDescription>
            Choose what type of analysis to perform on your Twitter data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Button 
              onClick={() => syncTwitterData('interactions')} 
              disabled={isSyncing}
              variant="outline"
              className="h-auto p-4 flex flex-col items-center gap-2"
            >
              <MessageCircle className="h-6 w-6" />
              <span className="text-sm">Interactions</span>
            </Button>
            
            <Button 
              onClick={() => syncTwitterData('mentions')} 
              disabled={isSyncing}
              variant="outline"
              className="h-auto p-4 flex flex-col items-center gap-2"
            >
              <Users className="h-6 w-6" />
              <span className="text-sm">Mentions</span>
            </Button>
            
            <Button 
              onClick={() => syncTwitterData('hashtags')} 
              disabled={isSyncing}
              variant="outline"
              className="h-auto p-4 flex flex-col items-center gap-2"
            >
              <Hash className="h-6 w-6" />
              <span className="text-sm">Hashtags</span>
            </Button>
            
            <Button 
              onClick={() => syncTwitterData('conversations')} 
              disabled={isSyncing}
              variant="outline"
              className="h-auto p-4 flex flex-col items-center gap-2"
            >
              <Network className="h-6 w-6" />
              <span className="text-sm">Conversations</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TwitterIntegration;
