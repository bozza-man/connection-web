import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Progress } from '@/components/ui/progress.jsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, ScatterChart, Scatter } from 'recharts'
import { RefreshCw, TrendingUp, Users, Network, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'

export function AnalyticsDashboard() {
  const [metrics, setMetrics] = useState([])
  const [networkStats, setNetworkStats] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)

  useEffect(() => {
    loadNetworkStats()
    loadCentralityMetrics()
  }, [])

  const loadNetworkStats = async () => {
    try {
      const response = await fetch('/api/analysis/network-stats')
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setNetworkStats(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load network stats:', error)
    }
  }

  const loadCentralityMetrics = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/analysis/centrality')
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setMetrics(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load centrality metrics:', error)
      toast.error('Failed to load centrality metrics')
    } finally {
      setIsLoading(false)
    }
  }

  const recalculateMetrics = async () => {
    setIsCalculating(true)
    try {
      const response = await fetch('/api/analysis/centrality?recalculate=true')
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setMetrics(result.data)
          toast.success('Metrics recalculated successfully')
        }
      }
    } catch (error) {
      console.error('Failed to recalculate metrics:', error)
      toast.error('Failed to recalculate metrics')
    } finally {
      setIsCalculating(false)
    }
  }

  // Prepare data for charts
  const centralityData = metrics.map(metric => ({
    name: metric.user_id.slice(0, 8) + '...',
    degree: (metric.degree_centrality * 100).toFixed(1),
    betweenness: (metric.betweenness_centrality * 100).toFixed(1),
    closeness: (metric.closeness_centrality * 100).toFixed(1),
    clustering: (metric.clustering_coefficient * 100).toFixed(1)
  }))

  const distributionData = [
    {
      name: 'High Centrality (>70%)',
      count: metrics.filter(m => m.degree_centrality > 0.7).length,
      color: '#10b981'
    },
    {
      name: 'Medium Centrality (30-70%)',
      count: metrics.filter(m => m.degree_centrality >= 0.3 && m.degree_centrality <= 0.7).length,
      color: '#f59e0b'
    },
    {
      name: 'Low Centrality (<30%)',
      count: metrics.filter(m => m.degree_centrality < 0.3).length,
      color: '#ef4444'
    }
  ]

  const scatterData = metrics.map(metric => ({
    x: metric.degree_centrality * 100,
    y: metric.betweenness_centrality * 100,
    name: metric.user_id.slice(0, 8) + '...'
  }))

  const COLORS = ['#10b981', '#f59e0b', '#ef4444']

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Network Analytics</h2>
          <p className="text-muted-foreground">Comprehensive analysis of your social network</p>
        </div>
        
        <Button onClick={recalculateMetrics} disabled={isCalculating}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isCalculating ? 'animate-spin' : ''}`} />
          {isCalculating ? 'Calculating...' : 'Recalculate Metrics'}
        </Button>
      </div>

      {/* Overview Cards */}
      {networkStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{networkStats.total_users}</div>
              <p className="text-xs text-muted-foreground">
                Active network participants
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Connections</CardTitle>
              <Network className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{networkStats.total_connections}</div>
              <p className="text-xs text-muted-foreground">
                Relationships mapped
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Network Density</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(networkStats.network_density * 100).toFixed(1)}%</div>
              <Progress value={networkStats.network_density * 100} className="mt-2" />
              <p className="text-xs text-muted-foreground mt-1">
                Connection saturation
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Clustering</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {networkStats.metrics?.avg_clustering ? (networkStats.metrics.avg_clustering * 100).toFixed(1) : '0.0'}%
              </div>
              <p className="text-xs text-muted-foreground">
                Local connectivity
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {metrics.length === 0 ? (
        <Card>
          <CardContent className="p-12">
            <div className="text-center space-y-4">
              <div className="text-6xl">📊</div>
              <div>
                <h3 className="text-lg font-semibold">No Analytics Data</h3>
                <p className="text-muted-foreground">Add users and connections to see network analytics</p>
              </div>
              <Button onClick={recalculateMetrics} disabled={isCalculating}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isCalculating ? 'animate-spin' : ''}`} />
                Calculate Metrics
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="centrality" className="space-y-4">
          <TabsList>
            <TabsTrigger value="centrality">Centrality Analysis</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="correlation">Correlation</TabsTrigger>
          </TabsList>

          <TabsContent value="centrality" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Centrality Comparison Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Centrality Measures Comparison</CardTitle>
                  <CardDescription>
                    Compare different centrality measures across users
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={centralityData.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="degree" fill="#3b82f6" name="Degree" />
                      <Bar dataKey="betweenness" fill="#10b981" name="Betweenness" />
                      <Bar dataKey="closeness" fill="#f59e0b" name="Closeness" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Top Metrics */}
              <Card>
                <CardHeader>
                  <CardTitle>Top Performers</CardTitle>
                  <CardDescription>
                    Users with highest centrality scores
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {metrics
                    .sort((a, b) => b.degree_centrality - a.degree_centrality)
                    .slice(0, 5)
                    .map((metric, index) => (
                      <div key={metric.user_id} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <Badge variant="outline">#{index + 1}</Badge>
                          <span className="font-medium">{metric.user_id.slice(0, 12)}...</span>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{(metric.degree_centrality * 100).toFixed(1)}%</div>
                          <div className="text-xs text-muted-foreground">Degree Centrality</div>
                        </div>
                      </div>
                    ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Distribution Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Centrality Distribution</CardTitle>
                  <CardDescription>
                    Distribution of users by centrality levels
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={distributionData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, value }) => `${name}: ${value}`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="count"
                      >
                        {distributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Clustering Coefficient Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Clustering Coefficients</CardTitle>
                  <CardDescription>
                    Local connectivity patterns
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={centralityData.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Line 
                        type="monotone" 
                        dataKey="clustering" 
                        stroke="#8b5cf6" 
                        strokeWidth={2}
                        name="Clustering Coefficient"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="correlation" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Degree vs Betweenness Centrality</CardTitle>
                <CardDescription>
                  Correlation between different centrality measures
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <ScatterChart data={scatterData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      type="number" 
                      dataKey="x" 
                      name="Degree Centrality" 
                      unit="%" 
                      domain={[0, 100]}
                    />
                    <YAxis 
                      type="number" 
                      dataKey="y" 
                      name="Betweenness Centrality" 
                      unit="%" 
                      domain={[0, 100]}
                    />
                    <Tooltip 
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload
                          return (
                            <div className="bg-white p-3 border rounded shadow">
                              <p className="font-medium">{data.name}</p>
                              <p>Degree: {data.x.toFixed(1)}%</p>
                              <p>Betweenness: {data.y.toFixed(1)}%</p>
                            </div>
                          )
                        }
                        return null
                      }}
                    />
                    <Scatter dataKey="y" fill="#3b82f6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
