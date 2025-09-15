import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { 
  Link2, 
  Users, 
  CheckCircle, 
  AlertTriangle,
  ExternalLink,
  Linkedin,
  Twitter,
  Github,
  Globe,
  MapPin,
  User,
  Mail,
  Zap,
  Search,
  TrendingUp
} from 'lucide-react';
import { toast } from 'sonner';

const API_BASE_URL = 'https://connection-web-api.bruteforce.workers.dev/api';

const CrossPlatformMatcher = ({ userId }) => {
  const [matches, setMatches] = useState([]);
  const [consolidatedProfile, setConsolidatedProfile] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [connectedPlatforms, setConnectedPlatforms] = useState([]);

  useEffect(() => {
    if (userId) {
      loadConnectedPlatforms();
      loadExistingMatches();
    }
  }, [userId]);

  const loadConnectedPlatforms = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/social/accounts?user_id=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setConnectedPlatforms(data.data);
      }
    } catch (error) {
      console.error('Error loading connected platforms:', error);
    }
  };

  const loadExistingMatches = async () => {
    // This would load existing cross-platform matches
    // For now, we'll use mock data
    setMatches([]);
  };

  const searchCrossPlatformMatches = async () => {
    setIsSearching(true);
    try {
      // This would call the cross-platform matching API
      // For now, we'll simulate the process
      
      toast.info('Searching for cross-platform matches...');
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Mock matches data
      const mockMatches = [
        {
          confidence: 0.92,
          platform1: 'linkedin',
          platform2: 'twitter',
          userId1: 'linkedin_123',
          userId2: 'twitter_456',
          matchingFactors: {
            nameMatch: 0.95,
            usernameMatch: 0.80,
            bioMatch: 0.85,
            locationMatch: 0.90,
            websiteMatch: 1.0,
            profileImageMatch: 0.75,
            networkOverlap: 0.60,
            temporalAlignment: 0.70
          },
          evidence: [
            'Strong name match: "John Smith" ↔ "John Smith"',
            'Same website: "https://johnsmith.dev"',
            'Location match: "San Francisco, CA" ↔ "San Francisco"',
            '60% network overlap'
          ],
          profiles: {
            linkedin: {
              name: 'John Smith',
              title: 'Senior Software Engineer',
              company: 'Tech Corp',
              location: 'San Francisco, CA',
              website: 'https://johnsmith.dev'
            },
            twitter: {
              name: 'John Smith',
              username: '@johnsmith_dev',
              bio: 'Senior Software Engineer at Tech Corp. Building the future.',
              location: 'San Francisco',
              website: 'https://johnsmith.dev'
            }
          }
        },
        {
          confidence: 0.78,
          platform1: 'linkedin',
          platform2: 'github',
          userId1: 'linkedin_123',
          userId2: 'github_789',
          matchingFactors: {
            nameMatch: 0.90,
            usernameMatch: 0.70,
            bioMatch: 0.60,
            locationMatch: 0.85,
            websiteMatch: 1.0,
            profileImageMatch: 0.80,
            networkOverlap: 0.40,
            temporalAlignment: 0.65
          },
          evidence: [
            'Strong name match: "John Smith" ↔ "John Smith"',
            'Same website: "https://johnsmith.dev"',
            'Similar bio content'
          ],
          profiles: {
            linkedin: {
              name: 'John Smith',
              title: 'Senior Software Engineer',
              company: 'Tech Corp',
              location: 'San Francisco, CA',
              website: 'https://johnsmith.dev'
            },
            github: {
              name: 'John Smith',
              username: 'johnsmith-dev',
              bio: 'Full-stack developer passionate about open source',
              location: 'San Francisco, CA',
              website: 'https://johnsmith.dev'
            }
          }
        }
      ];
      
      setMatches(mockMatches);
      
      // Generate consolidated profile
      const consolidated = {
        primaryUserId: userId,
        platforms: [
          {
            platform: 'linkedin',
            userId: 'linkedin_123',
            username: 'john-smith-dev',
            displayName: 'John Smith',
            profileUrl: 'https://linkedin.com/in/john-smith-dev',
            confidence: 0.92
          },
          {
            platform: 'twitter',
            userId: 'twitter_456',
            username: 'johnsmith_dev',
            displayName: 'John Smith',
            profileUrl: 'https://x.com/johnsmith_dev',
            confidence: 0.92
          },
          {
            platform: 'github',
            userId: 'github_789',
            username: 'johnsmith-dev',
            displayName: 'John Smith',
            profileUrl: 'https://github.com/johnsmith-dev',
            confidence: 0.78
          }
        ],
        consolidatedData: {
          name: 'John Smith',
          bio: 'Senior Software Engineer at Tech Corp. Building the future with open source.',
          location: 'San Francisco, CA',
          website: 'https://johnsmith.dev',
          totalFollowers: 2500,
          totalConnections: 850,
          verifiedPlatforms: ['linkedin']
        }
      };
      
      setConsolidatedProfile(consolidated);
      
      toast.success(`Found ${mockMatches.length} high-confidence cross-platform matches!`);
      
    } catch (error) {
      console.error('Error searching matches:', error);
      toast.error('Failed to search for cross-platform matches');
    } finally {
      setIsSearching(false);
    }
  };

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'linkedin': return <Linkedin className="h-4 w-4 text-blue-600" />;
      case 'twitter': return <Twitter className="h-4 w-4 text-blue-500" />;
      case 'github': return <Github className="h-4 w-4 text-gray-800" />;
      default: return <Globe className="h-4 w-4 text-gray-500" />;
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-50';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence >= 0.8) return 'High';
    if (confidence >= 0.6) return 'Medium';
    return 'Low';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-purple-600" />
            Cross-Platform Profile Matching
          </CardTitle>
          <CardDescription>
            Discover and link your profiles across different social media platforms using advanced matching algorithms
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="text-sm text-gray-600">
                Connected Platforms: {connectedPlatforms.length}
              </div>
              <div className="flex gap-2">
                {connectedPlatforms.map((platform, index) => (
                  <Badge key={index} variant="outline" className="flex items-center gap-1">
                    {getPlatformIcon(platform.platform)}
                    {platform.platform}
                  </Badge>
                ))}
              </div>
            </div>
            <Button 
              onClick={searchCrossPlatformMatches} 
              disabled={isSearching || connectedPlatforms.length < 2}
            >
              {isSearching ? (
                <>
                  <Search className="h-4 w-4 mr-2 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  Find Matches
                </>
              )}
            </Button>
          </div>
          
          {connectedPlatforms.length < 2 && (
            <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-2 text-yellow-800">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm">Connect at least 2 platforms to enable cross-platform matching</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Consolidated Profile */}
      {consolidatedProfile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" />
              Consolidated Profile
            </CardTitle>
            <CardDescription>
              Your unified profile across all connected platforms
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Profile Summary */}
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xl font-bold">
                  {consolidatedProfile.consolidatedData.name.split(' ').map(n => n[0]).join('')}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-semibold">{consolidatedProfile.consolidatedData.name}</h3>
                  <p className="text-gray-600 mb-2">{consolidatedProfile.consolidatedData.bio}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    {consolidatedProfile.consolidatedData.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {consolidatedProfile.consolidatedData.location}
                      </div>
                    )}
                    {consolidatedProfile.consolidatedData.website && (
                      <div className="flex items-center gap-1">
                        <Globe className="h-3 w-3" />
                        <a 
                          href={consolidatedProfile.consolidatedData.website} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Website
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Platform Links */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {consolidatedProfile.platforms.map((platform, index) => (
                  <div key={index} className="p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {getPlatformIcon(platform.platform)}
                        <span className="font-medium capitalize">{platform.platform}</span>
                      </div>
                      <Badge className={getConfidenceColor(platform.confidence)}>
                        {getConfidenceLabel(platform.confidence)}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-600">
                      <div>@{platform.username}</div>
                      <a 
                        href={platform.profileUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-1 mt-1"
                      >
                        View Profile
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {/* Aggregate Stats */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {consolidatedProfile.consolidatedData.totalFollowers.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600">Total Followers</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {consolidatedProfile.consolidatedData.totalConnections.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600">Total Connections</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {consolidatedProfile.platforms.length}
                  </div>
                  <div className="text-sm text-gray-600">Linked Platforms</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Match Results */}
      {matches.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-green-600" />
              Profile Matches Found
            </CardTitle>
            <CardDescription>
              High-confidence matches between your profiles on different platforms
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {matches.map((match, index) => (
                <div key={index} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        {getPlatformIcon(match.platform1)}
                        <span className="font-medium capitalize">{match.platform1}</span>
                      </div>
                      <Link2 className="h-4 w-4 text-gray-400" />
                      <div className="flex items-center gap-2">
                        {getPlatformIcon(match.platform2)}
                        <span className="font-medium capitalize">{match.platform2}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getConfidenceColor(match.confidence)}>
                        {Math.round(match.confidence * 100)}% Match
                      </Badge>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    </div>
                  </div>

                  {/* Matching Factors */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                    {Object.entries(match.matchingFactors).map(([factor, score]) => (
                      <div key={factor} className="text-center">
                        <div className="text-xs text-gray-500 mb-1 capitalize">
                          {factor.replace(/([A-Z])/g, ' $1').trim()}
                        </div>
                        <Progress value={score * 100} className="h-2" />
                        <div className="text-xs text-gray-600 mt-1">{Math.round(score * 100)}%</div>
                      </div>
                    ))}
                  </div>

                  {/* Evidence */}
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-gray-700">Evidence:</div>
                    {match.evidence.map((evidence, evidenceIndex) => (
                      <div key={evidenceIndex} className="text-sm text-gray-600 flex items-center gap-2">
                        <CheckCircle className="h-3 w-3 text-green-500 flex-shrink-0" />
                        {evidence}
                      </div>
                    ))}
                  </div>

                  {/* Profile Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t">
                    {Object.entries(match.profiles).map(([platform, profile]) => (
                      <div key={platform} className="space-y-2">
                        <div className="flex items-center gap-2 font-medium">
                          {getPlatformIcon(platform)}
                          <span className="capitalize">{platform} Profile</span>
                        </div>
                        <div className="text-sm space-y-1">
                          <div><strong>Name:</strong> {profile.name}</div>
                          {profile.username && <div><strong>Username:</strong> @{profile.username}</div>}
                          {profile.title && <div><strong>Title:</strong> {profile.title}</div>}
                          {profile.company && <div><strong>Company:</strong> {profile.company}</div>}
                          {profile.bio && <div><strong>Bio:</strong> {profile.bio}</div>}
                          {profile.location && <div><strong>Location:</strong> {profile.location}</div>}
                          {profile.website && (
                            <div>
                              <strong>Website:</strong> 
                              <a 
                                href={profile.website} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline ml-1"
                              >
                                {profile.website}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Matches State */}
      {!isSearching && matches.length === 0 && connectedPlatforms.length >= 2 && (
        <Card>
          <CardContent className="text-center py-8">
            <Search className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Matches Found Yet</h3>
            <p className="text-gray-600 mb-4">
              Click "Find Matches" to search for connections between your linked social media profiles.
            </p>
            <Button onClick={searchCrossPlatformMatches} variant="outline">
              <Search className="h-4 w-4 mr-2" />
              Search for Matches
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CrossPlatformMatcher;
