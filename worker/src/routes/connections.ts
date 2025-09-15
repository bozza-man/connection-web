import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { Connection, CreateConnectionRequest, Env } from '../types';
import { generateId } from '../lib/utils';

export const connectionsRouter = new Hono<{ Bindings: Env }>();

// Validation schemas
const createConnectionSchema = z.object({
  from_user_id: z.string().min(1),
  to_user_id: z.string().min(1),
  relationship_type: z.string().default('friend'),
  strength: z.number().min(1).max(10).default(1),
});

const getConnectionsSchema = z.object({
  page: z.string().transform(Number).default('1'),
  limit: z.string().transform(Number).default('20'),
  user_id: z.string().optional(),
  relationship_type: z.string().optional(),
});

// GET /api/connections - List all connections with pagination
connectionsRouter.get('/', zValidator('query', getConnectionsSchema), async (c) => {
  try {
    const { page, limit, user_id, relationship_type } = c.req.valid('query');
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        c.*,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
    `;
    
    let countQuery = 'SELECT COUNT(*) as total FROM connections c';
    const params: any[] = [];
    const conditions: string[] = [];

    if (user_id) {
      conditions.push('(c.from_user_id = ? OR c.to_user_id = ?)');
      params.push(user_id, user_id);
    }

    if (relationship_type) {
      conditions.push('c.relationship_type = ?');
      params.push(relationship_type);
    }

    if (conditions.length > 0) {
      const whereClause = ' WHERE ' + conditions.join(' AND ');
      query += whereClause;
      countQuery += whereClause;
    }

    query += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const [connectionsResult, countResult] = await Promise.all([
      c.env.DB.prepare(query).bind(...params).all(),
      c.env.DB.prepare(countQuery).bind(...params.slice(0, -2)).first(),
    ]);

    const total = (countResult as any)?.total || 0;
    const totalPages = Math.ceil(total / limit);

    return c.json({
      success: true,
      data: connectionsResult.results,
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
      },
    });
  } catch (error) {
    console.error('Error fetching connections:', error);
    return c.json({ success: false, error: 'Failed to fetch connections' }, 500);
  }
});

// GET /api/connections/:id - Get connection by ID
connectionsRouter.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    const connection = await c.env.DB.prepare(`
      SELECT 
        c.*,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.id = ?
    `).bind(id).first();

    if (!connection) {
      return c.json({ success: false, error: 'Connection not found' }, 404);
    }

    return c.json({ success: true, data: connection });
  } catch (error) {
    console.error('Error fetching connection:', error);
    return c.json({ success: false, error: 'Failed to fetch connection' }, 500);
  }
});

// POST /api/connections - Create new connection
connectionsRouter.post('/', zValidator('json', createConnectionSchema), async (c) => {
  try {
    const connectionData = c.req.valid('json');
    
    // Validate that both users exist
    const [fromUser, toUser] = await Promise.all([
      c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(connectionData.from_user_id).first(),
      c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(connectionData.to_user_id).first(),
    ]);

    if (!fromUser) {
      return c.json({ success: false, error: 'From user not found' }, 400);
    }

    if (!toUser) {
      return c.json({ success: false, error: 'To user not found' }, 400);
    }

    // Check if connection already exists
    const existingConnection = await c.env.DB.prepare(`
      SELECT id FROM connections 
      WHERE (from_user_id = ? AND to_user_id = ?) 
         OR (from_user_id = ? AND to_user_id = ?)
    `).bind(
      connectionData.from_user_id, 
      connectionData.to_user_id,
      connectionData.to_user_id, 
      connectionData.from_user_id
    ).first();

    if (existingConnection) {
      return c.json({ success: false, error: 'Connection already exists' }, 400);
    }

    const id = generateId();
    const now = new Date().toISOString();

    const connection: Connection = {
      id,
      from_user_id: connectionData.from_user_id,
      to_user_id: connectionData.to_user_id,
      relationship_type: connectionData.relationship_type,
      strength: connectionData.strength,
      created_at: now,
    };

    await c.env.DB.prepare(`
      INSERT INTO connections (id, from_user_id, to_user_id, relationship_type, strength, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      connection.id,
      connection.from_user_id,
      connection.to_user_id,
      connection.relationship_type,
      connection.strength,
      connection.created_at
    ).run();

    // Fetch the created connection with user details
    const createdConnection = await c.env.DB.prepare(`
      SELECT 
        c.*,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.id = ?
    `).bind(id).first();

    return c.json({ success: true, data: createdConnection }, 201);
  } catch (error) {
    console.error('Error creating connection:', error);
    return c.json({ success: false, error: 'Failed to create connection' }, 500);
  }
});

// PUT /api/connections/:id - Update connection
connectionsRouter.put('/:id', zValidator('json', createConnectionSchema), async (c) => {
  try {
    const id = c.req.param('id');
    const connectionData = c.req.valid('json');

    // Check if connection exists
    const existingConnection = await c.env.DB.prepare('SELECT * FROM connections WHERE id = ?')
      .bind(id)
      .first();

    if (!existingConnection) {
      return c.json({ success: false, error: 'Connection not found' }, 404);
    }

    // Update connection
    await c.env.DB.prepare(`
      UPDATE connections 
      SET from_user_id = ?, to_user_id = ?, relationship_type = ?, strength = ?
      WHERE id = ?
    `).bind(
      connectionData.from_user_id,
      connectionData.to_user_id,
      connectionData.relationship_type,
      connectionData.strength,
      id
    ).run();

    // Fetch updated connection
    const updatedConnection = await c.env.DB.prepare(`
      SELECT 
        c.*,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.id = ?
    `).bind(id).first();

    return c.json({ success: true, data: updatedConnection });
  } catch (error) {
    console.error('Error updating connection:', error);
    return c.json({ success: false, error: 'Failed to update connection' }, 500);
  }
});

// DELETE /api/connections/:id - Delete connection
connectionsRouter.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id');

    // Check if connection exists
    const existingConnection = await c.env.DB.prepare('SELECT * FROM connections WHERE id = ?')
      .bind(id)
      .first();

    if (!existingConnection) {
      return c.json({ success: false, error: 'Connection not found' }, 404);
    }

    // Delete connection
    await c.env.DB.prepare('DELETE FROM connections WHERE id = ?')
      .bind(id)
      .run();

    return c.json({ success: true, message: 'Connection deleted successfully' });
  } catch (error) {
    console.error('Error deleting connection:', error);
    return c.json({ success: false, error: 'Failed to delete connection' }, 500);
  }
});

// GET /api/connections/network/:userId - Get network graph for a user
connectionsRouter.get('/network/:userId', async (c) => {
  try {
    const userId = c.req.param('userId');
    const depth = parseInt(c.req.query('depth') || '2');

    // Get all connections within specified depth
    const connections = await c.env.DB.prepare(`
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
        WHERE nt.level < ?
      )
      SELECT DISTINCT
        c.*,
        u1.name as from_user_name,
        u1.platform as from_user_platform,
        u2.name as to_user_name,
        u2.platform as to_user_platform
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.from_user_id IN (SELECT user_id FROM network_traverse)
         OR c.to_user_id IN (SELECT user_id FROM network_traverse)
    `).bind(userId, depth).all();

    return c.json({ success: true, data: connections.results });
  } catch (error) {
    console.error('Error fetching network:', error);
    return c.json({ success: false, error: 'Failed to fetch network' }, 500);
  }
});
