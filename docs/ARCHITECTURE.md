# Connection Web Architecture

## Overview

Connection Web is a distributed application built on Cloudflare's edge computing platform, designed to analyze and visualize social network connections while maintaining privacy and performance.

## System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Gateway   │    │   Worker API    │
│   (React + D3)  │◄──►│  (CF Pages)     │◄──►│  (CF Workers)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                        │
                                                        ▼
                                               ┌─────────────────┐
                                               │   Database      │
                                               │   (CF D1)       │
                                               └─────────────────┘
                                                        │
                                                        ▼
                                               ┌─────────────────┐
                                               │   Monitoring    │
                                               │   (Sentry)      │
                                               └─────────────────┘
```

## Component Details

### Frontend (React + D3.js)
- **Location**: Cloudflare Pages
- **Technology**: React 18, TypeScript, D3.js, Tailwind CSS
- **Responsibilities**:
  - Interactive network visualization
  - User interface for data input
  - Real-time updates and animations
  - Client-side graph rendering

### API Layer (Cloudflare Workers)
- **Location**: Cloudflare Edge Network
- **Technology**: TypeScript, Hono framework
- **Responsibilities**:
  - RESTful API endpoints
  - Graph algorithm computations
  - Data validation and sanitization
  - Rate limiting and security

### Database (Cloudflare D1)
- **Location**: Cloudflare Edge
- **Technology**: SQLite-compatible
- **Schema**:
  ```sql
  -- Users table
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    profile_url TEXT,
    platform TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Connections table
  CREATE TABLE connections (
    id TEXT PRIMARY KEY,
    from_user_id TEXT NOT NULL,
    to_user_id TEXT NOT NULL,
    relationship_type TEXT DEFAULT 'friend',
    strength INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_user_id) REFERENCES users(id),
    FOREIGN KEY (to_user_id) REFERENCES users(id)
  );

  -- Network metrics cache
  CREATE TABLE network_metrics (
    user_id TEXT PRIMARY KEY,
    degree_centrality REAL,
    betweenness_centrality REAL,
    closeness_centrality REAL,
    clustering_coefficient REAL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  ```

### Monitoring (Sentry)
- **Purpose**: Error tracking and performance monitoring
- **Integration**: Both frontend and backend
- **Features**:
  - Real-time error reporting
  - Performance metrics
  - User session tracking
  - Custom event logging

## Data Flow

### 1. User Input Flow
```
User Input → Frontend Validation → API Request → Worker Processing → Database Storage
```

### 2. Network Analysis Flow
```
Database Query → Graph Construction → Algorithm Execution → Metrics Calculation → Cache Update
```

### 3. Visualization Flow
```
API Request → Data Retrieval → Frontend Processing → D3.js Rendering → Interactive Display
```

## Graph Algorithms

### Centrality Calculations

#### Degree Centrality
```typescript
function calculateDegreeCentrality(graph: Graph, nodeId: string): number {
  return graph.getNeighbors(nodeId).length / (graph.nodeCount - 1);
}
```

#### Betweenness Centrality
```typescript
function calculateBetweennessCentrality(graph: Graph, nodeId: string): number {
  // Implementation using Brandes' algorithm
  // Returns normalized betweenness centrality score
}
```

#### Closeness Centrality
```typescript
function calculateClosenessCentrality(graph: Graph, nodeId: string): number {
  // Implementation using shortest path calculations
  // Returns normalized closeness centrality score
}
```

## Security Considerations

### Data Privacy
- No storage of sensitive personal information
- User consent required for all data collection
- Data anonymization options
- GDPR compliance measures

### API Security
- Rate limiting per IP and user
- Input validation and sanitization
- CORS configuration
- Authentication for sensitive operations

### Infrastructure Security
- Cloudflare's built-in DDoS protection
- Edge-based security rules
- Encrypted data transmission
- Secure environment variable management

## Performance Optimization

### Caching Strategy
- Network metrics cached in D1
- Frontend caching with service workers
- CDN caching for static assets
- Edge caching for API responses

### Algorithm Optimization
- Incremental centrality updates
- Parallel processing where possible
- Memory-efficient graph representations
- Lazy loading for large networks

### Scalability
- Horizontal scaling via Cloudflare Workers
- Database sharding strategies
- Progressive network loading
- Client-side computation offloading

## Deployment Pipeline

### Development
```bash
npm run dev          # Start local development
npm run test         # Run test suite
npm run lint         # Code quality checks
```

### Staging
```bash
npm run build        # Build production assets
npm run deploy:staging  # Deploy to staging environment
```

### Production
```bash
npm run deploy       # Deploy to production
npm run monitor      # Check deployment health
```

## Monitoring and Observability

### Metrics
- API response times
- Database query performance
- Frontend rendering metrics
- User engagement analytics

### Alerts
- Error rate thresholds
- Performance degradation
- Database connection issues
- Unusual traffic patterns

### Logging
- Structured logging format
- Request/response logging
- Error context capture
- Performance trace logging
