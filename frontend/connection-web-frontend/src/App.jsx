import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Separator } from '@/components/ui/separator.jsx'
import { NetworkGraph } from './components/NetworkGraph.jsx'
import { UserManager } from './components/UserManager.jsx'
import { ConnectionManager } from './components/ConnectionManager.jsx'
import { AnalyticsDashboard } from './components/AnalyticsDashboard.jsx'
import { TopInfluencers } from './components/TopInfluencers.jsx'
import { NetworkStats } from './components/NetworkStats.jsx'
import { SocialIntegration } from './components/SocialIntegration.jsx'
import TwitterIntegration from './components/TwitterIntegration.jsx'
import GitHubIntegration from './components/GitHubIntegration.jsx'
import InstagramIntegration from './components/InstagramIntegration.jsx'
import CrossPlatformMatcher from './components/CrossPlatformMatcher.jsx'
import EnhancedCrossPlatformMatcher from './components/EnhancedCrossPlatformMatcher.jsx'
import { Network, Users, BarChart3, TrendingUp, Globe } from 'lucide-react'
import './App.css'

function App() {
  const [activeTab, setActiveTab] = useState('network')
  const [networkData, setNetworkData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [stats, setStats] = useState(null)

  // Load initial network stats
  useEffect(() => {
    loadNetworkStats()
  }, [])

  const loadNetworkStats = async () => {
    try {
      const response = await fetch('/api/analysis/network-stats')
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setStats(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load network stats:', error)
    }
  }

  const loadNetworkGraph = async (centerUserId = null, depth = 2) => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (centerUserId) params.append('center_user_id', centerUserId)
      params.append('depth', depth.toString())
      
      const response = await fetch(`/api/analysis/network-graph?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setNetworkData(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load network graph:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const refreshData = () => {
    loadNetworkStats()
    if (networkData) {
      loadNetworkGraph()
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm dark:bg-slate-900/80 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                <Network className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Connection Web
                </h1>
                <p className="text-sm text-muted-foreground">Social Network Analysis Platform</p>
              </div>
            </div>
            
            {stats && (
              <div className="flex items-center space-x-6 text-sm">
                <div className="text-center">
                  <div className="font-semibold text-lg">{stats.total_users}</div>
                  <div className="text-muted-foreground">Users</div>
                </div>
                <div className="text-center">
                  <div className="font-semibold text-lg">{stats.total_connections}</div>
                  <div className="text-muted-foreground">Connections</div>
                </div>
                <div className="text-center">
                  <div className="font-semibold text-lg">{(stats.network_density * 100).toFixed(1)}%</div>
                  <div className="text-muted-foreground">Density</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-6 lg:w-fit lg:grid-cols-6">
            <TabsTrigger value="network" className="flex items-center space-x-2">
              <Globe className="h-4 w-4" />
              <span>Network</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Users</span>
            </TabsTrigger>
            <TabsTrigger value="connections" className="flex items-center space-x-2">
              <Network className="h-4 w-4" />
              <span>Connections</span>
            </TabsTrigger>
            <TabsTrigger value="social" className="flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Social</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center space-x-2">
              <BarChart3 className="h-4 w-4" />
              <span>Analytics</span>
            </TabsTrigger>
            <TabsTrigger value="influencers" className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4" />
              <span>Influencers</span>
            </TabsTrigger>
          </TabsList>

          {/* Network Visualization Tab */}
          <TabsContent value="network" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3">
                <Card className="h-[600px]">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Network Visualization
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">
                          {networkData ? `${networkData.nodes.length} nodes` : 'No data'}
                        </Badge>
                        <Button 
                          size="sm" 
                          onClick={() => loadNetworkGraph()}
                          disabled={isLoading}
                        >
                          {isLoading ? 'Loading...' : 'Load Network'}
                        </Button>
                      </div>
                    </CardTitle>
                    <CardDescription>
                      Interactive visualization of social connections and relationships
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-[500px]">
                    <NetworkGraph 
                      data={networkData} 
                      isLoading={isLoading}
                      onNodeClick={(nodeId) => loadNetworkGraph(nodeId, 2)}
                    />
                  </CardContent>
                </Card>
              </div>
              
              <div className="space-y-6">
                <NetworkStats onRefresh={refreshData} />
                <TopInfluencers limit={5} />
              </div>
            </div>
          </TabsContent>

          {/* Users Management Tab */}
          <TabsContent value="users" className="space-y-6">
            <UserManager onUserChange={refreshData} />
          </TabsContent>

          {/* Connections Management Tab */}
          <TabsContent value="connections" className="space-y-6">
            <ConnectionManager onConnectionChange={refreshData} />
          </TabsContent>

          {/* Social Integration Tab */}
          <TabsContent value="social" className="space-y-6">
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="linkedin">LinkedIn</TabsTrigger>
                <TabsTrigger value="twitter">Twitter</TabsTrigger>
                <TabsTrigger value="github">GitHub</TabsTrigger>
                <TabsTrigger value="instagram">Instagram</TabsTrigger>
                <TabsTrigger value="matching">Cross-Platform</TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview">
                <SocialIntegration userId="demo_user" onConnectionsUpdated={refreshData} />
              </TabsContent>
              
              <TabsContent value="linkedin">
                <SocialIntegration userId="demo_user" onConnectionsUpdated={refreshData} />
              </TabsContent>
              
              <TabsContent value="twitter">
                <TwitterIntegration userId="demo_user" />
              </TabsContent>
              
              <TabsContent value="github">
                <GitHubIntegration userId="demo_user" />
              </TabsContent>
              
              <TabsContent value="instagram">
                <InstagramIntegration userId="demo_user" />
              </TabsContent>
              
              <TabsContent value="matching">
                <EnhancedCrossPlatformMatcher userId="demo_user" />
              </TabsContent>
            </Tabs>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <AnalyticsDashboard />
          </TabsContent>

          {/* Top Influencers Tab */}
          <TabsContent value="influencers" className="space-y-6">
            <TopInfluencers limit={20} detailed={true} />
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white/50 dark:bg-slate-900/50 mt-16">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <div className="text-sm text-muted-foreground">
              © 2025 Connection Web. Built with React, D3.js, and Cloudflare Workers.
            </div>
            <div className="flex items-center space-x-4 text-sm text-muted-foreground">
              <span>Privacy-focused social network analysis</span>
              <Separator orientation="vertical" className="h-4" />
              <span>Open source on GitHub</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
