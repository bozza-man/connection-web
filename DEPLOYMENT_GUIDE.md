# Connection Web - Deployment Guide

## 🚀 Live Application

**API Endpoint:** https://connection-web-api.bruteforce.workers.dev

**GitHub Repository:** https://github.com/bozza-man/connection-web

## 📋 System Overview

Connection Web is a comprehensive social network analysis platform that allows you to:

- **Map Social Connections**: Add users from various platforms (LinkedIn, Twitter, Facebook, etc.)
- **Visualize Networks**: Interactive D3.js-powered network graphs with zoom, pan, and filtering
- **Analyze Influence**: Calculate centrality measures (degree, betweenness, closeness)
- **Identify Key Players**: Find the most influential people in your network
- **Track Metrics**: Real-time network statistics and health monitoring

## 🏗️ Architecture

### Backend (Cloudflare Worker)
- **Runtime**: Cloudflare Workers with Hono framework
- **Database**: Cloudflare D1 (SQLite-based)
- **API**: RESTful endpoints for users, connections, and analysis
- **Monitoring**: Sentry error tracking and performance monitoring

### Frontend (React Application)
- **Framework**: React 19 with Vite
- **UI**: Tailwind CSS with shadcn/ui components
- **Visualization**: D3.js for interactive network graphs
- **Charts**: Recharts for analytics dashboards
- **Monitoring**: Sentry browser tracking with session replay

## 🛠️ Deployment Status

### ✅ Completed Components

1. **Database Setup**
   - D1 database created: `connection-web-db`
   - Schema applied with tables: users, connections, network_metrics
   - Indexes and triggers configured for performance

2. **API Deployment**
   - Cloudflare Worker deployed at: https://connection-web-api.bruteforce.workers.dev
   - All endpoints functional and tested
   - CORS configured for frontend integration

3. **Monitoring Integration**
   - Sentry project created: `connection-web`
   - Error tracking active on both frontend and backend
   - Performance monitoring and session replay enabled

4. **Testing**
   - Comprehensive system test script created
   - All API endpoints verified working
   - Sample data created and analyzed

## 📊 API Endpoints

### Users
- `GET /api/users` - List all users with pagination
- `POST /api/users` - Create a new user
- `GET /api/users/:id` - Get user details
- `PUT /api/users/:id` - Update user information
- `DELETE /api/users/:id` - Delete user and connections

### Connections
- `GET /api/connections` - List all connections
- `POST /api/connections` - Create a new connection
- `GET /api/connections/:id` - Get connection details
- `PUT /api/connections/:id` - Update connection
- `DELETE /api/connections/:id` - Delete connection

### Analysis
- `GET /api/analysis/centrality` - Calculate centrality measures
- `GET /api/analysis/network-graph` - Get network visualization data
- `GET /api/analysis/top-influencers` - Get top influencers by metric
- `GET /api/analysis/network-stats` - Get overall network statistics

## 🎯 Usage Examples

### 1. Create Users
```bash
curl -X POST https://connection-web-api.bruteforce.workers.dev/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "platform": "linkedin",
    "profile_url": "https://linkedin.com/in/johndoe"
  }'
```

### 2. Create Connections
```bash
curl -X POST https://connection-web-api.bruteforce.workers.dev/api/connections \
  -H "Content-Type: application/json" \
  -d '{
    "from_user_id": "user1_id",
    "to_user_id": "user2_id",
    "relationship_type": "friend",
    "strength": 8
  }'
```

### 3. Get Network Analysis
```bash
curl https://connection-web-api.bruteforce.workers.dev/api/analysis/centrality
```

## 🔧 Frontend Development

### Local Development
```bash
cd frontend/connection-web-frontend
pnpm install
pnpm dev
```

### Production Build
```bash
pnpm build
```

The built files are in the `dist/` directory and ready for deployment to any static hosting service.

## 📈 Current Test Results

**System Test Results:**
- ✅ Health check passed
- ✅ User creation: 3 test users created
- ✅ User listing: 4 total users (including previous test user)
- ✅ Connection creation: 2 connections established
- ✅ Connection listing: 2 connections active
- ✅ Network analysis: Centrality calculated for 4 users
- ✅ Network statistics: 33.3% network density
- ✅ Network graph: 3 nodes, 2 edges generated

## 🔐 Security & Monitoring

### Sentry Configuration
- **Organization**: bruteforce-group
- **Project**: connection-web
- **DSN**: Configured for both frontend and backend
- **Features**: Error tracking, performance monitoring, session replay

### Data Privacy
- No sensitive personal data stored
- Profile URLs are optional
- All connections are user-defined relationships
- CORS properly configured for security

## 🚀 Next Steps for Production

1. **Frontend Deployment**
   - Deploy React app to GitHub Pages (private repository)
   - Configure custom domain if needed
   - Set up CI/CD pipeline for automatic deployments

2. **Enhanced Features**
   - Import from social media APIs (when available)
   - Advanced graph algorithms (PageRank, community detection)
   - Export functionality (CSV, JSON, GraphML)
   - User authentication and multi-tenancy

3. **Performance Optimization**
   - Implement caching for frequently accessed data
   - Add database connection pooling
   - Optimize graph algorithms for larger networks

4. **Monitoring & Analytics**
   - Set up Sentry alerts for critical errors
   - Add custom metrics and dashboards
   - Implement rate limiting and abuse prevention

## 📞 Support

For issues or questions:
- Check the GitHub repository: https://github.com/bozza-man/connection-web
- Review Sentry error logs for debugging
- Run the test script to verify system health: `node test-system.js`

---

**Built with ❤️ using Cloudflare Workers, React, and D3.js**
