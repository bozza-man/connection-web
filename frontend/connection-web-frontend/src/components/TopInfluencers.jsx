import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Avatar, AvatarFallback } from '@/components/ui/avatar.jsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx'
import { Progress } from '@/components/ui/progress.jsx'
import { Crown, TrendingUp, Users, Network, RefreshCw } from 'lucide-react'

export function TopInfluencers({ limit = 10, detailed = false }) {
  const [influencers, setInfluencers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [metric, setMetric] = useState('degree_centrality')

  const metrics = [
    { value: 'degree_centrality', label: 'Degree Centrality', icon: Users, description: 'Most connected users' },
    { value: 'betweenness_centrality', label: 'Betweenness Centrality', icon: Network, description: 'Key bridges in network' },
    { value: 'closeness_centrality', label: 'Closeness Centrality', icon: TrendingUp, description: 'Fastest information spreaders' }
  ]

  useEffect(() => {
    loadInfluencers()
  }, [metric, limit])

  const loadInfluencers = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({
        metric,
        limit: limit.toString()
      })

      const response = await fetch(`/api/analysis/top-influencers?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setInfluencers(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load influencers:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getInitials = (name) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }

  const getPlatformColor = (platform) => {
    const colors = {
      facebook: 'bg-blue-100 text-blue-800',
      twitter: 'bg-sky-100 text-sky-800',
      linkedin: 'bg-blue-100 text-blue-800',
      instagram: 'bg-pink-100 text-pink-800',
      tiktok: 'bg-gray-100 text-gray-800',
      youtube: 'bg-red-100 text-red-800',
      other: 'bg-gray-100 text-gray-800'
    }
    return colors[platform] || colors.other
  }

  const getMetricValue = (influencer) => {
    return influencer[metric] || 0
  }

  const getMetricIcon = () => {
    const metricData = metrics.find(m => m.value === metric)
    return metricData ? metricData.icon : TrendingUp
  }

  const getMetricLabel = () => {
    const metricData = metrics.find(m => m.value === metric)
    return metricData ? metricData.label : 'Centrality'
  }

  const getMetricDescription = () => {
    const metricData = metrics.find(m => m.value === metric)
    return metricData ? metricData.description : 'Network influence measure'
  }

  const getRankIcon = (rank) => {
    if (rank === 1) return '🥇'
    if (rank === 2) return '🥈'
    if (rank === 3) return '🥉'
    return `#${rank}`
  }

  const MetricIcon = getMetricIcon()

  if (detailed) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold flex items-center space-x-2">
              <Crown className="h-6 w-6 text-yellow-500" />
              <span>Top Influencers</span>
            </h2>
            <p className="text-muted-foreground">{getMetricDescription()}</p>
          </div>
          
          <div className="flex items-center space-x-2">
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {metrics.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={loadInfluencers} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Influencers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : influencers.length === 0 ? (
            <div className="col-span-full">
              <Card>
                <CardContent className="p-12">
                  <div className="text-center space-y-4">
                    <div className="text-6xl">👑</div>
                    <div>
                      <h3 className="text-lg font-semibold">No Influencers Found</h3>
                      <p className="text-muted-foreground">Add users and connections to identify influencers</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            influencers.map((influencer, index) => (
              <Card key={influencer.user_id} className={`${index < 3 ? 'ring-2 ring-yellow-200' : ''}`}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-2xl">{getRankIcon(index + 1)}</div>
                    <Badge className={getPlatformColor(influencer.platform)}>
                      {influencer.platform}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center space-x-3 mb-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback>{getInitials(influencer.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <h3 className="font-semibold">{influencer.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {influencer.user_id.slice(0, 12)}...
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium">{getMetricLabel()}</span>
                        <span className="text-sm font-bold">
                          {(getMetricValue(influencer) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <Progress value={getMetricValue(influencer) * 100} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="text-center">
                        <div className="font-semibold">
                          {(influencer.degree_centrality * 100).toFixed(0)}%
                        </div>
                        <div className="text-muted-foreground">Degree</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold">
                          {(influencer.betweenness_centrality * 100).toFixed(0)}%
                        </div>
                        <div className="text-muted-foreground">Between</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold">
                          {(influencer.closeness_centrality * 100).toFixed(0)}%
                        </div>
                        <div className="text-muted-foreground">Close</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    )
  }

  // Compact version for sidebar
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center space-x-2">
          <MetricIcon className="h-5 w-5" />
          <span>Top Influencers</span>
        </CardTitle>
        <CardDescription>{getMetricDescription()}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Select value={metric} onValueChange={setMetric}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {metrics.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: limit }).map((_, i) => (
              <div key={i} className="flex items-center space-x-3 animate-pulse">
                <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-1">
                  <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-2 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : influencers.length === 0 ? (
          <div className="text-center py-4">
            <div className="text-2xl mb-2">👑</div>
            <p className="text-sm text-muted-foreground">No data available</p>
          </div>
        ) : (
          <div className="space-y-3">
            {influencers.map((influencer, index) => (
              <div key={influencer.user_id} className="flex items-center space-x-3">
                <div className="flex-shrink-0 w-6 text-center text-sm font-medium">
                  {index < 3 ? getRankIcon(index + 1) : `#${index + 1}`}
                </div>
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs">
                    {getInitials(influencer.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{influencer.name}</p>
                  <div className="flex items-center space-x-2">
                    <Badge variant="outline" className="text-xs">
                      {influencer.platform}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {(getMetricValue(influencer) * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
