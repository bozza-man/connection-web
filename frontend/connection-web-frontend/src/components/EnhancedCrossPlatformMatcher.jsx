import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Link, 
  Users, 
  Zap, 
  Target, 
  TrendingUp,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Github,
  Linkedin,
  Twitter,
  Instagram,
  ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ScatterChart, Scatter, Cell } from 'recharts';

const API_BASE = 'https://connection-web-api.bruteforce.workers.dev/api';

export default function EnhancedCrossPlatformMatcher({ userId }) {
  const [matches, setMatches] = useState([]);
  const [isMatching, setIsMatching] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [connectedPlatforms, setConnectedPlatforms] = useState([]);
  const [matchingStats, setMatchingStats] = useState(null);

  useEffect(() => {
    if (userId) {
      fetchConnectedPlatforms();
      fetchExistingMatches();
    }
  }, [userId]);

  const fetchConnectedPlatforms = async () => {
    try {
      const response = await fetch(`${API_BASE}/social/accounts?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setConnectedPlatforms(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch connected platforms:', error);
    }
  };

  const fetchExistingMatches = async () => {
    try {
      setIsLoading(true);
      // This would be a new endpoint for cross-platform matches
      // For now, we'll simulate some data
      const mockMatches = [
        {
          id: '1',
          confidence: 0.95,
          platforms: ['linkedin', 'github'],
          profiles: {
            linkedin: { name: 'John Doe', username: 'johndoe', followers: 1500 },
            github: { name: 'John Doe', username: 'johndoe-dev', followers: 250 }
          },
          matching_factors: ['name_exact', 'location_match', 'company_match'],
          status: 'confirmed'
        },
        {
          id: '2',
          confidence: 0.87,
          platforms: ['twitter', 'instagram'],
          profiles: {
            twitter: { name: 'Jane Smith', username: 'janesmith', followers: 5000 },
            instagram: { name: 'Jane Smith', username: 'jane.smith.photo', followers: 12000 }
          },
          matching_factors: ['name_exact', 'bio_similarity', 'mutual_connections'],
          status: 'pending'
        },
        {
          id: '3',
          confidence: 0.72,
          platforms: ['linkedin', 'twitter'],
          profiles: {
            linkedin: { name: 'Mike Johnson', username: 'mikejohnson', followers: 800 },
            twitter: { name: 'M. Johnson', username: 'mike_j_dev', followers: 1200 }
          },
          matching_factors: ['name_partial', 'industry_match'],
          status: 'suggested'
        }
      ];
      
      setMatches(mockMatches);
      
      // Calculate stats
      const stats = {
        total_matches: mockMatches.length,
        confirmed_matches: mockMatches.filter(m => m.status === 'confirmed').length,
        pending_matches: mockMatches.filter(m => m.status === 'pending').length,
        suggested_matches: mockMatches.filter(m => m.status === 'suggested').length,
        avg_confidence: mockMatches.reduce((sum, m) => sum + m.confidence, 0) / mockMatches.length
      };
      
      setMatchingStats(stats);
    } catch (error) {
      console.error('Failed to fetch matches:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const runCrossPlatformMatching = async () => {
    try {
      setIsMatching(true);
      
      // This would call the enhanced cross-platform matching API
      const response = await fetch(`${API_BASE}/social/cross-platform-match?user_id=${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          algorithms: ['name_matching', 'bio_similarity', 'location_matching', 'mutual_connections'],
          confidence_threshold: 0.7
        })
      });

      // For now, simulate the matching process
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      toast.success('Cross-platform matching completed! Found 3 new potential matches');
      await fetchExistingMatches();
    } catch (error) {
      console.error('Cross-platform matching failed:', error);
      toast.error('Failed to run cross-platform matching');
    } finally {
      setIsMatching(false);
    }
  };

  const confirmMatch = async (matchId) => {
    try {
      // This would call the API to confirm a match
      setMatches(prev => prev.map(match => 
        match.id === matchId ? { ...match, status: 'confirmed' } : match
      ));
      
      toast.success('Match confirmed successfully');
    } catch (error) {
      console.error('Failed to confirm match:', error);
      toast.error('Failed to confirm match');
    }
  };

  const rejectMatch = async (matchId) => {
    try {
      // This would call the API to reject a match
      setMatches(prev => prev.filter(match => match.id !== matchId));
      
      toast.success('Match rejected');
    } catch (error) {
      console.error('Failed to reject match:', error);
      toast.error('Failed to reject match');
    }
  };

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'linkedin': return <Linkedin className="h-4 w-4" />;
      case 'github': return <Github className="h-4 w-4" />;
      case 'twitter': return <Twitter className="h-4 w-4" />;
      case 'instagram': return <Instagram className="h-4 w-4" />;
      default: return <Users className="h-4 w-4" />;
    }
  };

  const getPlatformColor = (platform) => {
    switch (platform) {
      case 'linkedin': return 'bg-blue-100 text-blue-800';
      case 'github': return 'bg-gray-100 text-gray-800';
      case 'twitter': return 'bg-sky-100 text-sky-800';
      case 'instagram': return 'bg-pink-100 text-pink-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'confirmed': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'pending': return <AlertCircle className="h-4 w-4 text-yellow-600" />;
      case 'suggested': return <Target className="h-4 w-4 text-blue-600" />;
      default: return <AlertCircle className="h-4 w-4 text-gray-600" />;
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.9) return 'text-green-600';
    if (confidence >= 0.8) return 'text-yellow-600';
    return 'text-red-600';
  };

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num?.toString() || '0';
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link className="h-5 w-5" />
            Cross-Platform Matching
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

  return (
    <div className="space-y-6">
      {/* Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Link className="h-5 w-5" />
                Cross-Platform Matching
              </CardTitle>
              <CardDescription>
                Intelligently match profiles across different social media platforms
              </CardDescription>
            </div>
            <Button
              onClick={runCrossPlatformMatching}
              disabled={isMatching || connectedPlatforms.length < 2}
            >
              {isMatching ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Matching...
                </>
              ) : (
                <>
                  <Zap className="mr-2 h-4 w-4" />
                  Run Matching
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {connectedPlatforms.length < 2 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Link className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Connect at least 2 social media platforms to enable cross-platform matching</p>
              <p className="text-sm">Currently connected: {connectedPlatforms.length} platform(s)</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{matchingStats?.total_matches || 0}</div>
                <div className="text-sm text-muted-foreground">Total Matches</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{matchingStats?.confirmed_matches || 0}</div>
                <div className="text-sm text-muted-foreground">Confirmed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">{matchingStats?.pending_matches || 0}</div>
                <div className="text-sm text-muted-foreground">Pending</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {matchingStats?.avg_confidence ? (matchingStats.avg_confidence * 100).toFixed(0) + '%' : '0%'}
                </div>
                <div className="text-sm text-muted-foreground">Avg Confidence</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Connected Platforms */}
      <Card>
        <CardHeader>
          <CardTitle>Connected Platforms</CardTitle>
          <CardDescription>
            Platforms available for cross-platform matching
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {connectedPlatforms.map((platform, index) => (
              <Badge key={index} className={getPlatformColor(platform.platform)}>
                {getPlatformIcon(platform.platform)}
                <span className="ml-1 capitalize">{platform.platform}</span>
              </Badge>
            ))}
            {connectedPlatforms.length === 0 && (
              <p className="text-muted-foreground">No platforms connected</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Matches */}
      {matches.length > 0 && (
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All Matches</TabsTrigger>
            <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="suggested">Suggested</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {matches.map((match) => (
              <Card key={match.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {getStatusIcon(match.status)}
                      <div>
                        <CardTitle className="text-base">
                          Cross-Platform Match
                        </CardTitle>
                        <CardDescription>
                          Confidence: <span className={getConfidenceColor(match.confidence)}>
                            {(match.confidence * 100).toFixed(0)}%
                          </span>
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {match.platforms.map((platform, index) => (
                        <Badge key={index} className={getPlatformColor(platform)}>
                          {getPlatformIcon(platform)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Profile Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {match.platforms.map((platform) => {
                      const profile = match.profiles[platform];
                      return (
                        <div key={platform} className="border rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-2">
                            {getPlatformIcon(platform)}
                            <span className="font-medium capitalize">{platform}</span>
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium">{profile.name}</div>
                            <div className="text-sm text-muted-foreground">@{profile.username}</div>
                            <div className="text-sm">{formatNumber(profile.followers)} followers</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Matching Factors */}
                  <div>
                    <h4 className="font-medium mb-2">Matching Factors:</h4>
                    <div className="flex flex-wrap gap-1">
                      {match.matching_factors.map((factor, index) => (
                        <Badge key={index} variant="outline">
                          {factor.replace('_', ' ')}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Confidence Bar */}
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>Match Confidence</span>
                      <span>{(match.confidence * 100).toFixed(0)}%</span>
                    </div>
                    <Progress value={match.confidence * 100} className="h-2" />
                  </div>

                  {/* Actions */}
                  {match.status !== 'confirmed' && (
                    <div className="flex gap-2 pt-2">
                      <Button
                        size="sm"
                        onClick={() => confirmMatch(match.id)}
                      >
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Confirm Match
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => rejectMatch(match.id)}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="confirmed" className="space-y-4">
            {matches.filter(m => m.status === 'confirmed').map((match) => (
              <Card key={match.id}>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="font-medium">Confirmed Match</div>
                      <div className="text-sm text-muted-foreground">
                        {match.platforms.join(' + ')} • {(match.confidence * 100).toFixed(0)}% confidence
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="pending" className="space-y-4">
            {matches.filter(m => m.status === 'pending').map((match) => (
              <Card key={match.id}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="h-5 w-5 text-yellow-600" />
                      <div>
                        <div className="font-medium">Pending Review</div>
                        <div className="text-sm text-muted-foreground">
                          {match.platforms.join(' + ')} • {(match.confidence * 100).toFixed(0)}% confidence
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => confirmMatch(match.id)}>
                        Confirm
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => rejectMatch(match.id)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="suggested" className="space-y-4">
            {matches.filter(m => m.status === 'suggested').map((match) => (
              <Card key={match.id}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Target className="h-5 w-5 text-blue-600" />
                      <div>
                        <div className="font-medium">Suggested Match</div>
                        <div className="text-sm text-muted-foreground">
                          {match.platforms.join(' + ')} • {(match.confidence * 100).toFixed(0)}% confidence
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => confirmMatch(match.id)}>
                        Confirm
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => rejectMatch(match.id)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      )}

      {/* Matching Algorithms Info */}
      <Card>
        <CardHeader>
          <CardTitle>Matching Algorithms</CardTitle>
          <CardDescription>
            How we identify connections across platforms
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium">Name Matching</h4>
              <p className="text-sm text-muted-foreground">
                Exact and fuzzy name matching across profiles
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Bio Similarity</h4>
              <p className="text-sm text-muted-foreground">
                Semantic analysis of profile descriptions
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Location Matching</h4>
              <p className="text-sm text-muted-foreground">
                Geographic location correlation
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Mutual Connections</h4>
              <p className="text-sm text-muted-foreground">
                Shared connections and network overlap
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
