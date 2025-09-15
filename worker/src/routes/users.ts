import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { User, CreateUserRequest, Env, ApiResponse } from '../types';
import { generateId } from '../lib/utils';

export const usersRouter = new Hono<{ Bindings: Env }>();

// Validation schemas
const createUserSchema = z.object({
  name: z.string().min(1).max(100),
  profile_url: z.string().url().optional(),
  platform: z.string().min(1).max(50),
});

const getUsersSchema = z.object({
  page: z.string().transform(Number).default('1'),
  limit: z.string().transform(Number).default('20'),
  search: z.string().optional(),
});

// GET /api/users - List all users with pagination
usersRouter.get('/', zValidator('query', getUsersSchema), async (c) => {
  try {
    const { page, limit, search } = c.req.valid('query');
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM users';
    let countQuery = 'SELECT COUNT(*) as total FROM users';
    const params: any[] = [];

    if (search) {
      query += ' WHERE name LIKE ?';
      countQuery += ' WHERE name LIKE ?';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const [usersResult, countResult] = await Promise.all([
      c.env.DB.prepare(query).bind(...params).all(),
      c.env.DB.prepare(countQuery).bind(...(search ? [`%${search}%`] : [])).first(),
    ]);

    const total = (countResult as any)?.total || 0;
    const totalPages = Math.ceil(total / limit);

    return c.json({
      success: true,
      data: usersResult.results,
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
      },
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return c.json({ success: false, error: 'Failed to fetch users' }, 500);
  }
});

// GET /api/users/:id - Get user by ID
usersRouter.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    const user = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(id)
      .first();

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    return c.json({ success: true, data: user });
  } catch (error) {
    console.error('Error fetching user:', error);
    return c.json({ success: false, error: 'Failed to fetch user' }, 500);
  }
});

// POST /api/users - Create new user
usersRouter.post('/', zValidator('json', createUserSchema), async (c) => {
  try {
    const userData = c.req.valid('json');
    const id = generateId();
    const now = new Date().toISOString();

    const user: User = {
      id,
      name: userData.name,
      profile_url: userData.profile_url,
      platform: userData.platform,
      created_at: now,
    };

    await c.env.DB.prepare(`
      INSERT INTO users (id, name, profile_url, platform, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).bind(user.id, user.name, user.profile_url, user.platform, user.created_at).run();

    return c.json({ success: true, data: user }, 201);
  } catch (error) {
    console.error('Error creating user:', error);
    return c.json({ success: false, error: 'Failed to create user' }, 500);
  }
});

// PUT /api/users/:id - Update user
usersRouter.put('/:id', zValidator('json', createUserSchema), async (c) => {
  try {
    const id = c.req.param('id');
    const userData = c.req.valid('json');

    // Check if user exists
    const existingUser = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(id)
      .first();

    if (!existingUser) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    // Update user
    await c.env.DB.prepare(`
      UPDATE users 
      SET name = ?, profile_url = ?, platform = ?
      WHERE id = ?
    `).bind(userData.name, userData.profile_url, userData.platform, id).run();

    // Fetch updated user
    const updatedUser = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(id)
      .first();

    return c.json({ success: true, data: updatedUser });
  } catch (error) {
    console.error('Error updating user:', error);
    return c.json({ success: false, error: 'Failed to update user' }, 500);
  }
});

// DELETE /api/users/:id - Delete user
usersRouter.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id');

    // Check if user exists
    const existingUser = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(id)
      .first();

    if (!existingUser) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    // Delete user's connections first
    await c.env.DB.prepare('DELETE FROM connections WHERE from_user_id = ? OR to_user_id = ?')
      .bind(id, id)
      .run();

    // Delete user's metrics
    await c.env.DB.prepare('DELETE FROM network_metrics WHERE user_id = ?')
      .bind(id)
      .run();

    // Delete user
    await c.env.DB.prepare('DELETE FROM users WHERE id = ?')
      .bind(id)
      .run();

    return c.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    return c.json({ success: false, error: 'Failed to delete user' }, 500);
  }
});

// GET /api/users/:id/connections - Get user's connections
usersRouter.get('/:id/connections', async (c) => {
  try {
    const id = c.req.param('id');

    const connections = await c.env.DB.prepare(`
      SELECT 
        c.*,
        u1.name as from_user_name,
        u2.name as to_user_name
      FROM connections c
      JOIN users u1 ON c.from_user_id = u1.id
      JOIN users u2 ON c.to_user_id = u2.id
      WHERE c.from_user_id = ? OR c.to_user_id = ?
      ORDER BY c.created_at DESC
    `).bind(id, id).all();

    return c.json({ success: true, data: connections.results });
  } catch (error) {
    console.error('Error fetching user connections:', error);
    return c.json({ success: false, error: 'Failed to fetch connections' }, 500);
  }
});
