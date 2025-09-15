# Connection Web

A social network analysis application for mapping and visualizing friend connections to identify major connection hubs. This application allows users to explore network relationships starting from one person and expanding to show influential nodes and connection patterns.

## Features

- **Interactive Network Visualization**: Explore social connections through an interactive graph interface
- **Centrality Analysis**: Identify major connection hubs using degree, betweenness, and closeness centrality measures
- **Progressive Network Expansion**: Start with one person and expand the network level by level
- **Privacy-Focused**: Uses only publicly available data and user-provided information
- **Real-time Analysis**: Calculate network metrics and visualize patterns dynamically

## Technology Stack

- **Frontend**: React with D3.js for network visualization
- **Backend**: Cloudflare Workers for serverless API
- **Database**: Cloudflare D1 for storing network data
- **Monitoring**: Sentry for error tracking and performance monitoring
- **Deployment**: Cloudflare Pages for frontend, Workers for backend

## Architecture

### Core Components

1. **Network Builder**: Collects and structures connection data
2. **Graph Engine**: Implements graph algorithms for centrality calculations
3. **Visualization Layer**: Interactive D3.js-based network visualization
4. **API Layer**: RESTful API for data management and analysis
5. **Analytics Engine**: Real-time network metrics and insights

### Data Model

```
User {
  id: string
  name: string
  profile_url?: string
  platform: string
}

Connection {
  from_user_id: string
  to_user_id: string
  relationship_type: string
  strength?: number
  created_at: timestamp
}

NetworkMetrics {
  user_id: string
  degree_centrality: number
  betweenness_centrality: number
  closeness_centrality: number
  clustering_coefficient: number
}
```

## Getting Started

### Prerequisites

- Node.js 18+
- Cloudflare account
- Wrangler CLI

### Installation

1. Clone the repository:
```bash
git clone https://github.com/bozza-man/connection-web.git
cd connection-web
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Run development server:
```bash
npm run dev
```

## Usage

### Building a Connection Network

1. **Start Point**: Enter a person's name or profile to begin mapping
2. **Add Connections**: Manually add known connections or import from supported sources
3. **Expand Network**: Progressively add connections of connections
4. **Analyze**: View centrality metrics and identify key influencers
5. **Visualize**: Explore the interactive network graph

### Understanding Centrality Measures

- **Degree Centrality**: Shows who has the most direct connections
- **Betweenness Centrality**: Identifies bridges between different groups
- **Closeness Centrality**: Reveals who can reach others most efficiently
- **Clustering Coefficient**: Measures how interconnected a person's network is

## API Documentation

### Endpoints

- `GET /api/users` - List all users in the network
- `POST /api/users` - Add a new user
- `GET /api/users/:id/connections` - Get user's connections
- `POST /api/connections` - Add a new connection
- `GET /api/analysis/centrality` - Calculate centrality measures
- `GET /api/network/subgraph/:id` - Get subgraph around a user

## Privacy and Ethics

This application is designed with privacy in mind:

- Only processes publicly available information
- Requires explicit user consent for data inclusion
- Provides data deletion capabilities
- Follows platform terms of service
- Implements data minimization principles

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Inspired by social network analysis research
- Built with modern web technologies
- Powered by Cloudflare's edge computing platform

## Support

For questions or support, please open an issue on GitHub or contact the maintainers.
