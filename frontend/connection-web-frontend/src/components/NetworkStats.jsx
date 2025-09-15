import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Progress } from '@/components/ui/progress.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { RefreshCw, Users, Network, BarChart3, TrendingUp, Activity } from 'lucide-react'

export function NetworkStats({ onRefresh }) {
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    setIsLoading(true)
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
    } finally {
      setIsLoading(false)
    }
  }

  const handleRefresh = () => {
    loadStats()
    if (onRefresh) onRefresh()
  }

  const getNetworkHealth = () => {
    if (!stats) return { score: 0, label: 'Unknown', color: 'gray' }
    
    const density = stats.network_density
    const avgClustering = stats.metrics?.avg_clustering || 0
    const userCount = stats.total_users
    
    // Calculate health score based on multiple factors
    let score = 0
    
    // Density contribution (0-40 points)
    if (density > 0.7) score += 40
    else if (density > 0.4) score += 30
    else if (density > 0.2) score += 20
    else if (density > 0.1) score += 10
    
    // Clustering contribution (0-30 points)
    if (avgClustering > 0.6) score += 30
    else if (avgClustering > 0.4) score += 20
    else if (avgClustering > 0.2) score += 10
    
    // Size contribution (0-30 points)
    if (userCount > 50) score += 30
    else if (userCount > 20) score += 20
    else if (userCount > 10) score += 15
    else if (userCount > 5) score += 10
    else if (userCount > 2) score += 5
    
    if (score >= 80) return { score, label: 'Excellent', color: 'green' }
    if (score >= 60) return { score, label: 'Good', color: 'blue' }
    if (score >= 40) return { score, label: 'Fair', color: 'yellow' }
    if (score >= 20) return { score, label: 'Poor', color: 'orange' }
    return { score, label: 'Very Poor', color: 'red' }
  }

  const getHealthColor = (color) => {
    const colors = {
      green: 'text-green-600 bg-green-100',
      blue: 'text-blue-600 bg-blue-100',
      yellow: 'text-yellow-600 bg-yellow-100',
      orange: 'text-orange-600 bg-orange-100',
      red: 'text-red-600 bg-red-100',
      gray: 'text-gray-600 bg-gray-100'
    }
    return colors[color] || colors.gray
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>Network Statistics</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-2 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!stats) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>Network Statistics</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <div className="text-2xl mb-2">📊</div>
            <p className="text-sm text-muted-foreground">No data available</p>
            <Button variant="outline" size="sm" onClick={handleRefresh} className="mt-2">
              <RefreshCw className="h-4 w-4 mr-2" />
              Load Stats
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  const health = getNetworkHealth()

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>Network Statistics</span>
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <CardDescription>Real-time network metrics and health</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Network Health */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Network Health</span>
            <Badge className={getHealthColor(health.color)}>
              {health.label}
            </Badge>
          </div>
          <Progress value={health.score} className="h-2" />
          <p className="text-xs text-muted-foreground mt-1">
            Score: {health.score}/100
          </p>
        </div>

        {/* Key Metrics */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-blue-500" />
              <span className="text-sm">Users</span>
            </div>
            <span className="font-semibold">{stats.total_users}</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Network className="h-4 w-4 text-green-500" />
              <span className="text-sm">Connections</span>
            </div>
            <span className="font-semibold">{stats.total_connections}</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center space-x-2">
                <BarChart3 className="h-4 w-4 text-purple-500" />
                <span className="text-sm">Density</span>
              </div>
              <span className="font-semibold">{(stats.network_density * 100).toFixed(1)}%</span>
            </div>
            <Progress value={stats.network_density * 100} className="h-1" />
          </div>

          {stats.metrics?.avg_clustering !== undefined && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center space-x-2">
                  <TrendingUp className="h-4 w-4 text-orange-500" />
                  <span className="text-sm">Avg Clustering</span>
                </div>
                <span className="font-semibold">
                  {(stats.metrics.avg_clustering * 100).toFixed(1)}%
                </span>
              </div>
              <Progress value={stats.metrics.avg_clustering * 100} className="h-1" />
            </div>
          )}
        </div>

        {/* Advanced Metrics */}
        {stats.metrics && (
          <div className="pt-3 border-t">
            <h4 className="text-sm font-medium mb-2">Advanced Metrics</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="text-center p-2 bg-gray-50 rounded">
                <div className="font-semibold">
                  {stats.metrics.max_degree ? (stats.metrics.max_degree * 100).toFixed(1) : '0.0'}%
                </div>
                <div className="text-muted-foreground">Max Degree</div>
              </div>
              <div className="text-center p-2 bg-gray-50 rounded">
                <div className="font-semibold">
                  {stats.metrics.max_betweenness ? (stats.metrics.max_betweenness * 100).toFixed(1) : '0.0'}%
                </div>
                <div className="text-muted-foreground">Max Between</div>
              </div>
              <div className="text-center p-2 bg-gray-50 rounded">
                <div className="font-semibold">
                  {stats.metrics.max_closeness ? (stats.metrics.max_closeness * 100).toFixed(1) : '0.0'}%
                </div>
                <div className="text-muted-foreground">Max Close</div>
              </div>
              <div className="text-center p-2 bg-gray-50 rounded">
                <div className="font-semibold">
                  {stats.metrics.avg_degree ? (stats.metrics.avg_degree * 100).toFixed(1) : '0.0'}%
                </div>
                <div className="text-muted-foreground">Avg Degree</div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Insights */}
        <div className="pt-3 border-t">
          <h4 className="text-sm font-medium mb-2">Quick Insights</h4>
          <div className="space-y-1 text-xs text-muted-foreground">
            {stats.total_users === 0 && (
              <p>• Add users to start building your network</p>
            )}
            {stats.total_users > 0 && stats.total_connections === 0 && (
              <p>• Create connections between users to see network patterns</p>
            )}
            {stats.network_density < 0.1 && stats.total_users > 5 && (
              <p>• Network is sparse - consider adding more connections</p>
            )}
            {stats.network_density > 0.7 && (
              <p>• Highly connected network - great for information flow</p>
            )}
            {stats.total_users > 10 && stats.network_density > 0.3 && (
              <p>• Well-balanced network with good connectivity</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
