import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { NetworkMetrics, NetworkGraph, Env } from '../types';
import { 
  calculateDegreeCentrality,
  calculateBetweennessCentrality,
  calculateClosenessCentrality,
  calculateClusteringCoefficient,
  buildGraphFromConnections
} from '../lib/graph-algorithms';

export const analysisRouter = new Hono<{ Bindings: Env }>();

// Validation schemas
const analysisSchema = z.object({
  user_ids: z.array(z.string()).optional(),
  recalculate: z.string().transform(Boolean).default('false'),
});

const networkGraphSchema = z.object({
  center_user_id: z.string().optional(),
  depth: z.string().transform(Number).default('2'),
  min_strength: z.string().transform(Number).default('1'),
});

// GET /api/analysis/centrality - Calculate centrality measures
analysisRouter.get('/centrality', zValidator('query', analysisSchema), async (c) => {
  try {
    const { user_ids, recalculate } = c.req.valid('query');

    // Get all connections to build the graph
    const connectionsResult = await c.env.DB.prepare(`
      SELECT from_user_id, to_user_id, strength FROM connections
    `).all();

    const connections = connectionsResult.results as any[];
    
    // Get all users
    let usersQuery = 'SELECT id, name FROM users';
    const params: any[] = [];
    
    if (user_ids && user_ids.length > 0) {
      usersQuery += ` WHERE id IN (${user_ids.map(() => '?').join(',')})`;
      params.push(...user_ids);
    }

    const usersResult = await c.env.DB.prepare(usersQuery).bind(...params).all();
    const users = usersResult.results as any[];

    // Build graph
    const graph = buildGraphFromConnections(connections);
    
    // Calculate metrics for each user
    const metrics: NetworkMetrics[] = [];
    const now = new Date().toISOString();

    for (const user of users) {
      const userId = user.id;
      
      // Check if we need to recalculate or if metrics don't exist
      let existingMetrics = null;
      if (!recalculate) {
        existingMetrics = await c.env.DB.prepare(
          'SELECT * FROM network_metrics WHERE user_id = ?'
        ).bind(userId).first();
      }

      if (existingMetrics && !recalculate) {
        metrics.push(existingMetrics as NetworkMetrics);
      } else {
        // Calculate new metrics
        const degreeCentrality = calculateDegreeCentrality(graph, userId);
        const betweennessCentrality = calculateBetweennessCentrality(graph, userId);
        const closenessCentrality = calculateClosenessCentrality(graph, userId);
        const clusteringCoefficient = calculateClusteringCoefficient(graph, userId);

        const userMetrics: NetworkMetrics = {
          user_id: userId,
          degree_centrality: degreeCentrality,
          betweenness_centrality: betweennessCentrality,
          closeness_centrality: closenessCentrality,
          clustering_coefficient: clusteringCoefficient,
          updated_at: now,
        };

        // Store in database
        await c.env.DB.prepare(`
          INSERT OR REPLACE INTO network_metrics 
          (user_id, degree_centrality, betweenness_centrality, closeness_centrality, clustering_coefficient, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(
          userMetrics.user_id,
          userMetrics.degree_centrality,
          userMetrics.betweenness_centrality,
          userMetrics.closeness_centrality,
          userMetrics.clustering_coefficient,
          userMetrics.updated_at
        ).run();

        metrics.push(userMetrics);
      }
    }

    return c.json({ success: true, data: metrics });
  } catch (error) {
    console.error('Error calculating centrality:', error);
    return c.json({ success: false, error: 'Failed to calculate centrality' }, 500);
  }
});

// GET /api/analysis/network-graph - Get network graph data
analysisRouter.get('/network-graph', zValidator('query', networkGraphSchema), async (c) => {
  try {
    const { center_user_id, depth, min_strength } = c.req.valid('query');

    let connectionsQuery = `
      SELECT 
        c.from_user_id,
        c.to_user_id,
        c.relationship_type,
        c.strength,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.strength >= ?
    `;
    
    const params: any[] = [min_strength];

    if (center_user_id) {
      // Use recursive CTE to get network within specified depth
      connectionsQuery = `
        WITH RECURSIVE network_traverse(user_id, level) AS (
          SELECT ?, 0
          UNION ALL
          SELECT 
            CASE 
              WHEN c.from_user_id = nt.user_id THEN c.to_user_id
              ELSE c.from_user_id
            END,
            nt.level + 1
          FROM connections c
          JOIN network_traverse nt ON (c.from_user_id = nt.user_id OR c.to_user_id = nt.user_id)
          WHERE nt.level < ? AND c.strength >= ?
        )
        SELECT DISTINCT
          c.from_user_id,
          c.to_user_id,
          c.relationship_type,
          c.strength,
          u1.name as from_user_name,
          u1.platform as from_user_platform,
          u2.name as to_user_name,
          u2.platform as to_user_platform
        FROM connections c
        JOIN users u1 ON c.from_user_id = u1.id
        JOIN users u2 ON c.to_user_id = u2.id
        WHERE (c.from_user_id IN (SELECT user_id FROM network_traverse)
           OR c.to_user_id IN (SELECT user_id FROM network_traverse))
          AND c.strength >= ?
      `;
      params.unshift(center_user_id, depth);
      params.push(min_strength);
    }

    const connectionsResult = await c.env.DB.prepare(connectionsQuery).bind(...params).all();
    const connections = connectionsResult.results as any[];

    // Extract unique users from connections
    const userMap = new Map();
    connections.forEach((conn: any) => {
      if (!userMap.has(conn.from_user_id)) {
        userMap.set(conn.from_user_id, {
          id: conn.from_user_id,
          name: conn.from_user_name,
          platform: conn.from_user_platform,
        });
      }
      if (!userMap.has(conn.to_user_id)) {
        userMap.set(conn.to_user_id, {
          id: conn.to_user_id,
          name: conn.to_user_name,
          platform: conn.to_user_platform,
        });
      }
    });

    const nodes = Array.from(userMap.values());

    // Get metrics for these users
    if (nodes.length > 0) {
      const userIds = nodes.map(n => n.id);
      const metricsQuery = `
        SELECT * FROM network_metrics 
        WHERE user_id IN (${userIds.map(() => '?').join(',')})
      `;
      
      const metricsResult = await c.env.DB.prepare(metricsQuery).bind(...userIds).all();
      const metricsMap = new Map();
      (metricsResult.results as any[]).forEach(metric => {
        metricsMap.set(metric.user_id, metric);
      });

      // Add metrics to nodes
      nodes.forEach(node => {
        const metrics = metricsMap.get(node.id);
        if (metrics) {
          node.metrics = metrics;
        }
      });
    }

    // Format edges
    const edges = connections.map((conn: any) => ({
      source: conn.from_user_id,
      target: conn.to_user_id,
      relationship_type: conn.relationship_type,
      strength: conn.strength,
    }));

    // Calculate network-level metrics
    const totalNodes = nodes.length;
    const totalEdges = edges.length;
    const maxPossibleEdges = totalNodes * (totalNodes - 1) / 2;
    const density = maxPossibleEdges > 0 ? totalEdges / maxPossibleEdges : 0;
    
    const averageClustering = nodes.reduce((sum, node) => {
      return sum + (node.metrics?.clustering_coefficient || 0);
    }, 0) / (totalNodes || 1);

    const networkGraph: NetworkGraph = {
      nodes,
      edges,
      metrics: {
        total_nodes: totalNodes,
        total_edges: totalEdges,
        density,
        average_clustering: averageClustering,
      },
    };

    return c.json({ success: true, data: networkGraph });
  } catch (error) {
    console.error('Error generating network graph:', error);
    return c.json({ success: false, error: 'Failed to generate network graph' }, 500);
  }
});

// GET /api/analysis/top-influencers - Get top influencers by centrality
analysisRouter.get('/top-influencers', async (c) => {
  try {
    const limit = parseInt(c.req.query('limit') || '10');
    const metric = c.req.query('metric') || 'degree_centrality';

    const validMetrics = ['degree_centrality', 'betweenness_centrality', 'closeness_centrality'];
    if (!validMetrics.includes(metric)) {
      return c.json({ success: false, error: 'Invalid metric' }, 400);
    }

    const influencers = await c.env.DB.prepare(`
      SELECT 
        nm.*,
        u.name,
        u.platform,
        u.profile_url
      FROM network_metrics nm
      JOIN users u ON nm.user_id = u.id
      ORDER BY nm.${metric} DESC
      LIMIT ?
    `).bind(limit).all();

    return c.json({ success: true, data: influencers.results });
  } catch (error) {
    console.error('Error fetching top influencers:', error);
    return c.json({ success: false, error: 'Failed to fetch top influencers' }, 500);
  }
});

// GET /api/analysis/network-stats - Get overall network statistics
analysisRouter.get('/network-stats', async (c) => {
  try {
    const [usersCount, connectionsCount, metricsStats] = await Promise.all([
      c.env.DB.prepare('SELECT COUNT(*) as count FROM users').first(),
      c.env.DB.prepare('SELECT COUNT(*) as count FROM connections').first(),
      c.env.DB.prepare(`
        SELECT 
          AVG(degree_centrality) as avg_degree,
          AVG(betweenness_centrality) as avg_betweenness,
          AVG(closeness_centrality) as avg_closeness,
          AVG(clustering_coefficient) as avg_clustering,
          MAX(degree_centrality) as max_degree,
          MAX(betweenness_centrality) as max_betweenness,
          MAX(closeness_centrality) as max_closeness
        FROM network_metrics
      `).first(),
    ]);

    const totalUsers = (usersCount as any)?.count || 0;
    const totalConnections = (connectionsCount as any)?.count || 0;
    const maxPossibleConnections = totalUsers * (totalUsers - 1) / 2;
    const networkDensity = maxPossibleConnections > 0 ? totalConnections / maxPossibleConnections : 0;

    const stats = {
      total_users: totalUsers,
      total_connections: totalConnections,
      network_density: networkDensity,
      metrics: metricsStats || {},
    };

    return c.json({ success: true, data: stats });
  } catch (error) {
    console.error('Error fetching network stats:', error);
    return c.json({ success: false, error: 'Failed to fetch network stats' }, 500);
  }
});
