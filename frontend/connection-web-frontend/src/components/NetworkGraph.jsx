import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import { Card, CardContent } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Slider } from '@/components/ui/slider.jsx'
import { ZoomIn, ZoomOut, RotateCcw, Play, Pause } from 'lucide-react'

export function NetworkGraph({ data, isLoading, onNodeClick }) {
  const svgRef = useRef()
  const simulationRef = useRef()
  const [selectedNode, setSelectedNode] = useState(null)
  const [isSimulationRunning, setIsSimulationRunning] = useState(true)
  const [linkDistance, setLinkDistance] = useState([100])
  const [chargeStrength, setChargeStrength] = useState([-300])

  useEffect(() => {
    if (!data || !data.nodes || !data.edges) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const width = 800
    const height = 500
    const margin = { top: 20, right: 20, bottom: 20, left: 20 }

    // Set up SVG
    svg
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', [0, 0, width, height])
      .style('max-width', '100%')
      .style('height', 'auto')

    // Create zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        container.attr('transform', event.transform)
      })

    svg.call(zoom)

    // Create container for zoomable content
    const container = svg.append('g')

    // Create simulation
    const simulation = d3.forceSimulation(data.nodes)
      .force('link', d3.forceLink(data.edges).id(d => d.id).distance(linkDistance[0]))
      .force('charge', d3.forceManyBody().strength(chargeStrength[0]))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30))

    simulationRef.current = simulation

    // Create links
    const link = container.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(data.edges)
      .join('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', d => Math.sqrt(d.strength) * 2)

    // Create nodes
    const node = container.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(data.nodes)
      .join('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended))

    // Add circles to nodes
    node.append('circle')
      .attr('r', d => {
        const degree = d.metrics?.degree_centrality || 0
        return 8 + degree * 20
      })
      .attr('fill', d => {
        const platforms = {
          'facebook': '#1877f2',
          'twitter': '#1da1f2',
          'linkedin': '#0077b5',
          'instagram': '#e4405f',
          'default': '#6366f1'
        }
        return platforms[d.platform] || platforms.default
      })
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)

    // Add labels to nodes
    node.append('text')
      .text(d => d.name)
      .attr('x', 0)
      .attr('y', -20)
      .attr('text-anchor', 'middle')
      .attr('font-size', '12px')
      .attr('font-weight', 'bold')
      .attr('fill', '#374151')

    // Add platform badges
    node.append('text')
      .text(d => d.platform)
      .attr('x', 0)
      .attr('y', 25)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#6b7280')

    // Node interactions
    node
      .on('click', (event, d) => {
        event.stopPropagation()
        setSelectedNode(d)
        if (onNodeClick) {
          onNodeClick(d.id)
        }
      })
      .on('mouseover', (event, d) => {
        // Highlight connected nodes
        const connectedNodes = new Set()
        data.edges.forEach(edge => {
          if (edge.source.id === d.id) connectedNodes.add(edge.target.id)
          if (edge.target.id === d.id) connectedNodes.add(edge.source.id)
        })

        node.style('opacity', n => n.id === d.id || connectedNodes.has(n.id) ? 1 : 0.3)
        link.style('opacity', l => l.source.id === d.id || l.target.id === d.id ? 1 : 0.1)
      })
      .on('mouseout', () => {
        node.style('opacity', 1)
        link.style('opacity', 0.6)
      })

    // Update positions on simulation tick
    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y)

      node.attr('transform', d => `translate(${d.x},${d.y})`)
    })

    // Drag functions
    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart()
      d.fx = d.x
      d.fy = d.y
    }

    function dragged(event, d) {
      d.fx = event.x
      d.fy = event.y
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0)
      d.fx = null
      d.fy = null
    }

    // Store zoom functions for external controls
    svg.zoomIn = () => {
      svg.transition().call(zoom.scaleBy, 1.5)
    }

    svg.zoomOut = () => {
      svg.transition().call(zoom.scaleBy, 1 / 1.5)
    }

    svg.resetZoom = () => {
      svg.transition().call(zoom.transform, d3.zoomIdentity)
    }

    return () => {
      simulation.stop()
    }
  }, [data, linkDistance, chargeStrength])

  // Update simulation forces when controls change
  useEffect(() => {
    if (simulationRef.current) {
      simulationRef.current
        .force('link').distance(linkDistance[0])
        .force('charge').strength(chargeStrength[0])
        .alpha(0.3)
        .restart()
    }
  }, [linkDistance, chargeStrength])

  const toggleSimulation = () => {
    if (simulationRef.current) {
      if (isSimulationRunning) {
        simulationRef.current.stop()
      } else {
        simulationRef.current.alpha(0.3).restart()
      }
      setIsSimulationRunning(!isSimulationRunning)
    }
  }

  const handleZoomIn = () => {
    if (svgRef.current?.zoomIn) svgRef.current.zoomIn()
  }

  const handleZoomOut = () => {
    if (svgRef.current?.zoomOut) svgRef.current.zoomOut()
  }

  const handleResetZoom = () => {
    if (svgRef.current?.resetZoom) svgRef.current.resetZoom()
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-muted-foreground">Loading network data...</p>
        </div>
      </div>
    )
  }

  if (!data || !data.nodes || data.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <div className="text-6xl">🌐</div>
          <div>
            <h3 className="text-lg font-semibold">No Network Data</h3>
            <p className="text-muted-foreground">Add some users and connections to see the network visualization</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative h-full">
      {/* Controls */}
      <div className="absolute top-4 left-4 z-10 space-y-2">
        <div className="flex items-center space-x-2 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg p-2">
          <Button size="sm" variant="outline" onClick={handleZoomIn}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={handleZoomOut}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={handleResetZoom}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={toggleSimulation}>
            {isSimulationRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
        </div>

        <Card className="w-64 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
          <CardContent className="p-4 space-y-4">
            <div>
              <label className="text-sm font-medium">Link Distance: {linkDistance[0]}</label>
              <Slider
                value={linkDistance}
                onValueChange={setLinkDistance}
                max={200}
                min={20}
                step={10}
                className="mt-2"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Charge Strength: {Math.abs(chargeStrength[0])}</label>
              <Slider
                value={[Math.abs(chargeStrength[0])]}
                onValueChange={(value) => setChargeStrength([-value[0]])}
                max={1000}
                min={100}
                step={50}
                className="mt-2"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Selected Node Info */}
      {selectedNode && (
        <div className="absolute top-4 right-4 z-10">
          <Card className="w-64 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
            <CardContent className="p-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold">{selectedNode.name}</h4>
                  <Badge variant="outline">{selectedNode.platform}</Badge>
                </div>
                {selectedNode.metrics && (
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Degree Centrality:</span>
                      <span>{(selectedNode.metrics.degree_centrality * 100).toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Betweenness:</span>
                      <span>{(selectedNode.metrics.betweenness_centrality * 100).toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Closeness:</span>
                      <span>{(selectedNode.metrics.closeness_centrality * 100).toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Clustering:</span>
                      <span>{(selectedNode.metrics.clustering_coefficient * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* SVG Container */}
      <div className="w-full h-full overflow-hidden rounded-lg border bg-white dark:bg-slate-900">
        <svg ref={svgRef} className="w-full h-full" />
      </div>

      {/* Network Stats */}
      <div className="absolute bottom-4 left-4 z-10">
        <div className="flex items-center space-x-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg p-3 text-sm">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span>{data.nodes.length} nodes</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-1 bg-gray-400"></div>
            <span>{data.edges.length} edges</span>
          </div>
          <div className="flex items-center space-x-2">
            <span>Density: {(data.metrics.density * 100).toFixed(1)}%</span>
          </div>
        </div>
      </div>
    </div>
  )
}
