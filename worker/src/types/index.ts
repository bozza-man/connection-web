// User types
export interface User {
  id: string;
  name: string;
  profile_url?: string;
  platform: string;
  created_at: string;
}

export interface CreateUserRequest {
  name: string;
  profile_url?: string;
  platform: string;
}

// Connection types
export interface Connection {
  id: string;
  from_user_id: string;
  to_user_id: string;
  relationship_type: string;
  strength: number;
  created_at: string;
}

export interface CreateConnectionRequest {
  from_user_id: string;
  to_user_id: string;
  relationship_type?: string;
  strength?: number;
}

// Network analysis types
export interface NetworkMetrics {
  user_id: string;
  degree_centrality: number;
  betweenness_centrality: number;
  closeness_centrality: number;
  clustering_coefficient: number;
  updated_at: string;
}

export interface GraphNode {
  id: string;
  name: string;
  platform: string;
  metrics?: NetworkMetrics;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship_type: string;
  strength: number;
}

export interface NetworkGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metrics: {
    total_nodes: number;
    total_edges: number;
    density: number;
    average_clustering: number;
  };
}

// API response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

// Database environment
export interface Env {
  DB: D1Database;
  SENTRY_DSN?: string;
  ENVIRONMENT?: string;
}
