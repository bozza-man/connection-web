// Graph data structures and algorithms for social network analysis

export interface GraphEdge {
  from: string;
  to: string;
  weight: number;
}

export class Graph {
  private adjacencyList: Map<string, Map<string, number>> = new Map();
  private nodes: Set<string> = new Set();

  addNode(nodeId: string): void {
    this.nodes.add(nodeId);
    if (!this.adjacencyList.has(nodeId)) {
      this.adjacencyList.set(nodeId, new Map());
    }
  }

  addEdge(from: string, to: string, weight: number = 1): void {
    this.addNode(from);
    this.addNode(to);
    
    // Add undirected edge (social connections are typically bidirectional)
    this.adjacencyList.get(from)!.set(to, weight);
    this.adjacencyList.get(to)!.set(from, weight);
  }

  getNeighbors(nodeId: string): string[] {
    const neighbors = this.adjacencyList.get(nodeId);
    return neighbors ? Array.from(neighbors.keys()) : [];
  }

  getEdgeWeight(from: string, to: string): number {
    const neighbors = this.adjacencyList.get(from);
    return neighbors?.get(to) || 0;
  }

  hasNode(nodeId: string): boolean {
    return this.nodes.has(nodeId);
  }

  hasEdge(from: string, to: string): boolean {
    const neighbors = this.adjacencyList.get(from);
    return neighbors ? neighbors.has(to) : false;
  }

  get nodeCount(): number {
    return this.nodes.size;
  }

  get edgeCount(): number {
    let count = 0;
    for (const neighbors of this.adjacencyList.values()) {
      count += neighbors.size;
    }
    return count / 2; // Divide by 2 for undirected graph
  }

  getAllNodes(): string[] {
    return Array.from(this.nodes);
  }

  getAllEdges(): GraphEdge[] {
    const edges: GraphEdge[] = [];
    const visited = new Set<string>();
    
    for (const [from, neighbors] of this.adjacencyList) {
      for (const [to, weight] of neighbors) {
        const edgeKey = [from, to].sort().join('-');
        if (!visited.has(edgeKey)) {
          edges.push({ from, to, weight });
          visited.add(edgeKey);
        }
      }
    }
    
    return edges;
  }
}

// Build graph from database connections
export function buildGraphFromConnections(connections: any[]): Graph {
  const graph = new Graph();
  
  for (const conn of connections) {
    graph.addEdge(conn.from_user_id, conn.to_user_id, conn.strength || 1);
  }
  
  return graph;
}

// Degree Centrality: Number of direct connections
export function calculateDegreeCentrality(graph: Graph, nodeId: string): number {
  if (!graph.hasNode(nodeId)) return 0;
  
  const degree = graph.getNeighbors(nodeId).length;
  const maxPossibleDegree = graph.nodeCount - 1;
  
  return maxPossibleDegree > 0 ? degree / maxPossibleDegree : 0;
}

// Breadth-First Search for shortest paths
function bfsShortestPaths(graph: Graph, startNode: string): Map<string, number> {
  const distances = new Map<string, number>();
  const queue: string[] = [startNode];
  
  distances.set(startNode, 0);
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentDistance = distances.get(current)!;
    
    for (const neighbor of graph.getNeighbors(current)) {
      if (!distances.has(neighbor)) {
        distances.set(neighbor, currentDistance + 1);
        queue.push(neighbor);
      }
    }
  }
  
  return distances;
}

// Closeness Centrality: Average shortest path length to all other nodes
export function calculateClosenessCentrality(graph: Graph, nodeId: string): number {
  if (!graph.hasNode(nodeId)) return 0;
  
  const distances = bfsShortestPaths(graph, nodeId);
  const reachableNodes = distances.size - 1; // Exclude the node itself
  
  if (reachableNodes === 0) return 0;
  
  let totalDistance = 0;
  for (const [node, distance] of distances) {
    if (node !== nodeId) {
      totalDistance += distance;
    }
  }
  
  const averageDistance = totalDistance / reachableNodes;
  return averageDistance > 0 ? 1 / averageDistance : 0;
}

// Betweenness Centrality: Proportion of shortest paths passing through the node
export function calculateBetweennessCentrality(graph: Graph, nodeId: string): number {
  if (!graph.hasNode(nodeId)) return 0;
  
  const nodes = graph.getAllNodes();
  let betweenness = 0;
  let totalPairs = 0;
  
  // For each pair of nodes (excluding the target node)
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const source = nodes[i];
      const target = nodes[j];
      
      if (source === nodeId || target === nodeId) continue;
      
      const pathsThrough = countShortestPathsThrough(graph, source, target, nodeId);
      const totalPaths = countShortestPaths(graph, source, target);
      
      if (totalPaths > 0) {
        betweenness += pathsThrough / totalPaths;
      }
      totalPairs++;
    }
  }
  
  return totalPairs > 0 ? betweenness / totalPairs : 0;
}

// Count shortest paths between two nodes
function countShortestPaths(graph: Graph, source: string, target: string): number {
  const distances = new Map<string, number>();
  const pathCounts = new Map<string, number>();
  const queue: string[] = [source];
  
  distances.set(source, 0);
  pathCounts.set(source, 1);
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentDistance = distances.get(current)!;
    
    for (const neighbor of graph.getNeighbors(current)) {
      const newDistance = currentDistance + 1;
      
      if (!distances.has(neighbor)) {
        distances.set(neighbor, newDistance);
        pathCounts.set(neighbor, pathCounts.get(current)!);
        queue.push(neighbor);
      } else if (distances.get(neighbor) === newDistance) {
        pathCounts.set(neighbor, pathCounts.get(neighbor)! + pathCounts.get(current)!);
      }
    }
  }
  
  return pathCounts.get(target) || 0;
}

// Count shortest paths that go through a specific node
function countShortestPathsThrough(graph: Graph, source: string, target: string, through: string): number {
  // Create a temporary graph without the 'through' node
  const tempGraph = new Graph();
  
  for (const node of graph.getAllNodes()) {
    if (node !== through) {
      tempGraph.addNode(node);
    }
  }
  
  for (const edge of graph.getAllEdges()) {
    if (edge.from !== through && edge.to !== through) {
      tempGraph.addEdge(edge.from, edge.to, edge.weight);
    }
  }
  
  const pathsWithout = countShortestPaths(tempGraph, source, target);
  const pathsTotal = countShortestPaths(graph, source, target);
  
  return Math.max(0, pathsTotal - pathsWithout);
}

// Clustering Coefficient: Measure of how connected a node's neighbors are
export function calculateClusteringCoefficient(graph: Graph, nodeId: string): number {
  if (!graph.hasNode(nodeId)) return 0;
  
  const neighbors = graph.getNeighbors(nodeId);
  const k = neighbors.length;
  
  if (k < 2) return 0; // Need at least 2 neighbors to form triangles
  
  let triangles = 0;
  
  // Count triangles: connections between neighbors
  for (let i = 0; i < neighbors.length; i++) {
    for (let j = i + 1; j < neighbors.length; j++) {
      if (graph.hasEdge(neighbors[i], neighbors[j])) {
        triangles++;
      }
    }
  }
  
  const maxPossibleTriangles = (k * (k - 1)) / 2;
  return maxPossibleTriangles > 0 ? triangles / maxPossibleTriangles : 0;
}

// PageRank algorithm (simplified version of eigenvector centrality)
export function calculatePageRank(graph: Graph, dampingFactor: number = 0.85, iterations: number = 100): Map<string, number> {
  const nodes = graph.getAllNodes();
  const nodeCount = nodes.length;
  
  if (nodeCount === 0) return new Map();
  
  // Initialize PageRank values
  const pageRank = new Map<string, number>();
  const newPageRank = new Map<string, number>();
  
  for (const node of nodes) {
    pageRank.set(node, 1 / nodeCount);
  }
  
  // Iterate to convergence
  for (let iter = 0; iter < iterations; iter++) {
    // Calculate new PageRank values
    for (const node of nodes) {
      let sum = 0;
      
      // Sum contributions from all nodes that link to this node
      for (const otherNode of nodes) {
        if (graph.hasEdge(otherNode, node)) {
          const outDegree = graph.getNeighbors(otherNode).length;
          if (outDegree > 0) {
            sum += pageRank.get(otherNode)! / outDegree;
          }
        }
      }
      
      newPageRank.set(node, (1 - dampingFactor) / nodeCount + dampingFactor * sum);
    }
    
    // Update PageRank values
    for (const node of nodes) {
      pageRank.set(node, newPageRank.get(node)!);
    }
  }
  
  return pageRank;
}

// Find connected components in the graph
export function findConnectedComponents(graph: Graph): string[][] {
  const visited = new Set<string>();
  const components: string[][] = [];
  
  for (const node of graph.getAllNodes()) {
    if (!visited.has(node)) {
      const component = dfsComponent(graph, node, visited);
      components.push(component);
    }
  }
  
  return components;
}

// DFS to find all nodes in a connected component
function dfsComponent(graph: Graph, startNode: string, visited: Set<string>): string[] {
  const component: string[] = [];
  const stack: string[] = [startNode];
  
  while (stack.length > 0) {
    const current = stack.pop()!;
    
    if (!visited.has(current)) {
      visited.add(current);
      component.push(current);
      
      for (const neighbor of graph.getNeighbors(current)) {
        if (!visited.has(neighbor)) {
          stack.push(neighbor);
        }
      }
    }
  }
  
  return component;
}

// Calculate network density
export function calculateNetworkDensity(graph: Graph): number {
  const nodeCount = graph.nodeCount;
  const edgeCount = graph.edgeCount;
  
  if (nodeCount < 2) return 0;
  
  const maxPossibleEdges = (nodeCount * (nodeCount - 1)) / 2;
  return edgeCount / maxPossibleEdges;
}

// Find shortest path between two nodes
export function findShortestPath(graph: Graph, source: string, target: string): string[] {
  if (!graph.hasNode(source) || !graph.hasNode(target)) return [];
  
  const distances = new Map<string, number>();
  const previous = new Map<string, string>();
  const queue: string[] = [source];
  
  distances.set(source, 0);
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    
    if (current === target) break;
    
    const currentDistance = distances.get(current)!;
    
    for (const neighbor of graph.getNeighbors(current)) {
      if (!distances.has(neighbor)) {
        distances.set(neighbor, currentDistance + 1);
        previous.set(neighbor, current);
        queue.push(neighbor);
      }
    }
  }
  
  // Reconstruct path
  if (!distances.has(target)) return []; // No path found
  
  const path: string[] = [];
  let current = target;
  
  while (current !== undefined) {
    path.unshift(current);
    current = previous.get(current)!;
  }
  
  return path;
}
